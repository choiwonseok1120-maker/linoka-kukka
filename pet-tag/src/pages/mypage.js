// マイページ：自分が登録した迷子札の一覧
import {
  collection, query, where, getDocs, doc, getDoc, setDoc, updateDoc, deleteField, serverTimestamp, limit,
} from 'firebase/firestore';
import { db, el, $, requireLogin, accountBar, photoSrc, showMessage, t, txt, param } from '../app.js';
import { lostSince, todayStr, isCat } from '../core.js';
import { buzzLine, shareWithCount } from '../buzz.js';
import { shareButton, shareLink } from '../share.js';
import { openPoster } from '../poster.js';
import { lang } from '../i18n.js';
import { placePicker, hasGeo } from '../geo.js';
import { regionSelect, regionName, regionMulti, inRegion } from '../regions.js';
import { pushBox, updatePushRegion, vapidKey } from '../push.js';
import { missionBox } from '../missions.js';
import { carousel } from '../carousel.js';
import { rulesBox } from '../rules.js';
import { isNoTag } from '../lostreport.js';
import { alertCountdown, beforeSend, markLostStart, clearLostStart } from '../alertcountdown.js';
import { photoById, cachedList, clearLists } from '../cache.js';

const main = $('#main');

// 밀어서 들어가기（실수로 눌리지 않게）. 끝까지 밀면 /admin, 중간에 놓으면 제자리로
function adminSlide() {
  const r = el('input', { type: 'range', min: 0, max: 100, value: 0, class: 'adm-slide-in', 'aria-label': t('adminSlideA') });
  let last = 0;
  const reset = () => { if (+r.value < 90) { r.value = 0; last = 0; r.style.setProperty('--p', '0%'); } };
  r.addEventListener('input', () => {
    if (r.disabled) return;
    // 막대를 톡 눌러 한 번에 건너뛰는 건 무시（손잡이를 끌어야만）
    if (+r.value - last > 25) { r.value = last; return; }
    last = +r.value;
    r.style.setProperty('--p', `${r.value}%`);
    if (+r.value >= 90) { r.value = 100; r.disabled = true; location.href = '/admin'; }
  });
  r.addEventListener('change', reset);
  r.addEventListener('pointerup', reset);
  r.addEventListener('touchend', reset);
  return el('div', { class: 'adm-slide' }, el('span', { class: 'adm-slide-t' }, t('adminSlide')), r);
}

