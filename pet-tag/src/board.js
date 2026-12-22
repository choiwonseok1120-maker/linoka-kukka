// 커뮤니티 게시판（/community 의 「동네 이야기」 자리）. 2026-12-22
// posts/{id}             글. board：brag（자랑：part pet・tattoo・baby）・family（새 가족 찾기, 무료）・stray（떠도는 아이 목격, /lost 에만）
//                        ・walk（산책 친구）・ask（고민 상담）・rainbow（무지개다리）・volunteer（봉사 후기）・breeder（업체 분양 홍보）
// postPhotos/{글}_{0~2}  사진（postphoto.js）
// postComments/{id}      댓글. 글의 댓글 수 cc 를 같은 번에 ±1
// postReports・postFlags 신고. 3명이 신고하면 운영자 없이 자동으로 숨김
// postQuota・commentQuota 하루 글 5개・댓글 30개
// 업체 분양 홍보：Mung Cat 은 홍보만 한다（결제・판매 없음）. 법에 따라 업체 정보를 꼭 적고,
// 생후 56일이 지나지 않은 개・고양이는 올릴 수 없다（규칙도 같은 계산으로 막는다）
import {
  collection, query, where, orderBy, limit, startAfter, getDocs, getDoc, doc, writeBatch, increment, serverTimestamp,
} from 'firebase/firestore';
import { db, el, t, lang, currentUser, requireLogin, showMessage, randomId, telHref } from './app.js';
import { addPhotos, photoURL, removePhotos, MAX_PHOTOS } from './postphoto.js';
import { shareLink, toast } from './share.js';
import { placePicker, baseMap, clusterPins, fit, gmapUrl } from './geo.js';

export const BOARDS = [
  // 2026-12-22 원님：자랑 아래 줄（우리 아이・타투・아기）은 뺐다. 예전 글의 part 는 카드 태그로만 보인다
  { id: 'brag', ic: '🌟' },
  { id: 'family', ic: '🏡', fields: ['species', 'area', 'age'], photo: true },
  { id: 'foster', ic: '🤲', fields: ['species', 'area'] },
  { id: 'walk', ic: '🐾', fields: ['area'] },
  { id: 'ask', ic: '💭' },
  { id: 'training', ic: '🎓' },
  { id: 'rainbow', ic: '🌈' },
  { id: 'volunteer', ic: '🤝', fields: ['area'] },
  { id: 'breeder', ic: '🏪', fields: ['species', 'breed', 'birth', 'area'], photo: true },
];
// 떠도는 아이 목격（미아・발견 화면）. 커뮤니티 게시판 칸에는 나오지 않는다. 지도 핀 필수
export const STRAY = { id: 'stray', ic: '🐾', fields: ['species', 'date', 'area'], geo: true };
const PART_IC = { pet: '🐶', tattoo: '🖋️', baby: '👶' };
const BIZ = ['biz', 'office', 'bizAddr', 'regNo', 'regDate', 'regEnd', 'manager', 'contact'];
const BIZ_MAX = { biz: 60, office: 60, bizAddr: 100, regNo: 40, manager: 40, contact: 120 };
const REASONS = ['spam', 'rude', 'fake', 'sale', 'danger', 'other'];
export const HIDE_AT = 3;
const PAGE = 10;
const POSTS_PER_DAY = 5;
const COMMENTS_PER_DAY = 30;
const boardOf = (id) => (id === 'stray' ? STRAY : BOARDS.find((b) => b.id === id) || BOARDS[0]);
export const STRAY_DAYS = 30;

