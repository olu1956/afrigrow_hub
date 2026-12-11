"use server";

import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/auth/require-member";
import { BUSINESSES_TABLE } from "@/lib/database/businesses";
import {
  STARTUP_PROJECTS_SETUP_HINT,
  STARTUP_PROJECTS_TABLE,
  isMissingStartupProjectsTable,
} from "@/lib/database/startup-projects";
import { isKnownBusinessCountry, normalizeCountrySelectValue } from "@/lib/countries";
import { profileCategories } from "@/lib/profile-data";
import {
  STARTUP_PROJECT_LIMIT,
  STARTUP_PROJECT_NAME_LIMIT,
  contextHasIdea,
  emptyStartupContext,
  isStartupProjectId,
  isStartupProjectStatus,
  isStartupStageKey,
  resolveProjectStatus,
  sanitizeStartupContext,
  startupProfileProgress,
  statusLabel,
  suggestedCurrencyCode,
  validateStartupContext,
  type StartupContext,
  type StartupProjectStatus,
  type StartupStageKey,
} from "@/lib/startup/context";

export type StartupProjectView = {
  id: string;
  name: string;
  status: StartupProjectStatus;
  statusText: string;
  currentStage: StartupStageKey;
  context: StartupContext;
  progressFilled: number;
  progressTotal: number;
  hasIdea: boolean;
  updatedAt: string;
  createdAt: string;
};

export type StartupProjectResult = {
  ok: boolean;
  error?: string;
  project?: StartupProjectView;
  projects?: StartupProjectView[];
  prefilledFromProfile?: boolean;
};

type ProjectRow = {
  id: string;
  name: string;
  status: string;
  current_stage: string;
  context: unknown;
  updated_at: string;
  created_at: string;
};

const INDUSTRY_VALUES = new Set(profileCategories.map((item) => item.value));

function tableError(message: string): string {
  return isMissingStartupProjectsTable(message) ? STARTUP_PROJECTS_SETUP_HINT : message;
}

function toView(row: ProjectRow): StartupProjectView {
  const context = sanitizeStartupContext(row.context);
  const progress = startupProfileProgress(context);
  const status = isStartupProjectStatus(row.status) ? row.status : "draft";
  const currentStage = isStartupStageKey(row.current_stage) ? row.current_stage : "intake";

  return {
    id: row.id,
    name: row.name,
    status,
    statusText: statusLabel(status),
    currentStage,
    context,
    progressFilled: progress.filled,
    progressTotal: progress.total,
    hasIdea: contextHasIdea(context),
    updatedAt: row.updated_at,
    createdAt: row.created_at,
  };
}

function revalidateStartup() {
  revalidatePath("/dashboard/startup");
  revalidatePath("/dashboard/journey");
}

export async function listStartupProjectsAction(): Promise<StartupProjectResult> {
  const auth = await requireMember();
  if (!auth.ok) return auth;

  const { data, error } = await auth.supabase
    .from(STARTUP_PROJECTS_TABLE)
    .select("id, name, status, current_stage, context, updated_at, created_at")
    .eq("user_id", auth.user.id)
    .order("updated_at", { ascending: false });

  if (error) return { ok: false, error: tableError(error.message) };

  return { ok: true, projects: ((data ?? []) as ProjectRow[]).map(toView) };
}

