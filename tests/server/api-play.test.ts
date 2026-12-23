import { describe, expect, it } from 'vitest';
import { createApp } from '../../server/app.js';
import { openDb } from '../../server/db.js';
import { loadContent } from '../../server/content/load.js';
import { totalXp } from '../../server/attempts.js';
import { findByToken } from '../../server/players.js';
import type { ArrangeChallenge } from '../../server/content/schema.js';

const content = loadContent('content');
const LAUNCH = '2026-12-22';
const elevator = content.challenges.get('the-elevator-problem') as ArrangeChallenge; // day 0 medium
const good = elevator.steps.map((s) => s.id);
const bad = [...good].reverse();

function setup(iso = '2026-12-22T06:00:00Z') {
  let t = new Date(iso);
  const db = openDb(':memory:');
  const app = createApp({ db, content, launchDate: LAUNCH, now: () => t });
  const setNow = (s: string) => (t = new Date(s));
  const post = (path: string, body: unknown, token?: string, ip = '1.1.1.1') =>
    app.request(path, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-forwarded-for': ip,
        ...(token !== undefined ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
  const get = (path: string, token?: string) =>
    app.request(path, { headers: token ? { authorization: `Bearer ${token}` } : {} });
  return { app, db, setNow, post, get };
}
const CHECK = '/api/days/2026-12-22/medium/check';

describe('GET /api/today', () => {
  it('lists 3 challenges without answer data and the rollover countdown', async () => {
    const { get } = setup('2026-12-22T06:00:00Z'); // 11:30 IST
    const res = await get('/api/today');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.date).toBe('2026-12-22');
    expect(body.secondsUntilRollover).toBe(12.5 * 3600);
    expect(body.challenges.map((c: { slot: string }) => c.slot)).toEqual(['easy', 'medium', 'hard']);
    expect(body.me).toBeNull();
    const json = JSON.stringify(body);
    for (const k of ['steps', 'hints', 'explanation', 'answer', 'options']) expect(json).not.toContain(`"${k}"`);
  });
});

describe('date and slot validation', () => {
  it('404s future, pre-launch, impossible dates and bad slots', async () => {
    const { get, post } = setup();
    expect((await get('/api/days/2026-12-23/easy')).status).toBe(404);
    expect((await get('/api/days/2026-12-21/easy')).status).toBe(404);
    expect((await get('/api/days/2026-02-30/easy')).status).toBe(404);
    expect((await get('/api/days/2026-12-22/extreme')).status).toBe(404);
    expect((await post('/api/days/2026-12-23/easy/check', { choice: 'a' })).status).toBe(404);
  });

  it('serves a public view with no key', async () => {
    const { get } = setup();
    const body = await (await get('/api/days/2026-12-22/medium')).json();
    expect(body.practice).toBe(false);
    expect(body.status).toBe('new');
    expect(body.solvedExplanation).toBeUndefined();
    expect(JSON.stringify(body)).not.toContain(elevator.explanation);
  });
});

describe('checking', () => {
  it('creates a player, scores 30 XP after one wrong try, starts a streak', async () => {
    const { post, db, get } = setup();
    const r1 = await (await post(CHECK, { order: bad })).json();
    expect(r1.correct).toBe(false);
    expect(r1.xpAwarded).toBe(0);
    expect(typeof r1.playerToken).toBe('string');
    expect(r1.explanation).toBeUndefined();
    const r2 = await (await post(CHECK, { order: good }, r1.playerToken)).json();
    expect(r2).toMatchObject({ correct: true, xpAwarded: 30, alreadySolved: false, practice: false, streak: 1 });
    expect(r2.explanation).toBe(elevator.explanation);
    expect(r2.playerToken).toBeUndefined();
    const player = findByToken(db, r1.playerToken)!;
    expect(totalXp(db, player.id)).toBe(30);
    const today = await (await get('/api/today', r1.playerToken)).json();
    expect(today.me).toMatchObject({ totalXp: 30, streak: 1, bestStreak: 1 });
    expect(today.challenges[1].status).toBe('solved');
    const day = await (await get('/api/days/2026-12-22/medium', r1.playerToken)).json();
    expect(day.solvedExplanation).toBe(elevator.explanation);
  });

  it('Review Focus #2: double submit awards once', async () => {
    const { post, db } = setup();
    const a = await (await post(CHECK, { order: good })).json();
    expect(a.xpAwarded).toBe(40);
    const b = await (await post(CHECK, { order: good }, a.playerToken)).json();
    expect(b).toMatchObject({ correct: true, xpAwarded: 0, alreadySolved: true });
    expect(totalXp(db, findByToken(db, a.playerToken)!.id)).toBe(40);
  });

  it('Review Focus #1: rollover mid-play is practice, no XP, no streak', async () => {
    const { post, get, setNow, db } = setup('2026-12-22T18:28:00Z'); // 23:58 IST
    expect((await get('/api/days/2026-12-22/medium')).status).toBe(200);
    setNow('2026-12-22T18:31:00Z'); // 00:01 IST next day
    const r = await (await post(CHECK, { order: good })).json();
    expect(r).toMatchObject({ correct: true, practice: true, xpAwarded: 0 });
    expect(r.streak).toBeUndefined();
    const p = findByToken(db, r.playerToken)!;
    expect(p.streak.current).toBe(0);
    expect(totalXp(db, p.id)).toBe(0);
  });

  it("yesterday's challenge is practice", async () => {
    const { post, setNow } = setup();
    setNow('2026-12-23T06:00:00Z');
    const r = await (await post(CHECK, { order: good })).json();
    expect(r).toMatchObject({ correct: true, practice: true, xpAwarded: 0 });
    expect(r.streak).toBeUndefined();
  });

  it('Review Focus #3: junk tokens are treated as tokenless', async () => {
    const { post } = setup();
    for (const t of ['nonsense', '']) {
      const res = await post(CHECK, { order: good }, t);
      expect(res.status).toBe(200);
      expect(typeof (await res.json()).playerToken).toBe('string');
    }
  });

  it('Review Focus #4: malformed answers are 400 and not a wrong try', async () => {
    const { post } = setup();
    const first = await post(CHECK, { order: [...good.slice(1), good[1]] });
    expect(first.status).toBe(400);
    expect((await first.json()).error).toBe('invalid_answer');
    expect((await post(CHECK, { order: good.slice(1) })).status).toBe(400);
    expect((await post(CHECK, { choice: 'zzz' })).status).toBe(400);
    const r = await (await post(CHECK, { order: good })).json();
    expect(r.xpAwarded).toBe(40);
  });

  it('429s the 31st check in a minute', async () => {
    const { post } = setup();
    const first = await (await post(CHECK, { order: bad })).json();
    for (let i = 0; i < 30; i++) expect((await post(CHECK, { order: bad }, first.playerToken)).status).toBe(200);
    const res = await post(CHECK, { order: bad }, first.playerToken);
    expect(res.status).toBe(429);
    expect((await res.json()).error).toBe('rate_limited');
  });

  it('limits player creation to 20 per IP per hour', async () => {
    const { post } = setup();
    for (let i = 0; i < 20; i++) expect((await post(CHECK, { order: bad }, undefined, '9.9.9.9')).status).toBe(200);
    expect((await post(CHECK, { order: bad }, undefined, '9.9.9.9')).status).toBe(429);
  });
});
