import { cp, mkdir } from 'node:fs/promises';
import { build } from 'esbuild';

await mkdir('public/assets', { recursive: true });
await Promise.all([
  build({
    entryPoints: { client: 'src/client.tsx', 'cpp-worker': 'src/cpp-worker.ts' },
    bundle: true,
    alias: { stream: 'stream-browserify' },
    inject: ['scripts/browser-globals.ts'],
    format: 'esm',
    target: 'es2022',
    outdir: 'public/assets',
    define: { 'process.env.NODE_ENV': '"production"' },
    minify: true,
    legalComments: 'inline',
  }),
  cp('src/style.css', 'public/assets/style.css'),
  cp('node_modules/JSCPP/LICENSE', 'public/assets/jscpp-license.txt'),
]);
