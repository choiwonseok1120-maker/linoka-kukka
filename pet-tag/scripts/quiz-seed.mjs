// 퀴즈 문제(quiz/*.jsonl)를 Firestore quiz/q0001… 에 넣는다. 公開時に GitHub Actions から実行。
// - 이미 있는 문서는 덮어쓰지 않는다 (관리자 페이지에서 고친 내용을 지키기 위해)
// - config/quiz.seed 가 SEED_VERSION 이상이면 아무것도 하지 않는다
// - 3문제씩 묶음(블록)으로 섞어서, 매일 보이는 6문제(연속 2블록)에 어려운 문제(lv3)가 1~2개 들어가게 한다
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

export const SEED_VERSION = 1;
const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'quiz');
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

export function loadQuestions() {
  const out = [];
  for (const f of readdirSync(DIR).filter((f) => f.endsWith('.jsonl')).sort()) {
    for (const line of readFileSync(join(DIR, f), 'utf8').split('\n')) {
      if (!line.trim()) continue;
      const [lv, emoji, q, o, a, w] = JSON.parse(line);
      out.push({ lv, emoji, q: tri(q), o: o.map(tri), a, w: tri(w), on: true });
    }
  }
  return out;
}

// 블록(3문제)마다 어려운 문제는 최대 1개, 어려운 문제가 없는 블록은 띄엄띄엄 배치
export function orderQuestions(all) {
  const r = rng(20261210);
  const hard = shuffle(all.filter((x) => x.lv >= 3), r);
  const easy = shuffle(all.filter((x) => x.lv < 3), r);
  const blocks = Math.ceil(all.length / 3);
  const noHard = Math.max(0, blocks - hard.length); // 어려운 문제 없는 블록 수
  const gap = noHard ? Math.floor(blocks / noHard) : Infinity;
  const out = [];
  let e = 0;
  let h = 0;
  for (let b = 0; b < blocks; b++) {
    const skip = noHard && b % gap === gap - 1 && Math.floor(b / gap) < noHard;
    const blk = [];
    if (!skip && h < hard.length) blk.push(hard[h++]);
    while (blk.length < 3 && e < easy.length) blk.push(easy[e++]);
    while (blk.length < 3 && h < hard.length) blk.push(hard[h++]);
    out.push(...shuffle(blk, r));
  }
  return out;
}

export async function seedQuiz(db, FieldValue, log = console.log) {
  const cfgRef = db.doc('config/quiz');
  const cfg = (await cfgRef.get()).data() || {};
  if ((cfg.seed || 0) >= SEED_VERSION) {
    log(`quiz: seed ${cfg.seed} — skip (count ${cfg.count})`);
    return;
  }
  const qs = orderQuestions(loadQuestions());
  const refs = qs.map((_, i) => db.doc(`quiz/${qid(i + 1)}`));
  let wrote = 0;
  for (let i = 0; i < refs.length; i += 400) {
    const part = refs.slice(i, i + 400);
    const snaps = await db.getAll(...part);
    const b = db.batch();
    snaps.forEach((s, k) => {
      if (s.exists) return; // 관리자가 고친 문제는 그대로
      b.set(part[k], { ...qs[i + k], updatedAt: FieldValue.serverTimestamp() });
      wrote++;
    });
    await b.commit();
  }
  await cfgRef.set({ count: Math.max(cfg.count || 0, qs.length), seed: SEED_VERSION });
  log(`quiz: wrote ${wrote}/${qs.length}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { initializeApp, applicationDefault } = await import('firebase-admin/app');
  const { getFirestore, FieldValue } = await import('firebase-admin/firestore');
  const projectId = process.argv[2];
  initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId } : { credential: applicationDefault(), projectId });
  await seedQuiz(getFirestore(), FieldValue);
}
