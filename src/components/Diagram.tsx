import type { DiagramId } from "@/lib/types";

const INK = "#1f2328";
const NAVY = "#1e3a5f";
const GOLD = "#b08d3c";
const MUTED = "#8a8f96";

function Tangent() {
  // f(x) = 0.04x² mapped into a 320×200 box; tangent at x0 = 5 (units), secant to x0 + h.
  const sx = (x: number) => 30 + x * 26;
  const sy = (y: number) => 180 - y * 26;
  const f = (x: number) => 0.12 * x * x;
  const pts = Array.from({ length: 41 }, (_, i) => i * 0.25).map((x) => `${sx(x)},${sy(f(x))}`).join(" ");
  const x0 = 5, h = 3.5;
  const slope = 0.24 * x0;
  const secSlope = (f(x0 + h) - f(x0)) / h;
  const line = (m: number, a: number, b: number) => `${sx(a)},${sy(f(x0) + m * (a - x0))} ${sx(b)},${sy(f(x0) + m * (b - x0))}`;
  return (
    <svg viewBox="0 0 340 200" className="h-auto w-full max-w-md" role="img" aria-label="Curve with secant and tangent lines">
      <line x1="30" y1="180" x2="330" y2="180" stroke={MUTED} />
      <line x1="30" y1="10" x2="30" y2="180" stroke={MUTED} />
      <polyline points={pts} fill="none" stroke={INK} strokeWidth="2" />
      <polyline points={line(secSlope, 2.5, 10)} stroke={GOLD} strokeWidth="2" strokeDasharray="6 4" fill="none" />
      <polyline points={line(slope, 2, 10)} stroke={NAVY} strokeWidth="2.5" fill="none" />
      <circle cx={sx(x0)} cy={sy(f(x0))} r="4.5" fill={NAVY} />
      <circle cx={sx(x0 + h)} cy={sy(f(x0 + h))} r="4.5" fill={GOLD} />
      <text x={sx(x0) - 4} y={sy(f(x0)) + 20} fontSize="11" fill={INK}>(x, f(x))</text>
      <text x={sx(x0 + h) - 70} y={sy(f(x0 + h)) - 6} fontSize="11" fill={INK}>(x + h, f(x + h))</text>
      <text x="236" y="190" fontSize="10" fill={GOLD}>— — secant</text>
      <text x="290" y="190" fontSize="10" fill={NAVY}>tangent</text>
    </svg>
  );
}

function Spectrum() {
  const bands = [
    ["Radio", "#5b6a7e"], ["Microwave", "#4d6f8f"], ["Infrared", "#9b3d32"], ["Visible", "url(#vis)"],
    ["Ultraviolet", "#6b4fa0"], ["X-ray", "#3f3f6e"], ["Gamma", "#26263d"],
  ];
  const w = 300 / bands.length;
  return (
    <svg viewBox="0 0 340 110" className="h-auto w-full max-w-xl" role="img" aria-label="Electromagnetic spectrum from radio to gamma rays">
      <defs>
        <linearGradient id="vis">
          {["#d7263d", "#f46036", "#f2c14e", "#2e9e4f", "#1b98e0", "#3d2c8d"].map((c, i) => <stop key={c} offset={`${i * 20}%`} stopColor={c} />)}
        </linearGradient>
      </defs>
      {bands.map(([name, fill], i) => (
        <g key={name}>
          <rect x={20 + i * w} y="20" width={w - 2} height="34" rx="3" fill={fill} />
          <text x={20 + i * w + (w - 2) / 2} y="70" fontSize="9.5" textAnchor="middle" fill={INK}>{name}</text>
        </g>
      ))}
      <line x1="20" y1="90" x2="318" y2="90" stroke={INK} markerEnd="url(#arr)" />
      <defs>
        <marker id="arr" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill={INK} /></marker>
      </defs>
      <text x="20" y="104" fontSize="10" fill={MUTED}>lower frequency · longer wavelength</text>
      <text x="320" y="104" fontSize="10" fill={MUTED} textAnchor="end">higher frequency · more energy</text>
    </svg>
  );
}

