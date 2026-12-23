"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ApiError, apiSend, useApi } from "@/lib/api";
import type { AlertRow, Severity } from "@/lib/types";
import { LabPanel } from "@/components/lab-panel";
import { CATEGORIES, StageProgress, type Stage } from "@/components/incidents";
import { ErrorState, Loading, PageHeader, SeverityBadge, SimBadge, fmtTime } from "@/components/ui";

type IncidentRow = { id: string; reference: string; title: string; category: string; severity: Exclude<Severity, "info">;
  stage: string; status: "open" | "resolved"; assigned_analyst: string; detected_at: string; updated_at: string };

export default function IncidentsPage() {
  const { data, error, mutate } = useApi<{ stages: Stage[]; items: IncidentRow[] }>("incidents");
  const [creating, setCreating] = useState(false);
  if (error) return <ErrorState message={error.message} onRetry={() => mutate()} />;
  if (!data) return <Loading label="Loading incidents" />;
  const open = data.items.filter((i) => i.status === "open");
  const resolved = data.items.filter((i) => i.status === "resolved");

  return (
    <>
      <PageHeader title="Incident Response Centre" subtitle="Fictional incidents, worked through a nine-stage response"
                  actions={<div className="flex items-center gap-3"><SimBadge /><button className="btn-primary" onClick={() => setCreating(!creating)}>
                    <Plus size={16} aria-hidden /> New incident</button></div>} />
      {creating && <CreateIncident onCreated={() => { setCreating(false); mutate(); }} />}

      <section className="panel mb-5">
        <h2 className="mb-3 text-[17px] font-semibold">The response workflow</h2>
        <ol className="grid gap-2 text-sm sm:grid-cols-3 xl:grid-cols-9">
          {data.stages.map((s) => (
            <li key={s.key} className="rounded-md bg-raised px-3 py-2"><span className="block text-xs text-faint">{s.position}</span>{s.label}</li>
          ))}
        </ol>
        <p className="mt-3 text-sm text-muted">Move one stage at a time. Before containment you must record the impact; before recovery, the containment plan; before resolution, the recovery plan; before lessons learned, the resolution.</p>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1fr_420px]">
        <div className="flex flex-col gap-5">
          {[["Open incidents", open], ["Resolved", resolved]].map(([title, list]) => (
            <section key={title as string} className="panel px-0 py-3">
              <h2 className="px-5 pb-2 text-[17px] font-semibold">{title as string} <span className="text-sm font-normal text-faint">({(list as IncidentRow[]).length})</span></h2>
              {(list as IncidentRow[]).length === 0 ? <p className="px-5 pb-2 text-sm text-muted">None yet.</p> : (
                <ul>{(list as IncidentRow[]).map((i) => (
                  <li key={i.id} className="border-t border-line-soft">
                    <Link href={`/incidents/${i.id}`} className="grid gap-2 px-5 py-3.5 hover:bg-raised/60 sm:grid-cols-[1fr_220px]">
                      <span>
                        <span className="flex flex-wrap items-center gap-2 text-xs text-faint"><span className="font-mono">{i.reference}</span>
                          <SeverityBadge severity={i.severity} /> {i.category.replaceAll("_", " ")}</span>
                        <span className="mt-0.5 block font-medium">{i.title}</span>
                        <span className="text-xs text-faint">Detected {fmtTime(i.detected_at)} UTC · {i.assigned_analyst}</span>
                      </span>
                      <span className="self-center">
                        <span className="mb-1 block text-xs text-muted">{data.stages.find((s) => s.key === i.stage)?.label}</span>
                        <StageProgress stages={data.stages} current={i.stage} />
                      </span>
                    </Link>
                  </li>
                ))}</ul>
              )}
            </section>
          ))}
        </div>
        <LabPanel slug="ir-classify-incident" />
      </div>
    </>
  );
}

function CreateIncident({ onCreated }: { onCreated: () => void }) {
  const router = useRouter();
  const alerts = useApi<AlertRow[]>("siem/alerts");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setErr(null);
    const f = Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string, string>;
    try {
      const created = await apiSend<{ id: string }>("incidents", "POST", {
        title: f.title, category: f.category, severity: f.severity, summary: f.summary,
        related_alert_id: f.related_alert_id ? Number(f.related_alert_id) : null });
      onCreated();
      router.push(`/incidents/${created.id}`);
    } catch (x) { setErr(x instanceof ApiError ? x.message : "Could not create the incident."); setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="panel mb-5 grid gap-4 md:grid-cols-2" aria-label="New incident">
      <div className="md:col-span-2"><label htmlFor="inc-title" className="label">Title</label>
        <input id="inc-title" name="title" className="input" required minLength={3} maxLength={160} /></div>
      <div><label htmlFor="inc-cat" className="label">Category</label>
        <select id="inc-cat" name="category" className="input">{CATEGORIES.map((c) => <option key={c} value={c}>{c.replaceAll("_", " ")}</option>)}</select></div>
      <div><label htmlFor="inc-sev" className="label">Severity</label>
        <select id="inc-sev" name="severity" className="input" defaultValue="medium">{["low", "medium", "high", "critical"].map((s) => <option key={s}>{s}</option>)}</select></div>
      <div className="md:col-span-2"><label htmlFor="inc-alert" className="label">Escalated from alert (optional)</label>
        <select id="inc-alert" name="related_alert_id" className="input"><option value="">None</option>
          {alerts.data?.map((a) => <option key={a.id} value={a.id}>{a.rule_id} · {a.title}</option>)}</select></div>
      <div className="md:col-span-2"><label htmlFor="inc-sum" className="label">Summary: what happened, as far as you know</label>
        <textarea id="inc-sum" name="summary" className="input h-24 py-2" required minLength={3} maxLength={5000} /></div>
      {err && <div className="md:col-span-2"><ErrorState message={err} /></div>}
      <button className="btn-primary self-start" disabled={busy}>{busy ? "Creating…" : "Create incident"}</button>
    </form>
  );
}
