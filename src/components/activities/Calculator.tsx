"use client";

import { useId, useState } from "react";
import type { CalculatorId } from "@/lib/types";

type Field = { key: string; label: string; min: number; max: number; step: number; initial: number; unit?: string };
type Output = { label: string; value: string; emphasis?: boolean };
type Spec = { fields: Field[]; compute: (v: Record<string, number>) => Output[]; note?: string };

const fmt = (n: number, d = 2) =>
  Number.isFinite(n) ? new Intl.NumberFormat("en-IN", { maximumFractionDigits: d }).format(n) : "—";
const inr = (n: number) => `₹${fmt(n, 0)}`;

const SPECS: Record<CalculatorId, Spec> = {
  lorentz: {
    fields: [{ key: "v", label: "Speed (fraction of c)", min: 0, max: 0.999, step: 0.001, initial: 0.6 }],
    compute: ({ v }) => {
      const g = 1 / Math.sqrt(1 - v * v);
      return [
        { label: "Lorentz factor γ", value: fmt(g, 4), emphasis: true },
        { label: "1 hour on the moving clock lasts", value: `${fmt(g * 60, 1)} min for us` },
        { label: "A 100 m ship appears", value: `${fmt(100 / g, 2)} m long` },
      ];
    },
  },
  carnot: {
    fields: [
      { key: "th", label: "Hot reservoir", min: 50, max: 1500, step: 10, initial: 527, unit: "°C" },
      { key: "tc", label: "Cold reservoir", min: -50, max: 200, step: 1, initial: 27, unit: "°C" },
    ],
    compute: ({ th, tc }) => {
      const eff = th > tc ? 1 - (tc + 273.15) / (th + 273.15) : NaN;
      return [
        { label: "Maximum efficiency", value: Number.isFinite(eff) ? `${fmt(eff * 100, 1)}%` : "Hot must exceed cold", emphasis: true },
        { label: "Work from 1000 J of heat", value: Number.isFinite(eff) ? `${fmt(eff * 1000, 0)} J` : "—" },
      ];
    },
    note: "Temperatures are converted to kelvin (K = °C + 273.15).",
  },
  wave: {
    fields: [{ key: "logf", label: "Frequency (log₁₀ Hz)", min: 3, max: 20, step: 0.1, initial: 8 }],
    compute: ({ logf }) => {
      const f = 10 ** logf;
      const lambda = 3e8 / f;
      const region =
        f < 3e8 ? "Radio" : f < 3e11 ? "Microwave" : f < 4e14 ? "Infrared" : f < 7.9e14 ? "Visible light" : f < 3e16 ? "Ultraviolet" : f < 3e19 ? "X-ray" : "Gamma ray";
      const show = lambda >= 1 ? `${fmt(lambda, 2)} m` : lambda >= 1e-3 ? `${fmt(lambda * 1e3, 2)} mm` : lambda >= 1e-6 ? `${fmt(lambda * 1e6, 2)} μm` : `${fmt(lambda * 1e9, 4)} nm`;
      return [
        { label: "Frequency", value: `${f.toExponential(2)} Hz` },
        { label: "Wavelength λ = c/f", value: show, emphasis: true },
        { label: "Region", value: region },
      ];
    },
  },
  photon: {
    fields: [
      { key: "nm", label: "Wavelength", min: 100, max: 1000, step: 5, initial: 400, unit: "nm" },
      { key: "phi", label: "Work function φ", min: 1, max: 6, step: 0.1, initial: 2.3, unit: "eV" },
    ],
    compute: ({ nm, phi }) => {
      const e = 1240 / nm;
      const ke = e - phi;
      return [
        { label: "Photon energy E = hc/λ", value: `${fmt(e, 2)} eV` },
        { label: "Electrons emitted?", value: ke > 0 ? "Yes" : "No — below threshold", emphasis: true },
        { label: "Max kinetic energy", value: ke > 0 ? `${fmt(ke, 2)} eV` : "0 eV" },
        { label: "Threshold wavelength", value: `${fmt(1240 / phi, 0)} nm` },
      ];
    },
  },
  "compound-interest": {
    fields: [
      { key: "p", label: "Principal", min: 1000, max: 1000000, step: 1000, initial: 100000, unit: "₹" },
      { key: "r", label: "Rate per annum", min: 1, max: 20, step: 0.5, initial: 8, unit: "%" },
      { key: "n", label: "Years", min: 1, max: 40, step: 1, initial: 10 },
    ],
    compute: ({ p, r, n }) => {
      const ci = p * (1 + r / 100) ** n;
      const si = p * (1 + (r * n) / 100);
      return [
        { label: "Compound amount", value: inr(ci), emphasis: true },
        { label: "Simple-interest amount", value: inr(si) },
        { label: "Extra earned by compounding", value: inr(ci - si) },
        { label: "Rule of 72 doubling time", value: `≈ ${fmt(72 / r, 1)} years` },
      ];
    },
  },
  breakeven: {
    fields: [
      { key: "fixed", label: "Fixed costs", min: 10000, max: 1000000, step: 5000, initial: 200000, unit: "₹" },
      { key: "price", label: "Selling price per unit", min: 10, max: 2000, step: 5, initial: 250, unit: "₹" },
      { key: "vc", label: "Variable cost per unit", min: 5, max: 1500, step: 5, initial: 150, unit: "₹" },
    ],
    compute: ({ fixed, price, vc }) => {
      const c = price - vc;
      return [
        { label: "Contribution per unit", value: inr(c) },
        { label: "Break-even point", value: c > 0 ? `${fmt(Math.ceil(fixed / c), 0)} units` : "Never — price ≤ variable cost", emphasis: true },
        { label: "Break-even revenue", value: c > 0 ? inr(Math.ceil(fixed / c) * price) : "—" },
      ];
    },
  },
  emi: {
    fields: [
      { key: "p", label: "Loan amount", min: 50000, max: 10000000, step: 50000, initial: 500000, unit: "₹" },
      { key: "r", label: "Interest rate p.a.", min: 4, max: 20, step: 0.25, initial: 12, unit: "%" },
      { key: "n", label: "Tenure", min: 6, max: 360, step: 6, initial: 60, unit: "months" },
    ],
    compute: ({ p, r, n }) => {
      const m = r / 1200;
      const f = (1 + m) ** n;
      const e = (p * m * f) / (f - 1);
      return [
        { label: "Monthly EMI", value: inr(e), emphasis: true },
        { label: "Total repaid", value: inr(e * n) },
        { label: "Total interest", value: inr(e * n - p) },
      ];
    },
  },
  "successive-percent": {
    fields: [
      { key: "x", label: "First change", min: -90, max: 200, step: 1, initial: 20, unit: "%" },
      { key: "y", label: "Second change", min: -90, max: 200, step: 1, initial: -20, unit: "%" },
    ],
    compute: ({ x, y }) => {
      const net = x + y + (x * y) / 100;
      return [
        { label: "Net change", value: `${net >= 0 ? "+" : ""}${fmt(net)}%`, emphasis: true },
        { label: "Naive sum (wrong)", value: `${x + y >= 0 ? "+" : ""}${fmt(x + y)}%` },
        { label: "₹1,000 becomes", value: inr(1000 * (1 + x / 100) * (1 + y / 100)) },
      ];
    },
  },
  derivative: {
    fields: [
      { key: "x", label: "Point x", min: -5, max: 5, step: 0.5, initial: 3 },
      { key: "logh", label: "Step h (log₁₀)", min: -6, max: 0, step: 0.5, initial: 0 },
    ],
    compute: ({ x, logh }) => {
      const h = 10 ** logh;
      const sec = ((x + h) ** 2 - x ** 2) / h;
      return [
        { label: "h", value: h.toExponential(1) },
        { label: "Secant slope [f(x+h) − f(x)]/h", value: fmt(sec, 6), emphasis: true },
        { label: "Exact derivative 2x", value: fmt(2 * x, 6) },
        { label: "Error", value: fmt(sec - 2 * x, 6) },
      ];
    },
    note: "For f(x) = x² the secant slope is exactly 2x + h, so the error equals h.",
  },
};

