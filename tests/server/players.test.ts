import { beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { openDb } from '../../server/db.js';
import { createPlayer, findByToken, saveStreak, setNickname } from '../../server/players.js';

let db: DatabaseSync;
beforeEach(() => {
  db = openDb(':memory:');
});
const NOW = '2026-12-21T10:00:00.000Z';

describe('players', () => {
  it('round-trips a token and stores only its hash', () => {
    const { player, token } = createPlayer(db, '1.2.3.4', NOW);
    expect(findByToken(db, token)?.id).toBe(player.id);
    const row = db.prepare('SELECT token_hash, created_ip FROM players').get() as any;
    expect(row.token_hash).not.toBe(token);
    expect(row.token_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(row.created_ip).toBe('1.2.3.4');
    expect(player.nickname).toBeNull();
    expect(player.streak.current).toBe(0);
  });

  it('returns null for junk tokens', () => {
    expect(findByToken(db, 'garbage')).toBeNull();
    expect(findByToken(db, '')).toBeNull();
    expect(findByToken(db, undefined)).toBeNull();
  });

  it('nickname uniqueness is case-insensitive and trimmed', () => {
    const a = createPlayer(db, 'ip', NOW).player;
    const b = createPlayer(db, 'ip', NOW).player;
    expect(setNickname(db, a.id, 'Logic_Ninja', '2026-12-21')).toBe('ok');
    expect(setNickname(db, b.id, 'logic_ninja', '2026-12-21')).toBe('taken');
    expect(setNickname(db, b.id, ' LOGIC_NINJA ', '2026-12-21')).toBe('taken');
    expect(setNickname(db, b.id, 'bob', '2026-12-21')).toBe('ok');
  });

  it('validates', () => {
    const a = createPlayer(db, 'ip', NOW).player;
    expect(setNickname(db, a.id, 'ab', '2026-12-21')).toBe('length');
    expect(setNickname(db, a.id, 'bad name', '2026-12-21')).toBe('characters');
    expect(setNickname(db, a.id, 'fuckyou', '2026-12-21')).toBe('blocked');
  });

  it('allows one rename per day, first nickname free', () => {
    const { player, token } = createPlayer(db, 'ip', NOW);
    expect(setNickname(db, player.id, 'first_one', '2026-12-21')).toBe('ok');
    expect(findByToken(db, token)!.nicknameChangedOn).toBeNull();
    expect(setNickname(db, player.id, 'second_one', '2026-12-21')).toBe('ok');
    expect(setNickname(db, player.id, 'third_one', '2026-12-21')).toBe('too_soon');
    expect(setNickname(db, player.id, 'third_one', '2026-12-22')).toBe('ok');
    const p = findByToken(db, token)!;
    expect(p.nickname).toBe('third_one');
    expect(p.nicknameChangedOn).toBe('2026-12-22');
  });

  it('lets a player change the case of their own nickname', () => {
    const { player } = createPlayer(db, 'ip', NOW);
    setNickname(db, player.id, 'bob_x', '2026-12-21');
    expect(setNickname(db, player.id, 'Bob_X', '2026-12-22')).toBe('ok');
  });

  it('persists streaks', () => {
    const { player, token } = createPlayer(db, 'ip', NOW);
    const s = { current: 3, best: 5, lastDay: '2026-12-21', reachedAt: NOW };
    saveStreak(db, player.id, s);
    expect(findByToken(db, token)!.streak).toEqual(s);
  });
});
