"use server";

import { revalidatePath } from "next/cache";
import { completeWithProvider, isAiProviderConfigured } from "@/lib/assistant/provider";
import { allowAssistantRequest } from "@/lib/assistant/rate-limit";
import { requireMember } from "@/lib/auth/require-member";
import {
  STARTUP_STAGE_OUTPUTS_SETUP_HINT,
  STARTUP_STAGE_OUTPUTS_TABLE,
  isMissingStartupStageTable,
} from "@/lib/database/startup-stages";
import { STARTUP_PROJECTS_TABLE } from "@/lib/database/startup-projects";
import {
  MARKET_SIGNAL_AGENT,
  MARKET_SIGNAL_VERSION,
  answersOnlyDraft,
  buildMarketReport,
  isMarketReport,
  marketSignalSystemPrompt,
  marketSignalUserPrompt,
  parseMarketModelDraft,
  sourcesInReport,
  type MarketOpportunityReport,
} from "@/lib/startup/market-signal";
import {
  SEARCH_LEDGER_SETUP_HINT,
  SEARCHES_PER_CHECK,
  releaseSearchCredits,
  reserveSearchCredits,
  searchCreditsRemaining,
} from "@/lib/startup/search-credits";
import {
  buildSearchQueries,
  collectTavilySources,
  isTavilyConfigured,
  searchFingerprint,
} from "@/lib/startup/tavily-search";
import { isStartupProjectId, sanitizeStartupContext } from "@/lib/startup/context";

export type MarketSignalStatus = "ready" | "failed" | "approved" | "rejected" | "superseded";

export type MarketSignalView = {
  id: string;
  status: MarketSignalStatus;
  report: MarketOpportunityReport | null;
  error: string;
  warnings: string[];
  createdAt: string;
  providerConfigured: boolean;
};

export type MarketSignalResult = {
  ok: boolean;
  error?: string;
  signal?: MarketSignalView | null;
  providerConfigured?: boolean;
};

const NOTE_LIMIT = 500;

function tableError(message: string): string {
  return isMissingStartupStageTable(message) ? STARTUP_STAGE_OUTPUTS_SETUP_HINT : message;
}

function toView(row: {
  id: string;
  status: string;
  output: unknown;
  warnings: string[] | null;
  error: string | null;
  created_at: string;
} | null): MarketSignalView | null {
  if (!row) return null;
  const status = row.status as MarketSignalStatus;
  return {
    id: row.id,
    status,
    report: isMarketReport(row.output) ? row.output : null,
    error: row.error ?? "",
    warnings: row.warnings ?? [],
    createdAt: row.created_at,
    providerConfigured: isAiProviderConfigured(),
  };
}

async function latestSignal(supabase: Awaited<ReturnType<typeof requireMember>> extends infer T
  ? T extends { ok: true; supabase: infer S }
    ? S
    : never
  : never, userId: string, projectId: string) {
  return supabase
    .from(STARTUP_STAGE_OUTPUTS_TABLE)
    .select("id, status, output, warnings, error, created_at")
    .eq("user_id", userId)
    .eq("project_id", projectId)
    .eq("stage", "research")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
}

export async function getMarketSignalAction(projectId: string): Promise<MarketSignalResult> {
  const auth = await requireMember();
  if (!auth.ok) return auth;
  if (!isStartupProjectId(projectId)) return { ok: false, error: "That startup project could not be found." };

  const { data, error } = await latestSignal(auth.supabase, auth.user.id, projectId);
  if (error) return { ok: false, error: tableError(error.message) };
  return {
    ok: true,
    signal: toView(data),
    providerConfigured: isAiProviderConfigured(),
  };
}

