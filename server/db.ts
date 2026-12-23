import { DatabaseSync } from 'node:sqlite';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS players (
  id INTEGER PRIMARY KEY,
  token_hash TEXT UNIQUE NOT NULL,
  nickname TEXT UNIQUE COLLATE NOCASE,
  nickname_changed_on TEXT,
  created_at TEXT NOT NULL,
  created_ip TEXT,
  streak_current INTEGER NOT NULL DEFAULT 0,
  streak_best INTEGER NOT NULL DEFAULT 0,
  streak_last_day TEXT,
  streak_reached_at TEXT
);
CREATE TABLE IF NOT EXISTS attempts (
  player_id INTEGER NOT NULL REFERENCES players(id),
  game_date TEXT NOT NULL,
  slot TEXT NOT NULL,
  wrong_count INTEGER NOT NULL DEFAULT 0,
  solved_at TEXT,
  xp INTEGER NOT NULL DEFAULT 0,
  practice INTEGER NOT NULL,
  PRIMARY KEY (player_id, game_date, slot)
);
`;

/** Open (and create, if needed) the SQLite database. `:memory:` is allowed. */
export function openDb(path: string): DatabaseSync {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode=WAL');
  db.exec('PRAGMA foreign_keys=ON');
  db.exec(SCHEMA);
  return db;
}
