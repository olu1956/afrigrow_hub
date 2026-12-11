import { countryOptionLabel } from "@/lib/countries";
import { profileCategories } from "@/lib/profile-data";
import type { StartupContext } from "@/lib/startup/context";
import type { MarketOpportunityReport } from "@/lib/startup/market-signal";

export const CONTENT_AGENT = "Content-Angle Strategist";
export const CONTENT_VERSION = "1";

export type ContentPlatform = {
  name: string;
  rationale: string;
  status: "in-afrigrow" | "your-own-account";
};

export type ContentStrategyPack = {
  source: "answers-only";
  audienceSummary: string;
  painPoints: string[];
  positioning: string;
  pillars: string[];
  angles: string[];
  hooks: string[];
  titles: string[];
  shortScripts: string[];
  longOutlines: string[];
  calendar: string[];
  cta: string;
  offerAlignment: string;
  platforms: ContentPlatform[];
  languageNote: string;
};

const LIST_LIMITS = {
  painPoints: 6,
  pillars: 4,
  angles: 10,
  hooks: 10,
  titles: 10,
  shortScripts: 5,
  longOutlines: 3,
  calendar: 7,
  platforms: 4,
} as const;

function text(value: string, fallback: string): string {
  const trimmed = value.trim();
  return trimmed || fallback;
}

function lines(value: unknown, limit: number): string[] {
  if (!Array.isArray(value)) return [];
  const items: string[] = [];
  for (const entry of value) {
    if (typeof entry !== "string") continue;
    const trimmed = entry.trim().slice(0, 800);
    if (!trimmed) continue;
    items.push(trimmed);
    if (items.length >= limit) break;
  }
  return items;
}

export function buildContentPack(input: {
  context: StartupContext;
  report: MarketOpportunityReport;
}): ContentStrategyPack {
  const name = text(input.context.businessName, "this business");
  const idea = text(input.context.businessIdea, input.report.problemStatement);
  const offer = text(input.context.productOrService, "the offer you have not described yet");
  const audience = text(
    input.context.targetAudience,
    input.report.customerSegments[0] ?? "the customers you still need to name",
  );
  const country = input.context.operatingCountry.trim()
    ? countryOptionLabel(input.context.operatingCountry)
    : input.report.country;
  const market = text(input.context.targetMarket, input.report.geographicMarket);
  const language = text(input.context.languages, "");
  const industry =
    profileCategories.find((item) => item.value === input.context.industry)?.label ?? "";
  const residence = input.context.residenceCountry.trim()
    ? countryOptionLabel(input.context.residenceCountry)
    : "";
  const currency = input.context.currency.trim();

  const painPoints = [
    idea,
    ...(input.context.constraints.trim() ? [input.context.constraints.trim()] : []),
    "You have not recorded a customer’s own words yet. Ask before you publish a claim about their pain.",
  ].slice(0, 6);

  const pillars = [
    `The problem you named: ${idea}`,
    `The offer in plain words: ${offer}`,
    `Questions for ${audience}, not a promise of results.`,
    "What you will not claim until a customer has confirmed it.",
  ];

  const angles = [
    `${audience} hear the problem in their own setting: ${idea}`,
    `Who ${name} is for, and who it is not for.`,
    `What ${offer} includes, without extra promises.`,
    `One question to ask ${audience} this week.`,
    input.context.constraints.trim()
      ? `A limit you already named: ${input.context.constraints.trim()}`
      : "Do not promise income, customers, or growth you have not tested.",
    residence
      ? `Operating in ${country} while you are based in ${residence}. Say that plainly when it matters.`
      : `Why the first market is ${market}.`,
    language
      ? `Speak to people in ${language}. These drafts are in English until you rewrite them.`
      : "Use the language your customers actually use.",
    input.context.budget.trim()
      ? `What you can try with the budget you saved: ${input.context.budget.trim()}`
      : "Start with conversations you can hold without new tools.",
    "A customer story you still need to collect. Do not invent one.",
    `Invite ${audience} to describe how they handle this now, before you ask them to buy.`,
  ];

  const hooks = [
    `If you are ${audience}, this is the problem we are looking at: ${idea}`,
    `We are not claiming this is solved. We are asking ${audience} what they do today.`,
    `${name} is aimed at ${market}.`,
    `Here is the offer in one sentence: ${offer}`,
    language ? `This is for people who use ${language}.` : `This is for people in ${market}.`,
    currency ? `Any price talk will use ${currency}, and only after we learn what people pay now.` : "We have not set a tested price.",
    "Three questions worth asking a possible customer.",
    industry ? `The industry saved on this project is ${industry}.` : "Name the industry before you publish a niche claim.",
    "What we will not promise in this post.",
    "Tell us how you handle this problem today.",
  ];

  const titles = angles.map((angle, index) => `${index + 1}. ${angle}`);

  const shortScripts = [
    `Problem: ${idea} Who: ${audience} in ${market}. Ask how they handle this today. Do not promise a result.`,
    `Offer: ${offer} Say what is included and what is not. Invite a reply, not a payment.`,
    `${name} serves ${market}. ${residence ? `The founder is in ${residence}.` : "Say where you actually work from."} Ask if that fits the customer.`,
    language ? `Working line, to rewrite in ${language}: ${idea}` : `Working line: ${idea}`,
    "End the post with one question. Keep the next step as a conversation.",
  ];

  const longOutlines = [
    `The problem. ${idea} Who feels it: ${audience}. Not checked yet: demand, competitors, and prices.`,
    `The offer. ${offer} Who it is for: ${audience}. What a buyer would need to know before paying.`,
    `What to learn next. Talk to five people in ${market}. Record their words. Only then decide a price in ${currency || "the currency you choose"}.`,
  ];

  const calendar = [
    "Day 1: Publish the problem in the customer’s words. No offer yet.",
    "Day 2: Say who it is for, and who it is not for.",
    "Day 3: Explain the offer in one minute.",
    "Day 4: Ask one question and wait for replies.",
    "Day 5: Share a limit or a lesson from your own notes. Do not invent a customer story.",
    "Day 6: Restate the offer and the market.",
    "Day 7: Review replies. Write down what people actually said.",
  ];

  const channels = input.context.preferredChannels.trim();
  const platforms: ContentPlatform[] = [
    {
      name: "AfriGrow Marketing",
      rationale:
        "You can draft a social or WhatsApp post inside AfriGrow. That tool does not publish the post.",
      status: "in-afrigrow",
    },
    channels
      ? {
          name: channels,
          rationale: "You saved this as a place you already reach people. Use your own account there.",
          status: "your-own-account",
        }
      : {
          name: "A channel you already use",
          rationale: "No channel was saved. Pick one place your customers already are, and say so on the profile.",
          status: "your-own-account",
        },
  ];

  return {
    source: "answers-only",
    audienceSummary: `${audience}. Market: ${market}. Operating country: ${country}.`,
    painPoints,
    positioning: `${name} wants to help ${audience} with this problem: ${idea} The offer on the profile is: ${offer}`,
    pillars,
    angles,
    hooks,
    titles,
    shortScripts,
    longOutlines,
    calendar,
    cta: `Ask ${audience} how they handle this problem today. Do not ask for payment in the first post.`,
    offerAlignment: `Each line should stay tied to ${offer} for ${audience}. The market check did not prove demand, so the next step is a conversation.`,
    platforms,
    languageNote: language
      ? `You saved ${language} as the language to use. These drafts are in English. Rewrite them in ${language} before you publish.`
      : "No language was saved. Add one if you will publish in a language other than English.",
  };
}

