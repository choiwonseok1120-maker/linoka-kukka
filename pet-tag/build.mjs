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

// サーバー（functions）でも地域名を使うのでコピーする
import { copyFileSync, existsSync } from 'node:fs';
if (existsSync('functions')) copyFileSync('src/regiondata.js', 'functions/regiondata.js');

// 地図（Leaflet）の見た目
copyFileSync('node_modules/leaflet/dist/leaflet.css', 'public/css/leaflet.css');

// プッシュ通知の Service Worker（ページと別に1ファイル）
await build({ entryPoints: ['src/sw.js'], outfile: 'public/sw.js', bundle: true, minify: true, format: 'iife', logLevel: 'warning' });
