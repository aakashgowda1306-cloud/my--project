import { beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { openDb } from '../../server/db.js';
import { createPlayer, saveStreak, setNickname } from '../../server/players.js';
import {
  boardStreaks, boardToday, boardWeek, getAttempt, rankOf, recordSolve, recordWrong, statusFor,
} from '../../server/attempts.js';

let db: DatabaseSync;
let n = 0;
beforeEach(() => {
  db = openDb(':memory:');
  n = 0;
});
const D = '2026-12-21';
function mk(nick: string | null = `p${n++}_x`) {
  const { player } = createPlayer(db, 'ip', '2026-12-21T00:00:00.000Z');
  if (nick) setNickname(db, player.id, nick, D);
  return player.id;
}
const t = (m: number) => `2026-12-21T10:${String(m).padStart(2, '0')}:00.000Z`;

describe('attempts', () => {
  it('wrong, wrong, solve', () => {
    const p = mk();
    recordWrong(db, p, D, 'easy', false);
    recordWrong(db, p, D, 'easy', false);
    expect(recordSolve(db, p, D, 'easy', false, 10, t(1))).toBe(true);
    expect(getAttempt(db, p, D, 'easy')).toEqual({ wrongCount: 2, solvedAt: t(1), xp: 10 });
    expect(recordSolve(db, p, D, 'easy', false, 20, t(2))).toBe(false);
    expect(getAttempt(db, p, D, 'easy')!.xp).toBe(10);
    recordWrong(db, p, D, 'easy', false);
    expect(getAttempt(db, p, D, 'easy')!.wrongCount).toBe(2);
  });

  it('solve with no prior row inserts; getAttempt null when none', () => {
    const p = mk();
    expect(getAttempt(db, p, D, 'hard')).toBeNull();
    expect(recordSolve(db, p, D, 'hard', false, 60, t(1))).toBe(true);
    expect(getAttempt(db, p, D, 'hard')!.wrongCount).toBe(0);
  });

  it('statusFor covers all dates and slots', () => {
    const p = mk();
    recordSolve(db, p, D, 'easy', false, 20, t(1));
    recordSolve(db, p, D, 'medium', true, 0, t(1));
    recordWrong(db, p, D, 'hard', false);
    const s = statusFor(db, p, [D, '2026-12-20']);
    expect(s[D]).toEqual({ easy: 'solved', medium: 'practised', hard: 'tried' });
    expect(s['2026-12-20']).toEqual({ easy: 'new', medium: 'new', hard: 'new' });
  });

  it('a practice solve after a normal wrong try is practised and off the board', () => {
    const p = mk('prac_x');
    recordWrong(db, p, D, 'easy', false);
    expect(recordSolve(db, p, D, 'easy', true, 0, t(1))).toBe(true);
    expect(statusFor(db, p, [D])[D].easy).toBe('practised');
    expect(boardToday(db, D).map((r) => r.nickname)).not.toContain('prac_x');
  });

  it('today board excludes nickname-less and practice, ties by earlier solve', () => {
    const a = mk('aaa'), b = mk('bbb'), c = mk('ccc'), anon = mk(null), prac = mk('ppp');
    recordSolve(db, a, D, 'easy', false, 20, t(5));
    recordSolve(db, b, D, 'easy', false, 20, t(3));
    recordSolve(db, c, D, 'medium', false, 40, t(9));
    recordSolve(db, anon, D, 'hard', false, 60, t(1));
    recordSolve(db, prac, D, 'hard', true, 0, t(1));
    recordSolve(db, a, '2026-12-20', 'hard', false, 60, t(1));
    const rows = boardToday(db, D);
    expect(rows.map((r) => r.nickname)).toEqual(['ccc', 'bbb', 'aaa']);
    expect(rows[0]).toEqual({ nickname: 'ccc', xp: 40, lastSolvedAt: t(9) });
  });

  it('week board sums xp and uses latest solve time', () => {
    const a = mk('aaa'), b = mk('bbb');
    recordSolve(db, a, '2026-12-21', 'easy', false, 20, '2026-12-21T01:00:00.000Z');
    recordSolve(db, a, '2026-12-22', 'easy', false, 20, '2026-12-22T01:00:00.000Z');
    recordSolve(db, b, '2026-12-21', 'hard', false, 60, '2026-12-21T02:00:00.000Z');
    recordSolve(db, b, '2026-12-28', 'hard', false, 60, '2026-12-28T02:00:00.000Z');
    const rows = boardWeek(db, '2026-12-21', '2026-12-27');
    expect(rows).toEqual([
      { nickname: 'bbb', xp: 60, lastSolvedAt: '2026-12-21T02:00:00.000Z' },
      { nickname: 'aaa', xp: 40, lastSolvedAt: '2026-12-22T01:00:00.000Z' },
    ]);
  });

  it('streak board uses effective streaks and ordering', () => {
    const a = mk('aaa'), b = mk('bbb'), c = mk('ccc'), d = mk('ddd'), anon = mk(null);
    saveStreak(db, a, { current: 3, best: 3, lastDay: D, reachedAt: t(5) });
    saveStreak(db, b, { current: 3, best: 7, lastDay: '2026-12-20', reachedAt: t(9) });
    saveStreak(db, c, { current: 9, best: 9, lastDay: '2026-12-19', reachedAt: t(1) }); // lapsed
    saveStreak(db, d, { current: 3, best: 3, lastDay: D, reachedAt: t(2) });
    saveStreak(db, anon, { current: 20, best: 20, lastDay: D, reachedAt: t(1) });
    const rows = boardStreaks(db, D);
    expect(rows.map((r) => r.nickname)).toEqual(['bbb', 'ddd', 'aaa']);
    expect(rows[0]).toEqual({ nickname: 'bbb', streak: 3, best: 7, reachedAt: t(9) });
    expect(rankOf(db, 'streaks', c, { today: D })).toBeNull();
    expect(rankOf(db, 'streaks', a, { today: D })).toEqual({ rank: 3, value: 3 });
  });

  it('limits to 50 and rankOf gives 51 for the 51st', () => {
    const ids: number[] = [];
    for (let i = 0; i < 51; i++) {
      const id = mk(`player_${i}`);
      ids.push(id);
      recordSolve(db, id, D, 'easy', false, 100 - i, t(i));
    }
    expect(boardToday(db, D)).toHaveLength(50);
    expect(rankOf(db, 'today', ids[50], { date: D })).toEqual({ rank: 51, value: 50 });
    expect(rankOf(db, 'today', ids[0], { date: D })).toEqual({ rank: 1, value: 100 });
    expect(rankOf(db, 'week', ids[50], { from: D, to: '2026-12-27' })).toEqual({ rank: 51, value: 50 });
  });

  it('rankOf is null for nickname-less or no value', () => {
    const anon = mk(null), p = mk('zzz');
    recordSolve(db, anon, D, 'easy', false, 20, t(1));
    expect(rankOf(db, 'today', anon, { date: D })).toBeNull();
    expect(rankOf(db, 'today', p, { date: D })).toBeNull();
  });

  it('rankOf breaks ties by earlier solve', () => {
    const a = mk('aaa'), b = mk('bbb');
    recordSolve(db, a, D, 'easy', false, 20, t(5));
    recordSolve(db, b, D, 'easy', false, 20, t(3));
    expect(rankOf(db, 'today', a, { date: D })!.rank).toBe(2);
    expect(rankOf(db, 'today', b, { date: D })!.rank).toBe(1);
  });
});
