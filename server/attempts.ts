import type { DatabaseSync } from 'node:sqlite';
import { addDays, type GameDate } from './time.js';
import type { Slot } from '../shared/types.js';

const SLOTS: Slot[] = ['easy', 'medium', 'hard'];
export type SlotStatus = 'solved' | 'practised' | 'tried' | 'new';

export function getAttempt(
  db: DatabaseSync,
  playerId: number,
  date: GameDate,
  slot: Slot,
): { wrongCount: number; solvedAt: string | null; xp: number } | null {
  const r = db
    .prepare(
      'SELECT wrong_count, solved_at, xp FROM attempts WHERE player_id = ? AND game_date = ? AND slot = ?',
    )
    .get(playerId, date, slot) as { wrong_count: number; solved_at: string | null; xp: number } | undefined;
  return r ? { wrongCount: r.wrong_count, solvedAt: r.solved_at, xp: r.xp } : null;
}

/** Count a wrong try. No-op once solved. */
export function recordWrong(
  db: DatabaseSync,
  playerId: number,
  date: GameDate,
  slot: Slot,
  practice: boolean,
): void {
  db.prepare(
    `INSERT INTO attempts (player_id, game_date, slot, wrong_count, practice) VALUES (?, ?, ?, 1, ?)
     ON CONFLICT(player_id, game_date, slot)
     DO UPDATE SET wrong_count = wrong_count + 1 WHERE solved_at IS NULL`,
  ).run(playerId, date, slot, practice ? 1 : 0);
}

/** Mark solved in one statement. Returns false if it was already solved. */
export function recordSolve(
  db: DatabaseSync,
  playerId: number,
  date: GameDate,
  slot: Slot,
  practice: boolean,
  xp: number,
  nowIso: string,
): boolean {
  const res = db
    .prepare(
      `INSERT INTO attempts (player_id, game_date, slot, solved_at, xp, practice) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(player_id, game_date, slot)
       DO UPDATE SET solved_at = excluded.solved_at, xp = excluded.xp, practice = excluded.practice
       WHERE attempts.solved_at IS NULL`,
    )
    .run(playerId, date, slot, nowIso, xp, practice ? 1 : 0);
  return Number(res.changes) > 0;
}

export function statusFor(
  db: DatabaseSync,
  playerId: number,
  dates: GameDate[],
): Record<GameDate, Record<Slot, SlotStatus>> {
  const out: Record<GameDate, Record<Slot, SlotStatus>> = {};
  for (const d of dates) out[d] = { easy: 'new', medium: 'new', hard: 'new' };
  if (dates.length === 0) return out;
  const q = db.prepare(
    'SELECT slot, solved_at, practice FROM attempts WHERE player_id = ? AND game_date = ?',
  );
  for (const d of dates) {
    const rows = q.all(playerId, d) as { slot: Slot; solved_at: string | null; practice: number }[];
    for (const r of rows) {
      if (!SLOTS.includes(r.slot)) continue;
      out[d][r.slot] = r.solved_at === null ? 'tried' : r.practice ? 'practised' : 'solved';
    }
  }
  return out;
}

export type XpRow = { nickname: string; xp: number; lastSolvedAt: string };
export type StreakRow = { nickname: string; streak: number; best: number; reachedAt: string };

const LIMIT = 50;

// Shared by the board query and rankOf so both use the same filter and ordering.
const XP_CTE = `
  WITH board AS (
    SELECT p.id AS id, p.nickname AS nickname, SUM(a.xp) AS value, MAX(a.solved_at) AS at
    FROM attempts a JOIN players p ON p.id = a.player_id
    WHERE a.game_date BETWEEN ? AND ? AND a.practice = 0 AND a.solved_at IS NOT NULL
      AND p.nickname IS NOT NULL
    GROUP BY p.id
  )`;
const XP_ORDER = 'value DESC, at ASC, id ASC';

const STREAK_CTE = `
  WITH board AS (
    SELECT id, nickname, streak_current AS value, streak_best AS best,
           COALESCE(streak_reached_at, '') AS at
    FROM players
    WHERE nickname IS NOT NULL AND streak_current > 0 AND streak_last_day IN (?, ?)
  )`;
const STREAK_ORDER = 'value DESC, best DESC, at ASC, id ASC';

function xpBoard(db: DatabaseSync, from: GameDate, to: GameDate): XpRow[] {
  const rows = db
    .prepare(`${XP_CTE} SELECT nickname, value, at FROM board ORDER BY ${XP_ORDER} LIMIT ${LIMIT}`)
    .all(from, to) as { nickname: string; value: number; at: string }[];
  return rows.map((r) => ({ nickname: r.nickname, xp: r.value, lastSolvedAt: r.at }));
}

export const boardToday = (db: DatabaseSync, date: GameDate): XpRow[] => xpBoard(db, date, date);
export const boardWeek = (db: DatabaseSync, from: GameDate, to: GameDate): XpRow[] =>
  xpBoard(db, from, to);

export function boardStreaks(db: DatabaseSync, today: GameDate): StreakRow[] {
  const rows = db
    .prepare(
      `${STREAK_CTE} SELECT nickname, value, best, at FROM board ORDER BY ${STREAK_ORDER} LIMIT ${LIMIT}`,
    )
    .all(today, addDays(today, -1)) as { nickname: string; value: number; best: number; at: string }[];
  return rows.map((r) => ({ nickname: r.nickname, streak: r.value, best: r.best, reachedAt: r.at }));
}

export function rankOf(
  db: DatabaseSync,
  board: 'today',
  playerId: number,
  range: { date: GameDate },
): { rank: number; value: number } | null;
export function rankOf(
  db: DatabaseSync,
  board: 'week',
  playerId: number,
  range: { from: GameDate; to: GameDate },
): { rank: number; value: number } | null;
export function rankOf(
  db: DatabaseSync,
  board: 'streaks',
  playerId: number,
  range: { today: GameDate },
): { rank: number; value: number } | null;
export function rankOf(
  db: DatabaseSync,
  board: 'today' | 'week' | 'streaks',
  playerId: number,
  range: { date: GameDate } | { from: GameDate; to: GameDate } | { today: GameDate },
): { rank: number; value: number } | null {
  let cte: string;
  let params: string[];
  let cmp: string;
  if (board === 'streaks') {
    const today = (range as { today: GameDate }).today;
    cte = STREAK_CTE;
    params = [today, addDays(today, -1)];
    cmp = `(b.value > me.value OR (b.value = me.value AND (b.best > me.best
            OR (b.best = me.best AND (b.at < me.at OR (b.at = me.at AND b.id < me.id))))))`;
  } else {
    const r = range as { date?: GameDate; from?: GameDate; to?: GameDate };
    cte = XP_CTE;
    params = board === 'today' ? [r.date!, r.date!] : [r.from!, r.to!];
    cmp = `(b.value > me.value OR (b.value = me.value AND (b.at < me.at
            OR (b.at = me.at AND b.id < me.id))))`;
  }
  const row = db
    .prepare(
      `${cte}, me AS (SELECT * FROM board WHERE id = ?)
       SELECT me.value AS value, (SELECT COUNT(*) FROM board b WHERE ${cmp}) + 1 AS rank FROM me`,
    )
    .get(...params, playerId) as { value: number; rank: number } | undefined;
  return row ? { rank: Number(row.rank), value: Number(row.value) } : null;
}

export function totalXp(db: DatabaseSync, playerId: number): number {
  const r = db.prepare('SELECT COALESCE(SUM(xp), 0) AS t FROM attempts WHERE player_id = ?').get(playerId) as {
    t: number;
  };
  return Number(r.t);
}