export function Calculator({ id, title, description }: { id: CalculatorId; title: string; description: string }) {
  const spec = SPECS[id];
  const uid = useId();
  const [values, setValues] = useState<Record<string, number>>(() =>
    Object.fromEntries(spec.fields.map((f) => [f.key, f.initial])),
  );
  const outputs = spec.compute(values);
  return (
    <div>
      <h4 className="font-serif text-lg font-semibold">{title}</h4>
      <p className="mt-1 text-sm text-muted">{description}</p>
      <div className="mt-4 grid gap-6 md:grid-cols-2">
        <div className="space-y-4">
          {spec.fields.map((f) => (
            <div key={f.key}>
              <label htmlFor={`${uid}-${f.key}`} className="flex justify-between text-sm font-medium">
                <span>{f.label}</span>
                <span className="tabular-nums text-navy">
                  {f.unit === "₹" ? inr(values[f.key]) : fmt(values[f.key], 3)} {f.unit && f.unit !== "₹" ? f.unit : ""}
                </span>
              </label>
              <input
                id={`${uid}-${f.key}`}
                type="range"
                min={f.min}
                max={f.max}
                step={f.step}
                value={values[f.key]}
                onChange={(e) => setValues((v) => ({ ...v, [f.key]: Number(e.target.value) }))}
                className="mt-2 w-full accent-[#1e3a5f]"
              />
            </div>
          ))}
        </div>
        <dl className="space-y-2 rounded-lg bg-paper p-4" aria-live="polite">
          {outputs.map((o) => (
            <div key={o.label} className="flex items-baseline justify-between gap-4">
              <dt className="text-sm text-muted">{o.label}</dt>
              <dd className={`text-right tabular-nums ${o.emphasis ? "font-serif text-xl font-semibold text-navy" : "font-medium"}`}>{o.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      {spec.note && <p className="mt-3 text-xs text-muted">{spec.note}</p>}
    </div>
  );
}
