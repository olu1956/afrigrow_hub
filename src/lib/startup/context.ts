import { isKnownBusinessCountry, normalizeCountrySelectValue } from "@/lib/countries";
import { profileCategories } from "@/lib/profile-data";
import { currencyCodeForCountry, isStartupCurrency } from "@/lib/startup/currencies";

export const STARTUP_PROJECT_NAME_LIMIT = 120;
export const STARTUP_PROJECT_LIMIT = 12;

export const STARTUP_PROJECT_STATUSES = ["draft", "in_progress", "paused", "archived"] as const;
export type StartupProjectStatus = (typeof STARTUP_PROJECT_STATUSES)[number];

export const STARTUP_STAGES = [
  {
    key: "intake",
    title: "My startup profile",
    available: true,
    summary: "Record the idea, the market, and what you already have. Blank answers stay blank.",
  },
  {
    key: "research",
    title: "Validate my idea",
    available: true,
    summary:
      "Uses the saved answers. With a Tavily key it fetches up to two searches and stops at 1,000 free credits a month. A page is not proof of demand.",
  },
  {
    key: "content",
    title: "Attract my customers",
    available: true,
    summary: "Builds hooks, scripts, and a seven-day starter from the saved idea and the market check. It does not publish anything.",
  },
  {
    key: "offer",
    title: "Build my offer",
    available: true,
    summary: "Writes a first offer from the accepted content plan. It does not research a price or take payment.",
  },
  {
    key: "conversion",
    title: "Build my revenue system",
    available: true,
    summary: "Plans the path from a reply to a first payment. It does not create a page, checkout, or automatic messages.",
  },
  {
    key: "pack",
    title: "Revenue engine pack",
    available: true,
    summary: "Copies the accepted steps into one record. It does not add research or create a checkout.",
  },
  {
    key: "launch",
    title: "Launch support",
    available: true,
    summary:
      "Copies the accepted record into a checklist: customers, message, offer, and follow-up. It does not register a company or send anything.",
  },
] as const;

export type StartupStageKey = (typeof STARTUP_STAGES)[number]["key"];

export const BUSINESS_MODELS = [
  { value: "service", label: "Service" },
  { value: "product", label: "Product" },
  { value: "digital", label: "Digital product or service" },
  { value: "hybrid", label: "Product and service" },
  { value: "community", label: "Community enterprise" },
  { value: "freelance", label: "Freelance or self-employed" },
  { value: "not_sure", label: "Not sure yet" },
] as const;

export const BUSINESS_STAGES = [
  { value: "idea", label: "Idea only" },
  { value: "testing", label: "Testing with people" },
  { value: "registered", label: "Registered, not trading yet" },
  { value: "operating", label: "Already operating" },
] as const;

export const TEAM_SHAPES = [
  { value: "alone", label: "Starting alone" },
  { value: "team", label: "Starting with a team" },
  { value: "not_sure", label: "Not sure yet" },
] as const;

const INDUSTRY_VALUES = new Set(profileCategories.map((item) => item.value));
const MODEL_VALUES = new Set<string>(BUSINESS_MODELS.map((item) => item.value));
const STAGE_VALUES = new Set<string>(BUSINESS_STAGES.map((item) => item.value));
const TEAM_VALUES = new Set<string>(TEAM_SHAPES.map((item) => item.value));

export type StartupContext = {
  businessIdea: string;
  businessName: string;
  productOrService: string;
  residenceCountry: string;
  operatingCountry: string;
  targetMarket: string;
  cityRegion: string;
  currency: string;
  languages: string;
  industry: string;
  businessModel: string;
  businessStage: string;
  targetAudience: string;
  skills: string;
  resources: string;
  budget: string;
  team: string;
  primaryGoal: string;
  constraints: string;
  preferredChannels: string;
};

export const EMPTY_STARTUP_CONTEXT: StartupContext = {
  businessIdea: "",
  businessName: "",
  productOrService: "",
  residenceCountry: "",
  operatingCountry: "",
  targetMarket: "",
  cityRegion: "",
  currency: "",
  languages: "",
  industry: "",
  businessModel: "",
  businessStage: "",
  targetAudience: "",
  skills: "",
  resources: "",
  budget: "",
  team: "",
  primaryGoal: "",
  constraints: "",
  preferredChannels: "",
};

const TEXT_LIMITS: Record<keyof StartupContext, number> = {
  businessIdea: 2000,
  businessName: 160,
  productOrService: 2000,
  residenceCountry: 80,
  operatingCountry: 80,
  targetMarket: 400,
  cityRegion: 120,
  currency: 8,
  languages: 160,
  industry: 40,
  businessModel: 40,
  businessStage: 40,
  targetAudience: 1000,
  skills: 2000,
  resources: 1000,
  budget: 200,
  team: 40,
  primaryGoal: 500,
  constraints: 1000,
  preferredChannels: 300,
};

