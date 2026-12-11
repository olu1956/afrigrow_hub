"use server";

import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/auth/require-member";
import { STARTUP_PROJECTS_TABLE } from "@/lib/database/startup-projects";
import {
  STARTUP_STAGE_OUTPUTS_SETUP_HINT,
  STARTUP_STAGE_OUTPUTS_TABLE,
  isMissingStartupStageTable,
} from "@/lib/database/startup-stages";
import { isStartupProjectId, sanitizeStartupContext } from "@/lib/startup/context";
import {
  PACK_AGENT,
  PACK_VERSION,
  acceptedStepCount,
  buildRevenuePack,
  isRevenuePack,
  type RevenuePack,
  type StageSnapshot,
} from "@/lib/startup/revenue-pack";

export type PackView = {
  id: string;
  status: "ready" | "approved" | "rejected" | "superseded";
  pack: RevenuePack | null;
  warnings: string[];
  createdAt: string;
};

export type PackResult = {
  ok: boolean;
  error?: string;
  pack?: PackView | null;
};

const EMPTY_STAGE: StageSnapshot = { status: "missing", output: null };

function tableError(message: string): string {
  return isMissingStartupStageTable(message) ? STARTUP_STAGE_OUTPUTS_SETUP_HINT : message;
}

function toView(row: {
  id: string;
  status: string;
  output: unknown;
  warnings: string[] | null;
  created_at: string;
} | null): PackView | null {
  if (!row) return null;
  return {
    id: row.id,
    status: row.status as PackView["status"],
    pack: isRevenuePack(row.output) ? row.output : null,
    warnings: row.warnings ?? [],
    createdAt: row.created_at,
  };
}

export async function getPackAction(projectId: string): Promise<PackResult> {
  const auth = await requireMember();
  if (!auth.ok) return auth;
  if (!isStartupProjectId(projectId)) return { ok: false, error: "That startup project could not be found." };

  const { data, error } = await auth.supabase
    .from(STARTUP_STAGE_OUTPUTS_TABLE)
    .select("id, status, output, warnings, created_at")
    .eq("user_id", auth.user.id)
    .eq("project_id", projectId)
    .eq("stage", "pack")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return { ok: false, error: tableError(error.message) };
  return { ok: true, pack: toView(data) };
}

export async function gatherPackAction(projectId: string): Promise<PackResult> {
  const auth = await requireMember();
  if (!auth.ok) return auth;
  if (!isStartupProjectId(projectId)) return { ok: false, error: "That startup project could not be found." };

  const project = await auth.supabase
    .from(STARTUP_PROJECTS_TABLE)
    .select("name, context")
    .eq("id", projectId)
    .eq("user_id", auth.user.id)
    .maybeSingle();
  if (project.error) return { ok: false, error: project.error.message };
  if (!project.data) return { ok: false, error: "That startup project could not be found." };

  const stages = await auth.supabase
    .from(STARTUP_STAGE_OUTPUTS_TABLE)
    .select("stage, status, output, created_at")
    .eq("user_id", auth.user.id)
    .eq("project_id", projectId)
    .in("stage", ["research", "content", "offer", "conversion"])
    .order("created_at", { ascending: false });
  if (stages.error) return { ok: false, error: tableError(stages.error.message) };

  const latest = new Map<string, StageSnapshot>();
  for (const row of stages.data ?? []) {
    if (latest.has(row.stage)) continue;
    latest.set(row.stage, { status: row.status, output: row.output });
  }

  const pack = buildRevenuePack({
    projectName: typeof project.data.name === "string" ? project.data.name : "",
    context: sanitizeStartupContext(project.data.context),
    research: latest.get("research") ?? EMPTY_STAGE,
    content: latest.get("content") ?? EMPTY_STAGE,
    offer: latest.get("offer") ?? EMPTY_STAGE,
    conversion: latest.get("conversion") ?? EMPTY_STAGE,
  });
  if (acceptedStepCount(pack) === 0) {
    return { ok: false, error: "Accept at least one step. The record copies only steps you have accepted." };
  }

  const saved = await auth.supabase
    .from(STARTUP_STAGE_OUTPUTS_TABLE)
    .insert({
      project_id: projectId,
      user_id: auth.user.id,
      stage: "pack",
      agent_name: PACK_AGENT,
      agent_version: PACK_VERSION,
      status: "ready",
      output: pack,
      warnings: pack.limits,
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
    .eq("stage", "pack")
    .in("status", ["ready", "approved", "rejected"])
    .neq("id", saved.data.id);

  revalidatePath("/dashboard/startup");
  return { ok: true, pack: toView(saved.data) };
}

export async function decidePackAction(input: {
  projectId: string;
  outputId: string;
  decision: "approved" | "rejected";
}): Promise<PackResult> {
  const auth = await requireMember();
  if (!auth.ok) return auth;
  if (!isStartupProjectId(input.projectId) || !isStartupProjectId(input.outputId)) {
    return { ok: false, error: "That record could not be found." };
  }

  const { data, error } = await auth.supabase
    .from(STARTUP_STAGE_OUTPUTS_TABLE)
    .update({ status: input.decision })
    .eq("id", input.outputId)
    .eq("project_id", input.projectId)
    .eq("user_id", auth.user.id)
    .eq("stage", "pack")
    .eq("status", "ready")
    .select("id, status, output, warnings, created_at")
    .maybeSingle();
  if (error) return { ok: false, error: tableError(error.message) };
  if (!data) return { ok: false, error: "Accept or reject the latest record before it is replaced." };

  if (input.decision === "approved") {
    await auth.supabase
      .from(STARTUP_PROJECTS_TABLE)
      .update({ current_stage: "pack" })
      .eq("id", input.projectId)
      .eq("user_id", auth.user.id);
  }

  revalidatePath("/dashboard/startup");
  return { ok: true, pack: toView(data) };
}
