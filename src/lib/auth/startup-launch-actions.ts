"use server";

import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/auth/require-member";
import { STARTUP_PROJECTS_TABLE } from "@/lib/database/startup-projects";
import { createClient } from "@/lib/supabase/server";
import {
  STARTUP_STAGE_OUTPUTS_SETUP_HINT,
  STARTUP_STAGE_OUTPUTS_TABLE,
  isMissingStartupStageTable,
} from "@/lib/database/startup-stages";
import { isContentPack } from "@/lib/startup/content-strategy";
import { isStartupProjectId, sanitizeStartupContext } from "@/lib/startup/context";
import { isConversionSystem } from "@/lib/startup/conversion-system";
import {
  LAUNCH_AGENT,
  LAUNCH_VERSION,
  buildLaunchPlan,
  parseLaunchPlan,
  type LaunchPlan,
} from "@/lib/startup/launch-plan";
import { isOfferBlueprint } from "@/lib/startup/offer-blueprint";
import { isRevenuePack, type RevenuePack } from "@/lib/startup/revenue-pack";

export type LaunchView = {
  id: string;
  status: "ready" | "approved" | "rejected" | "superseded";
  plan: LaunchPlan | null;
  warnings: string[];
  createdAt: string;
};

export type LaunchResult = {
  ok: boolean;
  error?: string;
  launch?: LaunchView | null;
  record?: RevenuePack | null;
};

type MemberClient = Awaited<ReturnType<typeof createClient>>;
type StageRow = { stage: string; status: string; output: unknown };

function tableError(message: string): string {
  return isMissingStartupStageTable(message) ? STARTUP_STAGE_OUTPUTS_SETUP_HINT : message;
}

function toView(row: {
  id: string;
  status: string;
  output: unknown;
  warnings: string[] | null;
  created_at: string;
} | null): LaunchView | null {
  if (!row) return null;
  return {
    id: row.id,
    status: row.status as LaunchView["status"],
    plan: parseLaunchPlan(row.output),
    warnings: row.warnings ?? [],
    createdAt: row.created_at,
  };
}

function approvedOutput<T>(row: StageRow | undefined, guard: (value: unknown) => value is T): T | null {
  if (!row || row.status !== "approved" || !guard(row.output)) return null;
  return row.output;
}

async function latestPack(
  supabase: MemberClient,
  userId: string,
  projectId: string,
): Promise<{ error?: string; record: RevenuePack | null }> {
  const { data, error } = await supabase
    .from(STARTUP_STAGE_OUTPUTS_TABLE)
    .select("status, output")
    .eq("user_id", userId)
    .eq("project_id", projectId)
    .eq("stage", "pack")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return { error: tableError(error.message), record: null };
  if (!data || data.status !== "approved" || !isRevenuePack(data.output)) return { record: null };
  return { record: data.output };
}

export async function getLaunchAction(projectId: string): Promise<LaunchResult> {
  const auth = await requireMember();
  if (!auth.ok) return auth;
  if (!isStartupProjectId(projectId)) return { ok: false, error: "That startup project could not be found." };

  const { data, error } = await auth.supabase
    .from(STARTUP_STAGE_OUTPUTS_TABLE)
    .select("id, status, output, warnings, created_at")
    .eq("user_id", auth.user.id)
    .eq("project_id", projectId)
    .eq("stage", "launch")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return { ok: false, error: tableError(error.message) };

  const pack = await latestPack(auth.supabase, auth.user.id, projectId);
  if (pack.error) return { ok: false, error: pack.error };
  return { ok: true, launch: toView(data), record: pack.record };
}

export async function buildLaunchAction(projectId: string): Promise<LaunchResult> {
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
    .in("stage", ["pack", "content", "offer", "conversion"])
    .order("created_at", { ascending: false });
  if (stages.error) return { ok: false, error: tableError(stages.error.message) };

  const latest = new Map<string, StageRow>();
  for (const row of stages.data ?? []) {
    if (latest.has(row.stage)) continue;
    latest.set(row.stage, row);
  }

  const record = approvedOutput(latest.get("pack"), isRevenuePack);
  if (!record) {
    return { ok: false, error: "Accept the revenue record before building the launch checklist." };
  }

  const content = approvedOutput(latest.get("content"), isContentPack);
  const offer = approvedOutput(latest.get("offer"), isOfferBlueprint);
  const conversion = approvedOutput(latest.get("conversion"), isConversionSystem);
  const plan = buildLaunchPlan({
    projectName: typeof project.data.name === "string" ? project.data.name : "",
    context: sanitizeStartupContext(project.data.context),
    content,
    offer,
    conversion,
  });
  const warnings = [...plan.limits];
  if (!content) warnings.push("The content plan is not accepted, so there is no message to copy.");
  if (!offer) warnings.push("The offer is not accepted, so there is no offer to use.");
  if (!conversion) warnings.push("The sales system is not accepted, so there is no follow-up path.");

  const saved = await auth.supabase
    .from(STARTUP_STAGE_OUTPUTS_TABLE)
    .insert({
      project_id: projectId,
      user_id: auth.user.id,
      stage: "launch",
      agent_name: LAUNCH_AGENT,
      agent_version: LAUNCH_VERSION,
      status: "ready",
      output: plan,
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
    .eq("stage", "launch")
    .in("status", ["ready", "approved", "rejected"])
    .neq("id", saved.data.id);

  revalidatePath("/dashboard/startup");
  return { ok: true, launch: toView(saved.data), record };
}

export async function decideLaunchAction(input: {
  projectId: string;
  outputId: string;
  decision: "approved" | "rejected";
}): Promise<LaunchResult> {
  const auth = await requireMember();
  if (!auth.ok) return auth;
  if (!isStartupProjectId(input.projectId) || !isStartupProjectId(input.outputId)) {
    return { ok: false, error: "That checklist could not be found." };
  }

  const { data, error } = await auth.supabase
    .from(STARTUP_STAGE_OUTPUTS_TABLE)
    .update({ status: input.decision })
    .eq("id", input.outputId)
    .eq("project_id", input.projectId)
    .eq("user_id", auth.user.id)
    .eq("stage", "launch")
    .eq("status", "ready")
    .select("id, status, output, warnings, created_at")
    .maybeSingle();
  if (error) return { ok: false, error: tableError(error.message) };
  if (!data) return { ok: false, error: "Accept or reject the latest checklist before it is replaced." };

  if (input.decision === "approved") {
    await auth.supabase
      .from(STARTUP_PROJECTS_TABLE)
      .update({ current_stage: "launch" })
      .eq("id", input.projectId)
      .eq("user_id", auth.user.id);
  }

  const pack = await latestPack(auth.supabase, auth.user.id, input.projectId);
  if (pack.error) return { ok: false, error: pack.error };
  revalidatePath("/dashboard/startup");
  return { ok: true, launch: toView(data), record: pack.record };
}
