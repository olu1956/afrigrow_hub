"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { buildLaunchAction, decideLaunchAction, getLaunchAction, type LaunchView } from "@/lib/auth/startup-launch-actions";
import type { LaunchCheckState, LaunchPlan } from "@/lib/startup/launch-plan";
import type { RevenuePack } from "@/lib/startup/revenue-pack";

const STATE_LABEL: Record<LaunchCheckState, string> = {
  "from-record": "From your record",
  "your-action": "You do this",
  "left-blank": "Left blank",
};

export function LaunchPanel({ projectId }: { projectId: string }) {
  const [launch, setLaunch] = useState<LaunchView | null>(null);
  const [record, setRecord] = useState<RevenuePack | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getLaunchAction(projectId).then((result) => {
      if (!active) return;
      setLoading(false);
      if (!result.ok) {
        setError(result.error ?? "The checklist could not be loaded.");
        return;
      }
      setLaunch(result.launch ?? null);
      setRecord(result.record ?? null);
    });
    return () => {
      active = false;
    };
  }, [projectId]);

  async function build() {
    setRunning(true);
    setError(null);
    const result = await buildLaunchAction(projectId);
    setRunning(false);
    if (!result.ok || !result.launch) {
      setError(result.error ?? "The checklist could not be built.");
      return;
    }
    setLaunch(result.launch);
    setRecord(result.record ?? null);
  }

  async function decide(decision: "approved" | "rejected") {
    if (!launch) return;
    setRunning(true);
    setError(null);
    const result = await decideLaunchAction({ projectId, outputId: launch.id, decision });
    setRunning(false);
    if (!result.ok || !result.launch) {
      setError(result.error ?? "That decision could not be saved.");
      return;
    }
    setLaunch(result.launch);
    setRecord(result.record ?? null);
  }

  const plan = launch?.plan ?? null;

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-lg font-semibold text-foreground">Launch support</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted">
        This checklist copies the accepted revenue record. It names the first customers, the message, the offer, and the follow-up already saved. It does not register a company, publish a page, send a message, or open a checkout. Tax, licensing, and registration stay blank.
      </p>
      {loading ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-muted" aria-busy="true">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          Loading the checklist…
        </p>
      ) : (
        <>
          {!record ? (
            <p className="mt-4 text-sm leading-relaxed text-muted">
              Accept the revenue record in the section above before building this checklist.
            </p>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              disabled={running || !record}
              onClick={() => void build()}
            >
              {running ? "Building…" : plan ? "Build the checklist again" : "Build the checklist"}
            </button>
            {plan ? (
              <>
                <button
                  type="button"
                  className="rounded-full border border-border px-4 py-2 text-sm font-semibold disabled:opacity-60"
                  disabled={running}
                  onClick={() => downloadLaunch(plan, record)}
                >
                  {record ? "Download checklist and record" : "Download this checklist"}
                </button>
                <button
                  type="button"
                  className="rounded-full border border-border px-4 py-2 text-sm font-semibold disabled:opacity-60"
                  disabled={running}
                  onClick={() => {
                    if (!printLaunch(plan, record)) {
                      setError("Allow a new window to print this checklist. The same checklist is on this page.");
                    }
                  }}
                >
                  Print this checklist
                </button>
              </>
            ) : null}
          </div>
          {error ? (
            <p role="alert" className="mt-3 text-sm text-red-700">
              {error}
            </p>
          ) : null}
          {plan && launch ? (
            <Checklist plan={plan} status={launch.status} warnings={launch.warnings} busy={running} onDecide={(decision) => void decide(decision)} />
          ) : null}
        </>
      )}
    </section>
  );
}

function Checklist({
  plan,
  status,
  warnings,
  busy,
  onDecide,
}: {
  plan: LaunchPlan;
  status: LaunchView["status"];
  warnings: string[];
  busy: boolean;
  onDecide: (decision: "approved" | "rejected") => void;
}) {
  return (
    <div className="mt-6 space-y-5 border-t border-border pt-5">
      {warnings.map((warning) => (
        <p key={warning} className="text-sm text-muted">
          {warning}
        </p>
      ))}
      <Field label="First customers" text={plan.customers} />
      <Field label="Message to send" text={plan.message} />
      <Field label="Offer to use" text={plan.offerToUse} />
      <Field label="Follow-up path" text={plan.followUp} />
      <div>
        <h3 className="text-sm font-semibold text-foreground">Where this stays in AfriGrow</h3>
        <ul className="mt-2 space-y-2">
          <li className="text-sm leading-relaxed text-foreground">
            <Link href="/dashboard/marketing" className="font-semibold text-primary hover:underline">
              Marketing drafts
            </Link>
            . Draft a post. It does not publish the post.
          </li>
          <li className="text-sm leading-relaxed text-foreground">
            <Link href="/dashboard/crm" className="font-semibold text-primary hover:underline">
              CRM contacts
            </Link>
            . Save a person and a follow-up. Messages are not sent automatically.
          </li>
          <li className="text-sm leading-relaxed text-foreground">
            <Link href="/dashboard/payments" className="font-semibold text-primary hover:underline">
              Invoices
            </Link>
            . Write payment terms. AfriGrow does not collect or confirm the money.
          </li>
        </ul>
      </div>
      <div>
        <h3 className="text-sm font-semibold text-foreground">Checklist</h3>
        <ul className="mt-3 space-y-3">
          {plan.checks.map((item) => (
            <li key={item.label}>
              <p className="text-sm font-semibold text-foreground">
                {item.label}{" "}
                <span className="font-normal text-muted">· {STATE_LABEL[item.state]}</span>
              </p>
              <p className="mt-1 text-sm leading-relaxed text-foreground">{item.detail}</p>
            </li>
          ))}
        </ul>
      </div>
      {status === "ready" ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            disabled={busy}
            onClick={() => onDecide("approved")}
          >
            Accept this checklist
          </button>
          <button
            type="button"
            className="rounded-full border border-border px-4 py-2 text-sm font-semibold disabled:opacity-60"
            disabled={busy}
            onClick={() => onDecide("rejected")}
          >
            Reject this checklist
          </button>
        </div>
      ) : null}
      {status === "approved" ? (
        <p className="text-sm text-primary">
          You accepted this checklist. Nothing further starts from here. The business is not live, no message was sent, and no checkout was created.
        </p>
      ) : null}
      {status === "rejected" ? (
        <p className="text-sm text-foreground">You rejected this checklist. Accept the record, then build it again.</p>
      ) : null}
    </div>
  );
}

