import { countryOptionLabel } from "@/lib/countries";
import { profileCategories } from "@/lib/profile-data";
import { isContentPack, type ContentStrategyPack } from "@/lib/startup/content-strategy";
import {
  BUSINESS_MODELS,
  BUSINESS_STAGES,
  TEAM_SHAPES,
  type StartupContext,
} from "@/lib/startup/context";
import { isConversionSystem, type ConversionSystem } from "@/lib/startup/conversion-system";
import { isMarketReport, sourcesInReport, type MarketOpportunityReport } from "@/lib/startup/market-signal";
import { isOfferBlueprint, type OfferBlueprint } from "@/lib/startup/offer-blueprint";

export const PACK_AGENT = "Revenue Engine Pack";
export const PACK_VERSION = "1";

export type PackBlock = {
  heading: string;
  paragraphs: string[];
  items: string[];
};

export type PackSection = {
  key: "profile" | "research" | "content" | "offer" | "conversion";
  title: string;
  included: boolean;
  note: string;
  blocks: PackBlock[];
};

export type RevenuePack = {
  source: "answers-only";
  projectName: string;
  outcome: string[];
  sections: PackSection[];
  limits: string[];
};

export type StageSnapshot = {
  status: string;
  output: unknown;
};

const LIMITS = [
  "Copied from the saved profile and the steps you accepted. Nothing new was researched.",
  "A score is not a forecast of sales.",
  "No page was published, no checkout was created, and no company was registered.",
  "Tax, licensing, and registration rules were not researched.",
];

function choice(list: readonly { value: string; label: string }[], value: string): string {
  return list.find((item) => item.value === value)?.label ?? value;
}

function block(heading: string, paragraphs: string[], items: string[] = []): PackBlock | null {
  const cleanParagraphs = paragraphs.map((item) => item.trim()).filter(Boolean);
  const cleanItems = items.map((item) => item.trim()).filter(Boolean);
  if (!cleanParagraphs.length && !cleanItems.length) return null;
  return { heading, paragraphs: cleanParagraphs, items: cleanItems };
}

function blocks(entries: Array<PackBlock | null>): PackBlock[] {
  return entries.filter((entry): entry is PackBlock => entry !== null);
}

function missingNote(status: string, acceptedLabel: string): string {
  if (status === "rejected") return `You rejected this step, so it is not in the record. Accept a new ${acceptedLabel} to include it.`;
  if (status === "ready") return `This step is saved but not accepted. Accept the ${acceptedLabel} to include it.`;
  if (status === "failed") return `This step did not finish, so it is not in the record.`;
  return `Accept the ${acceptedLabel} to include it.`;
}

function profileSection(context: StartupContext): PackSection {
  const place = (code: string) => (code.trim() ? countryOptionLabel(code) : "");
  const rows: Array<[string, string]> = [
    ["Business idea", context.businessIdea],
    ["Business name", context.businessName],
    ["Product or service", context.productOrService],
    ["Operating country", place(context.operatingCountry)],
    ["Country of residence", place(context.residenceCountry)],
    ["City or region", context.cityRegion],
    ["Customers", context.targetMarket],
    ["Language", context.languages],
    ["Currency", context.currency],
    ["Industry", context.industry ? choice(profileCategories, context.industry) : ""],
    ["Model", context.businessModel ? choice(BUSINESS_MODELS, context.businessModel) : ""],
    ["Stage", context.businessStage ? choice(BUSINESS_STAGES, context.businessStage) : ""],
    ["Audience", context.targetAudience],
    ["Goal", context.primaryGoal],
    ["Skills", context.skills],
    ["Resources", context.resources],
    ["Budget", context.budget],
    ["Team", context.team ? choice(TEAM_SHAPES, context.team) : ""],
    ["Constraints", context.constraints],
    ["Where you already reach people", context.preferredChannels],
  ];
  const items = rows.filter(([, value]) => value.trim()).map(([label, value]) => `${label}: ${value.trim()}`);
  return {
    key: "profile",
    title: "Saved profile",
    included: items.length > 0,
    note: items.length ? "Taken from the project you saved." : "The profile is still blank.",
    blocks: blocks([block("What you saved", [], items)]),
  };
}

function researchSection(snapshot: StageSnapshot): PackSection {
  const report = snapshot.status === "approved" && isMarketReport(snapshot.output) ? snapshot.output : null;
  return {
    key: "research",
    title: "Validate my idea",
    included: Boolean(report),
    note: report
      ? "Accepted market check. Retrieved pages stay attached to their URL and date. Demand, competitors, and prices were not scored from those pages."
      : missingNote(snapshot.status, "market check"),
    blocks: report ? researchBlocks(report) : [],
  };
}

