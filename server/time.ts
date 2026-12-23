export type GameDate = string;

const IST_OFFSET_MS = 330 * 60 * 1000;
const DAY_MS = 86_400_000;

function pad(n: number, width = 2): string {
  return String(n).padStart(width, '0');
}

function format(utcMidnightMs: number): GameDate {
  const d = new Date(utcMidnightMs);
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

function parse(d: GameDate): number {
  const [y, m, day] = d.split('-').map(Number);
  return Date.UTC(y, m - 1, day);
}

/** The IST calendar date for an instant. */
export function gameDate(now: Date): GameDate {
  const shifted = new Date(now.getTime() + IST_OFFSET_MS);
  return format(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()));
}

/** Whole seconds until the next 00:00 IST, in 1..86400. */
export function secondsUntilRollover(now: Date): number {
  const shifted = now.getTime() + IST_OFFSET_MS;
  const intoDayMs = ((shifted % DAY_MS) + DAY_MS) % DAY_MS;
  return Math.ceil((DAY_MS - intoDayMs) / 1000);
}

export function addDays(d: GameDate, n: number): GameDate {
  return format(parse(d) + n * DAY_MS);
}

/** b minus a, in days. */
export function daysBetween(a: GameDate, b: GameDate): number {
  return Math.round((parse(b) - parse(a)) / DAY_MS);
}

/** The Monday of d's Monday-Sunday week. */
export function weekStart(d: GameDate): GameDate {
  const dow = new Date(parse(d)).getUTCDay(); // 0 = Sunday
  return addDays(d, -((dow + 6) % 7));
}

export function isValidGameDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return format(parse(s)) === s;
}
