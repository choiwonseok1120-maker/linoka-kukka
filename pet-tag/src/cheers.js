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
      const im = el('img', { alt: t('chPhotoAlt'), loading: 'lazy' });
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
    return el('article', { class: `ch-item ch-${c.k}${isNew ? ' is-new' : ''}` },
      el('div', { class: 'ch-top' },
        el('span', { class: 'ch-kind' }, c.k === 'seen' ? `👀 ${t('chKindSeen')}` : `💪 ${t('chKindCheer')}`),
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

  async function openForm(kind) {
    const u = await requireLogin(formBox, { title: t('chLogin') });
    if (!u) return;
    me = u;
    let k = kind;
    const kinds = el('div', { class: 'ch-kinds', role: 'radiogroup' });
    const paint = () => [...kinds.children].forEach((b) => b.setAttribute('aria-checked', String(b.dataset.k === k)));
    for (const [v, label] of [['cheer', `💪 ${t('chKindCheer')}`], ['seen', `👀 ${t('chKindSeen')}`]]) {
      const b = el('button', { type: 'button', role: 'radio', 'data-k': v }, label);
      b.addEventListener('click', () => { k = v; paint(); hint.textContent = t(k === 'seen' ? 'chSeenHint' : 'chCheerHint'); text.placeholder = t(k === 'seen' ? 'chSeenPh' : 'chCheerPh'); });
      kinds.append(b);
    }
    const hint = el('p', { class: 'small ch-hint' }, t(k === 'seen' ? 'chSeenHint' : 'chCheerHint'));
    const text = el('textarea', { maxlength: 200, rows: 3, placeholder: t(k === 'seen' ? 'chSeenPh' : 'chCheerPh') });
    const file = el('input', { type: 'file', accept: 'image/*' });
    const prev = el('img', { class: 'ch-prev', alt: '', hidden: '' });
    file.addEventListener('change', () => { const f = file.files[0]; if (f) { prev.src = URL.createObjectURL(f); prev.hidden = false; } else prev.hidden = true; });
    const fmsg = el('div');
    const save = el('button', { type: 'submit', class: 'primary' }, t('chSend'));
    const cancel = el('button', { type: 'button' }, t('cancel'));
    cancel.addEventListener('click', () => formBox.replaceChildren(buttons()));
    const form = el('form', { class: 'ch-form' }, kinds, hint, text,
      el('label', { class: 'ch-file' }, `📷 ${t('chPhoto')}`, file), prev,
      el('p', { class: 'small ch-privacy' }, t('chPrivacy')),
      el('div', { class: 'row' }, save, cancel), fmsg);
    paint();
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const words = text.value.trim();
      const f = file.files[0];
      if (!words && !f) return showMessage(fmsg, t('chEmpty'));
      save.disabled = true;
      try {
        const data = { tag: tagId, uid: u.uid, k, at: serverTimestamp() };
        if (words) data.text = words;
        if (f) {
          const blob = await shrink(f);
          const pid = randomId(20);
          await setDoc(doc(db, 'cheerPhotos', pid), { uid: u.uid, tag: tagId, jpeg: Bytes.fromUint8Array(new Uint8Array(await blob.arrayBuffer())), createdAt: serverTimestamp() });
          data.photo = pid;
        }
        const id = randomId(20);
        const bt = writeBatch(db);
        bt.set(doc(db, 'cheers', id), data);
        bt.set(doc(db, 'buzz', tagId), { c: increment(1), last: id, at: serverTimestamp() }, { merge: true });
        await bt.commit();
        formBox.replaceChildren(buttons());
        showMessage(msg, t(k === 'seen' ? 'chSentSeen' : 'chSent'), 'ok');
        await load();
        ownerMode();
      } catch (e) { console.error(e); showMessage(fmsg, `${t('saveFailed')} (${e?.code || e?.message || e})`); save.disabled = false; }
    });
    formBox.replaceChildren(form);
    text.focus();
  }

  function buttons() {
    const cheer = el('button', { type: 'button', class: 'primary ch-btn' }, `💪 ${t('chWriteCheer')}`);
    const seen = el('button', { type: 'button', class: 'ch-btn ch-btn-seen' }, `👀 ${t('chWriteSeen')}`);
    cheer.addEventListener('click', () => openForm('cheer'));
    seen.addEventListener('click', () => openForm('seen'));
    return el('div', { class: 'ch-btns' }, cheer, seen);
  }

  box.append(head, el('p', { class: 'small' }, t('chHelp')), formBox, msg, listBox);
  formBox.append(buttons());
  load().then(() => { ownerMode(); if (location.hash === '#cheers') box.scrollIntoView({ behavior: 'smooth' }); });
  return box;
}