export async function runMarketSignalAction(input: {
  projectId: string;
  note?: string;
}): Promise<MarketSignalResult> {
  const auth = await requireMember();
  if (!auth.ok) return auth;
  if (!isStartupProjectId(input.projectId)) {
    return { ok: false, error: "That startup project could not be found." };
  }
  if (!allowAssistantRequest(`startup-research:${auth.user.id}`, 4)) {
    return { ok: false, error: "Wait a minute before running this check again." };
  }

  const note = (input.note ?? "").trim().slice(0, NOTE_LIMIT);
  const project = await auth.supabase
    .from(STARTUP_PROJECTS_TABLE)
    .select("id, name, context")
    .eq("id", input.projectId)
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (project.error) return { ok: false, error: project.error.message };
  if (!project.data) return { ok: false, error: "That startup project could not be found." };

  const context = sanitizeStartupContext(project.data.context);
  if (!context.businessIdea.trim()) {
    return { ok: false, error: "Save a business idea before running this check." };
  }

  const useModel = isAiProviderConfigured() && !isTavilyConfigured();
  let report: MarketOpportunityReport;
  let warnings: string[];

  if (isTavilyConfigured()) {
    const fingerprint = searchFingerprint(context, note);
    const previous = await latestSignal(auth.supabase, auth.user.id, input.projectId);
    if (previous.error) return { ok: false, error: tableError(previous.error.message) };
    const previousReport = previous.data && isMarketReport(previous.data.output) ? previous.data.output : null;
    const retrievedAt = Date.parse(previousReport?.sourcesRetrievedAt ?? "");
    const cached =
      previousReport?.researchMode === "tavily" &&
      previousReport.searchFingerprint === fingerprint &&
      sourcesInReport(previousReport).length > 0 &&
      Number.isFinite(retrievedAt) &&
      Date.now() - retrievedAt < 14 * 24 * 60 * 60 * 1000;

    if (cached && previousReport) {
      const remaining = await searchCreditsRemaining();
      report = buildMarketReport({
        context,
        draft: answersOnlyDraft(context, note),
        note,
        researchMode: "tavily",
        evidence: sourcesInReport(previousReport),
        searchFingerprint: fingerprint,
        sourcesRetrievedAt: previousReport.sourcesRetrievedAt,
        searchCreditsUsed: 0,
        searchCreditsRemaining: remaining,
      });
      warnings = [
        "No new search credit was used. These pages were retrieved earlier for the same saved answers.",
        "A retrieved page is not measured demand, a competitor list, or a researched price.",
      ];
    } else {
      const hold = await reserveSearchCredits(SEARCHES_PER_CHECK);
      if (!hold.ok) {
        const message =
          hold.reason === "cap"
            ? "The free 1,000 Tavily credits for this month are used. No page was fetched."
            : hold.reason === "missing-admin" || hold.reason === "missing-table"
              ? SEARCH_LEDGER_SETUP_HINT
              : "The free search cap could not be saved, so no page was fetched.";
        if (previousReport && sourcesInReport(previousReport).length > 0) {
          return { ok: false, error: `${message} Your previous check was left unchanged.` };
        }
        report = buildMarketReport({
          context,
          draft: answersOnlyDraft(context, note),
          note,
          researchMode: "answers-only",
        });
        warnings = [message];
      } else {
        const collected = await collectTavilySources(buildSearchQueries(context, note), hold.reserved);
        const unused = hold.reserved - collected.credits;
        if (unused > 0) await releaseSearchCredits(unused);
        if (collected.credits > hold.reserved) await reserveSearchCredits(collected.credits - hold.reserved);
        if (collected.failed && collected.sources.length === 0) {
          return {
            ok: false,
            error: "The page search did not finish. Your previous check, if you have one, was left unchanged.",
          };
        }
        const remaining = await searchCreditsRemaining();
        report = buildMarketReport({
          context,
          draft: answersOnlyDraft(context, note),
          note,
          researchMode: "tavily",
          evidence: collected.sources,
          searchFingerprint: fingerprint,
          sourcesRetrievedAt: new Date().toISOString(),
          searchCreditsUsed: collected.credits,
          searchCreditsRemaining: remaining,
        });
        warnings = [
          `Tavily searches used ${collected.credits} credit${collected.credits === 1 ? "" : "s"}. ${
            remaining === null ? "The monthly balance could not be read." : `${remaining} of 1,000 free credits remain this month.`
          }`,
          "Each date is Tavily's estimate and can be later than the original publication. A page is not measured demand, a competitor list, or a researched price.",
        ];
      }
    }
  } else if (!useModel) {
    report = buildMarketReport({
      context,
      draft: answersOnlyDraft(context, note),
      note,
      researchMode: "answers-only",
    });
    warnings = ["Assembled from the saved profile. No model was called, and no web page was opened."];
  } else {
    const messages = [
      {
        role: "user" as const,
        content: marketSignalUserPrompt({
          context,
          projectName: project.data.name ?? "",
          note,
        }),
      },
    ];

    let draft = null;
    for (let attempt = 0; attempt < 2 && !draft; attempt += 1) {
      const completed = await completeWithProvider({
        system: marketSignalSystemPrompt(),
        messages:
          attempt === 0
            ? messages
            : [
                ...messages,
                {
                  role: "user",
                  content: "Reply again with one JSON object only. Do not add facts or numbers.",
                },
              ],
        temperature: 0.2,
        timeoutMs: 40_000,
        jsonObject: true,
      });
      if (completed.ok) draft = parseMarketModelDraft(completed.text);
    }

    if (!draft) {
      return {
        ok: false,
        error:
          "The market check did not return a usable report. Your previous check, if you have one, was left unchanged.",
      };
    }

    report = buildMarketReport({ context, draft, note, researchMode: "model-only" });
    warnings = ["No web page was opened. Demand, competitors, and prices were not researched."];
  }

  const saved = await auth.supabase
    .from(STARTUP_STAGE_OUTPUTS_TABLE)
    .insert({
      project_id: input.projectId,
      user_id: auth.user.id,
      stage: "research",
      agent_name: MARKET_SIGNAL_AGENT,
      agent_version: MARKET_SIGNAL_VERSION,
      status: "ready",
      output: report,
      warnings,
      error: "",
    })
    .select("id, status, output, warnings, error, created_at")
    .single();

  if (saved.error) return { ok: false, error: tableError(saved.error.message) };

  await auth.supabase
    .from(STARTUP_STAGE_OUTPUTS_TABLE)
    .update({ status: "superseded" })
    .eq("project_id", input.projectId)
    .eq("user_id", auth.user.id)
    .eq("stage", "research")
    .in("status", ["ready", "approved", "rejected"])
    .neq("id", saved.data.id);

  revalidatePath("/dashboard/startup");
  return { ok: true, signal: toView(saved.data), providerConfigured: isAiProviderConfigured() };
}

export async function decideMarketSignalAction(input: {
  projectId: string;
  outputId: string;
  decision: "approved" | "rejected";
}): Promise<MarketSignalResult> {
  const auth = await requireMember();
  if (!auth.ok) return auth;
  if (!isStartupProjectId(input.projectId) || !isStartupProjectId(input.outputId)) {
    return { ok: false, error: "That market check could not be found." };
  }

  const { data, error } = await auth.supabase
    .from(STARTUP_STAGE_OUTPUTS_TABLE)
    .update({ status: input.decision })
    .eq("id", input.outputId)
    .eq("project_id", input.projectId)
    .eq("user_id", auth.user.id)
    .eq("stage", "research")
    .eq("status", "ready")
    .select("id, status, output, warnings, error, created_at")
    .maybeSingle();

  if (error) return { ok: false, error: tableError(error.message) };
  if (!data) return { ok: false, error: "Accept or reject the latest check before it is replaced." };

  if (input.decision === "approved") {
    await auth.supabase
      .from(STARTUP_PROJECTS_TABLE)
      .update({ current_stage: "research" })
      .eq("id", input.projectId)
      .eq("user_id", auth.user.id);
  }

  revalidatePath("/dashboard/startup");
  return { ok: true, signal: toView(data) };
}
