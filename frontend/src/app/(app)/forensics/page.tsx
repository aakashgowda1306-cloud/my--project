"use client";

import { CheckCircle2, Download, FileText, Fingerprint, ShieldAlert } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { ApiError, apiSend, backendUrl, useApi } from "@/lib/api";
import type { Investigation, SecurityEvent } from "@/lib/types";
import { LabPanel } from "@/components/lab-panel";
import { ErrorState, Loading, PageHeader, SeverityBadge, SimBadge, fmtTime } from "@/components/ui";

type Evidence = {
  id: string; case_ref: string; label: string; evidence_type: string; file_name: string; size_bytes: number;
  sha256: string; md5: string | null; source_host: string; acquired_at: string; acquired_by: string; shared: boolean;
};
type EvidenceDetail = Evidence & { description: string;
  chain_of_custody: { action: string; actor: string; location: string; notes: string | null; occurred_at: string }[] };
type Verification = { computed: string; matches: boolean };

/** SHA-256 in the browser (Web Crypto). The bytes never leave this page. */
async function sha256Hex(data: ArrayBuffer | string): Promise<string> {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

const TABS = ["Evidence", "Timeline", "Hashing", "Exercises"] as const;
type Tab = (typeof TABS)[number];

export default function ForensicsPage() {
  const [tab, setTab] = useState<Tab>("Evidence");
  const [verified, setVerified] = useState<Record<string, Verification>>({});
  return (
    <>
      <PageHeader title="Digital Forensics Lab" subtitle="Examine preserved evidence from a fictional case" actions={<SimBadge />} />
      <p className="-mt-2 mb-5 max-w-[80ch] rounded-lg border border-dashed border-line p-3 text-sm text-muted">
        This is a <b className="text-text">demonstration</b>, not a real forensic examination. Every file below is synthetic and was written for
        teaching; real cases use write-blockers, forensic images and tools such as Autopsy or Velociraptor.
      </p>
      <div role="tablist" aria-label="Forensics views" className="mb-5 flex gap-1 overflow-x-auto border-b border-line-soft">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
                  className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm ${tab === t ? "border-electric text-text" : "border-transparent text-muted hover:text-text"}`}>
            {t}
          </button>
        ))}
      </div>
      {tab === "Evidence" && <EvidenceTab verified={verified} onVerified={(id, v) => setVerified((m) => ({ ...m, [id]: v }))} />}
      {tab === "Timeline" && <TimelineTab />}
      {tab === "Hashing" && <HashingTab />}
      {tab === "Exercises" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <LabPanel slug="forensics-verify-hash" />
          <LabPanel slug="forensics-log-cleared-time" />
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ Evidence inventory + detail */
function EvidenceTab({ verified, onVerified }: { verified: Record<string, Verification>; onVerified: (id: string, v: Verification) => void }) {
  const { data, error } = useApi<Evidence[]>("forensics/evidence");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  if (error) return <ErrorState message={error.message} />;
  if (!data) return <Loading label="Loading evidence" />;
  const active = selectedId ?? data[0]?.id;
  const cases = Array.from(new Set(data.map((e) => e.case_ref)));

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_520px]">
      <div className="flex flex-col gap-5">
        {cases.map((c) => (
          <section key={c} className="panel px-0 py-3">
            <h2 className="px-5 pb-2 text-[17px] font-semibold">{c}</h2>
            <ul>
              {data.filter((e) => e.case_ref === c).map((e) => (
                <li key={e.id}>
                  <button onClick={() => setSelectedId(e.id)} aria-current={active === e.id}
                          className={`grid w-full grid-cols-[1fr_auto] gap-3 border-t border-line-soft px-5 py-3 text-left text-sm ${active === e.id ? "bg-raised" : "hover:bg-raised/60"}`}>
                    <span><span className="font-mono text-[13px]">{e.label}</span>
                      <span className="block text-xs text-faint">{e.evidence_type.replace("_", " ")} · {e.source_host} · {e.size_bytes.toLocaleString()} bytes</span></span>
                    {verified[e.id] && (verified[e.id].matches
                      ? <span className="inline-flex items-center gap-1 text-xs text-cyan"><CheckCircle2 size={14} aria-hidden /> verified</span>
                      : <span className="inline-flex items-center gap-1 text-xs text-sev-critical"><ShieldAlert size={14} aria-hidden /> mismatch</span>)}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <CaseNotes evidence={data} />
      </div>
      <aside className="panel h-fit xl:sticky xl:top-6" aria-label="Evidence details">
        {active && <EvidenceDetailPanel key={active} id={active} verification={verified[active]} onVerified={(v) => onVerified(active, v)} />}
      </aside>
    </div>
  );
}

function EvidenceDetailPanel({ id, verification, onVerified }: { id: string; verification?: Verification; onVerified: (v: Verification) => void }) {
  const { data: ev, error } = useApi<EvidenceDetail>(`forensics/evidence/${id}`);
  const [content, setContent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (error) return <ErrorState message={error.message} />;
  if (!ev) return <Loading label="Loading evidence" />;

  async function verify() {
    setBusy(true); setErr(null);
    try {
      const res = await fetch(backendUrl(`forensics/evidence/${ev!.id}/content`), { cache: "no-store" });
      if (!res.ok) throw new Error("Could not download the evidence file.");
      const bytes = await res.arrayBuffer();
      const computed = await sha256Hex(bytes);
      setContent(new TextDecoder().decode(bytes));
      onVerified({ computed, matches: computed === ev!.sha256 });
    } catch (e) { setErr(e instanceof Error ? e.message : "Verification failed."); }
    finally { setBusy(false); }
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <span className="text-xs text-faint">{ev.case_ref} · {ev.evidence_type.replace("_", " ")}</span>
        <h2 className="font-mono text-base font-semibold">{ev.label}</h2>
        <p className="mt-1 text-sm text-muted">{ev.description}</p>
      </div>
      <dl className="grid grid-cols-[120px_1fr] gap-x-3 gap-y-1.5 text-sm">
        <dt className="text-faint">Source host</dt><dd>{ev.source_host}</dd>
        <dt className="text-faint">Size</dt><dd>{ev.size_bytes.toLocaleString()} bytes</dd>
        <dt className="text-faint">Acquired</dt><dd>{fmtTime(ev.acquired_at)} UTC by {ev.acquired_by}</dd>
        <dt className="text-faint">Recorded SHA-256</dt><dd className="break-all font-mono text-xs leading-5">{ev.sha256}</dd>
        {ev.md5 && <><dt className="text-faint">MD5</dt><dd className="break-all font-mono text-xs leading-5 text-muted">{ev.md5} <span className="font-sans">(legacy; not collision-safe)</span></dd></>}
      </dl>

      <section className="rounded-lg border border-line-soft bg-abyss/40 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold"><Fingerprint size={16} aria-hidden /> Integrity check</h3>
          <button className="btn-primary" onClick={verify} disabled={busy}>{busy ? "Hashing…" : verification ? "Hash again" : "Hash this file in my browser"}</button>
        </div>
        {verification && (
          <div role="status" className="mt-3 text-sm">
            <p className="break-all font-mono text-xs leading-5">Computed: {verification.computed}</p>
            <p className={`mt-1.5 font-medium ${verification.matches ? "text-cyan" : "text-sev-critical"}`}>
              {verification.matches ? "Match: the file is unchanged since it was acquired." : "Mismatch: this copy differs from the acquired evidence. Do not rely on it."}
            </p>
          </div>
        )}
        {err && <div className="mt-3"><ErrorState message={err} /></div>}
      </section>

      {content && (
        <section>
          <h3 className="mb-1.5 text-sm font-semibold">File contents (read-only)</h3>
          <pre className="max-h-72 overflow-auto rounded-md bg-[#08101f] p-3 font-mono text-[11.5px] leading-5">{content}</pre>
        </section>
      )}

      <section>
        <h3 className="mb-2 text-sm font-semibold">Chain of custody</h3>
        <ol className="relative ml-1.5 border-l border-line pl-4">
          {ev.chain_of_custody.map((c, i) => (
            <li key={i} className="relative pb-3 text-sm last:pb-0">
              <span aria-hidden className="absolute top-1.5 -left-[21px] h-2.5 w-2.5 rounded-full bg-electric" />
              <span className="text-xs text-faint">{fmtTime(c.occurred_at)} UTC</span>
              <span className="block"><b className="font-medium capitalize">{c.action.replace("_", " ")}</b> by {c.actor}</span>
              <span className="text-xs text-muted">{c.location}</span>
            </li>
          ))}
        </ol>
        <p className="mt-2 text-xs text-faint">Custody records are append-only: the database refuses edits and deletions.</p>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ Case notes + report */
function CaseNotes({ evidence }: { evidence: Evidence[] }) {
  const cases = Array.from(new Set(evidence.map((e) => e.case_ref)));
  const [caseRef, setCaseRef] = useState(cases[0]);
  const list = useApi<Investigation[]>("investigations");
  const inv = list.data?.find((i) => i.kind === "forensic_case" && i.case_ref === caseRef);
  const detail = useApi<Investigation>(inv ? `investigations/${inv.id}` : null);
  const timeline = useApi<{ items: SecurityEvent[] }>(caseRef === "CASE-SIM-001" ? "forensics/timeline?username=m.okafor" : "forensics/timeline?host=lnx-bastion-01");
  const [note, setNote] = useState("");
  const [evidenceId, setEvidenceId] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  async function openCase() {
    try { await apiSend("investigations", "POST", { case_ref: caseRef, title: `Forensic case ${caseRef}` }); await list.mutate(); }
    catch (e) { setMsg(e instanceof ApiError ? e.message : "Could not open the case."); }
  }
  async function addNote(e: React.FormEvent) {
    e.preventDefault();
    if (!inv || !note.trim()) return;
    try {
      await apiSend(`investigations/${inv.id}/notes`, "POST", { body: note, evidence_id: evidenceId || undefined });
      setNote(""); setEvidenceId(""); setMsg("Note saved."); await detail.mutate();
    } catch (x) { setMsg(x instanceof ApiError ? x.message : "Could not save the note."); }
  }

  function downloadReport() {
    const items = evidence.filter((e) => e.case_ref === caseRef);
    const md = [
      `# Forensic case report — ${caseRef}`, "",
      "> SIMULATED EXERCISE — Cybersec Academy. Fictional organisation, synthetic evidence. Not a real forensic examination.", "",
      `Generated: ${new Date().toISOString()}`, "",
      "## Evidence inventory", "", "| Item | Type | Source host | SHA-256 |", "|---|---|---|---|",
      ...items.map((e) => `| ${e.label} | ${e.evidence_type.replace("_", " ")} | ${e.source_host} | \`${e.sha256}\` |`), "",
      "## Timeline of relevant events (UTC)", "",
      ...(timeline.data?.items ?? []).map((t) => `- ${t.event_time.replace("T", " ").slice(0, 19)} — **${t.severity}** — ${t.host} — ${t.message}`), "",
      "## Analyst notes", "",
      ...((detail.data?.notes ?? []).map((n) => `- ${n.created_at.slice(0, 16).replace("T", " ")} — ${n.body}`)), "",
    ].join("\n");
    const url = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `${caseRef}-report.md` });
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="panel" aria-labelledby="case-notes">
      <div className="panel-head">
        <h2 id="case-notes">Case file and notes</h2>
        <label className="sr-only" htmlFor="case-select">Case</label>
        <select id="case-select" className="input h-9 w-auto" value={caseRef} onChange={(e) => setCaseRef(e.target.value)}>
          {cases.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      {!list.data ? <Loading /> : !inv ? (
        <div className="text-sm">
          <p className="text-muted">Open a case file to keep notes about what each piece of evidence shows.</p>
          <button className="btn-primary mt-3" onClick={openCase}>Open case file for {caseRef}</button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {detail.data?.notes?.length ? (
            <ul className="space-y-2">{detail.data.notes.map((n) => {
              const ev = evidence.find((e) => e.id === n.evidence_id);
              return <li key={n.id} className="rounded-md bg-raised px-3 py-2 text-sm">
                <span className="block text-xs text-faint">{fmtTime(n.created_at)}{ev ? ` · about ${ev.label}` : ""}</span>{n.body}</li>;
            })}</ul>
          ) : <p className="text-sm text-muted">No notes yet.</p>}
          <form onSubmit={addNote} className="flex flex-col gap-2">
            <label htmlFor="case-note" className="label">New note</label>
            <textarea id="case-note" className="input h-20 py-2" value={note} maxLength={5000} onChange={(e) => setNote(e.target.value)}
                      placeholder="What does this evidence show? What should be checked next?" />
            <label htmlFor="note-evidence" className="label">About evidence item (optional)</label>
            <select id="note-evidence" className="input" value={evidenceId} onChange={(e) => setEvidenceId(e.target.value)}>
              <option value="">None</option>
              {evidence.filter((e) => e.case_ref === caseRef).map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}
            </select>
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary" disabled={!note.trim()}>Save note</button>
              <button type="button" className="btn-ghost" onClick={downloadReport}><Download size={15} aria-hidden /> Download case report</button>
            </div>
          </form>
        </div>
      )}
      {msg && <p role="status" className="mt-2 text-sm text-muted">{msg}</p>}
    </section>
  );
}

