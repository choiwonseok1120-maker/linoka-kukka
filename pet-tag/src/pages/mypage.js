// マイページ：自分が登録した迷子札の一覧
import {
  collection, query, where, getDocs, doc, getDoc, setDoc, updateDoc, deleteField, serverTimestamp, limit,
} from 'firebase/firestore';
import { db, el, $, requireLogin, accountBar, photoSrc, showMessage, t, txt, param } from '../app.js';
import { lostSince, todayStr } from '../core.js';
import { todaysQuiz, quizConf, dayNo, ROUNDS, L } from '../quizdb.js';
import { picture, shuffledIdx } from '../quizplay.js';
import { shareButton } from '../share.js';
import { openPoster } from '../poster.js';
import { placePicker, hasGeo } from '../geo.js';
import { regionSelect, regionName, regionMulti, inRegion } from '../regions.js';
import { pushBox, updatePushRegion, vapidKey } from '../push.js';

const main = $('#main');

async function start() {
  const user = await requireLogin(main, { title: t('mypageLogin') });
  accountBar(user);
  // 서로 기다릴 필요가 없는 데이터는 지금 한꺼번에 요청한다（하나씩 기다리면 느리다）
  vapidKey();
  const confReady = quizConf(db);
  const missionReady = getDoc(doc(db, 'missions', user.uid)).catch(() => null);
  const ownedReady = getDocs(query(collection(db, 'owners'), where('uid', '==', user.uid)));
  const meReady = getDoc(doc(db, 'members', user.uid)).catch(() => null).then((s) => {
    const me = s?.data() || {};
    myRegion = me.region || '';
    myRegion2 = me.region2 || '';
  });

  // 화면은 바로 보여 주고, 칸마다 데이터가 오는 대로 채운다
  const saved = param('saved') ? el('p', { class: 'msg ok saved-note' }, `✅ ${t('savedGoMy', { name: param('saved') })}`) : null;
  if (saved) history.replaceState(null, '', '/mypage');
  const knowSlot = el('div', { class: 'slot know-slot' });
  const nearSlot = el('div', { class: 'slot' });
  const listSlot = el('p', { class: 'loading' }, t('loading'));
  const more = el('a', { class: 'btn primary', href: '/register', hidden: '' });
  main.replaceChildren(
    saved,
    el('h1', {}, t('mypage')),
    el('p', { class: 'small who' }, t('loggedInAs', {
      who: user.email || '',
      how: user.providerData.some((x) => x.providerId === 'google.com') ? 'Google' : t('emailLogin'),
    })),
    knowSlot, nearSlot, listSlot, more);
  if (saved) scrollTo(0, 0);
  const fail = (slot) => (e) => { console.error(e); slot.replaceWith(el('p', { class: 'msg err' }, `${t('saveFailed')} (${e?.code || e})`)); };

  knowCard(user, missionReady, confReady).then((c) => knowSlot.replaceWith(c)).catch(fail(knowSlot));
  meReady.then(() => nearbyBox(user)).then((b) => nearSlot.replaceWith(b)).catch(fail(nearSlot));
  try {
    const [owned] = await Promise.all([ownedReady, meReady]);
    const items = await Promise.all(owned.docs.map(async (o) => {
      const [p, sightings] = await Promise.all([getDoc(doc(db, 'profiles', o.id)), getDocs(query(collection(db, 'sightings'), where('tagId', '==', o.id))).catch(() => null)]);
      const d = p.exists() ? p.data() : null;
      const seen = sightings?.size || 0;
      const first = d?.photos?.[0] ? photoSrc(await getDoc(doc(db, 'photos', d.photos[0])).catch(() => null)) : '';
      return el('li', { class: 'tag-item' },
        first ? el('img', { src: first, alt: '' }) : el('span', { class: 'noimg' }, t('noPhoto')),
        el('div', {},
          el('strong', {}, d?.name || t('noName')),
          d?.lost ? el('span', { class: 'badge' }, t('lostMode')) : null,
          seen ? el('a', { class: 'badge seen', href: `/edit?t=${o.id}` }, `📍 ${t('sightBadge', { n: seen })}`) : null,
          el('div', { class: 'small' }, `${t('tagNo')}: ${o.id}`),
          el('div', { class: 'row' },
            el('a', { class: 'btn', href: `/edit?t=${o.id}` }, t('edit')),
            el('a', { class: 'btn', href: `/t/${o.id}`, target: '_blank' }, t('publicPage')))),
        lostSwitch(o.id, d));
    }));
    listSlot.replaceWith(items.length ? el('ul', { class: 'tag-list' }, items) : el('p', {}, t('noTags')));
    more.textContent = items.length ? `＋ ${t('registerMore')}` : t('registerH1');
    more.hidden = false;
  } catch (e) { fail(listSlot)(e); }
}

let myRegion = '';
let myRegion2 = '';
const myRegions = () => [...new Set([myRegion, myRegion2].filter(Boolean))];

