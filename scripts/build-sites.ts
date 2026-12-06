import { spawnSync } from 'node:child_process';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';

await import('./build.js');
const files = {
  'client.js': 'text/javascript',
  'cpp-worker.js': 'text/javascript',
  'style.css': 'text/css',
  'jscpp-license.txt': 'text/plain',
};
const assets = Object.fromEntries(await Promise.all(Object.entries(files).map(async ([file, type]) => [
  file, { type, body: await readFile(`public/assets/${file}`, 'utf8') },
])));
await writeFile('worker/assets.generated.js', `export const assets = ${JSON.stringify(assets)};\n`);
await mkdir('dist/server', { recursive: true });
const result = spawnSync(process.platform === 'win32' ? 'npx.cmd' : 'npx',
  ['wrangler', 'deploy', '--dry-run', '--config', 'worker/wrangler.jsonc', '--outdir', 'dist/server'],
  { stdio: 'inherit', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
if (result.status !== 0) process.exit(result.status ?? 1);
await cp('worker/dist/server/index.js', 'dist/server/index.js');
