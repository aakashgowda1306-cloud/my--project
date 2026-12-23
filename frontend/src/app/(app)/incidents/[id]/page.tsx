"use client";

import { Check, Download, FileText, Paperclip, X } from "lucide-react";
import Link from "next/link";
import { use, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ApiError, apiGet, apiSend, useApi } from "@/lib/api";
import type { DetectionRule, Severity } from "@/lib/types";
import { ErrorState, Loading, SeverityBadge, SimBadge, fmtTime } from "@/components/ui";
import { CATEGORIES, StageProgress, type Stage } from "@/components/incidents";

type Incident = {
  id: string; reference: string; title: string; category: string; severity: Exclude<Severity, "info">; stage: string;
  status: "open" | "resolved"; assigned_analyst: string; summary: string; detected_at: string; resolved_at: string | null;
  impact_assessment: string | null; containment_plan: string | null; recovery_plan: string | null;
  resolution_summary: string | null; lessons_learned: string | null; recommendations: string | null;
  related_alert: { id: number; rule_id: string; title: string; severity: Severity } | null;
  evidence: { id: string; label: string; evidence_type: string; case_ref: string; sha256: string; note: string | null }[];
  updates: { id: number; from_stage: string | null; to_stage: string | null; note: string | null; created_at: string }[];
  workflow: { position: number; total: number; next_stage: string | null; previous_stage: string | null };
};

// Documentation the database requires before entering a stage (mirrors enforce_incident_transition()).
const REQUIRED_BEFORE: Record<string, { field: keyof Incident; label: string }> = {
  containment_planning: { field: "impact_assessment", label: "Impact assessment" },
  recovery_planning: { field: "containment_plan", label: "Containment plan" },
  resolution: { field: "recovery_plan", label: "Recovery plan" },
  lessons_learned: { field: "resolution_summary", label: "Resolution summary" },
};
const DOC_FIELDS: { field: keyof Incident; label: string; hint: string }[] = [
  { field: "impact_assessment", label: "Impact assessment", hint: "Which systems, accounts and data are affected? Which part of the CIA triad is harmed?" },
  { field: "containment_plan", label: "Containment plan", hint: "How will you stop it spreading? (disable accounts, isolate hosts, block addresses)" },
  { field: "recovery_plan", label: "Recovery plan", hint: "How will systems return to a trusted state? (reset credentials, remove persistence, restore)" },
  { field: "resolution_summary", label: "Resolution summary", hint: "What was done, and how do you know the threat is gone?" },
  { field: "lessons_learned", label: "Lessons learned", hint: "What would have prevented or detected this sooner?" },
  { field: "recommendations", label: "Recommendations", hint: "Concrete follow-up actions with owners." },
];
const ANALYSTS = ["You", "Unassigned (simulated SOC queue)", "A. Rivera (Tier 2, simulated)", "S. Kim (Tier 1, simulated)", "T. Ncube (IR lead, simulated)"];
const label = (key: string | null) => (key ? key.replaceAll("_", " ").replace(/^\w/, (c) => c.toUpperCase()) : "—");