function researchBlocks(report: MarketOpportunityReport): PackBlock[] {
  return blocks([
    block("Verdict", [
      `${report.verdictLabel}. Score ${report.totalScore} of 100. This is not a forecast.`,
      report.verdictReason,
      report.countryNote,
    ]),
    block(
      "Scores",
      [],
      report.scores.map((score) => `${score.label}: ${score.score} of ${score.max}. ${score.reason}`),
    ),
    block("What the check used", [], [
      ...report.assumptions.map((item) => `Assumption: ${item}`),
      ...report.risks.map((item) => `Risk: ${item}`),
      ...report.gaps.map((item) => `Gap: ${item}`),
    ]),
    block(
      "Research evidence",
      [],
      sourcesInReport(report).map((source) => `${source.title}. ${source.publishedDate} ${source.url}`),
    ),
    block("Next checks", [], [...report.validationTasks, ...report.nextSteps]),
  ]);
}

function contentSection(snapshot: StageSnapshot): PackSection {
  const pack = snapshot.status === "approved" && isContentPack(snapshot.output) ? snapshot.output : null;
  return {
    key: "content",
    title: "Attract my customers",
    included: Boolean(pack),
    note: pack ? "Accepted content plan. Nothing was published." : missingNote(snapshot.status, "content plan"),
    blocks: pack ? contentBlocks(pack) : [],
  };
}

function contentBlocks(pack: ContentStrategyPack): PackBlock[] {
  return blocks([
    block("Position", [pack.positioning, pack.audienceSummary, pack.offerAlignment, pack.languageNote]),
    block("Pains", [], pack.painPoints),
    block("Call to action", [pack.cta]),
    block("Pillars", [], pack.pillars),
    block("Angles", [], pack.angles),
    block("Hooks", [], pack.hooks),
    block("Titles", [], pack.titles),
    block("Short lines", [], pack.shortScripts),
    block("Outlines", [], pack.longOutlines),
    block("Seven days", [], pack.calendar),
    block(
      "Where it can be used",
      [],
      pack.platforms.map((platform) => `${platform.name}: ${platform.rationale}`),
    ),
  ]);
}

function offerSection(snapshot: StageSnapshot): PackSection {
  const offer = snapshot.status === "approved" && isOfferBlueprint(snapshot.output) ? snapshot.output : null;
  return {
    key: "offer",
    title: "Build my offer",
    included: Boolean(offer),
    note: offer ? "Accepted offer. No price was researched and no payment was set up." : missingNote(snapshot.status, "offer"),
    blocks: offer ? offerBlocks(offer) : [],
  };
}

function offerBlocks(offer: OfferBlueprint): PackBlock[] {
  return blocks([
    block("Offer", [offer.offerName, offer.description, offer.valueProposition, offer.transformation]),
    block("Customer and problem", [offer.targetCustomer, offer.problemStatement]),
    block("What is included", [], offer.deliverables),
    block("Delivery", [offer.deliveryModel]),
    block("Price", [...offer.pricingOptions, offer.pricingRationale, offer.recurring]),
    block("Difference", [offer.differentiation]),
    block("Objections", [], offer.objections),
    block("Later offers", [], [...offer.upsells, ...offer.crossSells]),
    block("How to test it", [offer.validationStrategy]),
  ]);
}

function conversionSection(snapshot: StageSnapshot): PackSection {
  const system = snapshot.status === "approved" && isConversionSystem(snapshot.output) ? snapshot.output : null;
  return {
    key: "conversion",
    title: "Build my revenue system",
    included: Boolean(system),
    note: system
      ? "Accepted sales system. No page, checkout, or automatic message was created."
      : missingNote(snapshot.status, "sales system"),
    blocks: system ? conversionBlocks(system) : [],
  };
}

function conversionBlocks(system: ConversionSystem): PackBlock[] {
  return blocks([
    block("Path", [], system.journey),
    block("Attention and content", [system.traffic, system.contentLink]),
    block("Before someone pays", [system.leadMagnet, system.leadCapture, system.cta]),
    block("Page words, for a page you publish yourself", [system.landingCopy], system.landingStructure),
    block("Details to collect", [], system.formFields),
    block("CRM labels and follow-up", [], [...system.crmStages, ...system.followUp]),
    block("Sale and payment", [system.salesProcess, system.paymentNote, system.onboarding, system.retention]),
    block("Numbers to count yourself", [], system.kpis),
    block("Checklist", [], system.checklist),
    block(
      "Tools",
      [],
      system.tools.map((tool) => `${tool.name}: ${tool.rationale}`),
    ),
  ]);
}

