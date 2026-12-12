// 미션（출석·퀴즈·미아 공유）와 포인트. 마이페이지 안에 그대로 보인다
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db, el, t, photoSrc } from './app.js';
import { todaysQuiz, dayNo, ROUNDS, L } from './quizdb.js';
import { playQuiz, scoreBoard, quizPoints, picture, shuffledIdx, msIcon, markRow } from './quizplay.js';
import { shareLink, toast } from './share.js';
import { lostProfiles } from './lostlist.js';
import { regionName } from './regions.js';
import { carousel } from './carousel.js';
import { dogToy, spritePlayer, PETS } from './trdog.js';
import { photoById } from './cache.js';
const QUIZ_V = 10;

const day = (d = new Date()) => d.toLocaleDateString('sv'); // 2026-12-10
const today = day();
const yesterday = day(new Date(Date.now() - 864e5));
const DAYS = 5; // 출석 코스 길이（5일마다 새 친구）
const LEVELS = [[0, 'lv0'], [100, 'lv1'], [300, 'lv2'], [1000, 'lv3']];

// 마이페이지（와 /mission）에 넣는 미션 묶음：점수·퀴즈·출석（강아지）·미아 공유. 스스로 다시 그린다
export async function missionBox(user, { member, afterScore, share: withShare = true, catFirst } = {}) {
  const box = el('div', { class: 'ms-box' });
  const ref = doc(db, 'missions', user.uid);
  const m = { points: 0, streak: 0, ...((await getDoc(ref).catch(() => null))?.data() || {}) };
  delete m.updatedAt;
  // 고양이만 키우는 집은 출석 친구가 고양이부터（푸들 → 고양이 → 시바 순서를 한 칸 밀기）
  const start = (await Promise.resolve(catFirst).catch(() => false)) ? 1 : 0;
  // 마이페이지가 이미 읽은 회원 정보가 있으면 다시 읽지 않는다
  const region = (await (member || getDoc(doc(db, 'members', user.uid)).catch(() => null).then((s) => s?.data())))?.region || localStorage.getItem('region') || '';

  const save = async (change, add) => {
    const next = { ...m, ...change, points: m.points + add, updatedAt: serverTimestamp() };
    await setDoc(ref, next);
    Object.assign(m, change, { points: next.points });
    draw();
  };

  // 出席：7日のコースを犬が1マスずつ走る。押すとぴょんと跳ねて次のマスへ
  const check = () => {
    const done = m.lastCheck === today;
    const n = m.lastCheck === today || m.lastCheck === yesterday ? m.streak : 0;
    const next = m.lastCheck === yesterday ? m.streak + 1 : 1;
    // 5일을 완주할 때마다 다음 친구（푸들 → 고양이 → 시바 → 다시 푸들）
    const laps = m.laps || 0;
    const run = track(n, PETS[(laps + start) % PETS.length]);
    const b = el('button', { type: 'button', class: 'primary', disabled: done ? '' : null }, done ? `✓ ${t('msDone')}` : t('msCheckBtn'));
    b.addEventListener('click', async () => {
      b.disabled = true;
      await run.hop(next);
      const lap = next % DAYS === 0;
      if (lap) toast(t('msNewPet', { pet: PETS[(laps + 1 + start) % PETS.length].icon }));
      save({ lastCheck: today, streak: next, ...(lap ? { laps: laps + 1 } : {}) }, 10).catch(fail(b));
    });
    const hint = el('p', { class: 'small tr-next' }, t('msPetHint', { k: n % DAYS === 0 && n ? DAYS : DAYS - (n % DAYS) }));
    return card(msIcon('checkin', 'big'), t('msCheckT'), t('msCheckS', { n }), '+10P', done, el('div', {}, run.node, hint, b));
  };

  // クイズ（1セット6問・1日5セットまで。毎日すべて新しい問題。セット数は画面に出さない）
  // 문제를 크게 고친 날은 QUIZ_V 를 올린다 → 그날 푼 기록이 초기화되어 고친 문제를 처음부터 다시 풀 수 있다
  const roundsDone = () => (m.quizDay === today && (m.quizV || 0) >= QUIZ_V ? m.quizRound || 1 : 0);
  let questions = await todaysQuiz(db, dayNo(), roundsDone() % ROUNDS).catch(() => []);
  let lastQs = roundsDone() ? await todaysQuiz(db, dayNo(), roundsDone() - 1).catch(() => []) : [];
  let ready = Promise.resolve();
  const play = (first = {}) => {
    const r = roundsDone();
    const qs = questions;
    playQuiz(db, qs, {
      ...first,
      onDone: (marks) => {
        lastQs = qs;
        // 次のセットを先に読みこんでから保存（画面の描き直しで新しいセットが出るように）
        ready = (r + 1 < ROUNDS ? todaysQuiz(db, dayNo(), r + 1).catch(() => []) : Promise.resolve([]))
          .then((n) => { if (n.length) questions = n; })
          .then(() => save({ quizDay: today, quizV: QUIZ_V, quizRound: r + 1, quizScore: marks.filter(Boolean).length, quizMarks: marks.map((x) => (x ? 'O' : 'X')).join('') }, quizPoints(marks)))
          .catch((e) => { console.error(e); alert(`${t('saveFailed')} (${e?.code || e})`); });
      },
      next: r + 1 < ROUNDS ? { label: t('qzMore'), go: () => ready.then(() => play()) } : null,
    });
  };
  // 1問目をカードにそのまま出す：押すとすぐ答え合わせ → 続きは全画面で
  const teaser = () => {
    const q = questions[0];
    const order = shuffledIdx(q.o.length);
    const opts = el('div', { class: 'quiz-opts' }, order.map((j) => {
      const b = el('button', { type: 'button' }, L(q.o[j]));
      b.addEventListener('click', () => play({ firstOrder: order, firstPick: j }));
      return b;
    }));
    return el('div', { class: 'qz-teaser' },
      el('div', { class: 'qz-t-head' }, picture(db, q),
        el('div', {}, el('span', { class: 'small' }, `1 / ${questions.length}`),
          q.lv >= 3 ? el('span', { class: 'qz-hard' }, msIcon('hard'), t('qzHard')) : null,
          el('h3', { class: 'qz-q' }, L(q.q)))),
      q.a.length > 1 ? el('p', { class: 'qz-multi' }, t('qzPick', { n: q.a.length })) : null,
      opts);
  };
  // 방금 결과：맞음・틀림 동그라미（간격을 두고）＋ 점수 ＋ 받은 포인트
  const lastLine = (marks) => el('div', { class: 'qz-last' },
    el('div', { class: 'ql-top' },
      el('span', { class: 'ql-label' }, t('qzLast')),
      el('span', { class: 'ql-score' }, el('b', {}, `${marks.filter(Boolean).length}`), ` / ${marks.length}`),
      el('span', { class: 'ql-pts' }, msIcon('coin'), `+${quizPoints(marks)}P`)),
    markRow(marks));
  const quiz = () => {
    const r = roundsDone();
    if (!questions.length) return card(msIcon('quiz', 'big'), t('msQuizT'), t('qzNone'), '', false, el('span'));
    const marks = [...(r ? m.quizMarks || '' : '')].map((c) => c === 'O');
    if (r >= ROUNDS) {
      const board = marks.length && marks.length === lastQs.length ? scoreBoard(lastQs, marks, { open: false }) : null;
      const again = el('button', { type: 'button' }, `🔁 ${t('qzAgain')}`);
      again.addEventListener('click', () => playQuiz(db, lastQs, { practice: true }));
      return card(msIcon('quiz', 'big'), t('msQuizT'), t('qzAllDone'), '', true, el('div', {}, board, again));
    }
    return card(msIcon('quiz', 'big'), r ? t('qzMore') : t('msQuizT'), r ? '' : t('qzHook'), t('qzPts'), false,
      el('div', {}, marks.length ? lastLine(marks) : null, teaser()));
  };

  // 迷子のシェア：探している子を写真つきで1枚ずつ（横にめくれる）。近い地域の子が先。
  // 1日1回だけポイント。迷子がいなければ Mung Cat を知らせる
  const share = async () => {
    const done = m.shareDay === today;
    const lost = (await lostProfiles(30).catch(() => []))
      .sort((a, b) => (b.data().lostRegion === region) - (a.data().lostRegion === region));
    const doShare = async (target, b) => {
      await shareLink(target);
      if (m.shareDay !== today) save({ shareDay: today }, 20).catch(fail(b));
    };
    const label = done ? `📤 ${t('msShareAgain')}` : `📤 ${t('msShareBtn')}`;
    if (!lost.length) {
      const b = el('button', { type: 'button', class: 'primary' }, label);
      b.addEventListener('click', () => doShare({ url: `${location.origin}/install`, title: 'Mung Cat', text: t('msShareApp') }, b));
      return card(el('img', { class: 'ms-ic big', src: '/img/ic/megaphone.webp?v=2', alt: '' }), t('msShareT'), t('msShareNone'), '+20P', done, b);
    }
    const items = lost.slice(0, 10);
    const slide = (d) => {
      const p = d.data();
      const img = el('img', { alt: p.name, loading: 'lazy' });
      if (p.photos?.[0]) photoById(db, p.photos[0]).then((u) => { img.src = u; }).catch(() => img.remove());
      const b = el('button', { type: 'button', class: 'primary' }, label);
      b.addEventListener('click', () => doShare({ url: `${location.origin}/t/${d.id}`, title: t('posterTitle'), text: t('shareText', { name: p.name }) }, b));
      return el('div', { class: 'sh-slide' },
        el('a', { class: 'sh-img', href: `/t/${d.id}` }, img, el('span', { class: 'sh-tag' }, `🚨 ${t('lostMode')}`)),
        el('p', {}, t('msShareLost', { name: p.name, region: regionName(p.lostRegion) || '' })),
        b);
    };
    const n = items.length;
    return card(el('img', { class: 'ms-ic big', src: '/img/ic/megaphone.webp?v=2', alt: '' }), t('msShareT'), '', '+20P', done, carousel(n, (i) => slide(items[i])));
  };

  const fail = (b) => (e) => { console.error(e); b.disabled = false; alert(`${t('saveFailed')} (${e?.code || e})`); };

  const draw = async () => {
    const lv = LEVELS.filter(([p]) => m.points >= p).length - 1;
    const nextAt = LEVELS[lv + 1]?.[0];
    box.replaceChildren(
      el('div', { class: 'ms-score' },
        el('div', { class: 'ms-lv' }, msIcon(LEVELS[lv][1], 'big')),
        el('div', {},
          el('b', {}, t(`msLv${lv}`)),
          el('div', { class: 'ms-pt' }, `${m.points} P`),
          nextAt ? el('div', { class: 'ms-bar' }, el('i', { style: `width:${Math.min(100, (m.points - LEVELS[lv][0]) / (nextAt - LEVELS[lv][0]) * 100)}%` })) : null,
          nextAt ? el('span', { class: 'small' }, t('msNext', { n: nextAt - m.points })) : null)),
      afterScore || null, // 마이페이지：레벨 바로 아래에 내 아이들
      quiz(), check(), withShare ? await share() : null,
      el('p', { class: 'small' }, t('msNote')));
  };
  await draw();
  // 마이페이지 '우리 동네' 칸에서 공유하면 여기서 포인트（하루 1번）
  const shared = () => (m.shareDay === today ? Promise.resolve() : save({ shareDay: today }, 20));
  return { box, play, firstQuestion: () => questions[0], roundsDone, shared, sharedToday: () => m.shareDay === today };
}