const NICK = 'boardNick';
const savedNick = () => { try { return localStorage.getItem(NICK) || ''; } catch { return ''; } };
const keepNick = (v) => { try { localStorage.setItem(NICK, v); } catch { /* 저장 못 해도 괜찮다 */ } };
const fmt = (d, o) => d.toLocaleString(lang === 'ja' ? 'ja-JP' : lang === 'ko' ? 'ko-KR' : 'en-US', o);
const whenOf = (x) => { const d = x.at?.toDate?.(); return d ? fmt(d, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''; };
const ymd = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const utcDay = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const dayText = (s) => fmt(new Date(utcDay(s)), { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
// 생후 56일：태어난 날（UTC 0시）+ 57일부터 올릴 수 있다（규칙과 같은 계산）
export const OK_FROM_DAYS = 57;
const okFrom = (birth) => utcDay(birth) + OK_FROM_DAYS * 864e5;
const ageDays = (birth) => Math.floor((Date.now() - utcDay(birth)) / 864e5);
const utcDate = (d) => d.toISOString().slice(0, 10);

// 신고 3명 이상으로 숨겨진 글・댓글（보통 몇 개뿐）
let hidden = null;
const hiddenKeys = () => (hidden ??= getDocs(query(collection(db, 'postFlags'), where('n', '>=', HIDE_AT)))
  .then((s) => new Set(s.docs.map((d) => d.id))).catch(() => new Set()));

// 하루 횟수（UTC 날짜가 같으면 n+1, 아니면 1）. 넘치면 null
async function nextQuota(col, uid, max) {
  const s = await getDoc(doc(db, col, uid)).catch(() => null);
  const old = s?.exists() ? s.data() : null;
  const n = old && old.at?.toDate && utcDate(old.at.toDate()) === utcDate(new Date()) ? old.n + 1 : 1;
  return n > max ? null : n;
}

// 연락처：웹 주소・전화・메일만 링크로（그 밖에는 글자로）
function contactLink(v) {
  const s = (v || '').trim();
  if (/^https?:\/\/\S+$/i.test(s)) return el('a', { class: 'btn primary bd-contact', href: s, target: '_blank', rel: 'noopener nofollow' }, `📞 ${t('bdContact')}`);
  if (/^\+?[\d\s\-()]{8,}$/.test(s)) return el('a', { class: 'btn primary bd-contact', href: `tel:${telHref(s)}` }, `📞 ${t('bdContact')} · ${s}`);
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return el('a', { class: 'btn primary bd-contact', href: `mailto:${s}` }, `✉️ ${t('bdContact')}`);
  return el('p', { class: 'bd-contact-text' }, `📞 ${t('bdContact')}：${s}`);
}

// 사진 줄（옆으로 넘기기）. 첫 장은 화면에 보일 때, 나머지는 넘길 때 불러온다
function photoStrip(ids) {
  if (!ids?.length) return null;
  const imgs = ids.map((id) => el('img', { alt: '', 'data-id': id, decoding: 'async' }));
  const load = (im) => { if (im.src || im.dataset.busy) return; im.dataset.busy = '1'; photoURL(im.dataset.id).then((u) => { if (u) im.src = u; else im.closest('.bd-ph')?.remove(); }); };
  const strip = el('div', { class: 'bd-photos' }, imgs.map((im) => el('div', { class: 'bd-ph' }, im)));
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { load(imgs[0]); io.disconnect(); } }, { rootMargin: '300px' });
  io.observe(strip);
  strip.addEventListener('scroll', () => imgs.forEach(load), { passive: true, once: true });
  imgs.forEach((im) => im.addEventListener('click', () => { if (im.src) window.open(im.src, '_blank'); }));
  if (ids.length < 2) return strip;
  const n = el('span', { class: 'bd-ph-n' }, `1 / ${ids.length}`);
  strip.addEventListener('scroll', () => { n.textContent = `${Math.round(strip.scrollLeft / strip.clientWidth) + 1} / ${ids.length}`; }, { passive: true });
  return el('div', { class: 'bd-photos-wrap' }, strip, n);
}

// 신고（한 사람이 한 번. 3명이면 자동으로 숨김）
async function reportFlow(key, box, after) {
  const u = await requireLogin(box, { title: t('bdLoginReport') });
  if (!u) return;
  const id = `${key}__${u.uid}`;
  if ((await getDoc(doc(db, 'postReports', id)).catch(() => null))?.exists()) { showMessage(box, t('rpAgain'), 'ok'); return; }
  const name = `r-${key}`;
  const pick = el('div', { class: 'rp-reasons' }, ...REASONS.map((r, i) => el('label', { class: 'check' },
    el('input', { type: 'radio', name, value: r, ...(i === 0 ? { checked: true } : {}) }), t(`bdRp_${r}`))));
  const fmsg = el('div');
  const send = el('button', { type: 'submit', class: 'danger' }, t('rpSend'));
  const cancel = el('button', { type: 'button' }, t('cancel'));
  cancel.addEventListener('click', () => box.replaceChildren());
  const form = el('form', { class: 'rp-form' }, el('b', {}, t('bdRpH')), el('p', { class: 'small' }, t('bdRpHelp')), pick, el('div', { class: 'row' }, send, cancel), fmsg);
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    send.disabled = true;
    try {
      const f = await getDoc(doc(db, 'postFlags', key)).catch(() => null);
      const n = (f?.exists() ? f.data().n : 0) + 1;
      const b = writeBatch(db);
      b.set(doc(db, 'postReports', id), { key, uid: u.uid, reason: form.querySelector('input:checked').value, at: serverTimestamp() });
      b.set(doc(db, 'postFlags', key), { n, at: serverTimestamp() });
      await b.commit();
      showMessage(box, t('rpSent'), 'ok');
      if (n >= HIDE_AT) { (await hiddenKeys()).add(key); after?.(); }
    } catch (e) { console.error(e); showMessage(fmsg, `${t('saveFailed')} (${e?.code || e})`); send.disabled = false; }
  });
  box.replaceChildren(form);
}

