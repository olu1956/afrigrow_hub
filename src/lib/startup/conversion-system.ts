import { countryOptionLabel } from "@/lib/countries";
import type { StartupContext } from "@/lib/startup/context";
import type { OfferBlueprint } from "@/lib/startup/offer-blueprint";

export const CONVERSION_AGENT = "Conversion-System Builder";
export const CONVERSION_VERSION = "1";

export type ConversionTool = {
  name: string;
  rationale: string;
  status: "in-afrigrow" | "your-own-account" | "not-built";
  href: string;
};

export type ConversionSystem = {
  source: "answers-only";
  journey: string[];
  traffic: string;
  contentLink: string;
  leadMagnet: string;
  leadCapture: string;
  landingStructure: string[];
  landingCopy: string;
  cta: string;
  formFields: string[];
  crmStages: string[];
  followUp: string[];
  salesProcess: string;
  paymentNote: string;
  onboarding: string;
  retention: string;
  kpis: string[];
  checklist: string[];
  tools: ConversionTool[];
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
    const trimmed = entry.trim().slice(0, 500);
    if (!trimmed) continue;
    items.push(trimmed);
    if (items.length >= limit) break;
  }
  return items;
}

function clip(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function journeyFor(model: string, audience: string, offerName: string): string[] {
  const shared = [
    `Someone in ${audience} sees a post or a message.`,
    "They answer one question. That reply is the lead.",
    `You explain ${offerName} and your test price.`,
  ];
  if (model === "product") {
    return [...shared, "They place one order.", "You take payment by a method you control, then deliver.", "You ask if they want the same thing again."];
  }
  if (model === "service" || model === "freelance" || model === "community") {
    return [...shared, "You agree the scope in writing.", "You invoice for the test piece of work.", "You deliver, then ask what should happen next."];
  }
  return [...shared, "You agree one small first piece of work.", "They pay by a method you control.", "You deliver that piece before offering anything else."];
}

export function buildConversionSystem(input: {
  context: StartupContext;
  offer: OfferBlueprint;
}): ConversionSystem {
  const audience = text(input.offer.targetCustomer, "the customer on the offer");
  const offerName = text(input.offer.offerName, "the first offer");
  const country = input.context.operatingCountry.trim()
    ? countryOptionLabel(input.context.operatingCountry)
    : "the operating country";
  const currency = text(input.context.currency, "your currency");
  const channel = text(input.context.preferredChannels, "one channel you already use");
  const language = text(input.context.languages, "the language your customer uses");

  return {
    source: "answers-only",
    journey: journeyFor(input.context.businessModel, audience, offerName),
    traffic: `Start with ${channel}. Send people to a conversation, not to a page AfriGrow has not built.`,
    contentLink: "Use the accepted content plan for the first posts. The call to action stays a question, until someone asks about the offer.",
    leadMagnet: `A one-page note the customer can read before paying: what ${offerName} includes, what it does not include, and the test price in ${currency}. You write that note. AfriGrow has not created a file or a download.`,
    leadCapture: "Ask for a name, a way to reply, the country they are in, and how they handle the problem today. Store that reply yourself.",
    landingStructure: [
      "Who it is for.",
      "The problem, in the customer’s words.",
      "What the first offer includes and excludes.",
      "The test price, labelled as a test.",
      "One way to reply.",
    ],
    landingCopy: `${offerName} is for ${audience}. ${input.offer.problemStatement} ${input.offer.description} The price is a test in ${currency}, not a researched market rate. Reply if you want to talk about one first piece of work.`,
    cta: input.offer.validationStrategy || `Ask ${audience} if they want to talk about one first piece of work.`,
    formFields: [
      "Name",
      "How they want you to reply",
      "Country",
      "How they handle this problem today",
    ],
    crmStages: ["New reply", "In conversation", "Test price explained", "Paid", "Delivered", "Asked about a repeat"],
    followUp: [
      "Day 1: thank them and repeat the question.",
      "Day 3: send the one-page note if they asked for it.",
      "Day 7: one reminder, then stop if they do not reply.",
    ],
    salesProcess: `Explain ${offerName}, the test price in ${currency}, and what is not included. Agree the first piece in writing before you take payment.`,
    paymentNote: `AfriGrow does not collect this payment. Use a method you control for customers in ${country}, in ${currency}. An invoice in AfriGrow can record the terms. It does not confirm the money arrived.`,
    onboarding: "After payment, send what happens next, when it will be delivered, and how they can ask a question. Do this manually.",
    retention: "After delivery, ask what was useful and whether they want the same thing again. Do not start a subscription from this plan.",
    kpis: [
      "Replies to the question",
      "Conversations started",
      "People who heard the test price",
      "Payments received, counted by you",
      "Deliveries completed",
    ],
    checklist: [
      `Rewrite the customer-facing lines in ${language}.`,
      "Write the one-page note of what is included and the test price.",
      "Choose the payment method you will actually use.",
      "Add the first interested person as a contact in CRM.",
      "Log the follow-up yourself. Automatic WhatsApp and email sends are not running.",
    ],
    tools: [
      {
        name: "Marketing drafts",
        rationale: "Draft a post inside AfriGrow. It does not publish the post.",
        status: "in-afrigrow",
        href: "/dashboard/marketing",
      },
      {
        name: "CRM contacts",
        rationale: "Save a person and a follow-up. Messages are not sent automatically.",
        status: "in-afrigrow",
        href: "/dashboard/crm",
      },
      {
        name: "Invoices",
        rationale: "Write payment terms. AfriGrow does not collect or confirm the money.",
        status: "in-afrigrow",
        href: "/dashboard/payments",
      },
      {
        name: channel,
        rationale: "A place you reach people. Use your own account.",
        status: "your-own-account",
        href: "",
      },
      {
        name: "A public page and checkout",
        rationale: "Not built on AfriGrow. Do not describe a page or a pay button as live.",
        status: "not-built",
        href: "",
      },
    ],
  };
}

export function isConversionSystem(value: unknown): value is ConversionSystem {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return row.source === "answers-only" && typeof row.salesProcess === "string" && Array.isArray(row.journey);
}

function tools(value: unknown): ConversionTool[] {
  if (!Array.isArray(value)) return [];
  const items: ConversionTool[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const row = entry as Record<string, unknown>;
    const name = clip(row.name, 160);
    const rationale = clip(row.rationale, 400);
    const status =
      row.status === "in-afrigrow" || row.status === "your-own-account" || row.status === "not-built"
        ? row.status
        : "not-built";
    const href = clip(row.href, 200);
    if (!name || !rationale) continue;
    items.push({ name, rationale, status, href });
    if (items.length >= 8) break;
  }
  return items;
}

export function parseConversionSystem(value: unknown): ConversionSystem | null {
  if (!isConversionSystem(value)) return null;
  const row = value;
  const salesProcess = clip(row.salesProcess, 800);
  const paymentNote = clip(row.paymentNote, 800);
  const cta = clip(row.cta, 500);
  if (!salesProcess || !paymentNote || !cta) return null;
  return {
    source: "answers-only",
    journey: lines(row.journey, 8),
    traffic: clip(row.traffic, 500),
    contentLink: clip(row.contentLink, 500),
    leadMagnet: clip(row.leadMagnet, 800),
    leadCapture: clip(row.leadCapture, 500),
    landingStructure: lines(row.landingStructure, 8),
    landingCopy: clip(row.landingCopy, 1200),
    cta,
    formFields: lines(row.formFields, 8),
    crmStages: lines(row.crmStages, 8),
    followUp: lines(row.followUp, 6),
    salesProcess,
    paymentNote,
    onboarding: clip(row.onboarding, 500),
    retention: clip(row.retention, 500),
    kpis: lines(row.kpis, 8),
    checklist: lines(row.checklist, 8),
    tools: tools(row.tools),
  };
}
