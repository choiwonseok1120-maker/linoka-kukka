// 매일 추가 문제 파일 검사：node scripts/quiz-check.mjs quiz/daily/2026-12-12.jsonl
// 형식·3개 언어·보기 5개·정답 번호·난이도 분포·기존 문제와 중복을 확인한다. 문제가 있으면 exit 1
import { readFileSync } from 'node:fs';
import { allQuestions } from './quiz-seed.mjs';

const file = process.argv[2];
const errs = [];
const norm = (s) => String(s).replace(/[\s\p{P}\p{S}]/gu, '').toLowerCase();
const seen = new Set();
const lines = readFileSync(file, 'utf8').split('\n').filter((l) => l.trim());
// 검사하는 파일이 이미 quiz/daily 안에 있으면 그 파일의 문제는 「기존 문제」에서 한 번씩 뺀다
const own = new Map();
for (const l of lines) { try { const k = norm(JSON.parse(l)[2][0]); own.set(k, (own.get(k) || 0) + 1); } catch { /* 아래에서 JSON 오류로 잡는다 */ } }
for (const q of allQuestions()) {
  const k = norm(q.q.ja);
  if (own.get(k)) { own.set(k, own.get(k) - 1); continue; }
  seen.add(norm(q.q.ko)); seen.add(k);
}
if (file.includes('daily') && lines.length !== 18) errs.push(`문제 수 ${lines.length}（18개여야 함）`);
const tri = (v) => Array.isArray(v) && v.length === 3 && v.every((s) => typeof s === 'string' && s.trim());
const lv = { 1: 0, 2: 0, 3: 0 };
const mine = new Set();
lines.forEach((l, i) => {
  const at = `${i + 1}행`;
  let x;
  try { x = JSON.parse(l); } catch { errs.push(`${at}: JSON 오류`); return; }
  const [level, emoji, q, o, a, w] = x;
  if (![1, 2, 3].includes(level)) errs.push(`${at}: 난이도는 1·2·3`); else lv[level]++;
  if (typeof emoji !== 'string' || !emoji) errs.push(`${at}: 이모지 없음`);
  if (!tri(q)) errs.push(`${at}: 질문이 3개 언어가 아님`);
  if (!Array.isArray(o) || o.length !== 5 || !o.every(tri)) errs.push(`${at}: 보기는 5개(웃긴 오답 1개 포함), 각각 3개 언어`);
  if (!Array.isArray(a) || !a.length || a.length > 2 || !a.every((n) => Number.isInteger(n) && n >= 0 && n < 5) || new Set(a).size !== a.length) errs.push(`${at}: 정답 번호 오류`);
  if (!tri(w)) errs.push(`${at}: 설명이 3개 언어가 아님`);
  else if (w[1].length < 60) errs.push(`${at}: 설명이 너무 짧음（한국어 60자 이상）`);
  if (tri(q)) {
    for (const s of [q[0], q[1]]) if (seen.has(norm(s))) errs.push(`${at}: 기존 문제와 같은 질문`);
    if (mine.has(norm(q[1]))) errs.push(`${at}: 오늘 파일 안에서 중복`);
    mine.add(norm(q[1]));
  }
});
if (lv[1] > 0) errs.push(`쉬운 문제（1）가 ${lv[1]}개 — 0개로`);
if (file.includes('daily') && lv[3] < 12) errs.push(`어려운 문제（3）가 ${lv[3]}개 — 12개 이상으로`);
console.log(`난이도 1:${lv[1]} 2:${lv[2]} 3:${lv[3]}`);
if (errs.length) { console.log(errs.join('\n')); process.exit(1); }
console.log('OK');