// 댓글
function commentPanel(p, countEl, prefill = '') {
  const box = el('div', { class: 'bd-comments' });
  const list = el('div', { class: 'bd-clist' });
  const msg = el('div');
  let me = null;
  let cc = p.cc || 0;
  const setCount = () => { countEl.textContent = cc ? `${cc}` : ''; };

  async function load() {
    const [s, u, hid] = await Promise.all([
      getDocs(query(collection(db, 'postComments'), where('post', '==', p.id), limit(100))).catch(() => ({ docs: [] })),
      currentUser(), hiddenKeys()]);
    me = u;
    const rows = s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((c) => !hid.has(`c-${c.id}`))
      .sort((a, b) => (a.at?.toMillis?.() || 0) - (b.at?.toMillis?.() || 0));
    list.replaceChildren(...(rows.length ? rows.map(item) : [el('p', { class: 'small bd-none' }, t('bdNoComments'))]));
  }

  function item(c) {
    const own = me && c.uid === me.uid;
    const canDel = own || (me && p.uid === me.uid);
    const rbox = el('div');
    const rp = el('button', { type: 'button', class: 'linkish small' }, t('bdReport'));
    rp.addEventListener('click', () => (rbox.firstChild ? rbox.replaceChildren() : reportFlow(`c-${c.id}`, rbox, load)));
    const del = canDel ? el('button', { type: 'button', class: 'linkish small' }, t('chDelete')) : null;
    del?.addEventListener('click', async () => {
      if (!confirm(t('chDeleteConfirm'))) return;
      try {
        const b = writeBatch(db);
        b.delete(doc(db, 'postComments', c.id));
        b.update(doc(db, 'posts', p.id), { cc: increment(-1), del: c.id });
        await b.commit();
        cc = Math.max(0, cc - 1); setCount();
        await load();
      } catch (e) { showMessage(msg, `${t('saveFailed')} (${e?.code || e})`); }
    });
    return el('div', { class: 'bd-c' },
      el('div', { class: 'bd-c-top' }, el('b', {}, c.nick || t('bdAnon')), el('span', { class: 'small' }, `${own ? `${t('rvMine')} · ` : ''}${whenOf(c)}`)),
      el('p', { class: 'bd-c-text' }, c.text),
      el('div', { class: 'bd-c-act' }, rp, del), rbox);
  }

  const text = el('textarea', { maxlength: 300, rows: 2, placeholder: t(p.board === 'rainbow' ? 'bdWarmPh' : 'bdCommentPh') });
  if (prefill) { text.value = prefill; setTimeout(() => text.focus(), 50); }
  const send = el('button', { type: 'submit', class: 'primary' }, t('chSend'));
  const login = el('div');
  const fmsg = el('div');
  const form = el('form', { class: 'bd-cform' }, text, send, fmsg, login);
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const words = text.value.trim();
    if (!words) return showMessage(fmsg, t('bdNeedText'));
    const u = await requireLogin(login, { title: t('bdLoginComment') });
    if (!u) return;
    login.replaceChildren();
    send.disabled = true;
    try {
      const n = await nextQuota('commentQuota', u.uid, COMMENTS_PER_DAY);
      if (!n) { showMessage(fmsg, t('bdCommentLimit', { n: COMMENTS_PER_DAY })); send.disabled = false; return; }
      const id = randomId(20);
      const b = writeBatch(db);
      const data = { post: p.id, uid: u.uid, text: words, at: serverTimestamp() };
      const nick = savedNick().trim().slice(0, 20);
      if (nick) data.nick = nick;
      b.set(doc(db, 'postComments', id), data);
      b.update(doc(db, 'posts', p.id), { cc: increment(1), last: id });
      b.set(doc(db, 'commentQuota', u.uid), { n, at: serverTimestamp() });
      await b.commit();
      text.value = '';
      cc += 1; setCount();
      showMessage(fmsg, '');
      await load();
    } catch (e) { console.error(e); showMessage(fmsg, `${t('saveFailed')} (${e?.code || e})`); }
    send.disabled = false;
  });
  box.append(list, msg, form);
  load();
  return box;
}