function Breakeven() {
  // fixed 60, variable 1/unit, price 2.5/unit → BEP 40 units
  const sx = (q: number) => 40 + q * 4.5;
  const sy = (v: number) => 180 - v * 0.9;
  return (
    <svg viewBox="0 0 340 200" className="h-auto w-full max-w-md" role="img" aria-label="Break-even chart">
      <line x1="40" y1="180" x2="330" y2="180" stroke={MUTED} />
      <line x1="40" y1="10" x2="40" y2="180" stroke={MUTED} />
      <line x1={sx(0)} y1={sy(60)} x2={sx(64)} y2={sy(60)} stroke={MUTED} strokeDasharray="4 4" />
      <line x1={sx(0)} y1={sy(60)} x2={sx(64)} y2={sy(124)} stroke={GOLD} strokeWidth="2.5" />
      <line x1={sx(0)} y1={sy(0)} x2={sx(64)} y2={sy(160)} stroke={NAVY} strokeWidth="2.5" />
      <circle cx={sx(40)} cy={sy(100)} r="5" fill="#a33a2b" />
      <line x1={sx(40)} y1={sy(100)} x2={sx(40)} y2="180" stroke="#a33a2b" strokeDasharray="3 3" />
      <text x={sx(40) + 8} y={sy(100) + 16} fontSize="11" fill="#a33a2b">break-even</text>
      <text x={sx(64) - 4} y={sy(160) - 4} fontSize="11" fill={NAVY} textAnchor="end">revenue</text>
      <text x={sx(64) - 4} y={sy(124) + 16} fontSize="11" fill={GOLD} textAnchor="end">total cost</text>
      <text x={sx(2)} y={sy(60) - 5} fontSize="10" fill={MUTED}>fixed cost</text>
      <text x={sx(40) - 30} y="195" fontSize="10" fill={MUTED}>units sold →</text>
      <text x={sx(25)} y={sy(28)} fontSize="10" fill="#a33a2b">loss</text>
      <text x={sx(52)} y={sy(118)} fontSize="10" fill="#1f6b4f">profit</text>
    </svg>
  );
}

function Argand() {
  const o = { x: 60, y: 160 }, s = 26;
  return (
    <svg viewBox="0 0 280 200" className="h-auto w-full max-w-xs" role="img" aria-label="Complex number 3 + 4i on the Argand plane">
      <line x1="20" y1={o.y} x2="270" y2={o.y} stroke={MUTED} />
      <line x1={o.x} y1="10" x2={o.x} y2="190" stroke={MUTED} />
      <text x="262" y={o.y - 6} fontSize="11" fill={MUTED}>Re</text>
      <text x={o.x + 6} y="20" fontSize="11" fill={MUTED}>Im</text>
      <line x1={o.x} y1={o.y} x2={o.x + 3 * s} y2={o.y - 4 * s} stroke={NAVY} strokeWidth="2.5" />
      <line x1={o.x + 3 * s} y1={o.y} x2={o.x + 3 * s} y2={o.y - 4 * s} stroke={GOLD} strokeDasharray="4 3" />
      <circle cx={o.x + 3 * s} cy={o.y - 4 * s} r="5" fill={NAVY} />
      <text x={o.x + 3 * s + 8} y={o.y - 4 * s} fontSize="12" fill={INK}>z = 3 + 4i</text>
      <text x={o.x + 18} y={o.y - 60} fontSize="12" fill={NAVY}>|z| = 5</text>
      <text x={o.x + 3 * s + 6} y={o.y - 2 * s} fontSize="11" fill={GOLD}>4</text>
      <text x={o.x + 1.4 * s} y={o.y + 16} fontSize="11" fill={GOLD}>3</text>
      <path d={`M ${o.x + 22} ${o.y} A 22 22 0 0 0 ${o.x + 13} ${o.y - 17.6}`} stroke={INK} fill="none" />
      <text x={o.x + 26} y={o.y - 8} fontSize="11" fill={INK}>θ</text>
    </svg>
  );
}

export function Diagram({ id }: { id: DiagramId }) {
  switch (id) {
    case "tangent": return <Tangent />;
    case "em-spectrum": return <Spectrum />;
    case "breakeven": return <Breakeven />;
    case "unit-circle-complex": return <Argand />;
  }
}