async function start() {
  const user = await requireLogin(main, { title: t('mypageLogin') });
  accountBar(user);
  // 서로 기다릴 필요가 없는 데이터는 지금 한꺼번에 요청한다（하나씩 기다리면 느리다）
  vapidKey();
  const ownedReady = getDocs(query(collection(db, 'owners'), where('uid', '==', user.uid)));
  const meReady = getDoc(doc(db, 'members', user.uid)).catch(() => null).then((s) => {
    const me = s?.data() || {};
    myRegion = me.region || '';
    myRegion2 = me.region2 || '';
    return me;
  });

  // 화면은 바로 보여 주고, 칸마다 데이터가 오는 대로 채운다
  const saved = param('saved') ? el('p', { class: 'msg ok saved-note' }, `✅ ${t('savedGoMy', { name: param('saved') })}`) : null;
  if (saved) history.replaceState(null, '', '/mypage');
  const knowSlot = el('div', { class: 'slot know-slot' });
  const adminSlot = el('div');
  const nearSlot = el('div', { class: 'slot' });
  const listSlot = el('p', { class: 'loading' }, t('loading'));
  const more = el('a', { class: 'btn primary more-tag', href: '/register', hidden: '' });
  // 순서：레벨 → 내 아이들（미아 모드도 여기서 바로 보이게）→ 퀴즈・출석・공유 → 우리 동네
  const pets = el('div', { class: 'my-pets' }, listSlot, more);
  main.replaceChildren(
    saved,
    el('div', { class: 'my-head' }, el('h1', {}, t('mypage')), adminSlot),
    el('p', { class: 'small who' }, t('loggedInAs', {
      who: user.email || '',
      how: user.providerData.some((x) => x.providerId === 'google.com') ? 'Google' : t('emailLogin'),
    })),
    knowSlot, rulesBox(), nearSlot);
  if (saved) scrollTo(0, 0);
  if (reportId) reportAlert(user, reportId);
  // 관리자에게만：밀어서 관리자 모드로 들어가는 버튼
  getDoc(doc(db, 'admins', user.uid)).then((a) => { if (a.exists()) adminSlot.replaceWith(adminSlide()); else adminSlot.remove(); })
    .catch(() => adminSlot.remove());
  const fail = (slot) => (e) => { console.error(e); slot.replaceWith(el('p', { class: 'msg err' }, `${t('saveFailed')} (${e?.code || e})`)); };

  // 퀴즈·출석（강아지）·미아 공유를 마이페이지 안에서 바로（다른 화면으로 넘어가지 않음）
  // 미아 공유는 '우리 동네' 칸과 하나로 합쳤다（공유 포인트는 미션 쪽에서）
  let gotKinds;
  const kindsReady = new Promise((r) => { gotKinds = r; });
  const msReady = missionBox(user, { member: meReady, afterScore: pets, share: false, catFirst: kindsReady.then((ks) => ks.length > 0 && ks.every(isCat)) });
  msReady.then((ms) => knowSlot.replaceWith(ms.box)).catch(fail(knowSlot));
  meReady.then(() => nearbyBox(user, msReady.catch(() => null))).then((b) => nearSlot.replaceWith(b)).catch(fail(nearSlot));
  try {
    const [owned] = await Promise.all([ownedReady, meReady]);
    const profs = owned.docs.map((o) => getDoc(doc(db, 'profiles', o.id)));
    Promise.all(profs).then((ps) => gotKinds(ps.map((p) => p.data()?.species || '')), () => gotKinds([]));
    const items = await Promise.all(owned.docs.map(async (o, i) => {
      const [p, sightings] = await Promise.all([profs[i], getDocs(query(collection(db, 'sightings'), where('tagId', '==', o.id))).catch(() => null)]);
      const d = p.exists() ? p.data() : null;
      const seen = sightings?.size || 0;
      const first = d?.photos?.[0] ? await photoById(db, d.photos[0]) : '';
      return el('li', { class: 'tag-item' },
        first ? el('img', { src: first, alt: '' }) : el('span', { class: 'noimg' }, t('noPhoto')),
        el('div', { class: 'ti-main' },
          el('strong', {}, d?.name || t('noName')),
          d?.lost ? el('span', { class: 'badge' }, t('lostMode')) : null,
          isNoTag(o.id) ? el('span', { class: 'badge no-tag' }, t('noTagBadge')) : null,
          seen ? el('a', { class: 'badge seen', href: `/edit?t=${o.id}` }, `📍 ${t('sightBadge', { n: seen })}`) : null,
          el('div', { class: 'small', title: isNoTag(o.id) ? t('reportNo') : t('tagNo') }, o.id)),
        el('div', { class: 'ti-btns' },
          el('a', { class: 'btn', href: `/edit?t=${o.id}` }, t('edit')),
          el('a', { class: 'btn', href: `/t/${o.id}`, target: '_blank', 'aria-label': t('publicPage') }, t('publicShort'))),
        lostSwitch(o.id, d));
    }));
    listSlot.replaceWith(items.length ? el('ul', { class: 'tag-list' }, items) : el('p', {}, t('noTags')));
    more.textContent = items.length ? `＋ ${t('registerMore')}` : t('registerH1');
    more.hidden = false;
  } catch (e) { gotKinds([]); fail(listSlot)(e); }
}

async function reportAlert(user, tagId) {
  history.replaceState(null, '', '/mypage');
  const box = el('p', { class: 'msg' });
  main.prepend(box);
  if (!confirm(t('reportAlertAsk'))) { box.remove(); return; }
  try {
    await setDoc(doc(db, 'alertReports', `${tagId}__${user.uid}`), { tagId, uid: user.uid, at: serverTimestamp() });
    showMessage(box, t('reportAlertDone'), 'ok');
  } catch (e) {
    console.error(e);
    showMessage(box, e?.code === 'permission-denied' ? t('reportAlertDup') : `${t('saveFailed')} (${e?.code || e})`);
  }
  scrollTo(0, 0);
}

let myRegion = '';
// 주소 줄을 정리하기（replaceState）전에 읽어 둔다
const openId = param('open');
// 받은 미아 알림 신고（/t/번호?from=alert 의 「이상한 알림 신고」→ /mypage?report=번호）
const reportId = (param('report') || '').toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 20);
let myRegion2 = '';
const myRegions = () => [...new Set([myRegion, myRegion2].filter(Boolean))];


