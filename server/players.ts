import { createHash, randomBytes } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { GameDate } from './time.js';
import type { StreakState } from './scoring.js';
import { normalizeNickname, validateNickname, type NicknameProblem } from './nickname.js';

export type Player = {
  id: number;
  nickname: string | null;
  nicknameChangedOn: GameDate | null;
  streak: StreakState;
};

type Row = {
  id: number;
  nickname: string | null;
  nickname_changed_on: string | null;
  streak_current: number;
  streak_best: number;
  streak_last_day: string | null;
  streak_reached_at: string | null;
};

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

function toPlayer(r: Row): Player {
  return {
    id: r.id,
    nickname: r.nickname,
    nicknameChangedOn: r.nickname_changed_on,
    streak: {
      current: r.streak_current,
      best: r.streak_best,
      lastDay: r.streak_last_day,
      reachedAt: r.streak_reached_at,
    },
  };
}

const COLUMNS =
  'id, nickname, nickname_changed_on, streak_current, streak_best, streak_last_day, streak_reached_at';

export function createPlayer(
  db: DatabaseSync,
  ip: string,
  nowIso: string,
): { player: Player; token: string } {
  const token = randomBytes(32).toString('base64url');
  const res = db
    .prepare('INSERT INTO players (token_hash, created_at, created_ip) VALUES (?, ?, ?)')
    .run(hashToken(token), nowIso, ip);
  const row = db
    .prepare(`SELECT ${COLUMNS} FROM players WHERE id = ?`)
    .get(Number(res.lastInsertRowid)) as Row;
  return { player: toPlayer(row), token };
}

export function findByToken(db: DatabaseSync, token: string | undefined): Player | null {
  if (!token) return null;
  const row = db
    .prepare(`SELECT ${COLUMNS} FROM players WHERE token_hash = ?`)
    .get(hashToken(token)) as Row | undefined;
  return row ? toPlayer(row) : null;
}

/** `raw` is untrimmed user input. */
export function setNickname(
  db: DatabaseSync,
  playerId: number,
  raw: string,
  today: GameDate,
): 'ok' | 'taken' | 'too_soon' | NicknameProblem {
  const nick = normalizeNickname(raw);
  const problem = validateNickname(nick);
  if (problem) return problem;

  const cur = db
    .prepare('SELECT nickname, nickname_changed_on FROM players WHERE id = ?')
    .get(playerId) as { nickname: string | null; nickname_changed_on: string | null } | undefined;
  if (!cur) return 'taken';
  if (cur.nickname !== null && cur.nickname_changed_on === today) return 'too_soon';
  // The first nickname does not use up the daily rename.
  const changedOn = cur.nickname === null ? null : today;

  try {
    db.prepare('UPDATE players SET nickname = ?, nickname_changed_on = ? WHERE id = ?').run(
      nick,
      changedOn,
      playerId,
    );
  } catch (e) {
    if (e instanceof Error && /UNIQUE constraint failed/i.test(e.message)) return 'taken';
    throw e;
  }
  return 'ok';
}

export function saveStreak(db: DatabaseSync, playerId: number, s: StreakState): void {
  db.prepare(
    `UPDATE players SET streak_current = ?, streak_best = ?, streak_last_day = ?, streak_reached_at = ?
     WHERE id = ?`,
  ).run(s.current, s.best, s.lastDay, s.reachedAt, playerId);
}
