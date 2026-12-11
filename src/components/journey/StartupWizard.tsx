"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Loader2, Plus, Trash2 } from "lucide-react";
import { DashboardPageLayout } from "@/components/dashboard/DashboardPageLayout";
import { marketingFieldBorderClass } from "@/components/dashboard/DashboardPageCanvas";
import { getStartupDraftAction, saveStartupDraftAction } from "@/lib/auth/startup-actions";
import {
  STARTUP_ANSWER_LIMIT,
  STARTUP_EXTRA_LIMIT,
  STARTUP_HEADING_LIMIT,
  STARTUP_STEPS,
  type StartupAnswers,
  type StartupExtra,
} from "@/lib/journey/startup-steps";

const fieldClass = `mt-2 w-full rounded-xl bg-card px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 ${marketingFieldBorderClass}`;

export function StartupWizard({ embedded = false }: { embedded?: boolean }) {
  const [title, setTitle] = useState("");
  const [answers, setAnswers] = useState<StartupAnswers>({});
  const [extras, setExtras] = useState<StartupExtra[]>([]);
  const [extraHeading, setExtraHeading] = useState("");
  const [extraBody, setExtraBody] = useState("");
  const [stepIndex, setStepIndex] = useState(0);
  const [summary, setSummary] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    void getStartupDraftAction().then((result) => {
      if (!active) return;
      setLoading(false);
      if (!result.ok || !result.draft) {
        setError(result.error ?? "The draft could not be loaded.");
        return;
      }
      setTitle(result.draft.title);
      setAnswers(result.draft.answers);
      setExtras(result.draft.extras);
      setStepIndex(result.draft.currentStep);
      setSummary(result.draft.summary);
    });
    return () => {
      active = false;
    };
  }, []);

  const step = STARTUP_STEPS[stepIndex];
  const filled = STARTUP_STEPS.filter((item) => (answers[item.key] ?? "").trim()).length;

  function extrasForSave(explicit?: StartupExtra[]): StartupExtra[] | null {
    if (explicit) return explicit;
    const heading = extraHeading.trim();
    const body = extraBody.trim();
    if (!heading && !body) return extras;
    if (!heading) {
      setError("Give the new section a heading, or clear both boxes.");
      return null;
    }
    if (!body) {
      setError("Write what you want to record, or clear both boxes.");
      return null;
    }
    if (extras.length >= STARTUP_EXTRA_LIMIT) {
      setError(`You can add up to ${STARTUP_EXTRA_LIMIT} of your own sections.`);
      return null;
    }
    return [...extras, { id: crypto.randomUUID(), heading, body }];
  }

  async function save(nextIndex = stepIndex, explicitExtras?: StartupExtra[]) {
    const nextExtras = extrasForSave(explicitExtras);
    if (!nextExtras) return false;
    const includePending = explicitExtras === undefined && nextExtras.length > extras.length;

    setSaving(true);
    setError(null);
    setSaved(false);
    const result = await saveStartupDraftAction({
      title,
      stepKey: step.key,
      value: answers[step.key] ?? "",
      currentStep: nextIndex,
      extras: nextExtras,
    });
    setSaving(false);
    if (!result.ok || !result.draft) {
      setError(result.error ?? "The draft could not be saved.");
      return false;
    }
    setAnswers(result.draft.answers);
    setExtras(result.draft.extras);
    setSummary(result.draft.summary);
    if (includePending) {
      setExtraHeading("");
      setExtraBody("");
    }
    setSaved(true);
    return true;
  }

  async function addExtra() {
    const heading = extraHeading.trim();
    const body = extraBody.trim();
    if (!heading) {
      setError("Give the new section a heading.");
      return;
    }
    if (!body) {
      setError("Write the information you want in that section.");
      return;
    }
    if (extras.length >= STARTUP_EXTRA_LIMIT) {
      setError(`You can add up to ${STARTUP_EXTRA_LIMIT} of your own sections.`);
      return;
    }
    const next = [...extras, { id: crypto.randomUUID(), heading, body }];
    const ok = await save(stepIndex, next);
    if (ok) {
      setExtraHeading("");
      setExtraBody("");
    }
  }

  async function go(nextIndex: number) {
    const ok = await save(nextIndex);
    if (ok) setStepIndex(nextIndex);
  }

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
    } catch {
      setError("Copy failed in this browser. Select the summary and copy it manually.");
    }
  }

  const body = loading ? (
        <div className="flex items-center gap-2 text-sm text-muted" aria-busy="true">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          Loading your draft…
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          <form
            className="rounded-2xl border border-border bg-card p-5 lg:col-span-3"
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <label className="block text-sm font-semibold text-foreground" htmlFor="startup-title">
              Working title
            </label>
            <input
              id="startup-title"
              value={title}
              maxLength={120}
              onChange={(event) => setTitle(event.target.value)}
              className={fieldClass}
              placeholder="Name this draft"
            />
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-muted">
              Step {stepIndex + 1} of {STARTUP_STEPS.length} · {filled} answered
            </p>
            <h2 className="mt-1 text-lg font-semibold text-foreground">{step.title}</h2>
            <label className="mt-3 block text-sm text-muted" htmlFor="startup-answer">
              {step.prompt}
            </label>
            <textarea
              id="startup-answer"
              value={answers[step.key] ?? ""}
              maxLength={2000}
              rows={7}
              onChange={(event) =>
                setAnswers((current) => ({ ...current, [step.key]: event.target.value }))
              }
              className={fieldClass}
            />
            <div className="mt-6 border-t border-border pt-5">
              <h2 className="text-base font-semibold text-foreground">Add your own section</h2>
              <p className="mt-1 text-sm text-muted">
                Use this for anything the five steps do not cover, such as a team note, a licence, or a market you want to name.
              </p>
              {extras.length > 0 ? (
                <ul className="mt-4 space-y-3">
                  {extras.map((extra) => (
                    <li key={extra.id} className="rounded-xl border border-border p-3">
                      <div className="flex items-start justify-between gap-3">
                        <p className="font-semibold text-foreground">{extra.heading}</p>
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline disabled:opacity-60"
                          disabled={saving}
                          onClick={() => void save(stepIndex, extras.filter((item) => item.id !== extra.id))}
                        >
                          <Trash2 className="h-4 w-4" />
                          Remove
                        </button>
                      </div>
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted">{extra.body}</p>
                    </li>
                  ))}
                </ul>
              ) : null}
              <label className="mt-4 block text-sm font-semibold text-foreground" htmlFor="extra-heading">
                Heading
              </label>
              <input
                id="extra-heading"
                value={extraHeading}
                maxLength={STARTUP_HEADING_LIMIT}
                onChange={(event) => setExtraHeading(event.target.value)}
                className={fieldClass}
                placeholder="For example, Team"
              />
              <label className="mt-3 block text-sm font-semibold text-foreground" htmlFor="extra-body">
                What do you want to record?
              </label>
              <textarea
                id="extra-body"
                value={extraBody}
                maxLength={STARTUP_ANSWER_LIMIT}
                rows={4}
                onChange={(event) => setExtraBody(event.target.value)}
                className={fieldClass}
              />
              <button
                type="button"
                className="mt-3 inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold disabled:opacity-60"
                disabled={saving}
                onClick={() => void addExtra()}
              >
                <Plus className="h-4 w-4" />
                Add to the summary
              </button>
            </div>
            {error ? (
              <p role="alert" className="mt-3 text-sm text-red-700">
                {error}
              </p>
            ) : null}
            {saved ? <p className="mt-3 text-sm text-primary">Draft saved on your account.</p> : null}
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                className="rounded-full border border-border px-4 py-2 text-sm font-semibold disabled:opacity-60"
                disabled={saving || stepIndex === 0}
                onClick={() => void go(stepIndex - 1)}
              >
                Back
              </button>
              <button
                type="submit"
                className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                disabled={saving}
              >
                {saving ? "Saving…" : "Save draft"}
              </button>
              {stepIndex < STARTUP_STEPS.length - 1 ? (
                <button
                  type="button"
                  className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                  disabled={saving}
                  onClick={() => void go(stepIndex + 1)}
                >
                  Save and continue
                </button>
              ) : null}
            </div>
          </form>

          <section className="rounded-2xl border border-border bg-card p-5 lg:col-span-2">
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-semibold text-foreground">Draft summary</h2>
              <button
                type="button"
                onClick={() => void copySummary()}
                className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              Generated label: assembled from your answers. Not a verified forecast.
            </p>
            <pre className="mt-3 whitespace-pre-wrap font-sans text-sm leading-relaxed text-foreground">
              {summary || "Your summary will appear here after the draft loads."}
            </pre>
          </section>
        </div>
      );

  if (embedded) return body;

  return (
    <DashboardPageLayout
      title="Launch My Startup"
      description="The five steps are a guide. Add any other section you want and it stays in the saved summary. The summary is assembled from what you write. It is not a forecast, legal advice, or a guaranteed outcome."
    >
      {body}
    </DashboardPageLayout>
  );
}
