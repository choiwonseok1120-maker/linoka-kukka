// 今日のクイズ（データベースの quiz/q0001… から1日6問）
// 毎日30問（6問×5セット）がすべて新しくなる。順番は初期データで「むずかしい問題」が毎日1〜2問入るように並べてある
import { doc, getDoc } from 'firebase/firestore';
import { lang, photoSrc } from './core.js';

export const PER_DAY = 6;
export const ROUNDS = 5; // 1日に解けるセット数（1セット6問）
export const qid = (n) => `q${String(n).padStart(4, '0')}`;
export const dayNo = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / 864e5);

// { ja, ko, en } から今の言語の文を取り出す（ない言語はほかの言語で代わりに）
export const L = (v) => (v && typeof v === 'object' ? v[lang] || v.ko || v.ja || v.en || '' : v || '');

// round 0〜4：同じ日のセットは問題番号を大きく離して重ならないようにする
export async function todaysQuiz(db, day = dayNo(), round = 0) {
  const conf = (await getDoc(doc(db, 'config', 'quiz')).catch(() => null))?.data();
  const count = conf?.count || 0;
  if (!count) return [];
  // 하루에 6문제×5세트＝30문제를 새로 쓴다. 어제 나온 문제는 오늘 다시 나오지 않는다（600문제면 20일에 한 바퀴）
  const start = (day * PER_DAY * ROUNDS + round * PER_DAY) % count;
  const n = Math.min(count, PER_DAY + 6);
  const ids = Array.from({ length: n }, (_, i) => qid(((start + i) % count) + 1));
  const snaps = await Promise.all(ids.map((id) => getDoc(doc(db, 'quiz', id)).catch(() => null)));
  return snaps.filter((s) => s?.exists() && s.data().on !== false).slice(0, PER_DAY).map((s) => ({ id: s.id, ...s.data() }));
}

export async function quizImage(db, id) {
  if (!id) return '';
  return photoSrc(await getDoc(doc(db, 'quizImages', id)).catch(() => null));
}
