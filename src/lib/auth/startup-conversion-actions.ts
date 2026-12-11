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
  CONVERSION_AGENT,
  CONVERSION_VERSION,
  buildConversionSystem,
  isConversionSystem,
  parseConversionSystem,
  type ConversionSystem,
} from "@/lib/startup/conversion-system";
import { isOfferBlueprint } from "@/lib/startup/offer-blueprint";
import { isStartupProjectId, sanitizeStartupContext } from "@/lib/startup/context";

export type ConversionView = {
  id: string;
  status: "ready" | "approved" | "rejected" | "superseded";
  system: ConversionSystem | null;
  warnings: string[];
  createdAt: string;
};

export type ConversionResult = {
  ok: boolean;
  error?: string;
  conversion?: ConversionView | null;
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
} | null): ConversionView | null {
  if (!row) return null;
  return {
    id: row.id,
    status: row.status as ConversionView["status"],
    system: isConversionSystem(row.output) ? row.output : null,
    warnings: row.warnings ?? [],
    createdAt: row.created_at,
  };
}

export async function getConversionAction(projectId: string): Promise<ConversionResult> {
  const auth = await requireMember();
  if (!auth.ok) return auth;
  if (!isStartupProjectId(projectId)) return { ok: false, error: "That startup project could not be found." };

  const { data, error } = await auth.supabase
    .from(STARTUP_STAGE_OUTPUTS_TABLE)
    .select("id, status, output, warnings, created_at")
    .eq("user_id", auth.user.id)
    .eq("project_id", projectId)
    .eq("stage", "conversion")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return { ok: false, error: tableError(error.message) };
  return { ok: true, conversion: toView(data) };
}

export async function buildConversionAction(projectId: string): Promise<ConversionResult> {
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

  const offer = await auth.supabase
    .from(STARTUP_STAGE_OUTPUTS_TABLE)
    .select("status, output")
    .eq("user_id", auth.user.id)
    .eq("project_id", projectId)
    .eq("stage", "offer")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (offer.error) return { ok: false, error: tableError(offer.error.message) };
  if (!offer.data || !isOfferBlueprint(offer.data.output)) {
    return { ok: false, error: "Build the offer before the sales system." };
  }
  if (offer.data.status !== "approved") {
    return { ok: false, error: "Accept the offer before building the sales system." };
  }

  const system = buildConversionSystem({
    context: sanitizeStartupContext(project.data.context),
    offer: offer.data.output,
  });
  const saved = await auth.supabase
    .from(STARTUP_STAGE_OUTPUTS_TABLE)
    .insert({
      project_id: projectId,
      user_id: auth.user.id,
      stage: "conversion",
      agent_name: CONVERSION_AGENT,
      agent_version: CONVERSION_VERSION,
      status: "ready",
      output: system,
      warnings: [
        "Assembled from the accepted offer. No page, checkout, or automatic message was created.",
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
    .eq("stage", "conversion")
    .in("status", ["ready", "approved", "rejected"])
    .neq("id", saved.data.id);

  revalidatePath("/dashboard/startup");
  return { ok: true, conversion: toView(saved.data) };
}

export async function saveConversionAction(input: {
  projectId: string;
  outputId: string;
  system: unknown;
}): Promise<ConversionResult> {
  const auth = await requireMember();
  if (!auth.ok) return auth;
  if (!isStartupProjectId(input.projectId) || !isStartupProjectId(input.outputId)) {
    return { ok: false, error: "That sales system could not be found." };
  }
  const system = parseConversionSystem(input.system);
  if (!system) return { ok: false, error: "Keep the sales steps, the payment note, and the call to action." };

  const { data, error } = await auth.supabase
    .from(STARTUP_STAGE_OUTPUTS_TABLE)
    .update({ output: system })
    .eq("id", input.outputId)
    .eq("project_id", input.projectId)
    .eq("user_id", auth.user.id)
    .eq("stage", "conversion")
    .eq("status", "ready")
    .select("id, status, output, warnings, created_at")
    .maybeSingle();
  if (error) return { ok: false, error: tableError(error.message) };
  if (!data) return { ok: false, error: "Accepted sales systems stay as they are. Build it again to make a new version." };
  revalidatePath("/dashboard/startup");
  return { ok: true, conversion: toView(data) };
}

export async function decideConversionAction(input: {
  projectId: string;
  outputId: string;
  decision: "approved" | "rejected";
}): Promise<ConversionResult> {
  const auth = await requireMember();
  if (!auth.ok) return auth;
  if (!isStartupProjectId(input.projectId) || !isStartupProjectId(input.outputId)) {
    return { ok: false, error: "That sales system could not be found." };
  }

  const { data, error } = await auth.supabase
    .from(STARTUP_STAGE_OUTPUTS_TABLE)
    .update({ status: input.decision })
    .eq("id", input.outputId)
    .eq("project_id", input.projectId)
    .eq("user_id", auth.user.id)
    .eq("stage", "conversion")
    .eq("status", "ready")
    .select("id, status, output, warnings, created_at")
    .maybeSingle();
  if (error) return { ok: false, error: tableError(error.message) };
  if (!data) return { ok: false, error: "Accept or reject the latest sales system before it is replaced." };

  if (input.decision === "approved") {
    await auth.supabase
      .from(STARTUP_PROJECTS_TABLE)
      .update({ current_stage: "conversion" })
      .eq("id", input.projectId)
      .eq("user_id", auth.user.id);
  }

  revalidatePath("/dashboard/startup");
  return { ok: true, conversion: toView(data) };
}
