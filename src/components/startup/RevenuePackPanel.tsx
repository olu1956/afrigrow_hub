"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { decidePackAction, gatherPackAction, getPackAction, type PackView } from "@/lib/auth/startup-pack-actions";
import type { RevenuePack } from "@/lib/startup/revenue-pack";

export function RevenuePackPanel({ projectId }: { projectId: string }) {
  const [record, setRecord] = useState<PackView | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getPackAction(projectId).then((result) => {
      if (!active) return;
      setLoading(false);
      if (!result.ok) {
        setError(result.error ?? "The record could not be loaded.");
        return;
      }
      setRecord(result.pack ?? null);
    });
    return () => {
      active = false;
    };
  }, [projectId]);

  async function gather() {
    setRunning(true);
    setError(null);
    const result = await gatherPackAction(projectId);
    setRunning(false);
    if (!result.ok || !result.pack) {
      setError(result.error ?? "The record could not be gathered.");
      return;
    }
    setRecord(result.pack);
  }

  async function decide(decision: "approved" | "rejected") {
    if (!record) return;
    setRunning(true);
    setError(null);
    const result = await decidePackAction({ projectId, outputId: record.id, decision });
    setRunning(false);
    if (!result.ok || !result.pack) {
      setError(result.error ?? "That decision could not be saved.");
      return;
    }
    setRecord(result.pack);
  }

  const pack = record?.pack ?? null;

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-lg font-semibold text-foreground">Revenue engine pack</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted">
        This copies the steps you have accepted into one record. Download saves that record as a file. Change a step, then gather the record again. It does not add research or create a checkout.
      </p>
      {loading ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-muted" aria-busy="true">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          Loading the record…
        </p>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              disabled={running}
              onClick={() => void gather()}
            >
              {running ? "Gathering…" : pack ? "Gather the record again" : "Gather the record"}
            </button>
            {pack ? (
              <>
                <button
                  type="button"
                  className="rounded-full border border-border px-4 py-2 text-sm font-semibold disabled:opacity-60"
                  disabled={running}
                  onClick={() => downloadPack(pack)}
                >
                  Download this record
                </button>
                <button
                  type="button"
                  className="rounded-full border border-border px-4 py-2 text-sm font-semibold disabled:opacity-60"
                  disabled={running}
                  onClick={() => {
                    if (!printPack(pack)) {
                      setError("Allow a new window to print this record. The same record is on this page.");
                    }
                  }}
                >
                  Print this record
                </button>
              </>
            ) : null}
          </div>
          {error ? <p role="alert" className="mt-3 text-sm text-red-700">{error}</p> : null}
          {pack && record ? <RecordView pack={pack} status={record.status} busy={running} onDecide={(decision) => void decide(decision)} /> : null}
        </>
      )}
    </section>
  );
}

function RecordView({
  pack,
  status,
  busy,
  onDecide,
}: {
  pack: RevenuePack;
  status: PackView["status"];
  busy: boolean;
  onDecide: (decision: "approved" | "rejected") => void;
}) {
  return (
    <div className="mt-6 space-y-6 border-t border-border pt-5" id="startup-revenue-record">
      <div className="rounded-2xl bg-primary-light p-4">
        <h3 className="text-sm font-semibold text-foreground">Outcome</h3>
        <div className="mt-2 space-y-2">
          {pack.outcome.map((line, index) => (
            <p key={`outcome-${index}`} className="text-sm leading-relaxed text-foreground">{line}</p>
          ))}
        </div>
      </div>
      {pack.sections.map((section) => (
        <section key={section.key}>
          <h3 className="text-base font-semibold text-foreground">{section.title}</h3>
          <p className="mt-1 text-sm text-muted">{section.note}</p>
          {section.included
            ? section.blocks.map((block) => (
                <div key={block.heading} className="mt-3">
                  <h4 className="text-sm font-semibold text-foreground">{block.heading}</h4>
                  {block.paragraphs.map((paragraph, index) => (
                    <p key={`${block.heading}-p-${index}`} className="mt-1 text-sm leading-relaxed text-foreground">{paragraph}</p>
                  ))}
                  {block.items.length ? (
                    <ul className="mt-1 list-disc space-y-1 pl-5">
                      {block.items.map((item, index) => (
                        <li key={`${block.heading}-i-${index}`} className="text-sm leading-relaxed text-foreground">{item}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ))
            : null}
        </section>
      ))}
      <div>
        <h3 className="text-sm font-semibold text-foreground">Limits of this record</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {pack.limits.map((limit) => (
            <li key={limit} className="text-sm leading-relaxed text-muted">{limit}</li>
          ))}
        </ul>
      </div>
      {status === "ready" ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60" disabled={busy} onClick={() => onDecide("approved")}>Accept this record</button>
          <button type="button" className="rounded-full border border-border px-4 py-2 text-sm font-semibold disabled:opacity-60" disabled={busy} onClick={() => onDecide("rejected")}>Reject this record</button>
        </div>
      ) : null}
      {status === "approved" ? (
        <p className="text-sm text-primary">You accepted this record. Launch support is the next section. No checkout was created.</p>
      ) : null}
      {status === "rejected" ? (
        <p className="text-sm text-foreground">You rejected this record. Change a step, then gather it again.</p>
      ) : null}
    </div>
  );
}

function printPack(pack: RevenuePack): boolean {
  const frame = window.open("", "_blank", "noopener,noreferrer");
  if (!frame) return false;
  frame.document.write(packDocument(pack));
  frame.document.close();
  frame.focus();
  frame.print();
  return true;
}

function downloadPack(pack: RevenuePack) {
  const blob = new Blob([packDocument(pack)], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const slug = (pack.projectName || "startup-record")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "startup-record";
  link.href = url;
  link.download = `${slug}-record.html`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function packDocument(pack: RevenuePack): string {
  const title = pack.projectName || "Startup record";
  const parts = [
    `<h1>${escapeHtml(title)}</h1>`,
    ...pack.outcome.map((line) => `<p>${linkify(escapeHtml(line))}</p>`),
    ...pack.sections.flatMap((section) => [
      `<h2>${escapeHtml(section.title)}</h2>`,
      `<p>${escapeHtml(section.note)}</p>`,
      ...section.blocks.flatMap((block) => [
        `<h3>${escapeHtml(block.heading)}</h3>`,
        ...block.paragraphs.map((paragraph) => `<p>${linkify(escapeHtml(paragraph))}</p>`),
        block.items.length ? `<ul>${block.items.map((item) => `<li>${linkify(escapeHtml(item))}</li>`).join("")}</ul>` : "",
      ]),
    ]),
    `<h2>Limits of this record</h2>`,
    `<ul>${pack.limits.map((limit) => `<li>${linkify(escapeHtml(limit))}</li>`).join("")}</ul>`,
  ];
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>body{font-family:system-ui,sans-serif;max-width:720px;margin:2rem auto;line-height:1.5;color:#111}h1{font-size:1.5rem}h2{margin-top:1.5rem;font-size:1.15rem}h3{margin-top:1rem;font-size:1rem}a{color:#0b5}</style></head><body>${parts.join("")}</body></html>`;
}

function linkify(escaped: string): string {
  return escaped.replace(/https?:\/\/[^\s<]+/g, (url) => `<a href="${url}">${url}</a>`);
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
