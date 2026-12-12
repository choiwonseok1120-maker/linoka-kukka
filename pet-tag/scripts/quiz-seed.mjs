// 퀴즈 문제(quiz/*.jsonl)를 Firestore quiz/q0001… 에 넣는다. 公開時に GitHub Actions から実行。
// - 관리자 페이지에서 고친 문서는 덮어쓰지 않는다 (자동으로 넣은 문서만 새 버전으로 바꾼다)
// - config/quiz.seed 가 SEED_VERSION 이상이면 기존 문제는 그대로 두고, 새로 붙은 문제（quiz/daily/）만 넣는다
// - 매일 추가 문제：quiz/daily/YYYY-MM-DD.jsonl（30문제）. 날짜 순서대로 맨 뒤에 붙는다（앞 번호는 절대 바뀌지 않음）
// - 3문제씩 묶음(블록)으로 섞어서, 매일 보이는 6문제(연속 2블록)에 어려운 문제(lv3)가 1~2개 들어가게 한다
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

export const SEED_VERSION = 13;
// QUIZ_DIR: 화면 테스트는 test/quiz 의 연습용 문제를 쓴다（실제 문제가 0개여도 테스트 가능）
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = process.env.QUIZ_DIR || join(ROOT, 'quiz');
const qid = (n) => `q${String(n).padStart(4, '0')}`;
const tri = ([ja, ko, en]) => ({ ja, ko, en });

// 결정적인 난수 (매번 같은 순서)
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}
function shuffle(arr, r) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// 문제 그림: quiz/art.json { "08-care:6": "jump" } → public/img/quiz/jump.webp 가 있을 때만 붙인다
const ART_DIR = join(ROOT, 'public', 'img', 'quiz');
function loadArt() {
  const f = join(DIR, 'art.json');
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {};
}

function readFile(dir, f, art, out) {
    const lines = readFileSync(join(dir, f), 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (!line.trim()) return;
      const [lv, emoji, q, o, a, w] = JSON.parse(line);
      const x = { lv, emoji, q: tri(q), o: o.map(tri), a, w: tri(w), on: true, funny: f.includes('funny') };
      const id = art[`${f.replace('.jsonl', '')}:${i + 1}`];
      if (id && existsSync(join(ART_DIR, `${id}.webp`))) x.art = id;
      out.push(x);
    });
}

// 기본 문제（quiz/*.jsonl）
export function loadQuestions() {
  const out = [];
  const art = loadArt();
  for (const f of readdirSync(DIR).filter((f) => f.endsWith('.jsonl')).sort()) readFile(DIR, f, art, out);
  return out;
}

// 매일 추가 문제：날짜별 파일 [[...그날 문제], ...]（날짜 순）
const DAILY = join(DIR, 'daily');
export function loadDaily() {
  if (!existsSync(DAILY)) return [];
  const art = loadArt();
  return readdirSync(DAILY).filter((f) => /^\d{4}-\d{2}-\d{2}\.jsonl$/.test(f)).sort().map((f) => {
    const out = [];
    readFile(DAILY, f, art, out);
    return out;
  });
}

// 전체 순서：기본 문제（섞은 순서）＋ 날짜별 추가 문제（그날 안에서만 섞음）
export const allQuestions = () => [...orderQuestions(loadQuestions()), ...loadDaily().flatMap((d) => orderQuestions(d))];

// 블록(3문제)마다 어려운 문제는 최대 1개, 웃긴 문제도 최대 1개.
// 그래서 하루 6문제(연속 2블록)에는 어려운 문제 1~2개, 웃긴 문제 0~2개, 나머지는 헷갈리는 보통 문제.
export function orderQuestions(all) {
  const r = rng(20261212);
  const hard = shuffle(all.filter((x) => x.lv >= 3), r);
  const funny = shuffle(all.filter((x) => x.lv < 3 && x.funny), r);
  const normal = shuffle(all.filter((x) => x.lv < 3 && !x.funny), r);
  const blocks = Math.ceil(all.length / 3);
  const noHard = Math.max(0, blocks - hard.length);
  const gap = noHard ? Math.floor(blocks / noHard) : Infinity;
  const out = [];
  let h = 0;
  let f = 0;
  let n = 0;
  let due = 0; // 웃긴 문제를 넣을 차례 (블록마다 조금씩 쌓인다)
  for (let b = 0; b < blocks; b++) {
    const skip = noHard && b % gap === gap - 1 && Math.floor(b / gap) < noHard;
    const blk = [];
    if (!skip && h < hard.length) blk.push(hard[h++]);
    due += funny.length / blocks;
    if (due >= 1 && !blk.some((x) => x.funny) && f < funny.length) { blk.push(funny[f++]); due -= 1; }
    while (blk.length < 3 && n < normal.length) blk.push(normal[n++]);
    while (blk.length < 3 && f < funny.length) blk.push(funny[f++]);
    while (blk.length < 3 && h < hard.length) blk.push(hard[h++]);
    out.push(...shuffle(blk, r));
  }
  return out.map(({ funny: _, ...q }) => q);
}