export function isContentPack(value: unknown): value is ContentStrategyPack {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return row.source === "answers-only" && typeof row.positioning === "string" && Array.isArray(row.angles);
}

export function parseContentPack(value: unknown): ContentStrategyPack | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  const positioning = typeof row.positioning === "string" ? row.positioning.trim().slice(0, 800) : "";
  const audienceSummary = typeof row.audienceSummary === "string" ? row.audienceSummary.trim().slice(0, 800) : "";
  const cta = typeof row.cta === "string" ? row.cta.trim().slice(0, 400) : "";
  const offerAlignment = typeof row.offerAlignment === "string" ? row.offerAlignment.trim().slice(0, 800) : "";
  const languageNote = typeof row.languageNote === "string" ? row.languageNote.trim().slice(0, 400) : "";
  if (!positioning || !audienceSummary || !cta) return null;

  const platforms = Array.isArray(row.platforms)
    ? row.platforms
        .map((item) => {
          if (!item || typeof item !== "object") return null;
          const platform = item as Record<string, unknown>;
          const name = typeof platform.name === "string" ? platform.name.trim().slice(0, 160) : "";
          const rationale = typeof platform.rationale === "string" ? platform.rationale.trim().slice(0, 400) : "";
          const status = platform.status === "in-afrigrow" ? "in-afrigrow" : "your-own-account";
          if (!name || !rationale) return null;
          return { name, rationale, status } as ContentPlatform;
        })
        .filter((item): item is ContentPlatform => item !== null)
        .slice(0, LIST_LIMITS.platforms)
    : [];

  return {
    source: "answers-only",
    audienceSummary,
    painPoints: lines(row.painPoints, LIST_LIMITS.painPoints),
    positioning,
    pillars: lines(row.pillars, LIST_LIMITS.pillars),
    angles: lines(row.angles, LIST_LIMITS.angles),
    hooks: lines(row.hooks, LIST_LIMITS.hooks),
    titles: lines(row.titles, LIST_LIMITS.titles),
    shortScripts: lines(row.shortScripts, LIST_LIMITS.shortScripts),
    longOutlines: lines(row.longOutlines, LIST_LIMITS.longOutlines),
    calendar: lines(row.calendar, LIST_LIMITS.calendar),
    cta,
    offerAlignment,
    platforms,
    languageNote,
  };
}
