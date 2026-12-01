const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

export function rupees(n: number): string {
  return `₹${inr.format(n)}`;
}

export function num(n: number, digits = 2): string {
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: digits }).format(n);
}

export function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

export function fraction(n: number, d: number): string {
  if (d === 0) throw new Error("zero denominator");
  const g = gcd(n, d);
  const sign = n * d < 0 ? "-" : "";
  const nn = Math.abs(n / g);
  const dd = Math.abs(d / g);
  return dd === 1 ? `${sign}${nn}` : `${sign}${nn}/${dd}`;
}

export function pct(n: number, digits = 2): string {
  return `${num(n, digits)}%`;
}