export default function IncidentDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: inc, error, mutate } = useApi<Incident>(`incidents/${encodeURIComponent(id)}`);
  const stages = useApi<{ stages: Stage[] }>("incidents");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  if (error) return <ErrorState message={error.status === 404 || error.status === 422 ? "This incident does not exist or is not yours." : error.message} />;
  if (!inc || !stages.data) return <Loading label="Loading incident" />;

  async function act(fn: () => Promise<unknown>, ok: string) {
    setMsg(null);
    try { await fn(); await mutate(); setMsg({ ok: true, text: ok }); }
    catch (e) { setMsg({ ok: false, text: e instanceof ApiError ? e.message : "That did not work." }); }
  }

  return (
    <>
      <Link href="/incidents" className="link">All incidents</Link>
      <header className="mt-3 mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3 text-sm text-faint"><span className="font-mono">{inc.reference}</span>
            <SeverityBadge severity={inc.severity} /><span>{inc.category.replaceAll("_", " ")}</span>
            <span className={inc.status === "resolved" ? "text-cyan" : "text-sev-medium"}>{inc.status}</span></div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{inc.title}</h1>
          <p className="mt-1 max-w-[80ch] text-muted">{inc.summary}</p>
        </div>
        <SimBadge />
      </header>

      <div className="grid gap-5 xl:grid-cols-[1fr_400px]">
        <div className="flex flex-col gap-5">
          <Workflow inc={inc} stages={stages.data.stages} onAct={act} />
          <section className="panel" aria-labelledby="docs">
            <h2 id="docs" className="mb-1 text-[17px] font-semibold">Investigation record</h2>
            <p className="mb-4 text-sm text-muted">Save each section as you work. These become the post-incident report.</p>
            <div className="flex flex-col gap-4">
              {DOC_FIELDS.map((d) => <DocField key={d.field} inc={inc} {...d} onAct={act}
                highlight={inc.workflow.next_stage ? REQUIRED_BEFORE[inc.workflow.next_stage]?.field === d.field : false} />)}
            </div>
          </section>
          <Report id={inc.id} reference={inc.reference} />
        </div>

        <div className="flex flex-col gap-5">
          <section className="panel text-sm">
            <h2 className="mb-3 text-[17px] font-semibold">Details</h2>
            <label htmlFor="analyst" className="label">Assigned analyst</label>
            <select id="analyst" className="input" value={inc.assigned_analyst}
                    onChange={(e) => act(() => apiSend(`incidents/${inc.id}`, "PATCH", { assigned_analyst: e.target.value }), "Analyst assigned.")}>
              {Array.from(new Set([inc.assigned_analyst, ...ANALYSTS])).map((a) => <option key={a}>{a}</option>)}
            </select>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div><label htmlFor="sev" className="label">Severity</label>
                <select id="sev" className="input" value={inc.severity}
                        onChange={(e) => act(() => apiSend(`incidents/${inc.id}`, "PATCH", { severity: e.target.value }), "Severity updated.")}>
                  {["low", "medium", "high", "critical"].map((s) => <option key={s}>{s}</option>)}</select></div>
              <div><label htmlFor="cat" className="label">Category</label>
                <select id="cat" className="input" value={inc.category}
                        onChange={(e) => act(() => apiSend(`incidents/${inc.id}`, "PATCH", { category: e.target.value }), "Category updated.")}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c.replaceAll("_", " ")}</option>)}</select></div>
            </div>
            <dl className="mt-4 grid grid-cols-[100px_1fr] gap-y-1.5">
              <dt className="text-faint">Detected</dt><dd>{fmtTime(inc.detected_at)} UTC</dd>
              <dt className="text-faint">Resolved</dt><dd>{inc.resolved_at ? `${fmtTime(inc.resolved_at)} UTC` : "—"}</dd>
            </dl>
            {msg && <p role="status" className={`mt-3 ${msg.ok ? "text-cyan" : "text-sev-critical"}`}>{msg.text}</p>}
          </section>
          {inc.related_alert && <Recommendation alert={inc.related_alert} />}
          <Evidence inc={inc} onAct={act} />
          <History inc={inc} onAct={act} />
        </div>
      </div>
    </>
  );
}

type Act = (fn: () => Promise<unknown>, ok: string) => Promise<void>;

