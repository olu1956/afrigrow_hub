"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  buildOfferAction,
  decideOfferAction,
  getOfferAction,
  saveOfferAction,
  type OfferView,
} from "@/lib/auth/startup-offer-actions";
import type { OfferBlueprint } from "@/lib/startup/offer-blueprint";

const fieldClass =
  "mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

export function OfferPanel({ projectId }: { projectId: string }) {
  const [offer, setOffer] = useState<OfferView | null>(null);
  const [draft, setDraft] = useState<OfferBlueprint | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getOfferAction(projectId).then((result) => {
      if (!active) return;
      setLoading(false);
      if (!result.ok) {
        setError(result.error ?? "The offer could not be loaded.");
        return;
      }
      setOffer(result.offer ?? null);
      setDraft(result.offer?.blueprint ?? null);
    });
    return () => {
      active = false;
    };
  }, [projectId]);

  async function build() {
    setRunning(true);
    setError(null);
    setNotice(null);
    const result = await buildOfferAction(projectId);
    setRunning(false);
    if (!result.ok || !result.offer) {
      setError(result.error ?? "The offer could not be built.");
      return;
    }
    setOffer(result.offer);
    setDraft(result.offer.blueprint);
  }

  async function save() {
    if (!offer || !draft) return;
    setRunning(true);
    setError(null);
    const result = await saveOfferAction({ projectId, outputId: offer.id, blueprint: draft });
    setRunning(false);
    if (!result.ok || !result.offer) {
      setError(result.error ?? "The offer could not be saved.");
      return;
    }
    setOffer(result.offer);
    setDraft(result.offer.blueprint);
    setNotice("Edits saved on your account.");
  }

  async function decide(decision: "approved" | "rejected") {
    if (!offer) return;
    setRunning(true);
    setError(null);
    const result = await decideOfferAction({ projectId, outputId: offer.id, decision });
    setRunning(false);
    if (!result.ok || !result.offer) {
      setError(result.error ?? "That decision could not be saved.");
      return;
    }
    setOffer(result.offer);
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-lg font-semibold text-foreground">Build my offer</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted">
        This writes a first offer from the accepted content plan. It does not research prices, take payment, or claim the offer is selling.
      </p>
      {loading ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-muted" aria-busy="true">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          Loading the offer…
        </p>
      ) : (
        <>
          <button
            type="button"
            className="mt-4 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            disabled={running}
            onClick={() => void build()}
          >
            {running ? "Building…" : offer ? "Build the offer again" : "Build offer"}
          </button>
          {error ? <p role="alert" className="mt-3 text-sm text-red-700">{error}</p> : null}
          {notice ? <p role="status" className="mt-3 text-sm text-primary">{notice}</p> : null}
          {draft && offer ? (
            <OfferEditor
              draft={draft}
              status={offer.status}
              warnings={offer.warnings}
              busy={running}
              onChange={setDraft}
              onSave={() => void save()}
              onDecide={(decision) => void decide(decision)}
            />
          ) : null}
        </>
      )}
    </section>
  );
}

function OfferEditor({
  draft,
  status,
  warnings,
  busy,
  onChange,
  onSave,
  onDecide,
}: {
  draft: OfferBlueprint;
  status: OfferView["status"];
  warnings: string[];
  busy: boolean;
  onChange: (blueprint: OfferBlueprint) => void;
  onSave: () => void;
  onDecide: (decision: "approved" | "rejected") => void;
}) {
  function setText<K extends "offerName" | "targetCustomer" | "problemStatement" | "transformation" | "valueProposition" | "description" | "deliveryModel" | "pricingRationale" | "differentiation" | "recurring" | "validationStrategy">(
    key: K,
    value: string,
  ) {
    onChange({ ...draft, [key]: value });
  }

  function setList(key: "deliverables" | "pricingOptions" | "objections" | "upsells" | "crossSells", value: string) {
    onChange({
      ...draft,
      [key]: value.split("\n").map((line) => line.trim()).filter(Boolean),
    });
  }

  return (
    <div className="mt-6 space-y-4 border-t border-border pt-5">
      {warnings.map((warning) => (
        <p key={warning} className="text-sm text-muted">{warning}</p>
      ))}
      <Text label="Offer name" value={draft.offerName} onChange={(value) => setText("offerName", value)} />
      <Text label="Customer" value={draft.targetCustomer} onChange={(value) => setText("targetCustomer", value)} rows={2} />
      <Text label="Problem" value={draft.problemStatement} onChange={(value) => setText("problemStatement", value)} rows={3} />
      <Text label="Change you hope the customer gets" value={draft.transformation} onChange={(value) => setText("transformation", value)} rows={3} />
      <Text label="Value proposition" value={draft.valueProposition} onChange={(value) => setText("valueProposition", value)} rows={3} />
      <Text label="What is included" value={draft.description} onChange={(value) => setText("description", value)} rows={3} />
      <Lines label="Deliverables" value={draft.deliverables} onChange={(value) => setList("deliverables", value)} />
      <Text label="How it would be delivered" value={draft.deliveryModel} onChange={(value) => setText("deliveryModel", value)} rows={3} />
      <Lines label="Pricing tests" value={draft.pricingOptions} onChange={(value) => setList("pricingOptions", value)} />
      <Text label="Why this price is not validated" value={draft.pricingRationale} onChange={(value) => setText("pricingRationale", value)} rows={3} />
      <Text label="Difference from other options" value={draft.differentiation} onChange={(value) => setText("differentiation", value)} rows={3} />
      <Lines label="Objections to answer honestly" value={draft.objections} onChange={(value) => setList("objections", value)} />
      <Lines label="Upsell" value={draft.upsells} onChange={(value) => setList("upsells", value)} rows={2} />
      <Lines label="Cross-sell" value={draft.crossSells} onChange={(value) => setList("crossSells", value)} rows={2} />
      <Text label="Repeat payment" value={draft.recurring} onChange={(value) => setText("recurring", value)} rows={2} />
      <Text label="How to test the offer" value={draft.validationStrategy} onChange={(value) => setText("validationStrategy", value)} rows={3} />
      {status === "ready" ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="rounded-full border border-border px-4 py-2 text-sm font-semibold disabled:opacity-60" disabled={busy} onClick={onSave}>Save edits</button>
          <button type="button" className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60" disabled={busy} onClick={() => onDecide("approved")}>Accept this offer</button>
          <button type="button" className="rounded-full border border-border px-4 py-2 text-sm font-semibold disabled:opacity-60" disabled={busy} onClick={() => onDecide("rejected")}>Reject this offer</button>
        </div>
      ) : null}
      {status === "approved" ? (
        <p className="text-sm text-primary">You accepted this offer. Build my revenue system is the next section on this page. No checkout was created.</p>
      ) : null}
      {status === "rejected" ? (
        <p className="text-sm text-foreground">You rejected this offer. Change the saved idea or content plan, then build it again.</p>
      ) : null}
    </div>
  );
}

function Text({
  label,
  value,
  onChange,
  rows = 1,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
}) {
  return (
    <label className="block text-sm font-semibold text-foreground">
      {label}
      <textarea className={fieldClass} rows={rows} value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function Lines({
  label,
  value,
  onChange,
  rows = 4,
}: {
  label: string;
  value: string[];
  onChange: (value: string) => void;
  rows?: number;
}) {
  return (
    <label className="block text-sm font-semibold text-foreground">
      {label}
      <textarea className={fieldClass} rows={rows} value={value.join("\n")} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}
