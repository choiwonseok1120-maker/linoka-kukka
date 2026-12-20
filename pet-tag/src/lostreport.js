// QR 이름표가 없어도 '이미 잃어버린 아이'를 찾기 위해 등록한다
// - 번호는 'L' + 9글자（이름표 번호는 8글자라 겹치지 않는다）
// - owners/{번호} 에 kind: 'lost' 로 보호자를 남긴다. 그다음은 이름표와 똑같이 profiles/{번호} 를 쓴다
//   （공개 페이지 /t/번호, 미아 목록·지도, 포스터, 댓글, 공유가 그대로 동작한다）
// - 하루 3건까지（lostQuota/{uid}）. 같은 batch 로 함께 쓴다（규칙에서 확인）
import { doc, getDoc, writeBatch, serverTimestamp } from 'firebase/firestore';
import { db, el, t, randomId, showMessage } from './app.js';
import { alertSteps, spreadHead } from './alertsteps.js';

export const isNoTag = (id) => /^L[0-9A-Z]{9}$/.test(id || '');

export async function createLostReport(user) {
  const id = `L${randomId(9)}`;
  const q = await getDoc(doc(db, 'lostQuota', user.uid)).catch(() => null);
  const prev = q?.data();
  const sameDay = prev?.at?.toDate && prev.at.toDate().toISOString().slice(0, 10) === new Date().toISOString().slice(0, 10);
  const n = sameDay ? prev.n + 1 : 1;
  if (n > 3) throw Object.assign(new Error('limit'), { code: 'limit' });
  const b = writeBatch(db);
  b.set(doc(db, 'owners', id), { uid: user.uid, kind: 'lost', claimedAt: serverTimestamp() });
  b.set(doc(db, 'lostQuota', user.uid), { n, at: serverTimestamp() });
  await b.commit();
  return id;
}

// 「이름표 없이 잃어버린 아이 등록하기」카드
export function noTagBox(user) {
  const msg = el('div');
  const btn = el('button', { type: 'button', class: 'danger' }, t('noTagBtn'));
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    try {
      const id = await createLostReport(user);
      location.href = `/edit?t=${id}&new=lost`;
    } catch (e) {
      console.error(e);
      showMessage(msg, e?.code === 'limit' ? t('noTagLimit') : `${t('saveFailed')} (${e?.code || e?.message || e})`);
      btn.disabled = false;
    }
  });
  return el('div', { class: 'card no-tag' }, el('h2', {}, t('noTagH')), spreadHead(), el('p', {}, t('choiceNoTagText')), alertSteps(), btn, msg);
}
