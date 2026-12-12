// 오픈스트리트맵（© OpenStreetMap contributors, ODbL）에서 일본 전국의
// 동물병원・반려동물 가게・도그런을 뽑아 public/data/osm-pets-v3.json 으로 저장한다（v3：후기를 붙이려고 장소마다 오픈스트리트맵 번호를 넣음）.
// 지도 화면이 이 파일만 읽으므로 데이터베이스 비용이 없다.
// GitHub Actions（.github/workflows/osm-data.yml）에서 실행. 개인정보는 없다（가게 이름과 위치만）.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JP } from '../src/regiondata.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', 'data', 'osm-pets-v3.json');
const APIS = ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
// 현마다 받은 결과를 저장해 두고, 다음 실행 때는 못 받은 현만 받는다
const CACHE = join(ROOT, 'scripts', 'osm-cache-v4');
// 영업시간・전화・홈페이지・설명（핀을 눌렀을 때만 읽는 작은 파일）
const DETAIL = join(ROOT, 'public', 'data', 'osm-detail-v1.json');
mkdirSync(CACHE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function query(iso) {
  const q = `[out:json][timeout:180];area["ISO3166-2"="${iso}"]->.a;(nwr["amenity"="veterinary"](area.a);nwr["shop"="pet"](area.a);nwr["leisure"="dog_park"](area.a););out center tags;`;
  for (let i = 0; i < 4; i += 1) {
    try {
      const API = APIS[i % APIS.length];
      const r = await fetch(API, { method: 'POST', body: new URLSearchParams({ data: q }), headers: { 'User-Agent': 'mung-cat-map-data/1.0' } });
      if (r.ok) return (await r.json()).elements || [];
      console.log(`${iso}: ${new URL(API).host} HTTP ${r.status}, retry`);
    } catch (e) { console.log(`${iso}: ${e.message} ${e.cause?.code || e.cause?.message || ''}, retry`); }
    await sleep(10000 * (i + 1));
  }
  return null;
}

// 이미 데이터베이스에 넣어 둔 도그런（places/*.json）과 150m 안이면 겹치니 뺀다
const known = readdirSync(join(ROOT, 'places')).filter((f) => f.endsWith('.json'))
  .flatMap((f) => JSON.parse(readFileSync(join(ROOT, 'places', f), 'utf8'))).filter((p) => typeof p.lat === 'number');
const near = (la, ln) => known.some((p) => Math.hypot((p.lng - ln) * Math.cos(la * Math.PI / 180), p.lat - la) * 111000 < 150);

const seen = new Set();
const rows = [];
// 서버가 바쁘면 실패한 현은 나중에 다시 한다（최대 8바퀴）
let todo = JP.map(([c]) => c).filter((c) => !existsSync(join(CACHE, `${c}.json`)));
for (let pass = 0; pass < 8 && todo.length; pass += 1) {
  if (pass) { console.log(`retry later: ${todo.join(' ')}`); await sleep(180000); }
  const failed = [];
  for (const code of todo) {
    const iso = code;
    const els = await query(iso);
    if (!els) { failed.push(code); continue; }
    const mine = [];
    for (const e of els) {
      const id = `${e.type}${e.id}`;
      if (seen.has(id)) continue;
      seen.add(id);
      const g = e.tags || {};
      const la = e.lat ?? e.center?.lat;
      const ln = e.lon ?? e.center?.lon;
      if (typeof la !== 'number') continue;
      const kind = g.amenity === 'veterinary' ? 'vet' : g.shop === 'pet' ? 'shop' : 'park';
      const ko = g['name:ko'] || '';
      const name = g.name || g['name:ja'] || g['name:en'] || '';
      if (!name && kind !== 'park') continue;
      if (kind === 'park' && near(la, ln)) continue;
      const night = /24\/7|24時間|24시간/.test(`${g.opening_hours || ''} ${name}`) ? 'n' : '';
      const cut = (v, n) => (v || '').trim().slice(0, n);
      const info = [cut(g.opening_hours, 160), cut(g.phone || g['contact:phone'], 40), cut(g.website || g['contact:website'], 200), cut(g.description || g['description:ja'], 160)];
      mine.push([kind, name, Math.round(la * 1e5) / 1e5, Math.round(ln * 1e5) / 1e5, code, night, ko, `${e.type[0]}${e.id}`, info.some(Boolean) ? info : 0]);
    }
    writeFileSync(join(CACHE, `${code}.json`), JSON.stringify(mine));
    console.log(`${iso}: ${els.length}`);
    await sleep(3000);
  }
  todo = failed;
}
if (todo.length) { console.log(`still failed (next run continues): ${todo.join(' ')}`); process.exit(0); }
// 다 모이면 하나로 합친다（현 경계에 걸친 곳은 한 번만）
const dup = new Set();
const detail = {};
for (const [c] of JP) {
  for (const r of JSON.parse(readFileSync(join(CACHE, `${c}.json`), 'utf8'))) {
    const k = r[7];
    if (dup.has(k)) continue;
    dup.add(k);
    if (r[8]) detail[k] = r[8];
    rows.push(r.slice(0, 8));
  }
}
writeFileSync(DETAIL, JSON.stringify({ src: '© OpenStreetMap contributors (ODbL)', cols: ['hours', 'phone', 'web', 'desc'], detail }));
const has = (i) => Object.values(detail).filter((d) => d[i]).length;
console.log(`detail ${Object.keys(detail).length} (hours ${has(0)}, phone ${has(1)}, web ${has(2)}, desc ${has(3)})`);
rows.sort((a, b) => a[4].localeCompare(b[4]) || a[0].localeCompare(b[0]));
writeFileSync(OUT, JSON.stringify({ src: '© OpenStreetMap contributors (ODbL)', cols: ['kind', 'name', 'lat', 'lng', 'region', 'flag', 'nameKo', 'id'], rows }));
const by = (k) => rows.filter((r) => r[0] === k).length;
console.log(`total ${rows.length} (vet ${by('vet')}, shop ${by('shop')}, park ${by('park')})`);
