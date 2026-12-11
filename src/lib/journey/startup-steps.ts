export const STARTUP_STEPS = [
  {
    key: "problem",
    title: "Idea and customer problem",
    prompt: "What problem does a customer pay you to solve, and who feels it?",
  },
  {
    key: "customer",
    title: "Target customer",
    prompt: "Who is the customer, and where do they find businesses like yours today?",
  },
  {
    key: "offer",
    title: "Product and delivery",
    prompt: "What do you sell, and how does it reach the customer?",
  },
  {
    key: "pricing",
    title: "Pricing assumptions",
    prompt:
      "What do you plan to charge, and what are you assuming about costs? Write these as assumptions, not forecasts.",
  },
  {
    key: "next",
    title: "Risks and next actions",
    prompt: "What could go wrong, and what are the next three actions you can take?",
  },
] as const;

export type StartupStepKey = (typeof STARTUP_STEPS)[number]["key"];

export const STARTUP_ANSWER_LIMIT = 2000;
export const STARTUP_EXTRA_LIMIT = 8;
export const STARTUP_HEADING_LIMIT = 80;

export type StartupAnswers = Partial<Record<StartupStepKey, string>>;

export type StartupExtra = {
  id: string;
  heading: string;
  body: string;
};

const EXTRA_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isStartupStepKey(value: string): value is StartupStepKey {
  return STARTUP_STEPS.some((step) => step.key === value);
}

export function filledStartupSteps(answers: StartupAnswers): number {
  return STARTUP_STEPS.filter((step) => (answers[step.key] ?? "").trim().length > 0).length;
}

export function sanitizeStartupAnswers(value: unknown): StartupAnswers {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};

  const source = value as Record<string, unknown>;
  const answers: StartupAnswers = {};

  for (const step of STARTUP_STEPS) {
    const raw = source[step.key];
    if (typeof raw !== "string") continue;
    const trimmed = raw.trim().slice(0, STARTUP_ANSWER_LIMIT);
    if (trimmed) answers[step.key] = trimmed;
  }

  return answers;
}

export function sanitizeStartupExtras(value: unknown): StartupExtra[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  const extras = (value as Record<string, unknown>).extras;
  if (!Array.isArray(extras)) return [];

  const cleaned: StartupExtra[] = [];
  const seen = new Set<string>();

  for (const item of extras) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const id = typeof row.id === "string" ? row.id.trim() : "";
    const heading = typeof row.heading === "string" ? row.heading.trim().slice(0, STARTUP_HEADING_LIMIT) : "";
    const body = typeof row.body === "string" ? row.body.trim().slice(0, STARTUP_ANSWER_LIMIT) : "";
    if (!EXTRA_ID.test(id) || !heading || !body || seen.has(id)) continue;
    seen.add(id);
    cleaned.push({ id, heading, body });
    if (cleaned.length >= STARTUP_EXTRA_LIMIT) break;
  }

  return cleaned;
}

export function parseStartupExtras(
  value: unknown,
): { ok: true; extras: StartupExtra[] } | { ok: false; error: string } {
  if (!Array.isArray(value)) return { ok: false, error: "Additional sections could not be read." };
  if (value.length > STARTUP_EXTRA_LIMIT) {
    return { ok: false, error: `Add up to ${STARTUP_EXTRA_LIMIT} of your own sections.` };
  }

  const extras: StartupExtra[] = [];
  const seen = new Set<string>();

  for (const item of value) {
    if (!item || typeof item !== "object") {
      return { ok: false, error: "One of your sections is incomplete." };
    }
    const row = item as Record<string, unknown>;
    const id = typeof row.id === "string" ? row.id.trim() : "";
    const heading = typeof row.heading === "string" ? row.heading.trim() : "";
    const body = typeof row.body === "string" ? row.body.trim() : "";
    if (!EXTRA_ID.test(id)) return { ok: false, error: "One of your sections could not be saved." };
    if (!heading) return { ok: false, error: "Give each extra section a heading." };
    if (!body) return { ok: false, error: "Write something under each extra heading, or remove it." };
    if (heading.length > STARTUP_HEADING_LIMIT) {
      return { ok: false, error: `Keep each heading under ${STARTUP_HEADING_LIMIT} characters.` };
    }
    if (body.length > STARTUP_ANSWER_LIMIT) {
      return { ok: false, error: `Keep each section under ${STARTUP_ANSWER_LIMIT} characters.` };
    }
    if (seen.has(id)) return { ok: false, error: "Two sections have the same identity." };
    seen.add(id);
    extras.push({ id, heading, body });
  }

  return { ok: true, extras };
}

export function buildStartupDraftSummary(input: {
  title: string;
  answers: StartupAnswers;
  extras?: StartupExtra[];
}): string {
  const title = input.title.trim() || "Untitled startup draft";
  const sections = STARTUP_STEPS.map((step) => {
    const answer = input.answers[step.key]?.trim();
    return `${step.title}\n${answer || "Not answered yet."}`;
  });
  const extras = (input.extras ?? []).map((extra) => `${extra.heading}\n${extra.body}`);

  return [
    title,
    "",
    "Draft summary assembled from your answers.",
    "These are your assumptions. This is not a verified forecast, legal advice, or a guaranteed outcome.",
    "",
    ...sections,
    ...(extras.length > 0 ? ["", "Added by you", ...extras] : []),
  ].join("\n");
}