// 再会：축하 문구 창은 없이（받는 사람용 문장이라）바로 ①도와준 분들께 감사 인사 → ②인사 문구 공유. 꽃가루만 뿌린다
function celebrate(d, tagId) {
  thanksPop(d, tagId);
  const pop = document.querySelector('.celebrate.step');
  for (let i = 0; i < 40; i++) {
    pop?.append(el('i', { class: 'confetti', style: `left:${Math.random() * 100}%;animation-delay:${Math.random() * 1.5}s;background:hsl(${Math.random() * 360},80%,60%)` }));
  }
}

function stepPop(...kids) {
  const pop = el('div', { class: 'celebrate step' }, el('div', { class: 'cel-card' }, ...kids));
  document.body.append(pop);
  return pop;
}

// ① 助けてくれた方へのお礼：保存すると公開ページの「おうちに帰りました」の下に出る
function thanksPop(d, tagId) {
  // 감사 인사를 공개 페이지에 남긴다（공유 버튼은 따로. 이 버튼은 저장만）
  const msg = el('textarea', { maxlength: 500, rows: 6, class: 'thanks-input' });
  msg.value = txt(d.thanksMsg) || t('reunitedThanks');
  const send = el('button', { type: 'button', class: 'primary' }, `💌 ${t('thanksSend')}`);
  const skip = el('button', { type: 'button', class: 'link' }, t('thanksSkip'));
  const note = el('div');
  const pop = stepPop(
    el('div', { class: 'cel-emoji' }, '💌'),
    el('h2', {}, t('thanksH')),
    el('p', { class: 'small' }, t('thanksHelp')),
    msg, note, send, skip);
  skip.addEventListener('click', () => pop.remove());
  send.addEventListener('click', async () => {
    const v = msg.value.trim();
    send.disabled = true;
    try {
      await updateDoc(doc(db, 'profiles', tagId), { thanksMsg: v, updatedAt: serverTimestamp() });
      d.thanksMsg = v;
      pop.remove();
    } catch (e) { console.error(e); showMessage(note, `${t('saveFailed')} (${e?.code || e})`); send.disabled = false; }
  });
}


// 住んでいる地域：同じ地域で迷子になった子がここに出る
async function nearbyBox(user, msReady) {
  const box = el('section', { class: 'card nearby' });
  const list = el('div');
  const msg = el('div');
  async function draw() {
    const rs = myRegions();
    if (!rs.length) { list.replaceChildren(); return; } // 지역을 고르기 전：위 안내 한 줄로 충분
    const name = rs.map(regionName).join(' · ');
    // 国ぜんたい（日本全国など）を選んだときは、迷子を広めに読んでから地域で絞る
    const wide = rs.some((r) => r.length === 2);
    const snap = await cachedList(wide ? 'lost100' : `near:${rs.join(',')}`, () => getDocs(query(collection(db, 'profiles'), where('lost', '==', true), where('lostPublic', '==', true),
      ...(wide ? [limit(100)] : [where('lostRegion', 'in', rs), limit(30)])))).catch((e) => { console.error(e); return null; });
    const docs = (snap?.docs || []).filter((d) => rs.some((r) => inRegion(d.data().lostRegion, r))).slice(0, 30);
    const ms = await msReady;
    // 공유하기（하루 1번 +20P）. 지금 찾는 아이가 없으면 Mung Cat을 친구에게 알리기
    const shareBtn = (target) => {
      const b = el('button', { type: 'button', class: 'primary' }, `📤 ${t(ms?.sharedToday() ? 'msShareAgain' : 'msShareBtn')}`);
      b.addEventListener('click', async () => {
        await shareLink(target);
        if (ms && !ms.sharedToday()) ms.shared().catch((e) => { console.error(e); alert(`${t('saveFailed')} (${e?.code || e})`); });
      });
      return b;
    };
    const slide = (d) => {
      const p = d.data();
      const img = el('img', { alt: p.name, loading: 'lazy' });
      if (p.photos?.[0]) photoById(db, p.photos[0]).then((u) => { img.src = u; }).catch(() => {});
      return el('div', { class: 'sh-slide' },
        el('a', { class: 'sh-img', href: `/t/${d.id}` }, img, el('span', { class: 'sh-tag' }, `🚨 ${t('lostMode')}`)),
        el('p', {}, t('msShareLost', { name: p.name, region: regionName(p.lostRegion) || '' })),
        txt(p.lostMessage) ? el('p', { class: 'small sh-msg' }, txt(p.lostMessage)) : null,
        shareBtn({ url: `${location.origin}/t/${d.id}`, title: t('posterTitle'), text: t('shareText', { name: p.name }) }));
    };
    list.replaceChildren(docs.length
      ? el('div', {},
        el('p', { class: 'nearby-alert' }, `🚨 ${t('nearbyCount', { region: name, n: docs.length })}`),
        carousel(docs.length, (i) => slide(docs[i])))
      : el('div', {},
        el('p', { class: 'small' }, `✓ ${t('nearbyNone', { region: name })}`),
        el('p', { class: 'small' }, t('msShareNone')),
        shareBtn({ url: `${location.origin}/install`, title: 'Mung Cat', text: t('msShareApp') })));
  }
  const save = async ([r1 = '', r2 = ''] = []) => {
    try {
      await setDoc(doc(db, 'members', user.uid), { region: r1, ...(r2 ? { region2: r2 } : {}), updatedAt: serverTimestamp() });
      myRegion = r1; myRegion2 = r2;
      localStorage.setItem('region', r1);
      await updatePushRegion(user, myRegions());
      showMessage(msg, t('regionSaved'), 'ok');
      draw();
    } catch (e) { console.error(e); showMessage(msg, `${t('saveFailed')} (${e?.code || e})`); }
  };
  const pick = regionMulti(myRegions(), { max: 2, onChange: save, wide: true });
  await draw();
  box.append(el('h2', { class: 'nearby-h' }, el('img', { class: 'ms-ic big', src: '/img/ic/megaphone.webp?v=2', alt: '' }), t('nearbyH'), el('span', { class: 'ms-pts' }, '+20P')),
    el('p', { class: 'small' }, t('nearbyRegionsHelp')),
    pick, msg, list);
  box.append(await pushBox(user, myRegions));
  return box;
}