// 글 한 개
function postCard(p, { onGone, focus } = {}) {
  const b = boardOf(p.board);
  const card = el('article', { class: `card bd-post${focus ? ' is-focus' : ''}`, id: `post-${p.id}` });
  const tag = p.part ? `${PART_IC[p.part]} ${t(`bdPart_${p.part}`)}` : `${b.ic} ${t(`bd_${b.id}`)}`;
  const info = [];
  if (p.species) info.push(t(`bdSp_${p.species}`));
  if (p.breed) info.push(p.breed);
  if (p.board === 'breeder' && ymd(p.birth)) info.push(t('bdAgeDays', { n: ageDays(p.birth) }));
  if (p.age) info.push(p.age);
  if (p.area) info.push(`📍 ${p.area}`);
  if (p.date && ymd(p.date)) info.push(`${t(p.board === 'stray' ? 'stSeenOn' : 'bdFoundOn')} ${dayText(p.date)}`);

  const text = el('p', { class: 'bd-text' }, p.text);
  const more = el('button', { type: 'button', class: 'linkish small bd-more' }, t('bdMore'));
  more.hidden = true;
  more.addEventListener('click', () => { text.classList.add('open'); more.hidden = true; });
  requestAnimationFrame(() => { if (text.scrollHeight > text.clientHeight + 4) more.hidden = false; });

  let biz = null;
  if (p.board === 'breeder') {
    const row = (k, v) => (v ? el('div', { class: 'bd-biz-row' }, el('span', {}, t(`bdF_${k}`)), el('b', {}, v)) : null);
    biz = el('div', { class: 'bd-biz' },
      contactLink(p.contact),
      el('p', { class: 'small bd-biz-note' }, `🤝 ${t('bdBizVisit')}`),
      el('details', {}, el('summary', {}, t('bdBizInfo')),
        row('biz', p.biz), row('office', p.office), row('bizAddr', p.bizAddr), row('kind', t('bdKindSale')), row('regNo', p.regNo),
        row('regDate', ymd(p.regDate) ? dayText(p.regDate) : ''), row('regEnd', ymd(p.regEnd) ? dayText(p.regEnd) : ''), row('manager', p.manager),
        row('birth', ymd(p.birth) ? dayText(p.birth) : '')));
  }

  const count = el('span', { class: 'bd-cc' }, p.cc ? `${p.cc}` : '');
  // 무지개다리：「따뜻한 말 남기기」로 함께 기억한다
  const cbtn = p.board === 'rainbow'
    ? el('button', { type: 'button', class: 'bd-act bd-warm' }, '💐 ', t('bdWarmWords'), ' ', count)
    : el('button', { type: 'button', class: 'bd-act' }, '💬 ', t('bdComments'), ' ', count);
  const cbox = el('div');
  cbtn.addEventListener('click', () => { if (cbox.firstChild) cbox.replaceChildren(); else cbox.replaceChildren(commentPanel(p, count)); });

  // 떠도는 아이：지도 링크・「도울게요」「우리 아이 같아요」 한 번에 댓글로・글쓴이는 「안전해졌어요」
  let stray = null;
  if (p.board === 'stray') {
    const quick = (key) => {
      const b2 = el('button', { type: 'button', class: 'st-quick' }, t(key));
      b2.addEventListener('click', () => cbox.replaceChildren(commentPanel(p, count, t(`${key}Text`))));
      return b2;
    };
    const safe = el('button', { type: 'button', class: 'st-safe' }, `✅ ${t('stMarkSafe')}`);
    safe.hidden = true;
    if (!p.done) currentUser().then((u) => { if (u && u.uid === p.uid) safe.hidden = false; });
    safe.addEventListener('click', async () => {
      if (!confirm(t('stMarkSafeConfirm'))) return;
      try {
        const bt = writeBatch(db);
        bt.update(doc(db, 'posts', p.id), { done: true });
        await bt.commit();
        p.done = true; safe.remove(); card.classList.add('is-done');
        card.querySelector('.bd-top').prepend(el('span', { class: 'st-done' }, `✅ ${t('stDone')}`));
      } catch (e) { alert(`${t('saveFailed')} (${e?.code || e})`); }
    });
    stray = el('div', { class: 'st-box' },
      typeof p.lat === 'number' ? el('a', { class: 'st-map', href: gmapUrl(p.lat, p.lng), target: '_blank', rel: 'noopener' }, `🗺 ${t('stOpenMap')}`) : null,
      p.done ? null : el('div', { class: 'st-quicks' }, quick('stHelp'), quick('stMine')),
      safe);
    if (p.done) card.classList.add('is-done');
  }
  const share = el('button', { type: 'button', class: 'bd-act' }, `📤 ${t('bdShare')}`);
  share.addEventListener('click', () => shareLink({ url: p.board === 'stray' ? `${location.origin}/lost#post-${p.id}` : `${location.origin}/community?post=${p.id}`, title: 'Mung Cat', text: `${b.ic} ${p.text.slice(0, 60)}` }));
  const rbox = el('div');
  const rp = el('button', { type: 'button', class: 'linkish small' }, `🚩 ${t('bdReport')}`);
  rp.addEventListener('click', () => (rbox.firstChild ? rbox.replaceChildren() : reportFlow(`p-${p.id}`, rbox, () => { card.remove(); onGone?.(); })));
  const del = el('button', { type: 'button', class: 'linkish small' }, t('rvDelete'));
  del.hidden = true;
  currentUser().then((u) => { if (u && u.uid === p.uid) del.hidden = false; });
  del.addEventListener('click', async () => {
    if (!confirm(t('bdDeleteConfirm'))) return;
    try {
      const bt = writeBatch(db);
      removePhotos(bt, p.photos);
      bt.delete(doc(db, 'posts', p.id));
      await bt.commit();
      card.remove(); onGone?.();
      toast(t('bdDeleted'));
    } catch (e) { alert(`${t('saveFailed')} (${e?.code || e})`); }
  });

  card.append(
    el('div', { class: 'bd-top' }, p.done ? el('span', { class: 'st-done' }, `✅ ${t('stDone')}`) : null, el('span', { class: 'bd-tag' }, tag), el('b', { class: 'bd-nick' }, p.nick || t('bdAnon')), el('span', { class: 'small bd-when' }, whenOf(p))),
    photoStrip(p.photos),
    info.length ? el('p', { class: 'bd-info' }, info.join(' · ')) : null,
    text, more, biz, stray,
    el('div', { class: 'bd-acts' }, cbtn, share, el('span', { class: 'bd-sp' }), rp, del),
    rbox, cbox);
  return card;
}

