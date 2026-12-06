import { httpServerHandler } from 'cloudflare:node';
import { env } from 'cloudflare:workers';
import { neon } from '@neondatabase/serverless';
import { createApp } from '../src/create-app.js';
import { createRunStore, type SavedRun } from '../src/database.js';
import { assets } from './assets.generated.js';

const connection = (env as { DATABASE_URL?: string }).DATABASE_URL;
const sql = connection ? neon(connection) : null;
const app = createApp({
  store: sql ? createRunStore(async (query, parameters) => await sql.query(query, parameters, { fetchOptions: { signal: AbortSignal.timeout(6000) } }) as SavedRun[]) : undefined,
  httpsOnlyCookies: true,
  assets(req, res, next) {
    const entry = assets[req.path.slice(1)];
    if (!entry) { next(); return; }
    res.type(entry.type).send(entry.body);
  },
});

const port = 8080;
app.listen(port);
export default httpServerHandler({ port });
