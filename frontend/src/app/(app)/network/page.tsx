"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { ApiError, apiSend, useApi } from "@/lib/api";
import type { SecurityEvent } from "@/lib/types";
import { LabPanel } from "@/components/lab-panel";
import { Plot } from "@/components/plot";
import { ErrorState, Loading, PageHeader, SimBadge, fmtTime } from "@/components/ui";

type Node = { id: string; label: string; type: string; zone: string; ip?: string };
type Topology = { key: string; description: string; nodes: Node[]; links: [string, string][] };
type Packet = { step: number; title: string; src: string; dst: string; flags: string[]; seq: number; ack: number | null;
  payload?: string; explain: string };

const TABS = ["Topology", "Packets", "Traffic", "Firewall rules", "Subnetting"] as const;
type Tab = (typeof TABS)[number];

export default function NetworkPage() {
  const [tab, setTab] = useState<Tab>("Topology");
  return (
    <>
      <PageHeader title="Network Security Lab" subtitle="ExampleCorp's fictional network and pre-generated traffic" actions={<SimBadge />} />
      <p className="-mt-2 mb-5 max-w-[80ch] text-sm text-muted">
        Everything here is a simulation. Nothing on this page sends traffic, scans or connects to any network — including the addresses shown.
      </p>
      <div role="tablist" aria-label="Network views" className="mb-5 flex gap-1 overflow-x-auto border-b border-line-soft">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
                  className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm ${tab === t ? "border-electric text-text" : "border-transparent text-muted hover:text-text"}`}>
            {t}
          </button>
        ))}
      </div>
      {tab === "Topology" && <TopologyTab />}
      {tab === "Packets" && <PacketsTab />}
      {tab === "Traffic" && <TrafficTab />}
      {tab === "Firewall rules" && <FirewallTab />}
      {tab === "Subnetting" && <SubnetTab />}
    </>
  );
}

/* ------------------------------------------------------------------ Topology */
const ZONE_X: Record<string, number> = { external: 70, edge: 230, dmz: 420, internal: 610, servers: 820, users: 820 };
const ZONE_LABEL: Record<string, string> = { external: "Internet", edge: "Edge", dmz: "DMZ", internal: "Core", servers: "Server zone", users: "User zone" };
const TYPE_COLOR: Record<string, string> = { cloud: "#5f7598", firewall: "#f59a3b", vpn: "#5ec8d8", server: "#3d7bff",
  database: "#3d7bff", switch: "#8fa3c0", workstation: "#7fa7e8" };

function layout(nodes: Node[]) {
  const pos: Record<string, { x: number; y: number }> = {};
  const byZone: Record<string, Node[]> = {};
  nodes.forEach((n) => (byZone[n.zone] ??= []).push(n));
  for (const [zone, list] of Object.entries(byZone)) {
    // Server and user zones are stacked in the right-hand column with a clear gap between them.
    const top = zone === "users" ? 450 : zone === "servers" ? 70 : 140;
    const span = zone === "users" ? 260 : zone === "servers" ? 225 : 500;
    const gap = list.length > 1 ? span / (list.length - 1) : 0;
    list.forEach((n, i) => { pos[n.id] = { x: ZONE_X[zone], y: list.length === 1 ? 390 : top + i * gap }; });
  }
  return pos;
}

function TopologyTab() {
  const topo = useApi<Topology>("network/topology");
  const traffic = useApi<{ items: SecurityEvent[] }>("network/traffic");
  const [selected, setSelected] = useState<string>("fw-edge-01");
  const pos = useMemo(() => (topo.data ? layout(topo.data.nodes) : {}), [topo.data]);

  if (topo.error) return <ErrorState message={topo.error.message} />;
  if (!topo.data) return <Loading label="Loading topology" />;
  const node = topo.data.nodes.find((n) => n.id === selected)!;
  const outbound = (traffic.data?.items ?? []).filter((e) => String(e.raw.origin_host ?? "").startsWith(`${selected}.`));
  const ports = Array.from(new Set(outbound.map((e) => `${e.protocol}/${e.dst_port}`))).sort();
  const neighbours = topo.data.links.filter((l) => l.includes(selected)).map((l) => (l[0] === selected ? l[1] : l[0]));

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
      <section className="panel overflow-x-auto">
        <svg viewBox="0 0 900 760" className="min-w-[640px]" role="group" aria-label="Network topology diagram">
          <rect x={738} y={40} width={164} height={300} rx={10} fill="#0a1426" stroke="#1a2e50" />
          <rect x={738} y={415} width={164} height={330} rx={10} fill="#0a1426" stroke="#1a2e50" />
          {Object.entries(ZONE_LABEL).filter(([z]) => z !== "users").map(([z, label]) => (
            <text key={z} x={ZONE_X[z]} y={20} textAnchor="middle" className="fill-[#5f7598] text-[12px]">{label}</text>
          ))}
          <text x={ZONE_X.users} y={405} textAnchor="middle" className="fill-[#5f7598] text-[12px]">User zone</text>
          {topo.data.links.map(([a, b]) => {
            const on = a === selected || b === selected;
            return <line key={`${a}-${b}`} x1={pos[a].x} y1={pos[a].y} x2={pos[b].x} y2={pos[b].y}
                         stroke={on ? "#3d7bff" : "#22385e"} strokeWidth={on ? 2 : 1.2} />;
          })}
          {topo.data.nodes.map((n) => {
            const p = pos[n.id];
            const on = n.id === selected;
            return (
              <g key={n.id} role="button" tabIndex={0} aria-pressed={on} aria-label={`${n.label}, ${n.type}${n.ip ? `, ${n.ip}` : ""}`}
                 onClick={() => setSelected(n.id)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setSelected(n.id)}
                 className="cursor-pointer focus:outline-none">
                <rect x={p.x - 66} y={p.y - 18} width={132} height={36} rx={8} fill={on ? "#15294a" : "#0f1e38"}
                      stroke={on ? "#3d7bff" : TYPE_COLOR[n.type]} strokeWidth={on ? 2 : 1} />
                <circle cx={p.x - 52} cy={p.y} r={4} fill={TYPE_COLOR[n.type]} />
                <text x={p.x - 42} y={p.y - 2} className="fill-[#e6edf7] text-[11.5px]">{n.label}</text>
                <text x={p.x - 42} y={p.y + 11} className="fill-[#5f7598] font-mono text-[9.5px]">{n.ip ?? n.type}</text>
              </g>
            );
          })}
        </svg>
        <p className="mt-2 text-xs text-faint">{topo.data.description} Select a device, or Tab to it and press Enter.</p>
      </section>
      <aside className="panel h-fit text-sm" aria-live="polite">
        <span className="text-xs capitalize text-faint">{node.type} · {ZONE_LABEL[node.zone]}</span>
        <h2 className="text-lg font-semibold">{node.label}</h2>
        <dl className="mt-3 grid grid-cols-[110px_1fr] gap-y-1.5">
          <dt className="text-faint">IP address</dt><dd className="font-mono">{node.ip ?? "—"}</dd>
          <dt className="text-faint">Subnet</dt><dd className="font-mono">{node.ip ? `${node.ip.split(".").slice(0, 3).join(".")}.0/24` : "—"}</dd>
          <dt className="text-faint">Connected to</dt><dd>{neighbours.join(", ")}</dd>
        </dl>
        {node.type === "workstation" && (
          <div className="mt-4">
            <h3 className="font-semibold">Outbound traffic in the dataset</h3>
            <p className="text-muted">{outbound.length} connections · {ports.length ? `destination ports: ${ports.join(", ")}` : "none"}</p>
            <p className="mt-2 text-xs text-faint">Compare workstations: which destinations and ports look normal for an office PC?</p>
          </div>
        )}
        {node.type === "firewall" && <p className="mt-4 text-muted">Every outbound connection in the Traffic tab was logged by this firewall. Its records are your main network evidence.</p>}
      </aside>
    </div>
  );
}

/* ------------------------------------------------------------------ Packet walkthrough */
function PacketsTab() {
  const { data, error } = useApi<{ steps: Packet[] }>("network/packets");
  const [i, setI] = useState(0);
  if (error) return <ErrorState message={error.message} />;
  if (!data) return <Loading />;
  const steps = data.steps;
  const p = steps[i];
  const clientToServer = (s: Packet) => s.src.startsWith("10.20.");

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_1fr]">
      <section className="panel">
        <h2 className="mb-1 text-[17px] font-semibold">TCP three-way handshake, then an HTTP request</h2>
        <p className="mb-4 text-sm text-muted">Step through the packets. Each arrow is one packet on the wire.</p>
        <svg viewBox="0 0 420 300" className="w-full max-w-[520px]" role="img"
             aria-label={`Sequence diagram, step ${i + 1} of ${steps.length}: ${p.title}`}>
          <text x={70} y={18} textAnchor="middle" className="fill-[#8fa3c0] text-[12px]">Client ws-fin-02</text>
          <text x={350} y={18} textAnchor="middle" className="fill-[#8fa3c0] text-[12px]">Server lnx-web-01</text>
          <line x1={70} y1={28} x2={70} y2={290} stroke="#22385e" />
          <line x1={350} y1={28} x2={350} y2={290} stroke="#22385e" />
          <defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill="currentColor" /></marker></defs>
          {steps.slice(0, i + 1).map((s, k) => {
            const y = 55 + k * 60;
            const ltr = clientToServer(s);
            const active = k === i;
            return (
              <g key={s.step} className={active ? "text-[#3d7bff]" : "text-[#5f7598]"}>
                <line x1={ltr ? 74 : 346} y1={y} x2={ltr ? 346 : 74} y2={y + 22} stroke="currentColor" strokeWidth={active ? 2 : 1.2} markerEnd="url(#arrow)" />
                <text x={210} y={y + 2} textAnchor="middle" className={`text-[12px] ${active ? "fill-[#e6edf7]" : "fill-[#8fa3c0]"}`}>{s.title}</text>
              </g>
            );
          })}
        </svg>
        <div className="mt-3 flex items-center gap-3">
          <button className="btn-ghost" onClick={() => setI(i - 1)} disabled={i === 0}><ChevronLeft size={16} aria-hidden /> Previous</button>
          <span className="text-sm text-muted">Step {i + 1} of {steps.length}</span>
          <button className="btn-primary" onClick={() => setI(i + 1)} disabled={i === steps.length - 1}>Next <ChevronRight size={16} aria-hidden /></button>
        </div>
      </section>
      <section className="panel" aria-live="polite">
        <h2 className="text-[17px] font-semibold">Packet {p.step}: {p.title}</h2>
        <p className="mt-1 text-sm text-muted">{p.explain}</p>
        <div className="mt-4 space-y-2 font-mono text-xs">
          <div className="rounded-md border border-line p-3"><span className="text-faint">IP header</span>
            <div className="mt-1">source {p.src.split(":")[0]} → destination {p.dst.split(":")[0]}</div></div>
          <div className="rounded-md border border-line p-3"><span className="text-faint">TCP header</span>
            <div className="mt-1">ports {p.src.split(":")[1]} → {p.dst.split(":")[1]}</div>
            <div className="mt-1 flex flex-wrap gap-1.5">flags {p.flags.map((f) => <span key={f} className="rounded bg-electric/20 px-1.5 text-electric">{f}</span>)}</div>
            <div className="mt-1">seq {p.seq}{p.ack !== null && <> · ack {p.ack}</>}</div></div>
          <div className="rounded-md border border-line p-3"><span className="text-faint">Payload</span>
            <pre className="mt-1 whitespace-pre-wrap">{p.payload ?? "(empty — control packet)"}</pre></div>
        </div>
        <ul className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
          {[["TCP", "Connection first (handshake), ordered and reliable. Web, SSH, email."],
            ["UDP", "No handshake, no delivery guarantee, low overhead. DNS queries, NTP, streaming."],
            ["DNS (UDP 53)", "Turns names into addresses. Almost every connection starts with a lookup."],
            ["HTTPS (TCP 443)", "HTTP inside TLS: the content is encrypted, but the destination is still visible."]].map(([t, d]) => (
            <li key={t} className="rounded-md bg-raised p-3"><b className="font-medium">{t}</b><span className="block text-muted">{d}</span></li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ Traffic analysis */
const origin = (e: SecurityEvent) => String(e.raw.origin_host ?? "").replace(".corp.example", "");

function TrafficTab() {
  const { data, error } = useApi<{ items: SecurityEvent[] }>("network/traffic");
  const [port, setPort] = useState<number | null>(null);
  const items = useMemo(() => data?.items ?? [], [data]);
  const chart = useMemo(() => {
    const hosts = Array.from(new Set(items.map(origin))).sort();
    const palette = ["#3d7bff", "#5ec8d8", "#e9c75f", "#7fa7e8", "#f59a3b", "#8fa3c0"];
    return hosts.map((h, k) => {
      const pts = items.filter((e) => origin(e) === h);
      return { type: "scatter" as const, mode: "markers" as const, name: h, x: pts.map((e) => e.event_time),
        y: pts.map((e) => String(e.dst_port)), marker: { color: palette[k % palette.length], size: 7, opacity: 0.85 },
        text: pts.map((e) => `${h} → ${e.dst_ip}:${e.dst_port}`), hovertemplate: "%{text}<br>%{x}<extra></extra>" };
    });
  }, [items]);
  if (error) return <ErrorState message={error.message} />;
  if (!data) return <Loading label="Loading traffic" />;
  const ports = Array.from(new Set(items.map((e) => e.dst_port!))).sort((a, b) => a - b);
  const shown = port === null ? items : items.filter((e) => e.dst_port === port);

  return (
    <div className="flex flex-col gap-5">
      <section className="panel">
        <div className="panel-head"><h2>Outbound connections by destination port</h2><span className="text-xs text-faint">{items.length} firewall records</span></div>
        <p className="mb-2 text-sm text-muted">Each dot is one connection allowed by fw-edge-01. Look for ports with no business reason and for traffic at a machine-like, regular rhythm.</p>
        <Plot data={chart} height={340} ariaLabel="Scatter plot of outbound connections over time by destination port and source host"
              layout={{ yaxis: { type: "category", title: { text: "destination port" }, gridcolor: "#1a2e50" }, xaxis: { type: "date", gridcolor: "#1a2e50" } }} />
      </section>
      <section className="panel px-0 py-4">
        <div className="mb-3 flex flex-wrap gap-2 px-5" role="group" aria-label="Filter by port">
          <button className="chip" aria-pressed={port === null} onClick={() => setPort(null)}>All ports</button>
          {ports.map((p) => <button key={p} className="chip" aria-pressed={port === p} onClick={() => setPort(p)}>{p}</button>)}
        </div>
        <div className="max-h-[420px] overflow-auto">
          <table className="data-table">
            <thead><tr><th className="pl-5">Time (UTC)</th><th>Origin</th><th>Destination</th><th>Protocol</th></tr></thead>
            <tbody>{shown.map((e) => (
              <tr key={e.id}><td className="whitespace-nowrap pl-5 font-mono text-xs text-muted">{fmtTime(e.event_time)}</td>
                <td>{origin(e)}</td><td className="font-mono text-xs">{e.dst_ip}:{e.dst_port}</td><td className="uppercase text-muted">{e.protocol}</td></tr>
            ))}</tbody>
          </table>
        </div>
      </section>
      <LabPanel slug="network-beacon-hunt" />
    </div>
  );
}

/* ------------------------------------------------------------------ Firewall rules (concept, evaluated locally) */
type Rule = { name: string; action: "allow" | "deny"; proto: "tcp" | "udp" | "any"; port: number | "any" };
const BASE_RULES: Rule[] = [
  { name: "Web browsing", action: "allow", proto: "tcp", port: 443 },
  { name: "DNS lookups", action: "allow", proto: "udp", port: 53 },
  { name: "Time sync", action: "allow", proto: "udp", port: 123 },
];
const FLOWS = [
  { label: "ws-fin-01 → partner API (TCP 443)", proto: "tcp", port: 443 },
  { label: "ws-hr-01 → DNS resolver (UDP 53)", proto: "udp", port: 53 },
  { label: "office PC → unknown external host (TCP 6667)", proto: "tcp", port: 6667 },
  { label: "office PC → unknown external host (TCP 31337)", proto: "tcp", port: 31337 },
];

function FirewallTab() {
  const [defaultAction, setDefaultAction] = useState<"allow" | "deny">("allow");
  const rules: Rule[] = [...BASE_RULES, { name: "Default (everything else)", action: defaultAction, proto: "any", port: "any" }];
  const match = (f: (typeof FLOWS)[number]) =>
    rules.findIndex((r) => (r.proto === "any" || r.proto === f.proto) && (r.port === "any" || r.port === f.port));

  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <section className="panel text-sm">
        <h2 className="text-[17px] font-semibold">How a firewall decides</h2>
        <p className="mt-1 text-muted">Rules are checked top to bottom. The <b className="text-text">first</b> rule that matches decides. The last rule is the default policy.</p>
        <ol className="mt-4 space-y-1.5">
          {rules.map((r, k) => (
            <li key={r.name} className="grid grid-cols-[24px_1fr_auto] items-center gap-2 rounded-md bg-raised px-3 py-2">
              <span className="text-faint">{k + 1}</span><span>{r.name} <span className="font-mono text-xs text-muted">{r.proto.toUpperCase()} {r.port}</span></span>
              <span className={r.action === "allow" ? "text-cyan" : "text-sev-critical"}>{r.action}</span>
            </li>
          ))}
        </ol>
        <fieldset className="mt-4">
          <legend className="label">Default policy (rule {rules.length})</legend>
          <div className="flex gap-2">
            {(["allow", "deny"] as const).map((a) => <button key={a} className="chip" aria-pressed={defaultAction === a} onClick={() => setDefaultAction(a)}>default {a}</button>)}
          </div>
        </fieldset>
      </section>
      <section className="panel text-sm" aria-live="polite">
        <h2 className="text-[17px] font-semibold">Test flows from the dataset</h2>
        <ul className="mt-3 space-y-2">
          {FLOWS.map((f) => {
            const k = match(f);
            const r = rules[k];
            return (
              <li key={f.label} className="rounded-md border border-line-soft p-3">
                <span className="font-mono text-xs">{f.label}</span>
                <span className={`block font-medium ${r.action === "allow" ? "text-cyan" : "text-sev-critical"}`}>{r.action === "allow" ? "Allowed" : "Blocked"} by rule {k + 1}: {r.name}</span>
              </li>
            );
          })}
        </ul>
        <div className="mt-4 rounded-md border border-sev-medium/40 bg-sev-medium/10 p-3">
          <b>Configuration assessment.</b> ExampleCorp&apos;s real firewall used <i>default allow</i> for outbound traffic, so the
          connections to unusual ports went straight through (the Traffic tab shows one that did). Switch the default to <i>deny</i>: only traffic with a business reason stays allowed.
          This is called <b>egress filtering</b>.
        </div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ Subnetting */
type SubnetResult = { address: string; prefix: number; netmask: string; network_address: string; broadcast_address: string;
  usable_hosts: number; binary_mask: string; is_rfc1918_private: boolean };

function SubnetTab() {
  const [cidr, setCidr] = useState("10.20.4.27/24");
  const [res, setRes] = useState<SubnetResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  async function calc(e: FormEvent) {
    e.preventDefault(); setErr(null);
    try { setRes(await apiSend<SubnetResult>("network/subnet-calculator", "POST", { cidr })); }
    catch (x) { setRes(null); setErr(x instanceof ApiError ? x.message : "Could not calculate."); }
  }
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <section className="panel">
        <h2 className="text-[17px] font-semibold">Subnet calculator</h2>
        <p className="mt-1 text-sm text-muted">Pure arithmetic on the address you type. Try it after solving an exercise to check your working.</p>
        <form onSubmit={calc} className="mt-4 flex gap-2">
          <label htmlFor="cidr" className="sr-only">IPv4 address with prefix</label>
          <input id="cidr" className="input font-mono" value={cidr} onChange={(e) => setCidr(e.target.value)} maxLength={18} />
          <button className="btn-primary h-11">Calculate</button>
        </form>
        {err && <div className="mt-3"><ErrorState message={err} /></div>}
        {res && (
          <dl className="mt-4 grid grid-cols-[150px_1fr] gap-y-1.5 text-sm" aria-live="polite">
            <dt className="text-faint">Netmask</dt><dd className="font-mono">{res.netmask} (/{res.prefix})</dd>
            <dt className="text-faint">Mask in binary</dt><dd className="break-all font-mono text-xs leading-5">{res.binary_mask}</dd>
            <dt className="text-faint">Network address</dt><dd className="font-mono">{res.network_address}</dd>
            <dt className="text-faint">Broadcast address</dt><dd className="font-mono">{res.broadcast_address}</dd>
            <dt className="text-faint">Usable hosts</dt><dd className="font-mono">{res.usable_hosts.toLocaleString()}</dd>
            <dt className="text-faint">Private (RFC 1918)</dt><dd>{res.is_rfc1918_private ? "Yes" : "No"}</dd>
          </dl>
        )}
      </section>
      <LabPanel slug="network-subnet-24" />
      <LabPanel slug="network-subnet-26" />
    </div>
  );
}
