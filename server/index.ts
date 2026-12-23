import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { loadContent } from './content/load.js';
import { openDb } from './db.js';

let config: ReturnType<typeof loadConfig>;
let content: ReturnType<typeof loadContent>;
try {
  config = loadConfig();
  content = loadContent(config.contentDir);
} catch (e) {
  console.error((e as Error).message);
  process.exit(1);
}

const db = openDb(config.dbPath);
const app = createApp({ db, content, launchDate: config.launchDate, now: () => new Date() });

// Static web app is optional: API routes work without a build.
const webDir = resolve('web/dist');
if (existsSync(resolve(webDir, 'index.html'))) {
  const index = readFileSync(resolve(webDir, 'index.html'), 'utf8');
  app.use('*', serveStatic({ root: './web/dist' }));
  // Unknown /api paths fall through to createApp's JSON notFound handler.
  app.get('*', (c, next) => (c.req.path === '/api' || c.req.path.startsWith('/api/') ? next() : c.html(index)));
}

serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.log(`Quizy listening on :${info.port} (launch ${config.launchDate})`);
});