export async function createStartupProjectAction(input: {
  name: string;
  businessIdea?: string;
}): Promise<StartupProjectResult> {
  const auth = await requireMember();
  if (!auth.ok) return auth;

  const name = input.name.trim();
  if (!name) return { ok: false, error: "Give this startup project a name." };
  if (name.length > STARTUP_PROJECT_NAME_LIMIT) {
    return { ok: false, error: `Keep the project name under ${STARTUP_PROJECT_NAME_LIMIT} characters.` };
  }

  const idea = (input.businessIdea ?? "").trim();
  if (idea.length > 2000) {
    return { ok: false, error: "Keep the business idea under 2000 characters." };
  }

  const existing = await auth.supabase
    .from(STARTUP_PROJECTS_TABLE)
    .select("id", { count: "exact", head: true })
    .eq("user_id", auth.user.id);

  if (existing.error) return { ok: false, error: tableError(existing.error.message) };
  if ((existing.count ?? 0) >= STARTUP_PROJECT_LIMIT) {
    return {
      ok: false,
      error: `You can keep up to ${STARTUP_PROJECT_LIMIT} startup projects, including archived ones. Delete one to add another.`,
    };
  }

  const profile = await auth.supabase
    .from(BUSINESSES_TABLE)
    .select("business_name, industry, country, city")
    .eq("user_id", auth.user.id)
    .limit(1)
    .maybeSingle();

  const context = emptyStartupContext();
  let prefilledFromProfile = false;
  const business = profile.data;

  if (business?.business_name?.trim()) {
    context.businessName = business.business_name.trim().slice(0, 160);
    prefilledFromProfile = true;
  }
  if (business?.country) {
    const country = normalizeCountrySelectValue(business.country);
    if (isKnownBusinessCountry(country)) {
      context.operatingCountry = country;
      context.currency = suggestedCurrencyCode(country);
      prefilledFromProfile = true;
    }
  }
  if (business?.city?.trim()) {
    context.cityRegion = business.city.trim().slice(0, 120);
    prefilledFromProfile = true;
  }
  if (business?.industry && INDUSTRY_VALUES.has(business.industry)) {
    context.industry = business.industry;
    prefilledFromProfile = true;
  }
  if (idea) context.businessIdea = idea;

  const status = resolveProjectStatus("draft", context);

  const { data, error } = await auth.supabase
    .from(STARTUP_PROJECTS_TABLE)
    .insert({
      user_id: auth.user.id,
      name,
      status,
      current_stage: "intake",
      context,
    })
    .select("id, name, status, current_stage, context, updated_at, created_at")
    .single();

  if (error) {
    if (/limit reached/i.test(error.message)) {
      return {
        ok: false,
        error: `You can keep up to ${STARTUP_PROJECT_LIMIT} startup projects. Delete one to add another.`,
      };
    }
    return { ok: false, error: tableError(error.message) };
  }

  revalidateStartup();
  return { ok: true, project: toView(data as ProjectRow), prefilledFromProfile };
}

export async function saveStartupProjectAction(input: {
  id: string;
  name: string;
  status: string;
  context: unknown;
}): Promise<StartupProjectResult> {
  const auth = await requireMember();
  if (!auth.ok) return auth;

  if (!isStartupProjectId(input.id)) return { ok: false, error: "That startup project could not be found." };

  const name = input.name.trim();
  if (!name) return { ok: false, error: "Give this startup project a name." };
  if (name.length > STARTUP_PROJECT_NAME_LIMIT) {
    return { ok: false, error: `Keep the project name under ${STARTUP_PROJECT_NAME_LIMIT} characters.` };
  }
  if (!isStartupProjectStatus(input.status)) {
    return { ok: false, error: "Choose a project status from the list." };
  }

  const parsed = validateStartupContext(input.context);
  if (!parsed.ok) return parsed;

  const status = resolveProjectStatus(input.status, parsed.context);

  const { data, error } = await auth.supabase
    .from(STARTUP_PROJECTS_TABLE)
    .update({
      name,
      status,
      context: parsed.context,
    })
    .eq("id", input.id)
    .eq("user_id", auth.user.id)
    .select("id, name, status, current_stage, context, updated_at, created_at")
    .maybeSingle();

  if (error) return { ok: false, error: tableError(error.message) };
  if (!data) return { ok: false, error: "That startup project could not be found." };

  revalidateStartup();
  return { ok: true, project: toView(data as ProjectRow) };
}

export async function deleteStartupProjectAction(id: string): Promise<StartupProjectResult> {
  const auth = await requireMember();
  if (!auth.ok) return auth;

  if (!isStartupProjectId(id)) return { ok: false, error: "That startup project could not be found." };

  const { error } = await auth.supabase
    .from(STARTUP_PROJECTS_TABLE)
    .delete()
    .eq("id", id)
    .eq("user_id", auth.user.id);

  if (error) return { ok: false, error: tableError(error.message) };

  revalidateStartup();
  return { ok: true };
}