/* ------------------------------------------------------------------ Timeline reconstruction */
const TIMELINE_SUBJECTS = [
  { key: "username=m.okafor", label: "Account m.okafor" },
  { key: "host=srv-dc-01", label: "Host srv-dc-01" },
  { key: "host=lnx-bastion-01", label: "Host lnx-bastion-01" },
  { key: "host=ws-fin-02", label: "Host ws-fin-02" },
];

function TimelineTab() {
  const [subject, setSubject] = useState(TIMELINE_SUBJECTS[0].key);
  const { data, error } = useApi<{ count: number; items: SecurityEvent[] }>(`forensics/timeline?${subject}`);
  return (
    <section className="panel">
      <div className="panel-head flex-wrap">
        <h2>Timeline reconstruction</h2>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Timeline subject">
          {TIMELINE_SUBJECTS.map((s) => <button key={s.key} className="chip" aria-pressed={subject === s.key} onClick={() => setSubject(s.key)}>{s.label}</button>)}
        </div>
      </div>
      <p className="mb-4 max-w-[80ch] text-sm text-muted">
        Ordering events in time turns separate alerts into a story. Read from top to bottom and ask at each step: what did the
        attacker gain here, and what did they do with it next? Routine (info) events are hidden.
      </p>
      {error && <ErrorState message={error.message} />}
      {!data ? <Loading /> : data.items.length === 0 ? <p className="text-sm text-muted">No notable events for this subject.</p> : (
        <ol className="relative ml-2 border-l border-line pl-5">
          {data.items.map((e) => (
            <li key={e.id} className="relative pb-4">
              <span aria-hidden className="absolute top-1.5 -left-[25.5px] h-2.5 w-2.5 rounded-full" style={{ background: `var(--color-sev-${e.severity})` }} />
              <div className="flex flex-wrap items-center gap-3 text-xs text-faint"><span>{fmtTime(e.event_time)} UTC</span><SeverityBadge severity={e.severity} />
                <span className="font-mono">{e.event_code} · {e.host.replace(".corp.example", "")}</span></div>
              <p className="mt-0.5 font-mono text-[12.5px] leading-5">{e.message}</p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ Hash playground */
function HashingTab() {
  const [text, setText] = useState("Cybersec Academy evidence sample");
  const [hash, setHash] = useState("");
  const [previous, setPrevious] = useState<{ text: string; hash: string } | null>(null);
  useEffect(() => { let live = true; sha256Hex(text).then((h) => live && setHash(h)); return () => { live = false; }; }, [text]);
  const differing = useMemo(() => previous ? hash.split("").filter((c, i) => c !== previous.hash[i]).length : 0, [hash, previous]);

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="panel">
        <h2 className="text-[17px] font-semibold">Try hashing</h2>
        <p className="mt-1 text-sm text-muted">A hash is a fingerprint of data. Change even one character and the fingerprint changes completely.</p>
        <label htmlFor="hash-input" className="label mt-4">Text to hash (stays in your browser)</label>
        <textarea id="hash-input" className="input h-28 py-2 font-mono" value={text} onChange={(e) => setText(e.target.value)} maxLength={20000} />
        <p className="mt-3 text-xs text-faint">SHA-256</p>
        <p className="break-all font-mono text-sm leading-6" aria-live="polite">{hash}</p>
        <button className="btn-ghost mt-3" onClick={() => setPrevious({ text, hash })}>Remember this hash to compare</button>
        {previous && previous.text !== text && (
          <p className="mt-3 rounded-md bg-raised p-3 text-sm">
            Compared with the remembered text, <b>{differing} of 64</b> hex characters changed. This is the &ldquo;avalanche effect&rdquo;
            that makes tampering obvious.
          </p>
        )}
      </section>
      <section className="panel text-sm">
        <h2 className="text-[17px] font-semibold"><FileText size={16} className="mr-1.5 inline" aria-hidden />Why investigators hash evidence</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
          <li><b className="text-text">Integrity:</b> hash at collection, hash again before analysis. Equal hashes prove nothing changed.</li>
          <li><b className="text-text">Identification:</b> a known malicious file can be recognised by its hash without opening it.</li>
          <li><b className="text-text">Algorithm choice:</b> use SHA-256. MD5 and SHA-1 have known collisions, so two different files can share a hash.</li>
          <li><b className="text-text">Work on copies:</b> analyse a verified copy; keep the original sealed with its chain of custody.</li>
        </ul>
      </section>
    </div>
  );
}
