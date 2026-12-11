"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import {
  buildConversionAction,
  decideConversionAction,
  getConversionAction,
  saveConversionAction,
  type ConversionView,
} from "@/lib/auth/startup-conversion-actions";
import type { ConversionSystem } from "@/lib/startup/conversion-system";

const fieldClass =
  "mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

export function ConversionPanel({ projectId }: { projectId: string }) {
  const [record, setRecord] = useState<ConversionView | null>(null);
  const [draft, setDraft] = useState<ConversionSystem | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getConversionAction(projectId).then((result) => {
      if (!active) return;
      setLoading(false);
      if (!result.ok) {
        setError(result.error ?? "The sales system could not be loaded.");
        return;
      }
      setRecord(result.conversion ?? null);
      setDraft(result.conversion?.system ?? null);
    });
    return () => {
      active = false;
    };
  }, [projectId]);

  async function build() {
    setRunning(true);
    setError(null);
    setNotice(null);
    const result = await buildConversionAction(projectId);
    setRunning(false);
    if (!result.ok || !result.conversion) {
      setError(result.error ?? "The sales system could not be built.");
      return;
    }
    setRecord(result.conversion);
    setDraft(result.conversion.system);
  }

  async function save() {
    if (!record || !draft) return;
    setRunning(true);
    setError(null);
    const result = await saveConversionAction({ projectId, outputId: record.id, system: draft });
    setRunning(false);
    if (!result.ok || !result.conversion) {
      setError(result.error ?? "The sales system could not be saved.");
      return;
    }
    setRecord(result.conversion);
    setDraft(result.conversion.system);
    setNotice("Edits saved on your account.");
  }

  async function decide(decision: "approved" | "rejected") {
    if (!record) return;
    setRunning(true);
    setError(null);
    const result = await decideConversionAction({ projectId, outputId: record.id, decision });
    setRunning(false);
    if (!result.ok || !result.conversion) {
      setError(result.error ?? "That decision could not be saved.");
      return;
    }
    setRecord(result.conversion);
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-lg font-semibold text-foreground">Build my revenue system</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted">
        This plans how a reply becomes a paid first piece of work. It uses the accepted offer. No page, checkout, or automatic message is created.
      </p>
      {loading ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-muted" aria-busy="true">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          Loading the sales system…
        </p>
      ) : (
        <>
          <button
            type="button"
            className="mt-4 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            disabled={running}
            onClick={() => void build()}
          >
            {running ? "Building…" : record ? "Build the sales system again" : "Build sales system"}
          </button>
          {error ? <p role="alert" className="mt-3 text-sm text-red-700">{error}</p> : null}
          {notice ? <p role="status" className="mt-3 text-sm text-primary">{notice}</p> : null}
          {draft && record ? (
            <Editor
              draft={draft}
              status={record.status}
              warnings={record.warnings}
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

function Editor({
  draft,
  status,
  warnings,
  busy,
  onChange,
  onSave,
  onDecide,
}: {
  draft: ConversionSystem;
  status: ConversionView["status"];
  warnings: string[];
  busy: boolean;
  onChange: (system: ConversionSystem) => void;
  onSave: () => void;
  onDecide: (decision: "approved" | "rejected") => void;
}) {
  function setText<K extends "traffic" | "contentLink" | "leadMagnet" | "leadCapture" | "landingCopy" | "cta" | "salesProcess" | "paymentNote" | "onboarding" | "retention">(
    key: K,
    value: string,
  ) {
    onChange({ ...draft, [key]: value });
  }

  function setList(key: "journey" | "landingStructure" | "formFields" | "crmStages" | "followUp" | "kpis" | "checklist", value: string) {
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
      <Lines label="Customer path" value={draft.journey} onChange={(value) => setList("journey", value)} />
      <Text label="Where the first attention comes from" value={draft.traffic} onChange={(value) => setText("traffic", value)} />
      <Text label="How this uses the content plan" value={draft.contentLink} onChange={(value) => setText("contentLink", value)} rows={2} />
      <Text label="Note before someone pays" value={draft.leadMagnet} onChange={(value) => setText("leadMagnet", value)} rows={3} />
      <Text label="What to ask for" value={draft.leadCapture} onChange={(value) => setText("leadCapture", value)} rows={2} />
      <Lines label="Page structure, if you later publish a page" value={draft.landingStructure} onChange={(value) => setList("landingStructure", value)} />
      <Text label="Page words you can copy elsewhere" value={draft.landingCopy} onChange={(value) => setText("landingCopy", value)} rows={4} />
      <Text label="Call to action" value={draft.cta} onChange={(value) => setText("cta", value)} rows={2} />
      <Lines label="Details to collect" value={draft.formFields} onChange={(value) => setList("formFields", value)} rows={4} />
      <Lines label="CRM labels to use yourself" value={draft.crmStages} onChange={(value) => setList("crmStages", value)} />
      <Lines label="Follow-up you send yourself" value={draft.followUp} onChange={(value) => setList("followUp", value)} />
      <Text label="Sale" value={draft.salesProcess} onChange={(value) => setText("salesProcess", value)} rows={3} />
      <Text label="Payment" value={draft.paymentNote} onChange={(value) => setText("paymentNote", value)} rows={3} />
      <Text label="After payment" value={draft.onboarding} onChange={(value) => setText("onboarding", value)} rows={2} />
      <Text label="After delivery" value={draft.retention} onChange={(value) => setText("retention", value)} rows={2} />
      <Lines label="Numbers to count yourself" value={draft.kpis} onChange={(value) => setList("kpis", value)} />
      <Lines label="Checklist" value={draft.checklist} onChange={(value) => setList("checklist", value)} />
      <div>
        <h3 className="text-sm font-semibold text-foreground">Tools</h3>
        <ul className="mt-2 space-y-2">
          {draft.tools.map((tool) => (
            <li key={tool.name} className="text-sm leading-relaxed text-foreground">
              <span className="font-semibold">{tool.name}.</span> {tool.rationale}{" "}
              {tool.href ? (
                <Link href={tool.href} className="font-semibold text-primary hover:underline">Open</Link>
              ) : (
                <span className="text-muted">
                  {tool.status === "not-built" ? "Not built in AfriGrow." : "Use your own account."}
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
      {status === "ready" ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="rounded-full border border-border px-4 py-2 text-sm font-semibold disabled:opacity-60" disabled={busy} onClick={onSave}>Save edits</button>
          <button type="button" className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60" disabled={busy} onClick={() => onDecide("approved")}>Accept this system</button>
          <button type="button" className="rounded-full border border-border px-4 py-2 text-sm font-semibold disabled:opacity-60" disabled={busy} onClick={() => onDecide("rejected")}>Reject this system</button>
        </div>
      ) : null}
      {status === "approved" ? (
        <p className="text-sm text-primary">You accepted this system. Gather the record is the next section. No checkout was created.</p>
      ) : null}
      {status === "rejected" ? (
        <p className="text-sm text-foreground">You rejected this system. Change the offer, then build it again.</p>
      ) : null}
    </div>
  );
}

function Text({ label, value, onChange, rows = 2 }: { label: string; value: string; onChange: (value: string) => void; rows?: number }) {
  return (
    <label className="block text-sm font-semibold text-foreground">
      {label}
      <textarea className={fieldClass} rows={rows} value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function Lines({ label, value, onChange, rows = 5 }: { label: string; value: string[]; onChange: (value: string) => void; rows?: number }) {
  return (
    <label className="block text-sm font-semibold text-foreground">
      {label}
      <textarea className={fieldClass} rows={rows} value={value.join("\n")} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}
