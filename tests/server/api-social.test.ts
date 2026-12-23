import { describe, expect, it } from 'vitest';
import { createApp } from '../../server/app.js';
import { openDb } from '../../server/db.js';
import { loadContent } from '../../server/content/load.js';
import { createPlayer, setNickname } from '../../server/players.js';
import { recordSolve, recordWrong } from '../../server/attempts.js';
import { saveStreak } from '../../server/players.js';

const content = loadContent('content');
const LAUNCH = '2026-12-22';

function setup(iso = '2026-12-25T06:00:00Z', launch = LAUNCH) {
  let t = new Date(iso);
  const db = openDb(':memory:');
  const app = createApp({ db, content, launchDate: launch, now: () => t });
  const setNow = (s: string) => (t = new Date(s));
  const put = (path: string, body: unknown, token?: string) =>
    app.request(path, {
      method: 'PUT',
      headers: {
        'content-type': 'application/json',
        'x-forwarded-for': '1.1.1.1',
        ...(token !== undefined ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
  const get = (path: string, token?: string) =>
    app.request(path, { headers: token ? { authorization: `Bearer ${token}` } : {} });
  const player = (nick: string | null) => {
    const { player, token } = createPlayer(db, '9.9.9.9', t.toISOString());
    if (nick) expect(setNickname(db, player.id, nick, '2026-12-01')).toBe('ok');
    return { id: player.id, token };
  };
  return { app, db, setNow, put, get, player };
}

describe('PUT /api/me/nickname', () => {
  it('sets the nickname and /api/me reflects it', async () => {
    const { put, get, player } = setup();
    const a = player(null);
    const res = await put('/api/me/nickname', { nickname: '  Logic_Ninja ' }, a.token);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ nickname: 'Logic_Ninja' });
    const me = await (await get('/api/me', a.token)).json();
    expect(me).toEqual({ nickname: 'Logic_Ninja', totalXp: 0, streak: 0, bestStreak: 0 });
  });

  it('409 nickname_taken for case-insensitive and trimmed collisions', async () => {
    const { put, player } = setup();
    const a = player(null);
    const b = player(null);
    expect((await put('/api/me/nickname', { nickname: 'Logic_Ninja' }, a.token)).status).toBe(200);
    const res = await put('/api/me/nickname', { nickname: ' logic_ninja ' }, b.token);
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: 'nickname_taken' });
  });

  it('429 rename_too_soon for a second rename the same day, but the first nickname is free', async () => {
    const { put, player, setNow } = setup();
    const a = player(null);
    expect((await put('/api/me/nickname', { nickname: 'first_one' }, a.token)).status).toBe(200);
    expect((await put('/api/me/nickname', { nickname: 'second_one' }, a.token)).status).toBe(200);
    const res = await put('/api/me/nickname', { nickname: 'third_one' }, a.token);
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ error: 'rename_too_soon' });
    setNow('2026-12-26T06:00:00Z');
    expect((await put('/api/me/nickname', { nickname: 'third_one' }, a.token)).status).toBe(200);
  });

  it('400 with nickname_length, nickname_characters, nickname_blocked', async () => {
    const { put, player } = setup();
    const a = player(null);
    for (const [nickname, error] of [
      ['ab', 'nickname_length'],
      ['has space', 'nickname_characters'],
      ['super_shit_1', 'nickname_blocked'],
    ]) {
      const res = await put('/api/me/nickname', { nickname }, a.token);
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error });
    }
    expect((await put('/api/me/nickname', { nickname: 42 }, a.token)).status).toBe(400);
  });

  it('401 without a token or with a junk token; /api/me too', async () => {
    const { put, get } = setup();
    expect((await put('/api/me/nickname', { nickname: 'someone' })).status).toBe(401);
    expect((await put('/api/me/nickname', { nickname: 'someone' }, 'junk')).status).toBe(401);
    expect((await get('/api/me')).status).toBe(401);
    expect((await get('/api/me', 'junk')).status).toBe(401);
  });
});