function Workflow({ inc, stages, onAct }: { inc: Incident; stages: Stage[]; onAct: Act }) {
  const [note, setNote] = useState("");
  const next = inc.workflow.next_stage;
  const prev = inc.workflow.previous_stage;
  const need = next ? REQUIRED_BEFORE[next] : undefined;
  const blocked = need && !String(inc[need.field] ?? "").trim();
  const move = (to: string) => onAct(async () => {
    await apiSend(`incidents/${inc.id}/transition`, "POST", { to_stage: to, note: note || undefined }); setNote("");
  }, `Moved to ${label(to)}.`);

  return (
    <section className="panel" aria-labelledby="workflow">
      <div className="panel-head"><h2 id="workflow">Workflow</h2><span className="text-sm text-muted">Stage {inc.workflow.position} of {inc.workflow.total}</span></div>
      <StageProgress stages={stages} current={inc.stage} />
      <ol className="mt-4 grid gap-1.5 text-sm sm:grid-cols-3">
        {stages.map((s) => {
          const done = s.position < inc.workflow.position, current = s.key === inc.stage;
          return (
            <li key={s.key} aria-current={current ? "step" : undefined}
                className={`flex items-center gap-2 rounded-md px-2.5 py-1.5 ${current ? "bg-electric/15 text-text" : done ? "text-muted" : "text-faint"}`}>
              <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[11px] ${done ? "border-cyan bg-cyan/20 text-cyan" : current ? "border-electric text-electric" : "border-line"}`}>
                {done ? <Check size={12} aria-label="done" /> : s.position}
              </span>{s.label}
            </li>
          );
        })}
      </ol>
      {next ? (
        <div className="mt-5 border-t border-line-soft pt-4">
          <label htmlFor="transition-note" className="label">Note for this step (optional)</label>
          <textarea id="transition-note" className="input h-16 py-2" value={note} maxLength={5000} onChange={(e) => setNote(e.target.value)}
                    placeholder="What did you decide or find in this stage?" />
          {blocked && <p className="mt-2 text-sm text-sev-medium">Save the <b>{need!.label}</b> below before moving to {label(next)}.</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn-primary" onClick={() => move(next)} disabled={!!blocked}>Move to {label(next)}</button>
            {prev && <button className="btn-ghost" onClick={() => move(prev)}>Step back to {label(prev)}</button>}
          </div>
        </div>
      ) : <p className="mt-4 text-sm text-cyan">All nine stages complete. Download the post-incident report below.</p>}
    </section>
  );
}

function DocField({ inc, field, label: title, hint, highlight, onAct }: { inc: Incident; field: keyof Incident; label: string; hint: string; highlight: boolean; onAct: Act }) {
  const saved = String(inc[field] ?? "");
  const [value, setValue] = useState(saved);
  const id = `doc-${String(field)}`;
  return (
    <div className={highlight ? "rounded-lg border border-sev-medium/50 p-3" : ""}>
      <label htmlFor={id} className="label">{title}{highlight && <span className="ml-2 text-xs font-normal text-sev-medium">needed for the next stage</span>}</label>
      <p id={`${id}-hint`} className="mb-1.5 text-xs text-faint">{hint}</p>
      <textarea id={id} aria-describedby={`${id}-hint`} className="input h-20 py-2" value={value} maxLength={5000} onChange={(e) => setValue(e.target.value)} />
      <button className="btn-ghost mt-2" disabled={value === saved || !value.trim()}
              onClick={() => onAct(() => apiSend(`incidents/${inc.id}`, "PATCH", { [field]: value }), `${title} saved.`)}>
        {value === saved && saved ? "Saved" : `Save ${title.toLowerCase()}`}
      </button>
    </div>
  );
}

function Recommendation({ alert }: { alert: NonNullable<Incident["related_alert"]> }) {
  const { data: rule } = useApi<DetectionRule>(`siem/rules/${alert.rule_id}`);
  return (
    <section className="panel text-sm">
      <h2 className="mb-2 text-[17px] font-semibold">Response recommendation</h2>
      <p className="text-faint">From the alert that raised this incident:</p>
      <Link href={`/siem?alert=${alert.id}`} className="mt-1 block hover:underline"><SeverityBadge severity={alert.severity} /> {alert.title}</Link>
      {rule ? <p className="mt-3 text-muted">{rule.defensive_response}</p> : <Loading />}
      {rule && <p className="mt-2 text-xs text-faint">{rule.mitre_technique_id} {rule.mitre_technique_name}</p>}
    </section>
  );
}

function Evidence({ inc, onAct }: { inc: Incident; onAct: Act }) {
  const all = useApi<{ id: string; label: string; case_ref: string }[]>("forensics/evidence");
  const [choice, setChoice] = useState("");
  const [note, setNote] = useState("");
  const available = (all.data ?? []).filter((e) => !inc.evidence.some((a) => a.id === e.id));
  return (
    <section className="panel text-sm" aria-labelledby="evidence">
      <h2 id="evidence" className="mb-3 flex items-center gap-2 text-[17px] font-semibold"><Paperclip size={16} aria-hidden /> Evidence</h2>
      {inc.evidence.length === 0 ? <p className="text-muted">No evidence attached.</p> : (
        <ul className="space-y-2">{inc.evidence.map((e) => (
          <li key={e.id} className="flex items-start justify-between gap-2 rounded-md bg-raised px-3 py-2">
            <span><span className="font-mono text-xs">{e.label}</span><span className="block text-xs text-faint">{e.case_ref} · SHA-256 {e.sha256.slice(0, 12)}…</span>
              {e.note && <span className="block text-muted">{e.note}</span>}</span>
            <button aria-label={`Detach ${e.label}`} className="text-faint hover:text-sev-critical"
                    onClick={() => onAct(() => apiSend(`incidents/${inc.id}/evidence/${e.id}`, "DELETE"), "Evidence detached.")}><X size={16} /></button>
          </li>
        ))}</ul>
      )}
      {available.length > 0 && (
        <form className="mt-3 flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); if (choice)
          onAct(async () => { await apiSend(`incidents/${inc.id}/evidence`, "POST", { evidence_id: choice, note: note || undefined }); setChoice(""); setNote(""); }, "Evidence attached."); }}>
          <label htmlFor="attach" className="label">Attach evidence from the Forensics Lab</label>
          <select id="attach" className="input" value={choice} onChange={(e) => setChoice(e.target.value)}>
            <option value="">Choose an item</option>{available.map((e) => <option key={e.id} value={e.id}>{e.case_ref} · {e.label}</option>)}</select>
          <input className="input" aria-label="Why it matters (optional)" placeholder="Why it matters (optional)" value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} />
          <button className="btn-ghost self-start" disabled={!choice}>Attach</button>
        </form>
      )}
    </section>
  );
}

function History({ inc, onAct }: { inc: Incident; onAct: Act }) {
  const [note, setNote] = useState("");
  return (
    <section className="panel text-sm" aria-labelledby="history">
      <h2 id="history" className="mb-3 text-[17px] font-semibold">Updates</h2>
      <form className="mb-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (note.trim())
        onAct(async () => { await apiSend(`incidents/${inc.id}/comments`, "POST", { note }); setNote(""); }, "Comment added."); }}>
        <label htmlFor="comment" className="sr-only">Add a comment</label>
        <input id="comment" className="input" placeholder="Add a comment" value={note} maxLength={5000} onChange={(e) => setNote(e.target.value)} />
        <button className="btn-ghost h-11" disabled={!note.trim()}>Post</button>
      </form>
      {inc.updates.length === 0 ? <p className="text-muted">No updates yet.</p> : (
        <ol className="relative ml-1.5 border-l border-line pl-4">
          {[...inc.updates].reverse().map((u) => (
            <li key={u.id} className="relative pb-3">
              <span aria-hidden className={`absolute top-1.5 -left-[21px] h-2.5 w-2.5 rounded-full ${u.to_stage ? "bg-electric" : "bg-line"}`} />
              <span className="text-xs text-faint">{fmtTime(u.created_at)} UTC</span>
              {u.to_stage && <span className="block font-medium">{label(u.from_stage)} → {label(u.to_stage)}</span>}
              {u.note && <span className="block text-muted">{u.note}</span>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function Report({ id, reference }: { id: string; reference: string }) {
  const [md, setMd] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  async function load() {
    try { setMd(await apiGet<string>(`incidents/${id}/report`)); setErr(null); }
    catch (e) { setErr(e instanceof ApiError ? e.message : "Could not build the report."); }
  }
  function download() {
    if (!md) return;
    const url = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
    Object.assign(document.createElement("a"), { href: url, download: `${reference}-post-incident-report.md` }).click();
    URL.revokeObjectURL(url);
  }
  return (
    <section className="panel" aria-labelledby="report">
      <div className="panel-head"><h2 id="report"><FileText size={16} className="mr-1.5 inline" aria-hidden />Post-incident report</h2>
        <div className="flex gap-2"><button className="btn-ghost" onClick={load}>{md ? "Refresh" : "Generate report"}</button>
          {md && <button className="btn-primary" onClick={download}><Download size={15} aria-hidden /> Download</button>}</div></div>
      {err && <ErrorState message={err} />}
      {md ? <div className="prose-lesson max-h-[560px] overflow-auto rounded-lg border border-line-soft p-4 text-sm"><ReactMarkdown remarkPlugins={[remarkGfm]}>{md}</ReactMarkdown></div>
          : <p className="text-sm text-muted">Builds a Markdown report from everything recorded above, including the update timeline and attached evidence.</p>}
    </section>
  );
}
