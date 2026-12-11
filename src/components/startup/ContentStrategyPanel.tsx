"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import {
  buildContentStrategyAction,
  decideContentStrategyAction,
  getContentStrategyAction,
  saveContentStrategyAction,
  type ContentStrategyView,
} from "@/lib/auth/startup-content-actions";
import type { ContentStrategyPack } from "@/lib/startup/content-strategy";

const fieldClass =
  "mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

export function ContentStrategyPanel({ projectId }: { projectId: string }) {
  const [strategy, setStrategy] = useState<ContentStrategyView | null>(null);
  const [draft, setDraft] = useState<ContentStrategyPack | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getContentStrategyAction(projectId).then((result) => {
      if (!active) return;
      setLoading(false);
      if (!result.ok) {
        setError(result.error ?? "The content plan could not be loaded.");
        return;
      }
      setStrategy(result.strategy ?? null);
      setDraft(result.strategy?.pack ?? null);
    });
    return () => {
      active = false;
    };
  }, [projectId]);

  async function build() {
    setRunning(true);
    setError(null);
    setNotice(null);
    const result = await buildContentStrategyAction(projectId);
    setRunning(false);
    if (!result.ok || !result.strategy) {
      setError(result.error ?? "The content plan could not be built.");
      return;
    }
    setStrategy(result.strategy);
    setDraft(result.strategy.pack);
  }

  async function save() {
    if (!strategy || !draft) return;
    setRunning(true);
    setError(null);
    setNotice(null);
    const result = await saveContentStrategyAction({
      projectId,
      outputId: strategy.id,
      pack: draft,
    });
    setRunning(false);
    if (!result.ok || !result.strategy) {
      setError(result.error ?? "The content plan could not be saved.");
      return;
    }
    setStrategy(result.strategy);
    setDraft(result.strategy.pack);
    setNotice("Edits saved on your account.");
  }

  async function decide(decision: "approved" | "rejected") {
    if (!strategy) return;
    setRunning(true);
    setError(null);
    const result = await decideContentStrategyAction({
      projectId,
      outputId: strategy.id,
      decision,
    });
    setRunning(false);
    if (!result.ok || !result.strategy) {
      setError(result.error ?? "That decision could not be saved.");
      return;
    }
    setStrategy(result.strategy);
    setDraft(result.strategy.pack);
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-lg font-semibold text-foreground">Attract my customers</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted">
        This builds a content plan from the saved profile and the market check. It does not call a model, publish a post, or prove that anyone will respond. Rewrite the lines in the language you saved before you use them.
      </p>
      {loading ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-muted" aria-busy="true">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          Loading the content plan…
        </p>
      ) : (
        <>
          <button
            type="button"
            className="mt-4 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            disabled={running}
            onClick={() => void build()}
          >
            {running ? "Building…" : strategy ? "Build the plan again" : "Build content plan"}
          </button>
          {error ? (
            <p role="alert" className="mt-3 text-sm text-red-700">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p role="status" className="mt-3 text-sm text-primary">
              {notice}
            </p>
          ) : null}
          {draft && strategy ? (
            <PlanEditor
              draft={draft}
              status={strategy.status}
              warnings={strategy.warnings}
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

function PlanEditor({
  draft,
  status,
  warnings,
  busy,
  onChange,
  onSave,
  onDecide,
}: {
  draft: ContentStrategyPack;
  status: ContentStrategyView["status"];
  warnings: string[];
  busy: boolean;
  onChange: (pack: ContentStrategyPack) => void;
  onSave: () => void;
  onDecide: (decision: "approved" | "rejected") => void;
}) {
  function setText<K extends "audienceSummary" | "positioning" | "cta" | "offerAlignment" | "languageNote">(
    key: K,
    value: string,
  ) {
    onChange({ ...draft, [key]: value });
  }

  function setList(key: "painPoints" | "pillars" | "angles" | "hooks" | "titles" | "shortScripts" | "longOutlines" | "calendar", value: string) {
    onChange({
      ...draft,
      [key]: value
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
    });
  }

  return (
    <div className="mt-6 space-y-4 border-t border-border pt-5">
      {warnings.map((warning) => (
        <p key={warning} className="text-sm text-muted">
          {warning}
        </p>
      ))}
      <p className="text-sm leading-relaxed text-foreground">{draft.languageNote}</p>
      <label className="block text-sm font-semibold text-foreground">
        Audience
        <textarea className={fieldClass} rows={2} value={draft.audienceSummary} onChange={(event) => setText("audienceSummary", event.target.value)} />
      </label>
      <label className="block text-sm font-semibold text-foreground">
        Positioning
        <textarea className={fieldClass} rows={3} value={draft.positioning} onChange={(event) => setText("positioning", event.target.value)} />
      </label>
      <ListField label="Pain points from your answers" value={draft.painPoints} onChange={(value) => setList("painPoints", value)} />
      <ListField label="Content pillars" value={draft.pillars} onChange={(value) => setList("pillars", value)} />
      <ListField label="Content angles" value={draft.angles} onChange={(value) => setList("angles", value)} />
      <ListField label="Hooks" value={draft.hooks} onChange={(value) => setList("hooks", value)} />
      <ListField label="Titles" value={draft.titles} onChange={(value) => setList("titles", value)} />
      <ListField label="Short scripts" value={draft.shortScripts} onChange={(value) => setList("shortScripts", value)} rows={8} />
      <ListField label="Longer outlines" value={draft.longOutlines} onChange={(value) => setList("longOutlines", value)} rows={6} />
      <ListField label="Seven-day starter" value={draft.calendar} onChange={(value) => setList("calendar", value)} />
      <label className="block text-sm font-semibold text-foreground">
        Call to action
        <textarea className={fieldClass} rows={2} value={draft.cta} onChange={(event) => setText("cta", event.target.value)} />
      </label>
      <label className="block text-sm font-semibold text-foreground">
        How this connects to the offer
        <textarea className={fieldClass} rows={3} value={draft.offerAlignment} onChange={(event) => setText("offerAlignment", event.target.value)} />
      </label>
      <div>
        <h3 className="text-sm font-semibold text-foreground">Where to publish</h3>
        <ul className="mt-2 space-y-2">
          {draft.platforms.map((platform) => (
            <li key={platform.name} className="text-sm leading-relaxed text-foreground">
              <span className="font-semibold">{platform.name}.</span> {platform.rationale}{" "}
              {platform.status === "in-afrigrow" ? (
                <Link href="/dashboard/marketing" className="font-semibold text-primary hover:underline">
                  Open Marketing
                </Link>
              ) : (
                <span className="text-muted">This is not connected inside AfriGrow Hub.</span>
              )}
            </li>
          ))}
        </ul>
      </div>
      {status === "ready" ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="rounded-full border border-border px-4 py-2 text-sm font-semibold disabled:opacity-60" disabled={busy} onClick={onSave}>
            Save edits
          </button>
          <button type="button" className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60" disabled={busy} onClick={() => onDecide("approved")}>
            Accept this plan
          </button>
          <button type="button" className="rounded-full border border-border px-4 py-2 text-sm font-semibold disabled:opacity-60" disabled={busy} onClick={() => onDecide("rejected")}>
            Reject this plan
          </button>
        </div>
      ) : null}
      {status === "approved" ? (
        <p className="text-sm text-primary">You accepted this plan. Build my offer is the next section on this page.</p>
      ) : null}
      {status === "rejected" ? (
        <p className="text-sm text-foreground">You rejected this plan. Build it again after you change the saved idea or the market check.</p>
      ) : null}
    </div>
  );
}

function ListField({
  label,
  value,
  onChange,
  rows = 5,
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