describe('GET /api/leaderboard', () => {
  const solve = (db: ReturnType<typeof setup>['db'], id: number, date: string, slot: 'easy' | 'medium' | 'hard', xp: number, at: string) =>
    recordSolve(db, id, date, slot, false, xp, at);

  it('excludes players without a nickname and includes me', async () => {
    const { db, get, player } = setup();
    const a = player('alpha');
    const b = player('bravo');
    const c = player('charlie');
    const u = player(null);
    solve(db, a.id, '2026-12-25', 'easy', 20, '2026-12-25T01:00:00Z');
    solve(db, b.id, '2026-12-25', 'hard', 60, '2026-12-25T02:00:00Z');
    solve(db, c.id, '2026-12-25', 'medium', 40, '2026-12-25T03:00:00Z');
    solve(db, u.id, '2026-12-25', 'hard', 60, '2026-12-25T00:30:00Z');
    const res = await get('/api/leaderboard?board=today', c.token);
    const body = await res.json();
    expect(body.board).toBe('today');
    expect(body.rows).toEqual([
      { rank: 1, nickname: 'bravo', value: 60 },
      { rank: 2, nickname: 'charlie', value: 40 },
      { rank: 3, nickname: 'alpha', value: 20 },
    ]);
    expect(body.me).toEqual({ rank: 2, nickname: 'charlie', value: 40 });
    expect((await (await get('/api/leaderboard?board=today', u.token)).json()).me).toBeNull();
    expect((await (await get('/api/leaderboard?board=today')).json()).me).toBeNull();
  });

  it('week sums Monday to today and ignores earlier days', async () => {
    const { db, get, player } = setup(); // Fri 2026-12-25; week starts Mon 12-21
    const a = player('alpha');
    const b = player('bravo');
    solve(db, a.id, '2026-12-20', 'hard', 60, '2026-12-20T05:00:00Z'); // Sunday before
    solve(db, a.id, '2026-12-21', 'easy', 20, '2026-12-21T05:00:00Z');
    solve(db, a.id, '2026-12-25', 'easy', 20, '2026-12-25T05:00:00Z');
    solve(db, b.id, '2026-12-23', 'medium', 40, '2026-12-23T05:00:00Z');
    solve(db, b.id, '2026-12-24', 'easy', 5, '2026-12-24T05:00:00Z');
    const body = await (await get('/api/leaderboard?board=week', a.token)).json();
    expect(body.rows).toEqual([
      { rank: 1, nickname: 'bravo', value: 45 },
      { rank: 2, nickname: 'alpha', value: 40 },
    ]);
    expect(body.me).toEqual({ rank: 2, nickname: 'alpha', value: 40 });
  });

  it('streaks board orders by current streak', async () => {
    const { db, get, player } = setup();
    const a = player('alpha');
    const b = player('bravo');
    const c = player('charlie');
    saveStreak(db, a.id, { current: 3, best: 3, lastDay: '2026-12-25', reachedAt: '2026-12-25T01:00:00Z' });
    saveStreak(db, b.id, { current: 7, best: 7, lastDay: '2026-12-24', reachedAt: '2026-12-24T01:00:00Z' });
    saveStreak(db, c.id, { current: 9, best: 9, lastDay: '2026-12-20', reachedAt: '2026-12-20T01:00:00Z' }); // lapsed
    const body = await (await get('/api/leaderboard?board=streaks', a.token)).json();
    expect(body.rows).toEqual([
      { rank: 1, nickname: 'bravo', value: 7 },
      { rank: 2, nickname: 'alpha', value: 3 },
    ]);
    expect(body.me).toEqual({ rank: 2, nickname: 'alpha', value: 3 });
  });

  it('caps at 50 rows but still returns me when ranked below', async () => {
    const { db, get, player } = setup();
    for (let i = 0; i < 52; i++) {
      const p = player(`player_${i}`);
      solve(db, p.id, '2026-12-25', 'easy', 100 - i, `2026-12-25T01:${String(i).padStart(2, '0')}:00Z`);
    }
    const last = player('last_one');
    solve(db, last.id, '2026-12-25', 'easy', 1, '2026-12-25T02:00:00Z');
    const body = await (await get('/api/leaderboard?board=today', last.token)).json();
    expect(body.rows).toHaveLength(50);
    expect(body.me).toEqual({ rank: 53, nickname: 'last_one', value: 1 });
  });

  it('400 on an unknown board', async () => {
    const { get } = setup();
    expect((await get('/api/leaderboard?board=nope')).status).toBe(400);
    expect((await get('/api/leaderboard')).status).toBe(400);
  });
});

describe('GET /api/archive', () => {
  it('lists days from yesterday back to launch, newest first, with the player statuses', async () => {
    const { db, get, player } = setup(); // today 12-25, launch 12-22 -> 24, 23, 22
    const a = player('alpha');
    recordSolve(db, a.id, '2026-12-24', 'easy', true, 0, '2026-12-25T01:00:00Z'); // practised
    recordWrong(db, a.id, '2026-12-24', 'hard', true);
    const res = await get('/api/archive', a.token);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.days.map((d: { date: string }) => d.date)).toEqual(['2026-12-24', '2026-12-23', '2026-12-22']);
    expect(body.days.map((d: { day: number }) => d.day)).toEqual([2, 1, 0]);
    const y = body.days[0];
    expect(y.rerun).toBe(false);
    expect(y.challenges.map((c: { slot: string }) => c.slot)).toEqual(['easy', 'medium', 'hard']);
    expect(y.challenges.map((c: { status: string }) => c.status)).toEqual(['practised', 'new', 'tried']);
    expect(typeof y.challenges[0].title).toBe('string');
    expect(typeof y.challenges[0].scene).toBe('string');
    expect(JSON.stringify(body)).not.toContain('"steps"');
  });

  it('is empty on launch day, works without a token, and never leaks today or the future', async () => {
    const { get } = setup('2026-12-22T06:00:00Z');
    expect((await (await get('/api/archive')).json()).days).toEqual([]);
    const pre = setup('2026-12-20T06:00:00Z');
    expect((await (await pre.get('/api/archive')).json()).days).toEqual([]);
    const later = setup('2026-12-23T06:00:00Z');
    const body = await (await later.get('/api/archive')).json();
    expect(body.days.map((d: { date: string }) => d.date)).toEqual(['2026-12-22']);
    expect(body.days[0].challenges.every((c: { status: string }) => c.status === 'new')).toBe(true);
  });
});

describe('unknown API paths', () => {
  it('return JSON 404 for any method, while non-API paths keep the default 404', async () => {
    const { app } = setup();
    for (const [method, path] of [['GET', '/api/nope'], ['POST', '/api/nope'], ['PUT', '/api/nope/deeper'], ['DELETE', '/api']] as const) {
      const res = await app.request(path, { method });
      expect(res.status, `${method} ${path}`).toBe(404);
      expect(res.headers.get('content-type')).toMatch(/application\/json/);
      expect(await res.json()).toEqual({ error: 'not_found' });
    }
    const other = await app.request('/something');
    expect(other.status).toBe(404);
    expect(other.headers.get('content-type')).not.toMatch(/application\/json/);
  });
});
