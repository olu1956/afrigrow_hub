"use server";

import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/auth/require-member";
import {
  STARTUP_STAGE_OUTPUTS_SETUP_HINT,
  STARTUP_STAGE_OUTPUTS_TABLE,
  isMissingStartupStageTable,
} from "@/lib/database/startup-stages";
import { STARTUP_PROJECTS_TABLE } from "@/lib/database/startup-projects";
import {
  CONTENT_AGENT,
  CONTENT_VERSION,
  buildContentPack,
  isContentPack,
  parseContentPack,
  type ContentStrategyPack,
} from "@/lib/startup/content-strategy";
import { isMarketReport } from "@/lib/startup/market-signal";
import { isStartupProjectId, sanitizeStartupContext } from "@/lib/startup/context";

export type ContentStrategyView = {
  id: string;
  status: "ready" | "approved" | "rejected" | "superseded";
  pack: ContentStrategyPack | null;
  warnings: string[];
  createdAt: string;
};

export type ContentStrategyResult = {
  ok: boolean;
  error?: string;
  strategy?: ContentStrategyView | null;
  marketAccepted?: boolean;
};

function tableError(message: string): string {
  return isMissingStartupStageTable(message) ? STARTUP_STAGE_OUTPUTS_SETUP_HINT : message;
}

function toView(row: {
  id: string;
  status: string;
  output: unknown;
  warnings: string[] | null;
  created_at: string;
} | null): ContentStrategyView | null {
  if (!row) return null;
  return {
    id: row.id,
    status: row.status as ContentStrategyView["status"],
    pack: isContentPack(row.output) ? row.output : null,
    warnings: row.warnings ?? [],
    createdAt: row.created_at,
  };
}

export async function getContentStrategyAction(projectId: string): Promise<ContentStrategyResult> {
  const auth = await requireMember();
  if (!auth.ok) return auth;
  if (!isStartupProjectId(projectId)) return { ok: false, error: "That startup project could not be found." };

  const { data, error } = await auth.supabase
    .from(STARTUP_STAGE_OUTPUTS_TABLE)
    .select("id, status, output, warnings, created_at")
    .eq("user_id", auth.user.id)
    .eq("project_id", projectId)
    .eq("stage", "content")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) return { ok: false, error: tableError(error.message) };
  return { ok: true, strategy: toView(data) };
}

export async function buildContentStrategyAction(projectId: string): Promise<ContentStrategyResult> {
  const auth = await requireMember();
  if (!auth.ok) return auth;
  if (!isStartupProjectId(projectId)) return { ok: false, error: "That startup project could not be found." };

  const project = await auth.supabase
    .from(STARTUP_PROJECTS_TABLE)
    .select("id, context")
    .eq("id", projectId)
    .eq("user_id", auth.user.id)
    .maybeSingle();
  if (project.error) return { ok: false, error: project.error.message };
  if (!project.data) return { ok: false, error: "That startup project could not be found." };

  const research = await auth.supabase
    .from(STARTUP_STAGE_OUTPUTS_TABLE)
    .select("status, output")
    .eq("user_id", auth.user.id)
    .eq("project_id", projectId)
    .eq("stage", "research")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (research.error) return { ok: false, error: tableError(research.error.message) };
  if (!research.data || !isMarketReport(research.data.output)) {
    return { ok: false, error: "Run Validate my idea before building the content plan." };
  }

  const context = sanitizeStartupContext(project.data.context);
  const pack = buildContentPack({ context, report: research.data.output });
  const warnings = [
    "Assembled from your saved answers and the market check. No model was called, and nothing was published.",
  ];
  if (research.data.status !== "approved") {
    warnings.push("The market check has not been accepted. Accept it if you want this plan tied to an approved check.");
  }
  if (research.data.output.verdict === "rework") {
    warnings.push("The market check said the idea needs rework. These lines follow the saved idea anyway.");
  }

  const saved = await auth.supabase
    .from(STARTUP_STAGE_OUTPUTS_TABLE)
    .insert({
      project_id: projectId,
      user_id: auth.user.id,
      stage: "content",
      agent_name: CONTENT_AGENT,
      agent_version: CONTENT_VERSION,
      status: "ready",
      output: pack,
      warnings,
      error: "",
    })
    .select("id, status, output, warnings, created_at")
    .single();
  if (saved.error) return { ok: false, error: tableError(saved.error.message) };

  await auth.supabase
    .from(STARTUP_STAGE_OUTPUTS_TABLE)
    .update({ status: "superseded" })
    .eq("project_id", projectId)
    .eq("user_id", auth.user.id)
    .eq("stage", "content")
    .in("status", ["ready", "approved", "rejected"])
    .neq("id", saved.data.id);

  revalidatePath("/dashboard/startup");
  return { ok: true, strategy: toView(saved.data), marketAccepted: research.data.status === "approved" };
}

export async function saveContentStrategyAction(input: {
  projectId: string;
  outputId: string;
  pack: unknown;
}): Promise<ContentStrategyResult> {
  const auth = await requireMember();
  if (!auth.ok) return auth;
  if (!isStartupProjectId(input.projectId) || !isStartupProjectId(input.outputId)) {
    return { ok: false, error: "That content plan could not be found." };
  }
  const pack = parseContentPack(input.pack);
  if (!pack) return { ok: false, error: "The content plan could not be read. Keep the audience, positioning, and call to action." };

  const { data, error } = await auth.supabase
    .from(STARTUP_STAGE_OUTPUTS_TABLE)
    .update({ output: pack })
    .eq("id", input.outputId)
    .eq("project_id", input.projectId)
    .eq("user_id", auth.user.id)
    .eq("stage", "content")
    .eq("status", "ready")
    .select("id, status, output, warnings, created_at")
    .maybeSingle();
  if (error) return { ok: false, error: tableError(error.message) };
  if (!data) {
    return { ok: false, error: "Accepted plans stay as they are. Build the plan again to make a new version." };
  }
  revalidatePath("/dashboard/startup");
  return { ok: true, strategy: toView(data) };
}

export async function decideContentStrategyAction(input: {
  projectId: string;
  outputId: string;
  decision: "approved" | "rejected";
}): Promise<ContentStrategyResult> {
  const auth = await requireMember();
  if (!auth.ok) return auth;
  if (!isStartupProjectId(input.projectId) || !isStartupProjectId(input.outputId)) {
    return { ok: false, error: "That content plan could not be found." };
  }

  const { data, error } = await auth.supabase
    .from(STARTUP_STAGE_OUTPUTS_TABLE)
    .update({ status: input.decision })
    .eq("id", input.outputId)
    .eq("project_id", input.projectId)
    .eq("user_id", auth.user.id)
    .eq("stage", "content")
    .eq("status", "ready")
    .select("id, status, output, warnings, created_at")
    .maybeSingle();
  if (error) return { ok: false, error: tableError(error.message) };
  if (!data) return { ok: false, error: "Accept or reject the latest plan before it is replaced." };

  if (input.decision === "approved") {
    await auth.supabase
      .from(STARTUP_PROJECTS_TABLE)
      .update({ current_stage: "content" })
      .eq("id", input.projectId)
      .eq("user_id", auth.user.id);
  }

  revalidatePath("/dashboard/startup");
  return { ok: true, strategy: toView(data) };
}
