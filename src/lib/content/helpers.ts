/**
 * Picks three distinct distractors that differ from the correct answer.
 * Throws if the candidates cannot supply three — the question engine then
 * retries with a different random draw, so a generator never ships a broken item.
 */
export function distractors(correct: string, candidates: string[]): [string, string, string] {
  const out: string[] = [];
  for (const c of candidates) {
    if (c !== correct && !out.includes(c)) out.push(c);
    if (out.length === 3) return out as [string, string, string];
  }
  throw new Error(`Not enough distinct distractors for "${correct}"`);
}

export function signedPct(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  if (rounded === 0) return "0% (no change)";
  const abs = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(Math.abs(rounded));
  return rounded > 0 ? `${abs}% increase` : `${abs}% decrease`;
}

export function complex(re: number, im: number): string {
  if (im === 0) return `${re}`;
  if (re === 0) return `${im === 1 ? "" : im === -1 ? "−" : im}i`.replace("-", "−");
  const sign = im < 0 ? "−" : "+";
  const mag = Math.abs(im) === 1 ? "" : Math.abs(im);
  return `${re}`.replace("-", "−") + ` ${sign} ${mag}i`;
}

export function poly(terms: [number, number][]): string {
  // terms: [coefficient, power]
  const parts: string[] = [];
  for (const [c, p] of terms) {
    if (c === 0) continue;
    const abs = Math.abs(c);
    const coef = abs === 1 && p !== 0 ? "" : `${abs}`;
    const v = p === 0 ? "" : p === 1 ? "x" : `x${superscript(p)}`;
    const body = `${coef}${v}`;
    if (parts.length === 0) parts.push(c < 0 ? `−${body}` : body);
    else parts.push(c < 0 ? `− ${body}` : `+ ${body}`);
  }
  return parts.join(" ") || "0";
}

const SUP: Record<string, string> = {
  "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻",
};

export function superscript(n: number): string {
  return `${n}`.split("").map((ch) => SUP[ch] ?? ch).join("");
}

/** Wraps negative numbers in brackets for readable working, e.g. 3 − (−4). */
export function paren(n: number): string {
  return n < 0 ? `(−${Math.abs(n)})` : `${n}`;
}