// 반려동물 상식 키우기：今日の1問目をそのまま見せる。押すとミッション画面で答え合わせ → 続き
async function knowCard(user, missionReady, confReady) {
  const today = new Date().toLocaleDateString('sv');
  const m = (await missionReady)?.data() || {};
  const done = m.quizDay === today ? m.quizRound || 1 : 0;
  const head = (sub) => el('a', { class: 'kc-head', href: '/mission' },
    el('span', { class: 'kc-ic' }, '🧠'),
    el('span', { class: 'kc-txt' }, el('b', {}, t('missionCardT')), el('span', {}, sub)),
    el('span', { class: 'kc-pt' }, `${m.points || 0} P`));
  if (done >= ROUNDS) return el('section', { class: 'know-card' }, head(t('kcAllDone')));
  const q = (await todaysQuiz(db, dayNo(), done % ROUNDS, await confReady, 1).catch(() => []))[0];
  if (!q) return el('section', { class: 'know-card' }, head(t('missionCardS')));
  const order = shuffledIdx(q.o.length);
  return el('section', { class: 'know-card' }, head(done ? t('kcMore') : t('missionCardS')),
    el('div', { class: 'kc-q' }, picture(db, q), el('div', {},
      el('span', { class: 'kc-tag' }, `❓ ${t('kcToday')}`),
      el('h3', {}, L(q.q)))),
    q.a.length > 1 ? el('p', { class: 'qz-multi' }, t('qzPick', { n: q.a.length })) : null,
    el('div', { class: 'quiz-opts' }, order.map((j) => el('a', { class: 'btn', href: `/mission?pick=${j}&order=${order.join('.')}` }, L(q.o[j])))),
    el('p', { class: 'small kc-foot' }, t('kcFoot')));
}

// 再会のお祝い：みんなにお礼が届いたことを伝える
function celebrate(d) {
  const close = el('button', { type: 'button', class: 'primary' }, t('reuniteClose'));
  const pop = el('div', { class: 'celebrate' },
    el('div', { class: 'cel-card' },
      el('div', { class: 'cel-emoji' }, '🎉🐾🎉'),
      el('h2', {}, t('reuniteH', { name: d.name })),
      el('p', {}, t('reuniteText')),
      d.reunited && d.lostRegion ? el('p', { class: 'small' }, t('reuniteSent', { region: regionName(d.lostRegion) })) : null,
      close));
  for (let i = 0; i < 40; i++) {
    pop.append(el('i', { class: 'confetti', style: `left:${Math.random() * 100}%;animation-delay:${Math.random() * 1.5}s;background:hsl(${Math.random() * 360},80%,60%)` }));
  }
  close.addEventListener('click', () => pop.remove());
  document.body.append(pop);
}