function outcomeLines(input: {
  projectName: string;
  context: StartupContext;
  research: MarketOpportunityReport | null;
  content: ContentStrategyPack | null;
  offer: OfferBlueprint | null;
  conversion: ConversionSystem | null;
}): string[] {
  const lines: string[] = [];
  const name = input.projectName.trim() || "This startup";
  lines.push(`${name} is the record below.`);
  if (input.context.businessIdea.trim()) lines.push(`Saved idea: ${input.context.businessIdea.trim()}`);
  if (input.research) {
    lines.push(
      `Market check: ${input.research.verdictLabel}. Score ${input.research.totalScore} of 100. This is not a forecast.`,
    );
  }
  if (input.content) lines.push(`Content position: ${input.content.positioning}`);
  if (input.offer) {
    const customer = input.offer.targetCustomer.trim().replace(/[.]+$/, "");
    lines.push(`Offer: ${input.offer.offerName} for ${customer}.`);
  }
  if (input.conversion) lines.push(input.conversion.paymentNote);
  return lines.filter((line) => line.trim());
}

export function buildRevenuePack(input: {
  projectName: string;
  context: StartupContext;
  research: StageSnapshot;
  content: StageSnapshot;
  offer: StageSnapshot;
  conversion: StageSnapshot;
}): RevenuePack {
  const research = input.research.status === "approved" && isMarketReport(input.research.output) ? input.research.output : null;
  const content = input.content.status === "approved" && isContentPack(input.content.output) ? input.content.output : null;
  const offer = input.offer.status === "approved" && isOfferBlueprint(input.offer.output) ? input.offer.output : null;
  const conversion =
    input.conversion.status === "approved" && isConversionSystem(input.conversion.output) ? input.conversion.output : null;

  return {
    source: "answers-only",
    projectName: input.projectName.trim().slice(0, 120),
    outcome: outcomeLines({ projectName: input.projectName, context: input.context, research, content, offer, conversion }),
    sections: [
      profileSection(input.context),
      researchSection(input.research),
      contentSection(input.content),
      offerSection(input.offer),
      conversionSection(input.conversion),
    ],
    limits: LIMITS,
  };
}

export function acceptedStepCount(pack: RevenuePack): number {
  return pack.sections.filter((section) => section.key !== "profile" && section.included).length;
}

function asBlock(value: unknown): PackBlock | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  const heading = typeof row.heading === "string" ? row.heading.trim().slice(0, 160) : "";
  const paragraphs = Array.isArray(row.paragraphs)
    ? row.paragraphs.filter((item): item is string => typeof item === "string" && item.trim().length > 0).slice(0, 12)
    : [];
  const items = Array.isArray(row.items)
    ? row.items.filter((item): item is string => typeof item === "string" && item.trim().length > 0).slice(0, 40)
    : [];
  if (!heading || (!paragraphs.length && !items.length)) return null;
  return { heading, paragraphs, items };
}

const SECTION_KEYS = new Set(["profile", "research", "content", "offer", "conversion"]);

export function isRevenuePack(value: unknown): value is RevenuePack {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return row.source === "answers-only" && typeof row.projectName === "string" && Array.isArray(row.sections) && Array.isArray(row.outcome);
}

export function parseRevenuePack(value: unknown): RevenuePack | null {
  if (!isRevenuePack(value)) return null;
  const sections: PackSection[] = [];
  for (const entry of value.sections) {
    if (!entry || typeof entry !== "object") continue;
    const row = entry as Record<string, unknown>;
    const key = typeof row.key === "string" ? row.key : "";
    if (!SECTION_KEYS.has(key)) continue;
    const title = typeof row.title === "string" ? row.title.trim().slice(0, 160) : "";
    const note = typeof row.note === "string" ? row.note.trim().slice(0, 400) : "";
    if (!title) continue;
    const parsedBlocks = Array.isArray(row.blocks) ? row.blocks.map(asBlock).filter((item): item is PackBlock => item !== null) : [];
    sections.push({
      key: key as PackSection["key"],
      title,
      included: row.included === true,
      note,
      blocks: parsedBlocks,
    });
  }
  if (!sections.length) return null;
  const outcome = value.outcome.filter((item): item is string => typeof item === "string" && item.trim().length > 0).slice(0, 8);
  const limits = Array.isArray(value.limits)
    ? value.limits.filter((item): item is string => typeof item === "string" && item.trim().length > 0).slice(0, 8)
    : LIMITS;
  return {
    source: "answers-only",
    projectName: value.projectName.trim().slice(0, 120),
    outcome,
    sections,
    limits,
  };
}
