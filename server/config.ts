import { isValidGameDate, type GameDate } from './time.js';

export type Config = { port: number; dbPath: string; launchDate: GameDate; contentDir: string };

export function loadConfig(env: Record<string, string | undefined> = process.env): Config {
  const launchDate = env.LAUNCH_DATE || '2026-12-22';
  if (!isValidGameDate(launchDate)) throw new Error(`Invalid LAUNCH_DATE: ${launchDate}`);
  const port = env.PORT ? Number(env.PORT) : 3000;
  if (!Number.isInteger(port) || port < 0) throw new Error(`Invalid PORT: ${env.PORT}`);
  return {
    port,
    dbPath: env.DB_PATH || './quizy.db',
    launchDate,
    contentDir: env.CONTENT_DIR || './content',
  };
}