// 글쓰기
function writeForm(board, part, done) {
  const b = boardOf(board);
  let pickedPart = part || (b.parts ? b.parts[0] : null);
  const fmsg = el('div');
  const login = el('div');
  const partBox = b.parts ? el('div', { class: 'chips bd-wparts' }, ...b.parts.map((x) => {
    const c = el('button', { type: 'button', class: 'chip', 'aria-pressed': String(x === pickedPart) }, `${PART_IC[x]} ${t(`bdPart_${x}`)}`);
    c.addEventListener('click', () => { pickedPart = x; partBox.querySelectorAll('.chip').forEach((y) => y.setAttribute('aria-pressed', String(y === c))); });
    return c;
  })) : null;

  // 사진（최대 3장, 미리 보기）
  const files = el('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true });
  let picked = [];
  const prev = el('div', { class: 'bd-wprev' });
  const paint = () => {
    prev.replaceChildren(...picked.map((f, i) => {
      const x = el('button', { type: 'button', class: 'ch-prev-x', 'aria-label': t('close') }, '✕');
      x.addEventListener('click', () => { picked.splice(i, 1); paint(); });
      return el('div', { class: 'bd-wph' }, el('img', { src: URL.createObjectURL(f), alt: '' }), x);
    }), picked.length < MAX_PHOTOS ? addBtn : null);
  };
  const addBtn = el('button', { type: 'button', class: 'bd-wadd' }, '📷', el('small', {}, t('bdAddPhoto', { n: MAX_PHOTOS })));
  addBtn.addEventListener('click', () => files.click());
  files.addEventListener('change', () => { picked = [...picked, ...files.files].slice(0, MAX_PHOTOS); files.value = ''; paint(); });
  paint();

  const text = el('textarea', { maxlength: 1000, rows: 4, placeholder: t(`bdPh_${b.id}`) });
  const input = (k, attrs = {}) => el('input', { name: k, ...attrs });
  const fields = {};
  const fieldBox = el('div', { class: 'bd-wfields' });
  for (const k of b.fields || []) {
    if (k === 'species') {
      fields.species = el('select', { name: 'species' }, ...['dog', 'cat', 'other'].map((s) => el('option', { value: s }, t(`bdSp_${s}`))));
      fieldBox.append(el('label', {}, t('bdF_species'), fields.species));
    } else if (k === 'birth' || k === 'date') {
      fields[k] = input(k, { type: 'date', max: utcDate(new Date()) });
      fieldBox.append(el('label', {}, t(`bdF_${k}`), fields[k]));
    } else {
      fields[k] = input(k, { maxlength: k === 'area' ? 40 : k === 'age' ? 20 : 40, placeholder: t(`bdFph_${k}`) });
      fieldBox.append(el('label', {}, t(`bdF_${k}`), fields[k]));
    }
  }
  const birthHint = el('p', { class: 'small bd-hint' });
  if (fields.birth) {
    const check = () => {
      const v = fields.birth.value;
      const pet = fields.species?.value !== 'other';
      birthHint.textContent = v && pet && Date.now() < okFrom(v) ? t('bdTooYoung', { date: dayText(utcDate(new Date(okFrom(v)))) }) : '';
    };
    fields.birth.addEventListener('change', check);
    fields.species?.addEventListener('change', check);
    fields.birth.closest('label')?.after(birthHint);
  }

  // 업체 정보（법에 따라 광고마다 표시해야 하는 것）
  let bizBox = null;
  let agree = null;
  if (b.id === 'breeder') {
    for (const k of BIZ) {
      fields[k] = k === 'regDate' || k === 'regEnd' ? input(k, { type: 'date', required: true })
        : input(k, { maxlength: BIZ_MAX[k], required: true, placeholder: t(`bdFph_${k}`) });
    }
    agree = el('input', { type: 'checkbox', required: true });
    bizBox = el('fieldset', { class: 'bd-wbiz' },
      el('legend', {}, `🏪 ${t('bdBizH')}`),
      el('p', { class: 'small' }, t('bdBizWhy')),
      ...['biz', 'office', 'bizAddr', 'regNo', 'regDate', 'regEnd', 'manager', 'contact'].map((k) => el('label', {}, t(`bdF_${k}`), fields[k])),
      el('p', { class: 'small bd-hint' }, `🤝 ${t('bdBizNoSale')}`),
      el('label', { class: 'check' }, agree, t('bdBizAgree')));
  }

  const picker = b.geo ? placePicker({ help: 'stGeoHelp', none: 'stNoPin' }) : null;
  if (b.geo && fields.date) fields.date.value = utcDate(new Date(Date.now() - new Date().getTimezoneOffset() * 6e4));
  const note = b.id === 'family' ? t('bdNote_family') : b.id === 'stray' ? t('stNote') : '';
  const nick = el('input', { maxlength: 20, placeholder: t('bdAnon'), value: savedNick() });
  const save = el('button', { type: 'submit', class: 'primary' }, t('bdPost'));
  const cancel = el('button', { type: 'button' }, t('cancel'));
  cancel.addEventListener('click', () => done(null));
  const form = el('form', { class: 'card bd-write' },
    el('h3', {}, `✍️ ${b.ic} ${t(b.geo ? 'stWriteH' : `bd_${b.id}`)}`),
    partBox, picker ? el('b', { class: 'st-pin-h' }, `📍 ${t('stPinH')}`) : null, picker?.box, prev, files, text, fieldBox, bizBox,
    el('label', {}, t('bdNick'), nick),
    note ? el('p', { class: 'small bd-hint' }, note) : null,
    el('div', { class: 'row' }, save, cancel), fmsg, login);

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const words = text.value.trim();
    if (!words) return showMessage(fmsg, t('bdNeedText'));
    if (b.photo && !picked.length) return showMessage(fmsg, t('bdNeedPhoto'));
    const pos = picker?.value();
    if (picker && !pos) return showMessage(fmsg, t('stNeedPin'));
    const data = { board: b.id, text: words };
    if (b.parts) data.part = pickedPart;
    if (pos) Object.assign(data, { lat: pos.lat, lng: pos.lng });
    for (const k of [...(b.fields || []), ...(b.id === 'breeder' ? BIZ : [])]) {
      const v = (fields[k]?.value || '').trim();
      if (v) data[k] = v;
    }
    if (b.id === 'breeder') {
      if (BIZ.some((k) => !data[k])) return showMessage(fmsg, t('bdBizNeed'));
      if (data.species !== 'other') {
        if (!ymd(data.birth)) return showMessage(fmsg, t('bdNeedBirth'));
        if (Date.now() < okFrom(data.birth)) return showMessage(fmsg, t('bdTooYoung', { date: dayText(utcDate(new Date(okFrom(data.birth)))) }));
      }
      if (utcDay(data.regEnd) <= Date.now()) return showMessage(fmsg, t('bdRegExpired'));
      if (!agree.checked) return showMessage(fmsg, t('bdBizNeed'));
    }
    const u = await requireLogin(login, { title: t('bdLoginPost') });
    if (!u) return;
    login.replaceChildren();
    save.disabled = true;
    showMessage(fmsg, t('bdSaving'), 'ok');
    try {
      const n = await nextQuota('postQuota', u.uid, POSTS_PER_DAY);
      if (!n) { showMessage(fmsg, t('bdPostLimit', { n: POSTS_PER_DAY })); save.disabled = false; return; }
      const nk = nick.value.trim().slice(0, 20);
      keepNick(nk);
      if (nk) data.nick = nk;
      const id = randomId(20);
      const bt = writeBatch(db);
      const photos = await addPhotos(bt, id, u.uid, picked);
      if (photos.length) data.photos = photos;
      bt.set(doc(db, 'posts', id), { ...data, uid: u.uid, at: serverTimestamp() });
      bt.set(doc(db, 'postQuota', u.uid), { n, at: serverTimestamp() });
      await bt.commit();
      done(id);
    } catch (e) {
      console.error(e);
      showMessage(fmsg, e?.message === 'too large' ? t('bdPhotoBig') : `${t('saveFailed')} (${e?.code || e?.message || e})`);
      save.disabled = false;
    }
  });
  return form;
}

