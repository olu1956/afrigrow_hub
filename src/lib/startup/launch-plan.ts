import { countryOptionLabel } from "@/lib/countries";
import type { ContentStrategyPack } from "@/lib/startup/content-strategy";
import type { StartupContext } from "@/lib/startup/context";
import type { ConversionSystem } from "@/lib/startup/conversion-system";
import type { OfferBlueprint } from "@/lib/startup/offer-blueprint";

export const LAUNCH_AGENT = "Launch Support";
export const LAUNCH_VERSION = "1";

export type LaunchCheckState = "from-record" | "your-action" | "left-blank";

export type LaunchCheck = {
  label: string;
  detail: string;
  state: LaunchCheckState;
};

export type LaunchPlan = {
  source: "answers-only";
  projectName: string;
  customers: string;
  message: string;
  offerToUse: string;
  followUp: string;
  checks: LaunchCheck[];
  limits: string[];
};

const LIMITS = [
  "Copied from the accepted record. Nothing new was researched.",
  "This checklist does not mean the business is live.",
  "No page was published, no message was sent, and no checkout was created.",
  "Tax, licensing, and registration were left blank. They were not looked up.",
];

function clip(value: string, max: number): string {
  return value.trim().slice(0, max);
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function list(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0).map((item) => item.trim());
}

function check(label: string, detail: string, state: LaunchCheckState): LaunchCheck {
  return { label, detail: clip(detail, 800), state };
}

export function buildLaunchPlan(input: {
  projectName: string;
  context: StartupContext;
  content: ContentStrategyPack | null;
  offer: OfferBlueprint | null;
  conversion: ConversionSystem | null;
}): LaunchPlan {
  const projectName = clip(input.projectName, 120) || "This startup";
  const named = text(input.offer?.targetCustomer) || text(input.context.targetAudience) || text(input.context.targetMarket);
  const customers = named
    ? `First customers: ${named}. This is what you saved. It is not a measured audience.`
    : "First customers are not named on the accepted record. Add them on the profile, or accept an offer that names them.";

  const opening = list(input.content?.hooks)[0] || list(input.content?.shortScripts)[0] || "";
  const ask = text(input.content?.cta);
  const message = input.content
    ? [
        opening ? `Opening line from the accepted content plan: ${opening}` : "",
        ask ? `Ask this: ${ask}` : "",
        "Send it yourself. AfriGrow did not send it, and it was not published.",
      ]
        .filter(Boolean)
        .join(" ")
    : "There is no accepted content plan, so there is no message to copy yet.";

  const price = list(input.offer?.pricingOptions).join(" ");
  const offerToUse = input.offer
    ? [
        `Use ${text(input.offer.offerName) || "the accepted offer"}.`,
        text(input.offer.description),
        price ? `Price you wrote: ${price}` : "",
        "That price was not researched.",
      ]
        .filter(Boolean)
        .join(" ")
    : "There is no accepted offer, so there is no offer to use yet.";

  const followLines = list(input.conversion?.followUp).join(" ");
  const followUp = input.conversion
    ? [followLines, "Save the person in CRM and log the follow-up yourself. Automatic WhatsApp and email are not running."]
        .filter(Boolean)
        .join(" ")
    : "There is no accepted sales system, so there is no follow-up path yet.";

  const channel = text(input.context.preferredChannels);
  const country = text(input.context.operatingCountry) ? countryOptionLabel(input.context.operatingCountry) : "";
  const constraint = text(input.context.constraints);

  const checks: LaunchCheck[] = [
    check("First customers", customers, named ? "from-record" : "your-action"),
    check("Message to send", message, input.content ? "from-record" : "your-action"),
    check("Offer to use", offerToUse, input.offer ? "from-record" : "your-action"),
    check("Follow-up path", followUp, input.conversion ? "from-record" : "your-action"),
    check(
      "Where you already reach people",
      channel
        ? `You already reach people through ${channel}. Use that account yourself. AfriGrow does not post there.`
        : "No channel was saved. Name one on the profile before you send the message.",
      channel ? "from-record" : "your-action",
    ),
    check(
      "Operating country",
      country
        ? `You recorded ${country} as the operating country. This checklist did not check the rules there.`
        : "Operating country was left blank.",
      country ? "from-record" : "left-blank",
    ),
    check("Tax", "Not recorded. This checklist did not look up tax.", "left-blank"),
    check("Licensing", "Not recorded. This checklist did not look up licences.", "left-blank"),
    check(
      "Registration",
      "Not recorded. Accepting this checklist does not register a company and does not mean the business is live.",
      "left-blank",
    ),
    check(
      "Payment",
      text(input.conversion?.paymentNote) || "No accepted sales system. AfriGrow does not collect payment.",
      input.conversion ? "from-record" : "your-action",
    ),
    check(
      "Public page",
      "No page was published. If the accepted sales system has page words, they stay there until you publish them yourself.",
      "your-action",
    ),
  ];
  if (constraint) {
    checks.push(check("Constraint you wrote", constraint, "from-record"));
  }

  return {
    source: "answers-only",
    projectName,
    customers: clip(customers, 800),
    message: clip(message, 1200),
    offerToUse: clip(offerToUse, 1200),
    followUp: clip(followUp, 1200),
    checks,
    limits: LIMITS,
  };
}

const STATES = new Set<LaunchCheckState>(["from-record", "your-action", "left-blank"]);

export function isLaunchPlan(value: unknown): value is LaunchPlan {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return row.source === "answers-only" && typeof row.customers === "string" && Array.isArray(row.checks);
}

export function parseLaunchPlan(value: unknown): LaunchPlan | null {
  if (!isLaunchPlan(value)) return null;
  const customers = clip(value.customers, 800);
  const message = typeof value.message === "string" ? clip(value.message, 1200) : "";
  const offerToUse = typeof value.offerToUse === "string" ? clip(value.offerToUse, 1200) : "";
  const followUp = typeof value.followUp === "string" ? clip(value.followUp, 1200) : "";
  if (!customers || !message || !offerToUse || !followUp) return null;

  const checks: LaunchCheck[] = [];
  for (const entry of value.checks) {
    if (!entry || typeof entry !== "object") continue;
    const row = entry as Record<string, unknown>;
    const label = typeof row.label === "string" ? clip(row.label, 160) : "";
    const detail = typeof row.detail === "string" ? clip(row.detail, 800) : "";
    const state = typeof row.state === "string" && STATES.has(row.state as LaunchCheckState) ? (row.state as LaunchCheckState) : null;
    if (!label || !detail || !state) continue;
    checks.push({ label, detail, state });
    if (checks.length >= 16) break;
  }
  if (!checks.length) return null;

  const limits = Array.isArray(value.limits)
    ? value.limits.filter((item): item is string => typeof item === "string" && item.trim().length > 0).map((item) => clip(item, 300)).slice(0, 8)
    : LIMITS;

  return {
    source: "answers-only",
    projectName: typeof value.projectName === "string" ? clip(value.projectName, 120) : "",
    customers,
    message,
    offerToUse,
    followUp,
    checks,
    limits: limits.length ? limits : LIMITS,
  };
}
