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
  // 데이터베이스는 가벼운 판（lite）을 쓴다：파일이 1/4 크기이고, 페이지마다 실시간 연결을 새로 맺지 않아
  // 첫 데이터가 빨리 온다. 이 앱은 실시간 구독（onSnapshot）을 쓰지 않으므로 기능 차이는 없다
  plugins: [{
    name: 'firestore-lite',
    setup(b) { b.onResolve({ filter: /^firebase\/firestore$/ }, (a) => b.resolve('firebase/firestore/lite', { kind: a.kind, resolveDir: a.resolveDir })); },
  }],
  logLevel: 'info',
});

// サーバー（functions）でも地域名を使うのでコピーする
import { copyFileSync, existsSync } from 'node:fs';
if (existsSync('functions')) copyFileSync('src/regiondata.js', 'functions/regiondata.js');

// 地図（MapLibre）の見た目
copyFileSync('node_modules/maplibre-gl/dist/maplibre-gl.css', 'public/css/maplibre-gl.css');

// プッシュ通知の Service Worker（ページと別に1ファイル）
await build({ entryPoints: ['src/sw.js'], outfile: 'public/sw.js', bundle: true, minify: true, format: 'iife', logLevel: 'warning' });
