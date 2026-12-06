import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { createApp } from '../src/create-app.js';
import { createRunStore, type SavedRun } from '../src/database.js';

test('API validation and PostgreSQL-backed save isolation', async t => {
  const database = new PGlite();
  t.after(async () => { await database.close(); });
  await database.exec(await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'));
  const store = createRunStore(async (sql, values) => (await database.query<SavedRun>(sql, values)).rows);
  const server = createApp({ store }).listen(0, '127.0.0.1');
  t.after(() => new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())));
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Expected an HTTP listener.');
  const base = `http://127.0.0.1:${address.port}/api`;
  const body = { lesson: 'bfs', input: '1,2,3' };
  const post = (path: string, value: object, cookie?: string) => fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(value),
  });

  const trace = await post('/traces', body);
  assert.equal(trace.status, 200);
  assert.equal((await trace.json()).frames.at(-1).title, 'Traversal complete');
  const invalid = await post('/traces', { ...body, input: '1,null,null,8' });
  assert.equal(invalid.status, 422);
  assert.equal((await invalid.json()).error.requestId, invalid.headers.get('X-Request-Id'));
  assert.equal((await post('/traces', { ...body, lesson: 'custom' })).status, 400);

  const saved = await post('/saved-runs', body);
  assert.equal(saved.status, 200);
  const cookie = saved.headers.get('set-cookie')?.split(';')[0];
  assert.ok(cookie);
  assert.match(saved.headers.get('set-cookie')!, /HttpOnly/);
  const original = (await saved.json()).run.id;
  const repeated = await post('/saved-runs', body, cookie);
  assert.equal((await repeated.json()).run.id, original);
  const list = await fetch(`${base}/saved-runs`, { headers: { Cookie: cookie } });
  assert.equal((await list.json()).runs.length, 1);
  const otherBrowser = await fetch(`${base}/saved-runs`);
  assert.deepEqual((await otherBrowser.json()).runs, []);
});
