// 미아 게시글（/t/{번호}）아래의 응원 댓글
// cheers/{id}       댓글（k：cheer 응원 / seen 본 것 같아요, 글 200자, 사진 1장）
// cheerPhotos/{id}  댓글 사진（1장 150KB 까지）
// buzz/{tagId}      댓글 수 c 를 댓글과 같은 번에 ±1（규칙이 확인한다）
import {
  collection, query, where, getDocs, getDoc, setDoc, doc, writeBatch, increment, serverTimestamp, Bytes, limit,
} from 'firebase/firestore';
import { db, el, t, lang, currentUser, requireLogin, showMessage, randomId, photoSrc } from './app.js';
import { shrink } from './shrink.js';
import { getBuzz, setBuzz, seenOf, markSeen, newBadge } from './buzz.js';

const MAX_LIST = 50;
const PICS_FIRST = 12;
const whenOf = (c) => {
  const d = c.at?.toDate?.();
  return d ? d.toLocaleString(lang === 'ja' ? 'ja-JP' : lang === 'ko' ? 'ko-KR' : 'en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
};

// p：프로필（name）, tagId
export function cheerPanel(tagId, p) {
  const box = el('section', { class: 'card cheers', id: 'cheers' });
  const head = el('h2', {});
  const listBox = el('div', { class: 'ch-list' });
  const formBox = el('div', { class: 'ch-formbox' });
  const msg = el('div');
  let me = null;

  const loadPic = (im, id) => getDoc(doc(db, 'cheerPhotos', id))
    .then((s) => { const u = photoSrc(s); if (u) im.src = u; else im.remove(); }).catch(() => im.remove());

  async function load() {
    const [snap, u, b] = await Promise.all([
      getDocs(query(collection(db, 'cheers'), where('tag', '==', tagId), limit(MAX_LIST))).catch(() => ({ docs: [] })),
      currentUser(), getBuzz(tagId, { fresh: true })]);
    me = u;
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, c) => (c.at?.toMillis?.() || 0) - (a.at?.toMillis?.() || 0));
    const total = Math.max(b.c, list.length);
    const seen = seenOf(tagId);
    const fresh = list.filter((c) => (c.at?.toMillis?.() || 0) > seen.at && c.uid !== me?.uid).length;
    head.replaceChildren(`💬 ${t('chH')} `, el('span', { class: 'ch-count' }, t('chCount', { n: total })), total > seen.c && fresh ? newBadge() : '');
    let shown = 0;
    listBox.replaceChildren(...(list.length ? list.map((c) => item(c, seen.at, () => (shown += 1) <= PICS_FIRST)) : [el('p', { class: 'small ch-none' }, t('chNone', { name: p.name }))]));
    markSeen(tagId, total);
    setBuzz(tagId, { ...b, c: total });
  }

  function item(c, seenAt, loadNow) {
    const own = me && c.uid === me.uid;
    const isNew = !own && seenAt && (c.at?.toMillis?.() || 0) > seenAt;
    let pic = null;
    if (c.photo) {
      const im = el('img', { alt: '', loading: 'lazy' });
      if (loadNow()) loadPic(im, c.photo);
      else { im.classList.add('ch-later'); im.addEventListener('click', () => { if (!im.src) loadPic(im, c.photo); }, { once: true }); }
      im.addEventListener('click', () => { if (im.src) window.open(im.src, '_blank'); });
      pic = el('div', { class: 'ch-pic' }, im);
    }
    const del = el('button', { type: 'button', class: 'linkish small ch-del' }, t('chDelete'));
    del.hidden = true;
    // 지우기 버튼：쓴 사람（보호자・관리자는 규칙이 허락하면 지울 수 있게, 눌렀을 때 확인）
    if (own) del.hidden = false;
    del.addEventListener('click', async () => {
      if (!confirm(t('chDeleteConfirm'))) return;
      try {
        const bt = writeBatch(db);
        bt.delete(doc(db, 'cheers', c.id));
        bt.set(doc(db, 'buzz', tagId), { c: increment(-1), del: c.id, at: serverTimestamp() }, { merge: true });
        await bt.commit();
        if (c.photo) await import('firebase/firestore').then(({ deleteDoc }) => deleteDoc(doc(db, 'cheerPhotos', c.photo))).catch(() => {});
        await load();
      } catch (e) { showMessage(msg, `${t('saveFailed')} (${e?.code || e})`); }
    });
    return el('article', { class: `ch-item${isNew ? ' is-new' : ''}` },
      el('div', { class: 'ch-top' },
        isNew ? newBadge() : null,
        el('span', { class: 'small ch-when' }, `${own ? `${t('rvMine')} · ` : ''}${whenOf(c)}`)),
      c.text ? el('p', { class: 'ch-text' }, c.text) : null,
      pic, del);
  }

  // 보호자는 자기 아이 댓글을 지울 수 있다（owners 문서를 읽을 수 있으면 보호자）
  async function ownerMode() {
    if (!me) return;
    const o = await getDoc(doc(db, 'owners', tagId)).catch(() => null);
    if (o?.exists() && o.data().uid === me.uid) listBox.querySelectorAll('.ch-del').forEach((b) => { b.hidden = false; });
  }

  // 댓글 쓰기 칸（다른 사이트처럼 하나）：글 + 사진 1장（있으면）. 등록을 누를 때 로그인이 필요하면 그때 로그인
  function form() {
    const text = el('textarea', { maxlength: 200, rows: 2, placeholder: t('chPh') });
    const file = el('input', { type: 'file', accept: 'image/*', hidden: '' });
    const pick = el('button', { type: 'button', class: 'ch-photo-btn', 'aria-label': t('chPhoto') }, '📷');
    pick.addEventListener('click', () => file.click());
    const prev = el('div', { class: 'ch-prev', hidden: '' });
    file.addEventListener('change', () => {
      const f = file.files[0];
      if (!f) { prev.hidden = true; return; }
      const x = el('button', { type: 'button', class: 'ch-prev-x', 'aria-label': t('close') }, '✕');
      x.addEventListener('click', () => { file.value = ''; prev.hidden = true; prev.replaceChildren(); });
      prev.replaceChildren(el('img', { src: URL.createObjectURL(f), alt: '' }), x);
      prev.hidden = false;
    });
    const fmsg = el('div');
    const login = el('div');
    const save = el('button', { type: 'submit', class: 'primary ch-send' }, t('chSend'));
    const f = el('form', { class: 'ch-form' }, el('div', { class: 'ch-row' }, text, pick), file, prev, el('div', { class: 'ch-actions' }, save), fmsg, login);
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const words = text.value.trim();
      const pic = file.files[0];
      if (!words && !pic) return showMessage(fmsg, t('chEmpty'));
      const u = await requireLogin(login, { title: t('chLogin') });
      if (!u) return;
      login.replaceChildren();
      me = u;
      save.disabled = true;
      try {
        const data = { tag: tagId, uid: u.uid, at: serverTimestamp() };
        if (words) data.text = words;
        if (pic) {
          const blob = await shrink(pic);
          const pid = randomId(20);
          await setDoc(doc(db, 'cheerPhotos', pid), { uid: u.uid, tag: tagId, jpeg: Bytes.fromUint8Array(new Uint8Array(await blob.arrayBuffer())), createdAt: serverTimestamp() });
          data.photo = pid;
        }
        const id = randomId(20);
        const bt = writeBatch(db);
        bt.set(doc(db, 'cheers', id), data);
        bt.set(doc(db, 'buzz', tagId), { c: increment(1), last: id, at: serverTimestamp() }, { merge: true });
        await bt.commit();
        formBox.replaceChildren(form());
        await load();
        ownerMode();
      } catch (e) { console.error(e); showMessage(fmsg, `${t('saveFailed')} (${e?.code || e?.message || e})`); save.disabled = false; }
    });
    return f;
  }

  box.append(head, formBox, msg, listBox);
  formBox.append(form());
  load().then(() => { ownerMode(); if (location.hash === '#cheers') box.scrollIntoView({ behavior: 'smooth' }); });
  return box;
}
