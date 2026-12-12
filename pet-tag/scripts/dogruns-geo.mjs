// 운영팀이 조사한 도쿄 도그런・산책 공원（places/curated/tokyo-dogruns-120.json）에 지도 좌표를 붙여
// public/data/dogruns-tokyo-v1.json 으로 만든다. 지도 화면이 이 파일만 읽는다（데이터베이스 비용 없음）.
// 좌표：국토지리원 주소 검색（msearch.gsi.go.jp）→ 안 되면 오픈스트리트맵 Nominatim（이름으로）. 1초에 1번만 묻는다.
// GitHub Actions（.github/workflows/dogruns-data.yml）에서 실행. 사실 정보만（사진・후기 없음）.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'places', 'curated', 'tokyo-dogruns-120.json');
const OUT = join(ROOT, 'public', 'data', 'dogruns-tokyo-v1.json');
const CACHE = join(ROOT, 'scripts', 'geo-cache.json');
const UA = { 'User-Agent': 'mung-cat-map-data/1.0' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {};

// 「東京都世田谷区（粕谷1-20-1、蘆花恒春園内）」→「東京都世田谷区粕谷1-20-1」、우편번호・건물 이름은 뺀다
function clean(a) {
  let s = a.normalize('NFKC').replace(/[−‐―ー–](?=\d)/g, '-').replace(/〒?\d{3}-\d{4}\s*/, '').replace(/(\d)丁目\s*/g, '$1-').replace(/(\d)番地?/g, '$1-').replace(/(\d)号/g, '$1');
  const m = s.match(/^(東京都[^（(]*?[区市町村])\s*[（(]([^、，,）)]+)/);
  if (m) s = m[1] + m[2];
  s = s.replace(/[（(].*$/, '');
  const n = s.match(/^(.*?\d+(?:[-－]\d+){0,3})/);
  return (n ? n[1] : s).replace(/-+$/, '').trim();
}

async function gsi(q) {
  const r = await fetch(`https://msearch.gsi.go.jp/address-search/AddressSearch?q=${encodeURIComponent(q)}`, { headers: UA });
  if (!r.ok) return null;
  const j = await r.json();
  const hit = j.find((x) => (x.properties?.title || '').startsWith('東京都')) || j[0];
  return hit ? [hit.geometry.coordinates[1], hit.geometry.coordinates[0]] : null;
}
async function osm(q) {
  const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&countrycodes=jp&limit=1&q=${encodeURIComponent(q)}`, { headers: UA });
  if (!r.ok) return null;
  const j = await r.json();
  return j[0] ? [Number(j[0].lat), Number(j[0].lon)] : null;
}
// 도쿄 안인지（섬 지역 포함 대략）
const inTokyo = (p) => p && p[0] > 24 && p[0] < 36.1 && p[1] > 138.9 && p[1] < 154;

const { rows } = JSON.parse(readFileSync(SRC, 'utf8'));
let asked = 0;
for (const r of rows) {
  if (cache[r.id]) continue;
  const q = clean(r.addr);
  let p = null;
  for (const f of [() => gsi(q), () => osm(r.name.ja), () => osm(`${r.name.ja} 東京都`)]) {
    try { p = await f(); } catch (e) { console.log(`${r.id}: ${e.message}`); }
    asked += 1;
    await sleep(1100);
    if (inTokyo(p)) break;
    p = null;
  }
  if (p) cache[r.id] = [Math.round(p[0] * 1e5) / 1e5, Math.round(p[1] * 1e5) / 1e5];
  else console.log(`${r.id}: not found`);
}
writeFileSync(CACHE, JSON.stringify(cache, null, 0));

// 이미 데이터베이스에 넣어 둔 도그런（places/*.json）과 150m 안이면 겹치니 뺀다
const known = ['tokyo-dogruns.json', 'osm-dogruns.json'].flatMap((f) => JSON.parse(readFileSync(join(ROOT, 'places', f), 'utf8')));
const near = (la, ln) => known.some((k) => Math.hypot((k.lng - ln) * Math.cos(la * Math.PI / 180), k.lat - la) * 111000 < 150);
const out = [];
let dup = 0;
for (const r of rows) {
  const p = cache[r.id];
  if (!p) continue;
  if (near(p[0], p[1])) { dup += 1; continue; }
  out.push([r.id, r.type, r.name.ja, r.name.ko, r.name.en, p[0], p[1], r.addr, r.area || 0, r.hours, r.closed, r.fee, r.cond]);
}
writeFileSync(OUT, JSON.stringify({ src: 'Mung Cat 운영팀 조사（2026-12-12、공개 자료의 사실 정보）', cols: ['id', 'type', 'ja', 'ko', 'en', 'lat', 'lng', 'addr', 'area', 'hours', 'closed', 'fee', 'cond'], rows: out }));
console.log(`asked ${asked}, located ${Object.keys(cache).length}/${rows.length}, skipped as already on map ${dup}, written ${out.length}`);
