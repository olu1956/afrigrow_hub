"use server";

import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/auth/require-member";
import {
  JOURNEY_SETUP_HINT,
  STARTUP_DRAFTS_TABLE,
  isMissingEngagementTable,
} from "@/lib/database/engagement";
import {
  STARTUP_ANSWER_LIMIT,
  STARTUP_STEPS,
  buildStartupDraftSummary,
  filledStartupSteps,
  isStartupStepKey,
  parseStartupExtras,
  sanitizeStartupAnswers,
  sanitizeStartupExtras,
  type StartupAnswers,
  type StartupExtra,
} from "@/lib/journey/startup-steps";

export type StartupDraftView = {
  title: string;
  currentStep: number;
  answers: StartupAnswers;
  extras: StartupExtra[];
  stepsFilled: number;
  summary: string;
  updatedAt: string | null;
};

export type StartupDraftResult = {
  ok: boolean;
  error?: string;
  draft?: StartupDraftView;
};

function toView(row: {
  title?: string | null;
  current_step?: number | null;
  answers?: unknown;
  updated_at?: string | null;
} | null): StartupDraftView {
  const answers = sanitizeStartupAnswers(row?.answers);
  const extras = sanitizeStartupExtras(row?.answers);
  const title = row?.title?.trim() ?? "";
  const currentStep =
    typeof row?.current_step === "number"
      ? Math.min(Math.max(row.current_step, 0), STARTUP_STEPS.length - 1)
      : 0;

  return {
    title,
    currentStep,
    answers,
    extras,
    stepsFilled: filledStartupSteps(answers),
    summary: buildStartupDraftSummary({ title, answers, extras }),
    updatedAt: row?.updated_at ?? null,
  };
}

export async function getStartupDraftAction(): Promise<StartupDraftResult> {
  const auth = await requireMember();
  if (!auth.ok) return auth;

  const { data, error } = await auth.supabase
    .from(STARTUP_DRAFTS_TABLE)
    .select("title, current_step, answers, updated_at")
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      error: isMissingEngagementTable(error.message) ? JOURNEY_SETUP_HINT : error.message,
    };
  }

  return { ok: true, draft: toView(data) };
}

export async function saveStartupDraftAction(input: {
  title: string;
  stepKey: string;
  value: string;
  currentStep: number;
  extras?: unknown;
}): Promise<StartupDraftResult> {
  const auth = await requireMember();
  if (!auth.ok) return auth;

  if (!isStartupStepKey(input.stepKey)) {
    return { ok: false, error: "Unknown wizard step." };
  }

  const title = input.title.trim().slice(0, 120);
  const value = input.value.trim();
  if (value.length > STARTUP_ANSWER_LIMIT) {
    return { ok: false, error: `Keep this answer under ${STARTUP_ANSWER_LIMIT} characters.` };
  }

  const currentStep = Number.isInteger(input.currentStep)
    ? Math.min(Math.max(input.currentStep, 0), STARTUP_STEPS.length - 1)
    : 0;

  const existing = await auth.supabase
    .from(STARTUP_DRAFTS_TABLE)
    .select("answers")
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (existing.error) {
    return {
      ok: false,
      error: isMissingEngagementTable(existing.error.message)
        ? JOURNEY_SETUP_HINT
        : existing.error.message,
    };
  }

  const answers = sanitizeStartupAnswers(existing.data?.answers);
  if (value) answers[input.stepKey] = value;
  else delete answers[input.stepKey];

  const parsedExtras =
    input.extras === undefined
      ? { ok: true as const, extras: sanitizeStartupExtras(existing.data?.answers) }
      : parseStartupExtras(input.extras);
  if (!parsedExtras.ok) return parsedExtras;

  const { data, error } = await auth.supabase
    .from(STARTUP_DRAFTS_TABLE)
    .upsert(
      {
        user_id: auth.user.id,
        title,
        current_step: currentStep,
        answers: { ...answers, extras: parsedExtras.extras },
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    )
    .select("title, current_step, answers, updated_at")
    .single();

  if (error) {
    return {
      ok: false,
      error: isMissingEngagementTable(error.message) ? JOURNEY_SETUP_HINT : error.message,
    };
  }

  revalidatePath("/dashboard/startup");
  revalidatePath("/dashboard/journey");
  return { ok: true, draft: toView(data) };
}