// 迷子モード：登録・プロフィール保存のあとで、ここから切り替える
// 고양이는 집 근처 좁은 곳에 숨는 경우가 많다：미아 모드를 켠 보호자에게 찾는 요령
function catTips() {
  return el('details', { class: 'cat-tips', open: '' }, el('summary', {}, `🐱 ${t('catTipsH')}`),
    el('ul', {}, [1, 2, 3, 4].map((k) => el('li', {}, t(`catTip${k}`)))));
}

function lostSwitch(tagId, d) {
  const box = el('div', { class: 'lost-switch' });
  if (!d) { box.append(el('p', { class: 'small' }, t('lostNeedProfile'))); return box; }
  const msg = el('div');
  const ref = doc(db, 'profiles', tagId);
  let autoOpened = false;
  const draw = () => {
    if (d.lost) {
      const off = el('button', { type: 'button', class: 'found-btn' },
        el('span', { class: 'fb-icon', 'aria-hidden': 'true' }, '🏡'),
        el('span', { class: 'fb-text' }, el('b', {}, t('lostOff')), el('small', {}, t('lostOffSub'))));
      off.addEventListener('click', async () => {
        off.disabled = true;
        try {
          clearLists(); await updateDoc(ref, { lost: false, reunited: !!d.lostPublic, foundAt: serverTimestamp(), updatedAt: serverTimestamp() });
          d.lost = false; d.reunited = !!d.lostPublic; draw();
          celebrate(d, tagId);
        }
        catch (e) { console.error(e); showMessage(msg, `${t('saveFailed')} (${e?.code || e})`); off.disabled = false; }
      });
      box.className = 'lost-switch on';
      const url = `${location.origin}/t/${tagId}`;
      const fixPlace = () => {
        const b = el('button', { type: 'button', class: 'geo-fix' }, hasGeo(d) ? `📍 ${t('geoFix')}` : `📍 ${t('geoAdd')}`);
        const w = el('div', {}, hasGeo(d) ? el('p', { class: 'small' }, `✓ ${t('geoSaved')}`) : null, b);
        b.addEventListener('click', () => {
          const pl = el('input', { maxlength: 100, placeholder: t('lostPlacePh') });
          pl.value = d.lostPlace || '';
          const pick = placePicker({ lat: d.lostLat, lng: d.lostLng, hint: d.lostPlace ? `${d.lostPlace} ${regionName(d.lostRegion)}` : regionName(d.lostRegion), onName: (n) => { if (!pl.value.trim()) pl.value = n; } });
          const mt = el('textarea', { maxlength: 500, placeholder: t('lostPlaceholder') });
          mt.value = txt(d.lostMessage);
          const dt = el('input', { type: 'date', max: todayStr(), value: d.lostDate || '' });
          const save = el('button', { type: 'button', class: 'primary' }, t('geoSaveBtn'));
          save.addEventListener('click', async () => {
            save.disabled = true;
            const g = pick.value();
            const v = pl.value.trim();
            const m = mt.value.trim();
            const ld = /^\d{4}-\d{2}-\d{2}$/.test(dt.value) ? dt.value : '';
            try {
              clearLists(); await updateDoc(ref, { lostDate: ld || deleteField(), lostMessage: m || deleteField(), lostPlace: v || deleteField(), lostLat: g ? g.lat : deleteField(), lostLng: g ? g.lng : deleteField(), updatedAt: serverTimestamp() });
              Object.assign(d, { lostDate: ld, lostMessage: m, lostPlace: v, lostLat: g?.lat, lostLng: g?.lng });
              draw();
            } catch (e) { console.error(e); showMessage(msg, `${t('saveFailed')} (${e?.code || e})`); save.disabled = false; }
          });
          w.replaceChildren(el('label', {}, t('lostDateL'), dt, el('small', { class: 'hint' }, t('lostDatePast'))), el('label', {}, t('lostWhat'), mt), el('div', { class: 'geo-field' }, el('b', {}, `📍 ${t('geoH')}`), pick.box), el('label', {}, t('lostPlace'), pl), save);
        });
        return w;
      };
      const poster = el('button', { type: 'button' }, `🖼 ${t('posterBtn')}`);
      poster.addEventListener('click', async () => {
        poster.disabled = true;
        const photos = await Promise.all((d.photos || []).slice(0, 5).map(async (id) => await photoById(db, id)));
        await openPoster({
          name: d.name,
          info: [d.species, d.breed, d.sex, d.birthday].filter(Boolean).join(' · '),
          region: [regionName(d.lostRegion), d.lostPlace || d.area].filter(Boolean).join(' · '),
          message: txt(d.lostMessage),
          features: [d.personality, d.medical && `⚠ ${d.medical}`].filter(Boolean).join('\n'),
          phone: d.phone, photos: photos.filter(Boolean), url,
          // 인쇄물에는「며칠째」대신 날짜만（종이는 날이 지나도 그대로라서）
          since: /^\d{4}-\d{2}-\d{2}$/.test(d.lostDate || '') ? t('posterSince', { date: new Intl.DateTimeFormat(lang === 'ja' ? 'ja-JP' : lang === 'ko' ? 'ko-KR' : 'en-US', { month: 'long', day: 'numeric' }).format(new Date(`${d.lostDate}T00:00`)) }) : '',
        }).finally(() => { poster.disabled = false; });
      });
      box.replaceChildren(
        el('strong', {}, `🚨 ${t('lostOnNow')}`),
        lostSince(d) ? el('p', { class: 'small' }, `📅 ${lostSince(d)}`) : null,
        txt(d.lostMessage) ? el('p', {}, txt(d.lostMessage)) : null,
        d.lostPublic ? el('a', { class: 'my-buzz', href: `/t/${tagId}#cheers` }, buzzLine(tagId), el('span', { class: 'small' }, ` ${t('chSeeAll')} ›`)) : null,
        d.lostPlace ? el('p', { class: 'small' }, `📍 ${t('lostPlace')}: ${d.lostPlace}`) : null,
        fixPlace(),
        isCat(d.species) ? catTips() : null,
        d.lostPublic ? el('p', { class: 'small' }, `✓ ${d.lostRegion ? t('lostShownBoth', { region: regionName(d.lostRegion) }) : t('lostPublicNow')}`) : null,
        // 켠 직후：5분 카운트다운 + 취소（찾았으면 바로 끄기 → 알림 안 감）
        d.lostPublic && hasGeo(d) && (d.photos || []).length && beforeSend(tagId, d) ? alertCountdown(tagId, d, async () => {
          clearLists(); await updateDoc(ref, { lost: false, reunited: false, foundAt: deleteField(), updatedAt: serverTimestamp() });
          clearLostStart(tagId); d.lost = false; d.reunited = false; draw();
          showMessage(msg, t('cdCanceled'), 'ok');
        }) : d.lostPublic && hasGeo(d) && (d.photos || []).length ? el('div', { class: 'am' }, el('p', { class: 'am-h' }, `🔔 ${t('amT')}`),
          el('div', { class: 'am-steps' }, ...[['amD1', '1.6km'], ['amD2', '3km'], ['amD3', '5km']].map(([k, km]) => el('span', {}, el('b', {}, km), t(k)))),
          el('p', { class: 'am-night' }, t('amNight'))) : null,
        el('div', { class: 'lost-acts' }, shareWithCount(tagId, { url, title: t('posterTitle'), text: t('shareText', { name: d.name }) }, { label: `📤 ${t('shareBtn')}`, withCount: false }), poster, off), msg);
    } else {
      const open = el('button', { type: 'button', class: 'danger' }, `🚨 ${t('lostOn')}`);
      open.addEventListener('click', () => {
        box.className = 'lost-switch'; // 입력 칸은 카드 폭 전체로
        const text = el('textarea', { maxlength: 500, placeholder: t('lostPlaceholder') });
        text.value = txt(d.lostMessage);
        const region = regionSelect(d.lostRegion || myRegion, { emptyLabel: t('regionPick') });
        const place = el('input', { maxlength: 100, placeholder: t('lostPlacePh') });
        place.value = d.lostPlace || '';
        const pick = placePicker({ lat: d.lostLat, lng: d.lostLng, hint: regionName(region.value), onName: (n) => { if (!place.value.trim()) place.value = n; } });
        const date = el('input', { type: 'date', max: todayStr(), value: todayStr() });
        const pub = el('input', { type: 'checkbox' });
        pub.checked = true;
        const go = el('button', { type: 'button', class: 'danger' }, t('lostOnGo'));
        go.addEventListener('click', async () => {
          const v = text.value.trim();
          const pl = place.value.trim();
          const g = pick.value();
          const ld = /^\d{4}-\d{2}-\d{2}$/.test(date.value) ? date.value : todayStr();
          // 안전장치：주변 알림은 공개 동의 + 사진 + 지도 핀이 있을 때만, 켜기 전에 한 번 더 확인
          if (pub.checked && !(d.photos || []).length && !confirm(t('lostAlertNoPhoto'))) return;
          if (pub.checked && (d.photos || []).length && !g && !confirm(t('lostAlertNoPin'))) return;
          if (pub.checked && (d.photos || []).length && g && !confirm(t('lostAlertConfirm'))) return;
          go.disabled = true;
          try {
            clearLists(); await updateDoc(ref, {
              lostDate: ld, lost: true, lostPublic: pub.checked, lostRegion: region.value || deleteField(), lostMessage: v || deleteField(), lostPlace: pl || deleteField(),
              lostLat: g ? g.lat : deleteField(), lostLng: g ? g.lng : deleteField(),
              reunited: false, foundAt: deleteField(), lostAt: serverTimestamp(), updatedAt: serverTimestamp(),
            });
            Object.assign(d, { lostDate: ld, lost: true, lostPublic: pub.checked, lostRegion: region.value, lostMessage: v, lostPlace: pl, lostLat: g?.lat, lostLng: g?.lng });
            if (pub.checked && g && (d.photos || []).length) markLostStart(tagId);
            draw();
            box.scrollIntoView({ behavior: 'smooth', block: 'center' });
          } catch (e) { console.error(e); showMessage(msg, `${t('saveFailed')} (${e?.code || e})`); go.disabled = false; }
        });
        box.replaceChildren(openId === tagId ? el('p', { class: 'msg ok' }, t('lostOpenHint')) : null,
          el('label', {}, t('lostDateL'), date, el('small', { class: 'hint' }, t('lostDatePast'))), el('label', {}, t('lostWhere'), region), el('div', { class: 'geo-field' }, el('b', {}, `📍 ${t('geoH')}`), el('p', { class: 'small' }, t('geoWhy')), pick.box),
          el('label', {}, t('lostPlace'), place), el('label', {}, t('lostWhat'), text),
          el('label', { class: 'check' }, pub, t('lostPublicCheck')), go, msg);
      });
      box.className = 'lost-switch idle'; // 버튼만 있을 땐 사진 옆 아래
      box.replaceChildren(open, msg);
      // 이름표 없이 방금 등록한 아이（/mypage?open=번호）：미아 모드 입력 칸을 바로 열어 보여 준다
      if (openId === tagId && !autoOpened) {
        autoOpened = true;
        open.click();
        setTimeout(() => box.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300);
      }
    }
  };
  draw();
  return box;
}

start();