// 게시판 전체（커뮤니티 화면의 한 칸）
export function boardSection() {
  const params = new URLSearchParams(location.search);
  let board = BOARDS.some((b) => b.id === params.get('b')) ? params.get('b') : 'brag';
  let part = '';
  const focusId = params.get('post');

  const sec = el('section', { class: 'bd', id: 'board' });
  const chips = el('div', { class: 'chips bd-boards', role: 'tablist' });
  const parts = el('div', { class: 'chips bd-parts' });
  const desc = el('p', { class: 'bd-desc' });
  const writeBtn = el('button', { type: 'button', class: 'primary bd-writebtn' });
  const writeBox = el('div');
  const focusBox = el('div');
  const list = el('div', { class: 'bd-list' });
  const moreBox = el('div');
  let cursor = null;
  let token = 0;

  function paintChips() {
    const x = chips.scrollLeft; // 고른 칸이 화면 밖으로 밀리지 않게 옆으로 넘긴 자리를 지킨다
    chips.replaceChildren(...BOARDS.map((b) => {
      const c = el('button', { type: 'button', class: 'chip', role: 'tab', 'aria-pressed': String(b.id === board), 'data-b': b.id }, `${b.ic} ${t(`bd_${b.id}`)}`);
      c.addEventListener('click', () => { board = b.id; part = ''; writeBox.replaceChildren(); paint(); });
      return c;
    }));
    chips.scrollLeft = x;
    const b = boardOf(board);
    parts.hidden = !b.parts;
    if (b.parts) {
      parts.replaceChildren(...['', ...b.parts].map((x) => {
        const c = el('button', { type: 'button', class: 'chip', 'aria-pressed': String(x === part) }, x ? `${PART_IC[x]} ${t(`bdPart_${x}`)}` : t('bdPartAll'));
        c.addEventListener('click', () => { part = x; paint(); });
        return c;
      }));
    }
    // 설명 줄은 업체 분양만（법에 따른 안내）. 나머지는 위 제목 한 줄로 충분（원님 요청）
    desc.hidden = board !== 'breeder';
    desc.textContent = board === 'breeder' ? t('bdDesc_breeder') : '';
    writeBtn.textContent = `✍️ ${t(board === 'breeder' ? 'bdWriteBiz' : 'bdWrite')}`;
  }

  function q() {
    const col = collection(db, 'posts');
    const base = part ? where('part', '==', part) : where('board', '==', board);
    return cursor ? query(col, base, orderBy('at', 'desc'), startAfter(cursor), limit(PAGE)) : query(col, base, orderBy('at', 'desc'), limit(PAGE));
  }

  async function loadMore(reset) {
    const my = ++token;
    if (reset) { cursor = null; list.replaceChildren(el('p', { class: 'loading' }, t('loading'))); moreBox.replaceChildren(); }
    let snap;
    try { snap = await getDocs(q()); } catch (e) {
      console.warn('board', e);
      // 색인（index）이 아직 만들어지는 중이면 최근 글을 날짜순으로만 모아 보여 준다
      const base = part ? where('part', '==', part) : where('board', '==', board);
      snap = await getDocs(query(collection(db, 'posts'), base, limit(50))).catch(() => ({ docs: [] }));
      snap = { docs: [...snap.docs].sort((a, c) => (c.data().at?.toMillis?.() || 0) - (a.data().at?.toMillis?.() || 0)) };
      cursor = 'end';
    }
    if (my !== token) return;
    const hid = await hiddenKeys();
    if (reset) list.replaceChildren();
    const rows = snap.docs.filter((d) => d.id !== focusId && !hid.has(`p-${d.id}`)).map((d) => ({ id: d.id, ...d.data() }));
    list.append(...rows.map((p) => postCard(p)));
    if (!list.querySelector('.bd-post')) list.replaceChildren(emptyBox());
    if (cursor !== 'end' && snap.docs.length === PAGE) {
      cursor = snap.docs[snap.docs.length - 1];
      const more = el('button', { type: 'button', class: 'bd-loadmore' }, t('bdLoadMore'));
      more.addEventListener('click', () => { more.disabled = true; moreBox.replaceChildren(); loadMore(false); });
      moreBox.replaceChildren(more);
    } else moreBox.replaceChildren();
  }

  function emptyBox() {
    const go = el('button', { type: 'button', class: 'link' }, t('bdBeFirst'));
    go.addEventListener('click', openWrite);
    return el('div', { class: 'bd-empty' }, el('span', { class: 'bd-empty-ic' }, boardOf(board).ic), el('p', {}, t(`bdEmpty_${board}`)), go);
  }

  function openWrite() {
    writeBox.replaceChildren(writeForm(board, part, (id) => {
      writeBox.replaceChildren();
      if (id) { toast(t('bdPosted')); loadMore(true).then(() => document.getElementById(`post-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })); }
    }));
    writeBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  writeBtn.addEventListener('click', () => (writeBox.firstChild ? writeBox.replaceChildren() : openWrite()));

  function paint() {
    paintChips();
    const url = new URL(location.href);
    url.searchParams.delete('post');
    url.searchParams.set('b', board);
    if (part) url.searchParams.set('p', part); else url.searchParams.delete('p');
    history.replaceState(null, '', url);
    loadMore(true);
  }

  // 친구가 보낸 글 링크（?post=id）：그 글을 맨 위에
  if (focusId && /^[A-Za-z0-9]{20}$/.test(focusId)) {
    getDoc(doc(db, 'posts', focusId)).then(async (s) => {
      if (!s.exists() || (await hiddenKeys()).has(`p-${focusId}`)) return;
      const p = { id: s.id, ...s.data() };
      if (p.board === 'stray') { location.replace(`/lost#post-${p.id}`); return; }
      if (board !== p.board) { board = p.board; part = ''; paintChips(); loadMore(true); }
      focusBox.replaceChildren(postCard(p, { focus: true }));
      sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }).catch(() => {});
  }

  sec.append(
    el('div', { class: 'bd-head' }, el('h2', { class: 'com-h' }, `💬 ${t('bdH')}`), el('p', { class: 'com-sub' }, t('bdSub'))),
    chips, parts, desc, writeBtn, writeBox, focusBox, list, moreBox);
  paintChips();
  loadMore(true);
  return sec;
}

// 미아・발견 화면（/lost）：「떠도는 아이를 봤어요」. 지도 핀 + 사진 + 글 → 도울 사람・잃어버린 보호자가 댓글로
// 최근 30일 글만. 「안전해졌어요」로 바꾼 글은 지도에서 빠진다. 동네 휴대폰 알림은 보내지 않는다（목격 글은 하루 5개 제한・신고 숨김으로 충분히 가볍게）
export function straySection() {
  const sec = el('section', { class: 'card st', id: 'stray' });
  const mapBox = el('div', { class: 'geo-big st-mapbox' });
  mapBox.hidden = true;
  const writeBox = el('div');
  const list = el('div', { class: 'bd-list' });
  const btn = el('button', { type: 'button', class: 'primary st-writebtn' }, `📣 ${t('stWrite')}`);
  let map = null;
  let pins = null;
  const open = () => {
    writeBox.replaceChildren(writeForm('stray', '', (id) => {
      writeBox.replaceChildren();
      if (id) { toast(t('bdPosted')); load().then(() => document.getElementById(`post-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })); }
    }));
  };
  btn.addEventListener('click', () => (writeBox.firstChild ? writeBox.replaceChildren() : open()));

  async function load() {
    list.replaceChildren(el('p', { class: 'loading' }, t('loading')));
    let snap;
    try {
      snap = await getDocs(query(collection(db, 'posts'), where('board', '==', 'stray'), orderBy('at', 'desc'), limit(30)));
    } catch (e) {
      console.warn('stray', e);
      snap = await getDocs(query(collection(db, 'posts'), where('board', '==', 'stray'), limit(50))).catch(() => ({ docs: [] }));
    }
    const hid = await hiddenKeys();
    const since = Date.now() - STRAY_DAYS * 864e5;
    const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      .filter((p) => !hid.has(`p-${p.id}`) && (p.at?.toMillis?.() ?? Date.now()) >= since)
      .sort((a, c) => (c.at?.toMillis?.() || 0) - (a.at?.toMillis?.() || 0));
    list.replaceChildren(...(rows.length ? rows.map((p) => postCard(p)) : [el('p', { class: 'small st-none' }, t('stNone'))]));
    const live = rows.filter((p) => !p.done && typeof p.lat === 'number');
    if (!live.length) { mapBox.hidden = true; return; }
    mapBox.hidden = false;
    map ??= await baseMap(mapBox, { zoom: 11 });
    pins?.remove();
    const items = live.map((p) => {
      const img = el('img', { alt: '' });
      if (p.photos?.[0]) photoURL(p.photos[0]).then((u) => { if (u) img.src = u; });
      return {
        at: [p.lat, p.lng],
        node: () => el('div', { class: 'gp st-pin' }, p.photos?.[0] ? img : el('span', { class: 'st-pin-ic' }, '🐾')),
        pop: () => el('div', { class: 'geo-pop' },
          el('b', {}, [t(`bdSp_${p.species || 'other'}`), p.area].filter(Boolean).join(' · ')),
          el('span', { class: 'small' }, p.text.slice(0, 60)),
          el('a', { href: `#post-${p.id}` }, `${t('stSeePost')} →`)),
      };
    });
    await fit(map, items.map((i) => i.at), 15);
    pins = await clusterPins(map, items);
  }

  sec.append(el('h2', {}, `🐾 ${t('stH')}`), el('p', { class: 'small st-sub' }, t('stSub')), btn, writeBox, mapBox, list);
  load().then(() => {
    const m = location.hash.match(/^#post-([A-Za-z0-9]{20})$/);
    const n = m && document.getElementById(`post-${m[1]}`);
    if (n) { n.classList.add('is-focus'); n.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  });
  return sec;
}
