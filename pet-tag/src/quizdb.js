// 今日のクイズ（データベースの quiz/q0001… から1日6問）
// 毎日18問（6問×3セット）がすべて新しくなる。順番は初期データで「むずかしい問題」が毎日1〜2問入るように並べてある
import { doc, getDoc } from 'firebase/firestore';
import { lang, photoSrc } from './core.js';
import { dayStore } from './cache.js';

export const PER_DAY = 6;
export const ROUNDS = 3; // 1日に解けるセット数（1セット6問）→ 1日18問
export const qid = (n) => `q${String(n).padStart(4, '0')}`;
export const dayNo = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / 864e5);
// 기준일：이날부터 하루 30문제씩 앞으로 나아간다. 새 문제는 매일 맨 뒤에 30개씩 붙으므로,
// 날마다 어제 다음 문제가 나오고（어제 문제는 안 나옴）, 새로 붙은 문제도 차례대로 나온다
export const DAY0 = 20799;

// { ja, ko, en } から今の言語の文を取り出す（ない言語はほかの言語で代わりに）
export const L = (v) => (v && typeof v === 'object' ? v[lang] || v.ko || v.ja || v.en || '' : v || '');

// round 0〜4：同じ日のセットは問題番号を大きく離して重ならないようにする
// 그날의 퀴즈 설정과 문제는 휴대폰에 그날 하루만 저장（같은 날 다시 열면 서버에서 다시 읽지 않는다）. 문제를 고치면 이름（quiz-v10）을 바꿔 그날 저장분도 새로 받게 한다
export const quizConf = async (db) => {
  const day = dayStore('quiz-v15');
  if (day.get('conf')) return day.get('conf');
  const c = await getDoc(doc(db, 'config', 'quiz')).catch(() => null).then((s) => s?.data());
  if (c?.count) day.set('conf', { count: c.count });
  return c;
};
export async function question(db, id) {
  const day = dayStore('quiz-v15');
  const hit = day.get(id);
  if (hit !== undefined) return hit;
  const s = await getDoc(doc(db, 'quiz', id)).catch(() => null);
  if (!s) return null; // 통신 실패는 저장하지 않는다
  const { updatedAt, ...d } = s.exists() ? s.data() : {};
  const v = s.exists() ? { id: s.id, ...d } : false;
  day.set(id, v);
  return v;
}
// conf：미리 받아 둔 config/quiz（있으면 한 번 덜 기다린다）
// want：필요한 문제 수（마이페이지 카드는 1문제만 필요）
export async function todaysQuiz(db, day = dayNo(), round = 0, conf, want = PER_DAY) {
  conf ??= await quizConf(db);
  const count = conf?.count || 0;
  if (!count) return [];
  // 하루에 6문제×3세트＝18문제를 새로 쓴다. 어제 나온 문제는 오늘 다시 나오지 않는다
  const start = ((((day - DAY0) * PER_DAY * ROUNDS + round * PER_DAY) % count) + count) % count;
  const n = Math.min(count, want + (want < PER_DAY ? 2 : 6));
  const ids = Array.from({ length: n }, (_, i) => qid(((start + i) % count) + 1));
  const qs = await Promise.all(ids.map((id) => question(db, id)));
  return qs.filter((q) => q && q.on !== false).slice(0, want);
}

export async function quizImage(db, id) {
  if (!id) return '';
  return photoSrc(await getDoc(doc(db, 'quizImages', id)).catch(() => null));
}