// 住んでいる地域：同じ地域で迷子になった子がここに出る
async function nearbyBox(user) {
  const box = el('section', { class: 'card nearby' });
  const list = el('div');
  const msg = el('div');
  async function draw() {
    const rs = myRegions();
    if (!rs.length) { list.replaceChildren(el('p', { class: 'small' }, t('nearbyNoRegion'))); return; }
    const name = rs.map(regionName).join(' · ');
    // 国ぜんたい（日本全国など）を選んだときは、迷子を広めに読んでから地域で絞る
    const wide = rs.some((r) => r.length === 2);
    const snap = await getDocs(query(collection(db, 'profiles'), where('lost', '==', true), where('lostPublic', '==', true),
      ...(wide ? [limit(100)] : [where('lostRegion', 'in', rs), limit(30)]))).catch((e) => { console.error(e); return null; });
    const docs = (snap?.docs || []).filter((d) => rs.some((r) => inRegion(d.data().lostRegion, r))).slice(0, 30);
    list.replaceChildren(docs.length
      ? el('div', {},
        el('p', { class: 'nearby-alert' }, `🚨 ${t('nearbyCount', { region: name, n: docs.length })}`),
        el('div', { class: 'lost-cards' }, docs.map((d) => {
          const p = d.data();
          const img = el('img', { alt: '', loading: 'lazy' });
          if (p.photos?.[0]) getDoc(doc(db, 'photos', p.photos[0])).then((x) => { img.src = photoSrc(x); }).catch(() => {});
          return el('a', { class: 'lost-card', href: `/t/${d.id}` }, el('div', { class: 'lc-img' }, img),
            el('div', { class: 'lc-body' }, el('b', {}, p.name), txt(p.lostMessage) ? el('p', {}, txt(p.lostMessage)) : null));
        })))
      : el('p', { class: 'small' }, `✓ ${t('nearbyNone', { region: name })}`));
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
  box.append(el('h2', {}, `🏠 ${t('nearbyH')}`), el('p', { class: 'small' }, t('nearbyRegionsHelp')),
    pick, msg, list);
  box.append(await pushBox(user, myRegions));
  return box;
}

// 迷子モード：登録・プロフィール保存のあとで、ここから切り替える
function lostSwitch(tagId, d) {
  const box = el('div', { class: 'lost-switch' });
  if (!d) { box.append(el('p', { class: 'small' }, t('lostNeedProfile'))); return box; }
  const msg = el('div');
  const ref = doc(db, 'profiles', tagId);
  const draw = () => {
    if (d.lost) {
      const off = el('button', { type: 'button' }, t('lostOff'));
      off.addEventListener('click', async () => {
        off.disabled = true;
        try {
          await updateDoc(ref, { lost: false, reunited: !!d.lostPublic, foundAt: serverTimestamp(), updatedAt: serverTimestamp() });
          d.lost = false; d.reunited = !!d.lostPublic; draw();
          celebrate(d);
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
              await updateDoc(ref, { lostDate: ld || deleteField(), lostMessage: m || deleteField(), lostPlace: v || deleteField(), lostLat: g ? g.lat : deleteField(), lostLng: g ? g.lng : deleteField(), updatedAt: serverTimestamp() });
              Object.assign(d, { lostDate: ld, lostMessage: m, lostPlace: v, lostLat: g?.lat, lostLng: g?.lng });
              draw();
            } catch (e) { console.error(e); showMessage(msg, `${t('saveFailed')} (${e?.code || e})`); save.disabled = false; }
          });
          w.replaceChildren(el('label', {}, t('lostDateL'), dt), el('label', {}, t('lostWhat'), mt), el('div', { class: 'geo-field' }, el('b', {}, `📍 ${t('geoH')}`), pick.box), el('label', {}, t('lostPlace'), pl), save);
        });
        return w;
      };
      const poster = el('button', { type: 'button' }, `🖼 ${t('posterBtn')}`);
      poster.addEventListener('click', async () => {
        poster.disabled = true;
        const photos = await Promise.all((d.photos || []).slice(0, 5).map(async (id) => photoSrc(await getDoc(doc(db, 'photos', id)).catch(() => null))));
        await openPoster({
          name: d.name,
          info: [d.species, d.breed, d.sex, d.birthday].filter(Boolean).join(' · '),
          region: [regionName(d.lostRegion), d.lostPlace || d.area].filter(Boolean).join(' · '),
          message: txt(d.lostMessage),
          features: [d.personality, d.medical && `⚠ ${d.medical}`].filter(Boolean).join('\n'),
          phone: d.phone, photos: photos.filter(Boolean), url,
        }).finally(() => { poster.disabled = false; });
      });
      box.replaceChildren(
        el('strong', {}, `🚨 ${t('lostOnNow')}`),
        lostSince(d) ? el('p', { class: 'small' }, `📅 ${lostSince(d)}`) : null,
        txt(d.lostMessage) ? el('p', {}, txt(d.lostMessage)) : null,
        d.lostPlace ? el('p', { class: 'small' }, `📍 ${t('lostPlace')}: ${d.lostPlace}`) : null,
        fixPlace(),
        d.lostPublic ? el('p', { class: 'small' }, `✓ ${t('lostPublicNow')}`) : null,
        d.lostPublic && d.lostRegion ? el('p', { class: 'small' }, `✓ ${t('lostRegionNow', { region: regionName(d.lostRegion) })}`) : null,
        el('div', { class: 'lost-acts' }, shareButton({ url, title: t('posterTitle'), text: t('shareText', { name: d.name }) }), poster, off), msg);
    } else {
      const open = el('button', { type: 'button', class: 'danger' }, `🚨 ${t('lostOn')}`);
      open.addEventListener('click', () => {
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
          go.disabled = true;
          const v = text.value.trim();
          const pl = place.value.trim();
          const g = pick.value();
          const ld = /^\d{4}-\d{2}-\d{2}$/.test(date.value) ? date.value : todayStr();
          try {
            await updateDoc(ref, {
              lostDate: ld, lost: true, lostPublic: pub.checked, lostRegion: region.value || deleteField(), lostMessage: v || deleteField(), lostPlace: pl || deleteField(),
              lostLat: g ? g.lat : deleteField(), lostLng: g ? g.lng : deleteField(),
              reunited: false, foundAt: deleteField(), updatedAt: serverTimestamp(),
            });
            Object.assign(d, { lostDate: ld, lost: true, lostPublic: pub.checked, lostRegion: region.value, lostMessage: v, lostPlace: pl, lostLat: g?.lat, lostLng: g?.lng });
            draw();
          } catch (e) { console.error(e); showMessage(msg, `${t('saveFailed')} (${e?.code || e})`); go.disabled = false; }
        });
        box.replaceChildren(el('label', {}, t('lostDateL'), date), el('label', {}, t('lostWhere'), region), el('div', { class: 'geo-field' }, el('b', {}, `📍 ${t('geoH')}`), el('p', { class: 'small' }, t('geoWhy')), pick.box),
          el('label', {}, t('lostPlace'), place), el('label', {}, t('lostWhat'), text),
          el('label', { class: 'check' }, pub, t('lostPublicCheck')), go, msg);
      });
      box.className = 'lost-switch';
      box.replaceChildren(open, msg);
    }
  };
  draw();
  return box;
}

start();