export const STARTUP_PROFILE_FIELDS = Object.keys(EMPTY_STARTUP_CONTEXT) as (keyof StartupContext)[];

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isStartupProjectId(value: string): boolean {
  return UUID_PATTERN.test(value);
}

export function isStartupProjectStatus(value: string): value is StartupProjectStatus {
  return (STARTUP_PROJECT_STATUSES as readonly string[]).includes(value);
}

export function isStartupStageKey(value: string): value is StartupStageKey {
  return STARTUP_STAGES.some((stage) => stage.key === value);
}

export function emptyStartupContext(): StartupContext {
  return { ...EMPTY_STARTUP_CONTEXT };
}

function clip(value: string, max: number): string {
  return value.trim().slice(0, max);
}

function countryOrEmpty(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  const normalized = normalizeCountrySelectValue(trimmed);
  return isKnownBusinessCountry(normalized) ? normalized : "";
}

export function sanitizeStartupContext(value: unknown): StartupContext {
  const source =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};

  const context = emptyStartupContext();

  for (const key of STARTUP_PROFILE_FIELDS) {
    const raw = source[key];
    if (typeof raw !== "string") continue;
    context[key] = clip(raw, TEXT_LIMITS[key]);
  }

  context.operatingCountry = countryOrEmpty(context.operatingCountry);
  context.residenceCountry = countryOrEmpty(context.residenceCountry);
  context.industry = INDUSTRY_VALUES.has(context.industry) ? context.industry : "";
  context.businessModel = MODEL_VALUES.has(context.businessModel) ? context.businessModel : "";
  context.businessStage = STAGE_VALUES.has(context.businessStage) ? context.businessStage : "";
  context.team = TEAM_VALUES.has(context.team) ? context.team : "";
  context.currency = isStartupCurrency(context.currency) ? context.currency.toUpperCase() : "";

  return context;
}

export function validateStartupContext(
  value: unknown,
): { ok: true; context: StartupContext } | { ok: false; error: string } {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ok: false, error: "The startup profile could not be read." };
  }

  const source = value as Record<string, unknown>;

  for (const key of STARTUP_PROFILE_FIELDS) {
    const raw = source[key];
    if (raw === undefined || raw === null || raw === "") continue;
    if (typeof raw !== "string") {
      return { ok: false, error: "One of the profile answers is not text." };
    }
    if (raw.trim().length > TEXT_LIMITS[key]) {
      return {
        ok: false,
        error: `Keep each answer under ${TEXT_LIMITS[key]} characters.`,
      };
    }
  }

  const context = sanitizeStartupContext(source);

  if (typeof source.operatingCountry === "string" && source.operatingCountry.trim() && !context.operatingCountry) {
    return { ok: false, error: "Choose an operating country from the list, or leave it blank." };
  }
  if (typeof source.residenceCountry === "string" && source.residenceCountry.trim() && !context.residenceCountry) {
    return { ok: false, error: "Choose a country of residence from the list, or leave it blank." };
  }
  if (typeof source.currency === "string" && source.currency.trim() && !context.currency) {
    return { ok: false, error: "Choose a currency from the list, or leave it blank." };
  }
  if (typeof source.industry === "string" && source.industry.trim() && !context.industry) {
    return { ok: false, error: "Choose an industry from the list, or leave it blank." };
  }
  if (typeof source.businessModel === "string" && source.businessModel.trim() && !context.businessModel) {
    return { ok: false, error: "Choose a business model from the list, or leave it blank." };
  }
  if (typeof source.businessStage === "string" && source.businessStage.trim() && !context.businessStage) {
    return { ok: false, error: "Choose a business stage from the list, or leave it blank." };
  }
  if (typeof source.team === "string" && source.team.trim() && !context.team) {
    return { ok: false, error: "Choose how you are starting, or leave it blank." };
  }

  return { ok: true, context };
}

export function startupProfileProgress(context: StartupContext): { filled: number; total: number } {
  const filled = STARTUP_PROFILE_FIELDS.filter((key) => context[key].trim().length > 0).length;
  return { filled, total: STARTUP_PROFILE_FIELDS.length };
}

export function contextHasIdea(context: StartupContext): boolean {
  return context.businessIdea.trim().length > 0;
}

export function resolveProjectStatus(
  requested: StartupProjectStatus,
  context: StartupContext,
): StartupProjectStatus {
  if (requested === "paused" || requested === "archived") return requested;
  return contextHasIdea(context) ? "in_progress" : "draft";
}

export function suggestedCurrencyCode(country: string): string {
  if (!country.trim()) return "";
  return currencyCodeForCountry(country);
}

export function statusLabel(status: StartupProjectStatus): string {
  switch (status) {
    case "draft":
      return "Draft";
    case "in_progress":
      return "In progress";
    case "paused":
      return "Paused";
    case "archived":
      return "Archived";
  }
}

export function stageLabel(stage: StartupStageKey): string {
  return STARTUP_STAGES.find((item) => item.key === stage)?.title ?? "Startup profile";
}
