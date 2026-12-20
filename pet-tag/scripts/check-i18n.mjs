// 번역 키가 두 번 들어가면 뒤의 것이 앞의 것을 덮어써서 다른 화면 글이 바뀐다 → 겹치는 키가 있으면 실패
// node scripts/check-i18n.mjs
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../src/i18n.js', import.meta.url), 'utf8');
const keys = [...src.matchAll(/^ {2}([A-Za-z_][A-Za-z0-9_]*):\s*\[/gm)].map((m) => m[1]);
const seen = new Set();
const dup = keys.filter((k) => (seen.has(k) ? true : (seen.add(k), false)));
if (dup.length) {
  console.error('겹치는 번역 키:', [...new Set(dup)].join(', '));
  process.exit(1);
}
console.log(`번역 키 ${keys.length}개, 겹침 없음`);
