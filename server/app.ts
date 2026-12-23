import { Hono, type Context } from 'hono';
import type { DatabaseSync } from 'node:sqlite';
import { SLOTS, type Answer, type CheckResponse, type DayResponse, type MeSummary, type Slot, type TodayResponse } from '../shared/types.js';
import type { Challenge } from './content/schema.js';
import { setFor } from './schedule.js';
import { check, InvalidAnswer, publicView } from './puzzle.js';
import { applySolve, effectiveStreak, xpFor } from './scoring.js';
import { createPlayer, findByToken, saveStreak, type Player } from './players.js';
import { getAttempt, recordSolve, recordWrong, statusFor, totalXp } from './attempts.js';
import { createLimiter } from './rateLimit.js';
import { gameDate, isValidGameDate, secondsUntilRollover, type GameDate } from './time.js';

export type Deps = {
  db: DatabaseSync;
  content: { challenges: Map<string, Challenge>; schedule: import('./content/schema.js').ScheduleDay[] };
  launchDate: GameDate;
  now: () => Date;
};

function clientIp(c: Context): string {
  const xff = c.req.header('x-forwarded-for')?.split(',')[0]?.trim();
  if (xff) return xff;
  const env = c.env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined;
  return env?.incoming?.socket?.remoteAddress ?? 'unknown';
}

function bearer(c: Context): string | undefined {
  const m = /^Bearer\s+(\S+)\s*$/i.exec(c.req.header('authorization') ?? '');
  return m?.[1];
}

export function createApp(deps: Deps): Hono {
  const { db, content, launchDate } = deps;
  const app = new Hono();
  const checkLimit = createLimiter(30, 60_000);
  const createLimit = createLimiter(20, 60 * 60_000);

  const playerOf = (c: Context): Player | null => findByToken(db, bearer(c));

  const me = (p: Player | null, today: GameDate): MeSummary | null =>
    p && {
      nickname: p.nickname,
      totalXp: totalXp(db, p.id),
      streak: effectiveStreak(p.streak, today),
      bestStreak: p.streak.best,
    };

  /** Resolves a playable challenge, or null for a 404. */
  function resolve(date: string, slot: string, today: GameDate): { date: GameDate; slot: Slot; challenge: Challenge } | null {
    if (!isValidGameDate(date) || date > today) return null;
    if (!(SLOTS as readonly string[]).includes(slot)) return null;
    const set = setFor(date, launchDate, content.schedule);
    if (!set) return null;
    const challenge = content.challenges.get(set.ids[slot as Slot]);
    return challenge ? { date, slot: slot as Slot, challenge } : null;
  }

  app.get('/api/today', (c) => {
    const now = deps.now();
    const today = gameDate(now);
    const set = setFor(today, launchDate, content.schedule);
    if (!set) return c.json({ error: 'not_started' }, 404);
    const player = playerOf(c);
    const status = player ? statusFor(db, player.id, [today])[today] : null;
    const body: TodayResponse = {
      date: today,
      secondsUntilRollover: secondsUntilRollover(now),
      day: set.day,
      rerun: set.rerun,
      challenges: SLOTS.map((slot) => {
        const ch = content.challenges.get(set.ids[slot])!;
        return { slot, title: ch.title, difficulty: ch.difficulty, scene: ch.scene, status: status?.[slot] ?? 'new' };
      }),
      me: me(player, today),
    };
    return c.json(body);
  });

  app.get('/api/days/:date/:slot', (c) => {
    const now = deps.now();
    const today = gameDate(now);
    const r = resolve(c.req.param('date'), c.req.param('slot'), today);
    if (!r) return c.json({ error: 'not_found' }, 404);
    const player = playerOf(c);
    const status = player ? statusFor(db, player.id, [r.date])[r.date][r.slot] : 'new';
    const body: DayResponse = {
      date: r.date,
      slot: r.slot,
      practice: r.date !== today,
      status,
      challenge: publicView(r.challenge),
      ...(status === 'solved' || status === 'practised' ? { solvedExplanation: r.challenge.explanation } : {}),
    };
    return c.json(body);
  });

  app.post('/api/days/:date/:slot/check', async (c) => {
    const now = deps.now();
    const nowMs = now.getTime();
    const today = gameDate(now);
    const r = resolve(c.req.param('date'), c.req.param('slot'), today);
    if (!r) return c.json({ error: 'not_found' }, 404);

    let player = playerOf(c);
    const ip = clientIp(c);
    if (!checkLimit(player ? `p:${player.id}` : `ip:${ip}`, nowMs)) return c.json({ error: 'rate_limited' }, 429);

    let answer: Answer;
    try {
      answer = (await c.req.json()) as Answer;
    } catch {
      return c.json({ error: 'invalid_answer' }, 400);
    }
    let verdict: ReturnType<typeof check>;
    try {
      verdict = check(r.challenge, answer);
    } catch (e) {
      if (e instanceof InvalidAnswer) return c.json({ error: 'invalid_answer' }, 400);
      throw e;
    }

    const practice = r.date !== today;
    let playerToken: string | undefined;
    if (!player) {
      if (!createLimit(`ip:${ip}`, nowMs)) return c.json({ error: 'rate_limited' }, 429);
      const created = createPlayer(db, ip, now.toISOString());
      player = created.player;
      playerToken = created.token;
    }
    const withToken = (b: CheckResponse): CheckResponse => (playerToken ? { ...b, playerToken } : b);
    const prior = getAttempt(db, player.id, r.date, r.slot);

    if (prior?.solvedAt) {
      return c.json(
        withToken({
          correct: verdict.correct,
          xpAwarded: 0,
          alreadySolved: true,
          practice,
          ...(verdict.correct ? { explanation: r.challenge.explanation } : {}),
        }),
      );
    }

    if (!verdict.correct) {
      recordWrong(db, player.id, r.date, r.slot, practice);
      return c.json(
        withToken({
          correct: false,
          ...(verdict.correctCount !== undefined ? { correctCount: verdict.correctCount } : {}),
          ...(verdict.hint !== undefined ? { hint: verdict.hint } : {}),
          xpAwarded: 0,
          alreadySolved: false,
          practice,
        }),
      );
    }

    const xp = practice ? 0 : xpFor(r.slot, prior?.wrongCount ?? 0);
    const first = recordSolve(db, player.id, r.date, r.slot, practice, xp, now.toISOString());
    let streak: number | undefined;
    if (first && !practice) {
      const next = applySolve(player.streak, today, now.toISOString());
      saveStreak(db, player.id, next);
      streak = effectiveStreak(next, today);
    }
    return c.json(
      withToken({
        correct: true,
        explanation: r.challenge.explanation,
        xpAwarded: first ? xp : 0,
        alreadySolved: !first,
        practice,
        ...(streak !== undefined ? { streak } : {}),
      }),
    );
  });

  return app;
}
