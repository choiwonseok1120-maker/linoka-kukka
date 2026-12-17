// 미아 게시글의 응원 댓글 수・공유된 횟수（buzz/{tagId}）와 「NEW」 표시
// 로그인 없이 쓰는 가벼운 부분（목록 카드・공유 버튼）. 댓글 쓰기는 cheers.js
import {
  getFirestore, connectFirestoreEmulator, doc, getDoc, setDoc, increment, serverTimestamp,
} from 'firebase/firestore/lite';
import { app, LOCAL, el, t } from './core.js';
import { shareLink } from './share.js';

let db;
function init() {
  if (db) return db;
  db = getFirestore(app);
  if (LOCAL) connectFirestoreEmulator(db, '127.0.0.1', 8080);
  return db;
}

// 숫자는 2분 동안 이 화면（탭）에 저장해 읽기를 줄인다
const TTL = 2 * 60e3;
const memo = (id) => { try { const v = JSON.parse(sessionStorage.getItem(`buzz:${id}`) || 'null'); return v && Date.now() - v.at < TTL ? v.d : null; } catch { return null; } };
const keep = (id, d) => { try { sessionStorage.setItem(`buzz:${id}`, JSON.stringify({ at: Date.now(), d })); } catch { /* 저장 못 해도 괜찮다 */ } };

export async function getBuzz(id, { fresh = false } = {}) {
  const hit = fresh ? null : memo(id);
  if (hit) return hit;
  const s = await getDoc(doc(init(), 'buzz', id)).catch(() => null);
  const d = { c: s?.exists() ? s.data().c || 0 : 0, s: s?.exists() ? s.data().s || 0 : 0 };
  keep(id, d);
  return d;
}
export const setBuzz = keep;

// 「이 아이의 댓글을 어디까지 봤는지」（이 휴대폰에만 저장）
export function seenOf(id) { try { return JSON.parse(localStorage.getItem(`cheerSeen:${id}`) || 'null') || { c: 0, at: 0 }; } catch { return { c: 0, at: 0 }; } }
export function markSeen(id, c) { try { localStorage.setItem(`cheerSeen:${id}`, JSON.stringify({ c, at: Date.now() })); } catch { /* ignore */ } }

// ✨NEW✨ 반짝이 딱지
export const newBadge = () => el('span', { class: 'nb-new', 'aria-label': 'NEW' }, el('i', { class: 'nb-star s1' }, '✦'), 'NEW', el('i', { class: 'nb-star s2' }, '✦'));

// 카드 안의 한 줄：💬 3  📤 5  ✨NEW✨
export function buzzLine(id) {
  const line = el('span', { class: 'buzz-line small' });
  getBuzz(id).then((b) => {
    line.replaceChildren(
      el('span', { class: 'bz-c' }, `💬 ${b.c}`),
      el('span', { class: 'bz-s' }, `📤 ${b.s}`),
      b.c > seenOf(id).c ? newBadge() : '');
  });
  return line;
}

// 공유가 끝나면（공유 창에서 보냈거나 링크를 복사했으면）공유 횟수 +1
export async function shareCounted(id, opts, onCount) {
  const ok = await shareLink(opts);
  if (!ok || id === 'DEMO') return;
  try {
    await setDoc(doc(init(), 'buzz', id), { s: increment(1), at: serverTimestamp() }, { merge: true });
    const next = await getBuzz(id, { fresh: true });
    onCount?.(next);
  } catch (e) { console.warn('share count', e); }
}

// 「📤 나도 공유하기」 버튼（+ 지금까지 몇 번 공유됐는지）
export function shareWithCount(id, opts, { label = '', withCount = true } = {}) {
  const count = el('p', { class: 'share-count small' });
  const paint = (b) => { count.textContent = b.s ? t('shareCount', { n: b.s }) : t('shareFirst'); };
  if (withCount) getBuzz(id).then(paint);
  const b = el('button', { type: 'button', class: 'share-btn me-too' }, label || `📤 ${t('shareMeToo')}`);
  b.addEventListener('click', () => shareCounted(id, typeof opts === 'function' ? opts() : opts, paint));
  return withCount ? el('div', { class: 'share-wrap' }, count, b) : b;
}