// 出席のコース（5マス）。n＝いまいるマス（0＝スタート）。hop(k) で跳ねて k マス目へ
function track(n, pet = PETS[0]) {
  const pos = (k) => (k <= 0 ? 0 : ((k - 1) % DAYS) + 1);
  const at = pos(n);
  // 마지막 칸은 솜사탕 물음표：누가 올까? 하는 기대감
  const stops = Array.from({ length: DAYS }, (_, i) => (i === DAYS - 1
    ? el('i', { class: `tr-mystery${i + 1 <= at ? ' on' : ''}` }, el('img', { src: '/img/ms/mystery.svg', alt: '?' }))
    : el('i', { class: i + 1 <= at ? 'on' : '' }, '🐾')));
  // 스티커처럼 강아지만（동그라미 없이）. 제자리에서 통통 뛰고, 출석하면 다음 칸까지 껑충껑충, 누르면 신나서 점프
  const art = el('span', { class: `tr-art pet-${pet.id}` });
  const body = el('span', { class: 'tr-body' }, art);
  const sprite = spritePlayer(art, pet.frames);
  const move = el('span', { class: 'tr-move' }, el('span', { class: 'tr-shadow' }), body);
  const dog = el('span', { class: 'tr-dog sticker', role: 'img', 'aria-label': pet.icon }, move);
  const puff = (n = 3) => {
    for (let i = 0; i < n; i++) {
      const d = el('i', { class: 'tr-dust' });
      d.style.setProperty('--dx', `${-10 - Math.random() * 18}px`);
      d.style.animationDelay = `${i * 0.09}s`;
      dog.append(d);
      setTimeout(() => d.remove(), 900);
    }
  };
  dogToy(dog, move, body, puff, sprite); // 누르는 방법마다 다른 반응
  const left = (k) => (pos(k) ? `calc(${((pos(k) - 0.5) / DAYS) * 100}% - 33px)` : '-10px');
  dog.style.left = left(n);
  const node = el('div', { class: 'tr' }, el('div', { class: 'tr-road' }, stops), dog);
  const hop = (k) => new Promise((ok) => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { ok(); return; }
    if (pos(k) < at) dog.style.left = left(0); // 5日を走りきったら、また最初から
    requestAnimationFrame(() => {
      dog.classList.add('go');
      sprite.set('run');
      dog.style.left = left(k);
      puff(4);
      setTimeout(() => { puff(3); }, 450);
      setTimeout(() => { dog.classList.remove('go'); sprite.set('sit'); }, 1000);
      stops[pos(k) - 1]?.classList.add('on', 'pop');
      node.append(el('b', { class: 'tr-plus' }, '+10P'));
      if (pos(k) === DAYS) node.append(el('b', { class: 'tr-plus big' }, '🎉'));
      setTimeout(ok, 1100);
    });
  });
  return { node, hop };
}

function card(icon, title, sub, pt, done, action) {
  return el('section', { class: `card ms-card${done ? ' done' : ''}` },
    el('div', { class: 'ms-head' }, el('span', { class: 'ms-icon' }, icon),
      el('div', {}, el('b', {}, title), pt ? el('span', { class: 'ms-pts' }, pt) : null)),
    sub ? el('p', {}, sub) : null, action);
}