export async function seedQuiz(db, FieldValue, log = console.log) {
  const cfgRef = db.doc('config/quiz');
  const cfg = (await cfgRef.get()).data() || {};
  const qs = allQuestions();
  // 기본 문제（quiz/*.jsonl）가 바뀌면 순서가 다시 섞이므로 전부 다시 쓴다. 날짜별 추가 문제만 늘었을 때만 뒤에 붙인다
  const core = createHash('sha1').update(JSON.stringify(loadQuestions())).digest('hex').slice(0, 12);
  log(`quiz: config seed ${cfg.seed ?? '-'} count ${cfg.count ?? '-'} core ${cfg.core ?? '-'} → seed ${SEED_VERSION} core ${core}`);
  if ((cfg.seed || 0) >= SEED_VERSION && cfg.core === core) {
    // 기존 문제는 그대로. 새로 붙은 문제만 넣는다
    const from = cfg.count || 0;
    if (qs.length <= from) { log(`quiz: seed ${cfg.seed} — skip (count ${cfg.count})`); return; }
    for (let i = from; i < qs.length; i += 400) {
      const b = db.batch();
      for (let k = i; k < Math.min(i + 400, qs.length); k++) b.set(db.doc(`quiz/${qid(k + 1)}`), { ...qs[k], seed: SEED_VERSION, updatedAt: FieldValue.serverTimestamp() });
      await b.commit();
    }
    await cfgRef.set({ count: qs.length, seed: cfg.seed, core });
    log(`quiz: added ${qs.length - from} (count ${qs.length})`);
    return;
  }
  const refs = qs.map((_, i) => db.doc(`quiz/${qid(i + 1)}`));
  // 관리자가 고친 문제는 덮어쓰지 않는다.
  // 자동으로 넣은 문제는 seed 번호가 있다 (v1 문제는 seed 가 없으므로, v1 을 넣은 시각 근처의 것만 자동 문제로 본다)
  const snapsAll = [];
  for (let i = 0; i < refs.length; i += 400) snapsAll.push(...(await db.getAll(...refs.slice(i, i + 400))));
  const times = snapsAll.filter((s) => s.exists && !s.data().seed && s.data().updatedAt).map((s) => s.data().updatedAt.toMillis());
  const v1At = times.length ? Math.min(...times) : 0;
  const auto = (s) => !s.exists || s.data().seed || (v1At && s.data().updatedAt?.toMillis() <= v1At + 10 * 60e3);
  let wrote = 0;
  let kept = 0;
  for (let i = 0; i < refs.length; i += 400) {
    const b = db.batch();
    for (let k = i; k < Math.min(i + 400, refs.length); k++) {
      if (!auto(snapsAll[k])) {
        kept++;
        // 관리자가 고친 문제도 그림만은 붙인다 (그림이 아직 없을 때)
        if (qs[k].art && !snapsAll[k].data().art && !snapsAll[k].data().img) b.set(refs[k], { art: qs[k].art }, { merge: true });
        continue;
      }
      b.set(refs[k], { ...qs[k], seed: SEED_VERSION, updatedAt: FieldValue.serverTimestamp() });
      wrote++;
    }
    await b.commit();
  }
  // 문제를 새로 시작했을 때（파일의 문제 수가 줄었을 때）: 뒤에 남은 예전 문제 문서는 지운다
  const extra = (await db.collection('quiz').listDocuments()).filter((r) => /^q\d{4,}$/.test(r.id) && Number(r.id.slice(1)) > qs.length);
  for (let i = 0; i < extra.length; i += 400) {
    const b = db.batch();
    for (const r of extra.slice(i, i + 400)) b.delete(r);
    await b.commit();
  }
  await cfgRef.set({ count: qs.length, seed: SEED_VERSION, core });
  log(`quiz: wrote ${wrote}/${qs.length}, kept ${kept} edited, removed ${extra.length} old`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { initializeApp, applicationDefault } = await import('firebase-admin/app');
  const { getFirestore, FieldValue } = await import('firebase-admin/firestore');
  const projectId = process.argv[2];
  initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId } : { credential: applicationDefault(), projectId });
  await seedQuiz(getFirestore(), FieldValue);
}
