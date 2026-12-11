"use server";

import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/auth/require-member";
import {
  STARTUP_STAGE_OUTPUTS_SETUP_HINT,
  STARTUP_STAGE_OUTPUTS_TABLE,
  isMissingStartupStageTable,
} from "@/lib/database/startup-stages";
import { STARTUP_PROJECTS_TABLE } from "@/lib/database/startup-projects";
import { isContentPack } from "@/lib/startup/content-strategy";
import {
  OFFER_AGENT,
  OFFER_VERSION,
  buildOfferBlueprint,
  isOfferBlueprint,
  parseOfferBlueprint,
  type OfferBlueprint,
} from "@/lib/startup/offer-blueprint";
import { isStartupProjectId, sanitizeStartupContext } from "@/lib/startup/context";

export type OfferView = {
  id: string;
  status: "ready" | "approved" | "rejected" | "superseded";
  blueprint: OfferBlueprint | null;
  warnings: string[];
  createdAt: string;
};

export type OfferResult = {
  ok: boolean;
  error?: string;
  offer?: OfferView | null;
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
} | null): OfferView | null {
  if (!row) return null;
  return {
    id: row.id,
    status: row.status as OfferView["status"],
    blueprint: isOfferBlueprint(row.output) ? row.output : null,
    warnings: row.warnings ?? [],
    createdAt: row.created_at,
  };
}

async function latest(
  supabase: Awaited<ReturnType<typeof requireMember>> extends infer T
    ? T extends { ok: true; supabase: infer S }
      ? S
      : never
    : never,
  userId: string,
  projectId: string,
  stage: "content" | "offer",
) {
  return supabase
    .from(STARTUP_STAGE_OUTPUTS_TABLE)
    .select("id, status, output, warnings, created_at")
    .eq("user_id", userId)
    .eq("project_id", projectId)
    .eq("stage", stage)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
}

export async function getOfferAction(projectId: string): Promise<OfferResult> {
  const auth = await requireMember();
  if (!auth.ok) return auth;
  if (!isStartupProjectId(projectId)) return { ok: false, error: "That startup project could not be found." };
  const { data, error } = await latest(auth.supabase, auth.user.id, projectId, "offer");
  if (error) return { ok: false, error: tableError(error.message) };
  return { ok: true, offer: toView(data) };
}

export async function buildOfferAction(projectId: string): Promise<OfferResult> {
  const auth = await requireMember();
  if (!auth.ok) return auth;
  if (!isStartupProjectId(projectId)) return { ok: false, error: "That startup project could not be found." };

  const project = await auth.supabase
    .from(STARTUP_PROJECTS_TABLE)
    .select("context")
    .eq("id", projectId)
    .eq("user_id", auth.user.id)
    .maybeSingle();
  if (project.error) return { ok: false, error: project.error.message };
  if (!project.data) return { ok: false, error: "That startup project could not be found." };

  const content = await latest(auth.supabase, auth.user.id, projectId, "content");
  if (content.error) return { ok: false, error: tableError(content.error.message) };
  if (!content.data || !isContentPack(content.data.output)) {
    return { ok: false, error: "Build the content plan before the offer." };
  }
  if (content.data.status !== "approved") {
    return { ok: false, error: "Accept the content plan before building the offer." };
  }

  const blueprint = buildOfferBlueprint({
    context: sanitizeStartupContext(project.data.context),
    content: content.data.output,
  });
  const saved = await auth.supabase
    .from(STARTUP_STAGE_OUTPUTS_TABLE)
    .insert({
      project_id: projectId,
      user_id: auth.user.id,
      stage: "offer",
      agent_name: OFFER_AGENT,
      agent_version: OFFER_VERSION,
      status: "ready",
      output: blueprint,
      warnings: [
        "Assembled from your saved answers and the accepted content plan. No price was researched, and no checkout exists.",
      ],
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
    .eq("stage", "offer")
    .in("status", ["ready", "approved", "rejected"])
    .neq("id", saved.data.id);

  revalidatePath("/dashboard/startup");
  return { ok: true, offer: toView(saved.data) };
}

export async function saveOfferAction(input: {
  projectId: string;
  outputId: string;
  blueprint: unknown;
}): Promise<OfferResult> {
  const auth = await requireMember();
  if (!auth.ok) return auth;
  if (!isStartupProjectId(input.projectId) || !isStartupProjectId(input.outputId)) {
    return { ok: false, error: "That offer could not be found." };
  }
  const blueprint = parseOfferBlueprint(input.blueprint);
  if (!blueprint) return { ok: false, error: "Keep the offer name, customer, problem, and pricing note." };

  const { data, error } = await auth.supabase
    .from(STARTUP_STAGE_OUTPUTS_TABLE)
    .update({ output: blueprint })
    .eq("id", input.outputId)
    .eq("project_id", input.projectId)
    .eq("user_id", auth.user.id)
    .eq("stage", "offer")
    .eq("status", "ready")
    .select("id, status, output, warnings, created_at")
    .maybeSingle();
  if (error) return { ok: false, error: tableError(error.message) };
  if (!data) return { ok: false, error: "Accepted offers stay as they are. Build the offer again to make a new version." };
  revalidatePath("/dashboard/startup");
  return { ok: true, offer: toView(data) };
}

export async function decideOfferAction(input: {
  projectId: string;
  outputId: string;
  decision: "approved" | "rejected";
}): Promise<OfferResult> {
  const auth = await requireMember();
  if (!auth.ok) return auth;
  if (!isStartupProjectId(input.projectId) || !isStartupProjectId(input.outputId)) {
    return { ok: false, error: "That offer could not be found." };
  }

  const { data, error } = await auth.supabase
    .from(STARTUP_STAGE_OUTPUTS_TABLE)
    .update({ status: input.decision })
    .eq("id", input.outputId)
    .eq("project_id", input.projectId)
    .eq("user_id", auth.user.id)
    .eq("stage", "offer")
    .eq("status", "ready")
    .select("id, status, output, warnings, created_at")
    .maybeSingle();
  if (error) return { ok: false, error: tableError(error.message) };
  if (!data) return { ok: false, error: "Accept or reject the latest offer before it is replaced." };

  if (input.decision === "approved") {
    await auth.supabase
      .from(STARTUP_PROJECTS_TABLE)
      .update({ current_stage: "offer" })
      .eq("id", input.projectId)
      .eq("user_id", auth.user.id);
  }

  revalidatePath("/dashboard/startup");
  return { ok: true, offer: toView(data) };
}