function Field({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-foreground">{label}</h3>
      <p className="mt-1 text-sm leading-relaxed text-foreground">{text}</p>
    </div>
  );
}

function printLaunch(plan: LaunchPlan, record: RevenuePack | null): boolean {
  const frame = window.open("", "_blank", "noopener,noreferrer");
  if (!frame) return false;
  frame.document.write(launchDocument(plan, record));
  frame.document.close();
  frame.focus();
  frame.print();
  return true;
}

function downloadLaunch(plan: LaunchPlan, record: RevenuePack | null) {
  const blob = new Blob([launchDocument(plan, record)], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const slug =
    (plan.projectName || "startup")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "startup";
  link.href = url;
  link.download = record ? `${slug}-launch.html` : `${slug}-checklist.html`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function launchDocument(plan: LaunchPlan, record: RevenuePack | null): string {
  const title = plan.projectName || "Launch checklist";
  const parts = [
    `<h1>${escapeHtml(title)} — launch checklist</h1>`,
    `<h2>First customers</h2><p>${linkify(escapeHtml(plan.customers))}</p>`,
    `<h2>Message to send</h2><p>${linkify(escapeHtml(plan.message))}</p>`,
    `<h2>Offer to use</h2><p>${linkify(escapeHtml(plan.offerToUse))}</p>`,
    `<h2>Follow-up path</h2><p>${linkify(escapeHtml(plan.followUp))}</p>`,
    `<h2>Checklist</h2>`,
    ...plan.checks.map(
      (item) =>
        `<h3>${escapeHtml(item.label)} · ${escapeHtml(STATE_LABEL[item.state])}</h3><p>${linkify(escapeHtml(item.detail))}</p>`,
    ),
    `<h2>Limits of this checklist</h2>`,
    `<ul>${plan.limits.map((limit) => `<li>${linkify(escapeHtml(limit))}</li>`).join("")}</ul>`,
  ];
  if (record) {
    const outcome = Array.isArray(record.outcome) ? record.outcome.filter((line) => typeof line === "string") : [];
    const sections = Array.isArray(record.sections) ? record.sections : [];
    const limits = Array.isArray(record.limits) ? record.limits.filter((line) => typeof line === "string") : [];
    parts.push(
      `<h1>${escapeHtml(record.projectName || title)} — revenue record</h1>`,
      ...outcome.map((line) => `<p>${linkify(escapeHtml(line))}</p>`),
      ...sections.flatMap((section) => {
        const blocks = Array.isArray(section.blocks) ? section.blocks : [];
        return [
          `<h2>${escapeHtml(section.title || "")}</h2>`,
          `<p>${escapeHtml(section.note || "")}</p>`,
          ...blocks.flatMap((block) => {
            const paragraphs = Array.isArray(block.paragraphs) ? block.paragraphs.filter((line) => typeof line === "string") : [];
            const items = Array.isArray(block.items) ? block.items.filter((line) => typeof line === "string") : [];
            return [
              `<h3>${escapeHtml(block.heading || "")}</h3>`,
              ...paragraphs.map((paragraph) => `<p>${linkify(escapeHtml(paragraph))}</p>`),
              items.length ? `<ul>${items.map((item) => `<li>${linkify(escapeHtml(item))}</li>`).join("")}</ul>` : "",
            ];
          }),
        ];
      }),
      `<h2>Limits of this record</h2>`,
      `<ul>${limits.map((limit) => `<li>${linkify(escapeHtml(limit))}</li>`).join("")}</ul>`,
    );
  }
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>body{font-family:system-ui,sans-serif;max-width:720px;margin:2rem auto;line-height:1.5;color:#111}h1{font-size:1.5rem}h2{margin-top:1.5rem;font-size:1.15rem}h3{margin-top:1rem;font-size:1rem}a{color:#0b5}</style></head><body>${parts.join("")}</body></html>`;
}

function linkify(escaped: string): string {
  return escaped.replace(/https?:\/\/[^\s<]+/g, (url) => `<a href="${url}">${url}</a>`);
}

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}
