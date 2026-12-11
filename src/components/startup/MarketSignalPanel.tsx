"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  decideMarketSignalAction,
  getMarketSignalAction,
  runMarketSignalAction,
  type MarketSignalView,
} from "@/lib/auth/startup-research-actions";
import { sourcesInReport } from "@/lib/startup/market-signal";

export function MarketSignalPanel({
  projectId,
  hasIdea,
}: {
  projectId: string;
  hasIdea: boolean;
}) {
  const [signal, setSignal] = useState<MarketSignalView | null>(null);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getMarketSignalAction(projectId).then((result) => {
      if (!active) return;
      setLoading(false);
      if (!result.ok) {
        setError(result.error ?? "The market check could not be loaded.");
        return;
      }
      setSignal(result.signal ?? null);
    });
    return () => {
      active = false;
    };
  }, [projectId]);

  async function run() {
    setRunning(true);
    setError(null);
    const result = await runMarketSignalAction({ projectId, note });
    setRunning(false);
    if (!result.ok) {
      setError(result.error ?? "The market check could not be run.");
      return;
    }
    setSignal(result.signal ?? null);
    setNote("");
  }

  async function decide(decision: "approved" | "rejected") {
    if (!signal) return;
    setRunning(true);
    setError(null);
    const result = await decideMarketSignalAction({
      projectId,
      outputId: signal.id,
      decision,
    });
    setRunning(false);
    if (!result.ok || !result.signal) {
      setError(result.error ?? "That decision could not be saved.");
      return;
    }
    setSignal(result.signal);
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-lg font-semibold text-foreground">Validate my idea</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted">
        This uses the saved profile, not unsaved edits. When a Tavily key is set, it fetches up to two basic searches and stops at 1,000 free credits in a month. It does not call a model, treat a page as proof of demand, or take payment. The score is not a forecast.
      </p>

      {loading ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-muted" aria-busy="true">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          Loading the latest check…
        </p>
      ) : (
        <>
          {!hasIdea ? (
            <p className="mt-4 text-sm text-foreground">Save a business idea before running this check.</p>
          ) : (
            <div className="mt-4 space-y-3">
              <label className="block text-sm font-semibold text-foreground" htmlFor="market-note">
                Anything the check should keep in mind <span className="font-normal text-muted">(optional)</span>
              </label>
              <textarea
                id="market-note"
                value={note}
                maxLength={500}
                rows={3}
                onChange={(event) => setNote(event.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                placeholder="For example, I am testing this with churches in Lagos."
              />
              <button
                type="button"
                className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                disabled={running}
                onClick={() => void run()}
              >
                {running ? "Running check…" : signal ? "Run the check again" : "Run market check"}
              </button>
            </div>
          )}

          {error ? (
            <p role="alert" className="mt-3 text-sm text-red-700">
              {error}
            </p>
          ) : null}

          {signal?.report ? <ReportView signal={signal} busy={running} onDecide={(decision) => void decide(decision)} /> : null}
        </>
      )}
    </section>
  );
}

function ReportView({
  signal,
  busy,
  onDecide,
}: {
  signal: MarketSignalView;
  busy: boolean;
  onDecide: (decision: "approved" | "rejected") => void;
}) {
  const report = signal.report;
  if (!report) return null;

  return (
    <div className="mt-6 space-y-5 border-t border-border pt-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Opportunity score</p>
          <p className="mt-1 text-4xl font-bold text-foreground">
            {report.totalScore}
            <span className="text-lg font-semibold text-muted"> / 100</span>
          </p>
          <p className="mt-1 text-sm text-muted">
            {report.researchMode === "tavily"
              ? "Pages were retrieved with Tavily. High uncertainty. Those pages were not treated as measured demand."
              : report.researchMode === "answers-only"
                ? "Assembled from your saved answers. No model was used. High uncertainty. Demand was not confirmed."
                : "A model organised your answers. No web page was checked. High uncertainty. Demand was not confirmed."}
          </p>
        </div>
        <p className="rounded-full bg-primary-light px-3 py-1 text-sm font-semibold text-primary">
          {report.verdictLabel}
        </p>
      </div>
      <ul className="space-y-3">
        {report.scores.map((row) => (
          <li key={row.key}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="font-semibold text-foreground">{row.label}</span>
              <span className="text-muted">
                {row.score} / {row.max}
              </span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-primary-light" aria-hidden>
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${Math.round((row.score / row.max) * 100)}%` }}
              />
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted">{row.reason}</p>
          </li>
        ))}
      </ul>
      <p className="text-sm leading-relaxed text-foreground">{report.verdictReason}</p>
      <EvidenceList sources={sourcesInReport(report)} />
      <ReportList title="Demand" items={report.demandSignals} />
      <ReportList title="Pricing" items={report.pricingSignals} />
      <ReportList title="Problem" items={[report.problemStatement]} />
      <ReportList title="Customers" items={report.customerSegments} />
      <ReportList title="Pain points from your words" items={report.painPoints} />
      <ReportList title="Assumptions" items={report.assumptions} />
      <ReportList title="Risks" items={report.risks} />
      <ReportList title="Barriers named from your answers" items={report.barriers} />
      <ReportList title="What to test next" items={report.validationTasks} />
      <p className="text-sm leading-relaxed text-muted">{report.countryNote}</p>
      {signal.warnings.map((warning) => (
        <p key={warning} className="text-sm text-muted">
          {warning}
        </p>
      ))}
      {signal.status === "ready" ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            disabled={busy}
            onClick={() => onDecide("approved")}
          >
            Accept this check
          </button>
          <button
            type="button"
            className="rounded-full border border-border px-4 py-2 text-sm font-semibold disabled:opacity-60"
            disabled={busy}
            onClick={() => onDecide("rejected")}
          >
            Reject this check
          </button>
        </div>
      ) : null}
      {signal.status === "approved" ? (
        <p className="text-sm text-primary">
          You accepted this check. Attract my customers is the next section.
        </p>
      ) : null}
      {signal.status === "rejected" ? (
        <p className="text-sm text-foreground">
          You rejected this check. Change the saved idea and run it again if you want another pass.
        </p>
      ) : null}
    </div>
  );
}

function safeHref(value: string): string {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return "";
    return url.toString();
  } catch {
    return "";
  }
}

function EvidenceList({ sources }: { sources: ReturnType<typeof sourcesInReport> }) {
  if (sources.length === 0) return null;
  return (
    <div>
      <h3 className="text-sm font-semibold text-foreground">Research evidence</h3>
      <ul className="mt-2 space-y-3">
        {sources.map((source) => (
          <li key={source.url} className="text-sm leading-relaxed text-foreground">
            {safeHref(source.url) ? (
              <a href={safeHref(source.url)} className="font-semibold text-primary hover:underline" target="_blank" rel="noopener noreferrer">
                {source.title}
              </a>
            ) : (
              <p className="font-semibold">{source.title}</p>
            )}
            <p className="text-muted">{source.publishedDate}</p>
            {source.excerpt ? <p>{source.excerpt}</p> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function ReportList({ title, items }: { title: string; items: string[] }) {
  const filled = items.filter((item) => item.trim());
  if (filled.length === 0) return null;
  return (
    <div>
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-sm leading-relaxed text-foreground">
        {filled.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
