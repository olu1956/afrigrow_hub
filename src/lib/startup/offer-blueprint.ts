import { countryOptionLabel } from "@/lib/countries";
import type { StartupContext } from "@/lib/startup/context";
import type { ContentStrategyPack } from "@/lib/startup/content-strategy";
import { STARTUP_CURRENCIES } from "@/lib/startup/currencies";

export const OFFER_AGENT = "Offer Architect";
export const OFFER_VERSION = "1";

export type OfferBlueprint = {
  source: "answers-only";
  offerName: string;
  targetCustomer: string;
  problemStatement: string;
  transformation: string;
  valueProposition: string;
  description: string;
  deliverables: string[];
  deliveryModel: string;
  pricingOptions: string[];
  pricingRationale: string;
  differentiation: string;
  objections: string[];
  upsells: string[];
  crossSells: string[];
  recurring: string;
  validationStrategy: string;
};

function text(value: string, fallback: string): string {
  const trimmed = value.trim();
  return trimmed || fallback;
}

function lines(value: unknown, limit: number): string[] {
  if (!Array.isArray(value)) return [];
  const items: string[] = [];
  for (const entry of value) {
    if (typeof entry !== "string") continue;
    const trimmed = entry.trim().slice(0, 400);
    if (!trimmed) continue;
    items.push(trimmed);
    if (items.length >= limit) break;
  }
  return items;
}

function clip(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function buildOfferBlueprint(input: {
  context: StartupContext;
  content: ContentStrategyPack;
}): OfferBlueprint {
  const name = text(input.context.businessName, "this offer");
  const offer = text(input.context.productOrService, "the service you described");
  const audience = text(input.context.targetAudience, input.content.audienceSummary);
  const idea = text(input.context.businessIdea, "the problem on the profile");
  const country = input.context.operatingCountry.trim()
    ? countryOptionLabel(input.context.operatingCountry)
    : "the country on the profile";
  const residence = input.context.residenceCountry.trim()
    ? countryOptionLabel(input.context.residenceCountry)
    : "";
  const code = input.context.currency.trim();
  const symbol = STARTUP_CURRENCIES.find((item) => item.code === code)?.symbol ?? "";
  const money = code ? `${code}${symbol ? ` (${symbol})` : ""}` : "the currency you choose";
  const place =
    residence && residence !== country
      ? `You saved ${country} as the operating country and ${residence} as where you live. Say which place the customer deals with.`
      : `Delivery follows what you can actually do in ${country}.`;

  return {
    source: "answers-only",
    offerName: `${name}: first test offer`,
    targetCustomer: audience,
    problemStatement: idea,
    transformation: `A customer can see one clear next step for this problem: ${idea} This is the change you hope for. It is not a result you have proved.`,
    valueProposition: input.content.positioning,
    description: `${offer} This first offer should do one job for ${audience}. Leave later services out until someone has paid for this one.`,
    deliverables: [
      `One clear piece of ${offer}.`,
      "A short explanation of what is included.",
      "A short explanation of what is not included.",
      "A way for the customer to ask a question before paying.",
    ],
    deliveryModel: `${place} Nothing is set up as an automatic checkout or booking inside AfriGrow Hub.`,
    pricingOptions: [
      `Choose one test price in ${money} and write it on this offer. AfriGrow has not looked up local prices.`,
      "Keep the first offer to a single payment. Do not add a subscription yet.",
      input.context.budget.trim()
        ? `Your own startup budget, which is not a customer price: ${input.context.budget.trim()}`
        : "Your startup budget is blank, so do not assume you can deliver a large package.",
    ],
    pricingRationale: `There is no researched price for this offer. A number you type is a test, not a validated price. Ask people in ${country} what they pay now before you treat it as real.`,
    differentiation: "No competitor was researched, so this offer does not claim to be better than another business. The only difference on record is the offer you wrote.",
    objections: [
      "You have not shown that people will pay.",
      "The price is your test, not a market rate.",
      "A customer may already handle this problem another way.",
      input.context.constraints.trim()
        ? `A limit you saved: ${input.context.constraints.trim()}`
        : "You have not named a limit. Add one if time, money, or skill will constrain delivery.",
    ],
    upsells: ["Do not add an upsell until the first offer has been paid for once."],
    crossSells: ["Do not add a second product until the first offer is clear."],
    recurring: "No subscription is set up. A repeat payment is a later decision, after a first sale.",
    validationStrategy: `Ask five people who match ${audience} whether they would pay your test price in ${money}, and what they would need included. Record their answers. Do not describe the offer as selling until someone pays.`,
  };
}

export function isOfferBlueprint(value: unknown): value is OfferBlueprint {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return row.source === "answers-only" && typeof row.offerName === "string" && typeof row.pricingRationale === "string";
}

export function parseOfferBlueprint(value: unknown): OfferBlueprint | null {
  if (!isOfferBlueprint(value)) return null;
  const row = value as OfferBlueprint;
  const offerName = clip(row.offerName, 160);
  const targetCustomer = clip(row.targetCustomer, 500);
  const problemStatement = clip(row.problemStatement, 800);
  const pricingRationale = clip(row.pricingRationale, 800);
  if (!offerName || !targetCustomer || !problemStatement || !pricingRationale) return null;
  return {
    source: "answers-only",
    offerName,
    targetCustomer,
    problemStatement,
    transformation: clip(row.transformation, 800),
    valueProposition: clip(row.valueProposition, 800),
    description: clip(row.description, 800),
    deliverables: lines(row.deliverables, 8),
    deliveryModel: clip(row.deliveryModel, 800),
    pricingOptions: lines(row.pricingOptions, 6),
    pricingRationale,
    differentiation: clip(row.differentiation, 800),
    objections: lines(row.objections, 6),
    upsells: lines(row.upsells, 4),
    crossSells: lines(row.crossSells, 4),
    recurring: clip(row.recurring, 500),
    validationStrategy: clip(row.validationStrategy, 800),
  };
}
