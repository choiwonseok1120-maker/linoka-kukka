// src/pages/*.js をまとめて public/js/ に書き出す
import { build } from 'esbuild';
import { readdirSync } from 'node:fs';

const pages = readdirSync('src/pages').filter((f) => f.endsWith('.js')).map((f) => `src/pages/${f}`);
await build({
  entryPoints: pages,
  outdir: 'public/js',
  bundle: true,
  splitting: true,
  format: 'esm',
  minify: true,
  target: ['es2022'],
  chunkNames: 'chunks/[name]-[hash]',
  logLevel: 'info',
});
