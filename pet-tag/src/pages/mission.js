// /mission：今日のミッション（出席・クイズ・迷子のシェア）とポイント
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db, el, $, requireLogin, accountBar, t, photoSrc, param } from '../app.js';
import { todaysQuiz, dayNo, ROUNDS } from '../quizdb.js';
import { playQuiz, scoreBoard, quizPoints, picture, shuffledIdx } from '../quizplay.js';
import { L } from '../quizdb.js';
import { shareLink } from '../share.js';
import { lostProfiles } from '../lostlist.js';
import { regionName } from '../regions.js';
import { carousel } from '../carousel.js';

const main = $('#main');
const day = (d = new Date()) => d.toLocaleDateString('sv'); // 2026-12-10
const today = day();
const yesterday = day(new Date(Date.now() - 864e5));
const LEVELS = [[0, '🌱'], [100, '🐾'], [300, '🏡'], [1000, '🦸']];

async function start() {
  const user = await requireLogin(main, { title: t('missionLogin') });
  accountBar(user);
  const ref = doc(db, 'missions', user.uid);
  const m = { points: 0, streak: 0, ...((await getDoc(ref).catch(() => null))?.data() || {}) };
  delete m.updatedAt;
  const region = (await getDoc(doc(db, 'members', user.uid)).catch(() => null))?.data()?.region || localStorage.getItem('region') || '';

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
    const run = track(n);
    const b = el('button', { type: 'button', class: 'primary', disabled: done ? '' : null }, done ? `✓ ${t('msDone')}` : t('msCheckBtn'));
    b.addEventListener('click', async () => {
      b.disabled = true;
      await run.hop(next);
      save({ lastCheck: today, streak: next }, 10).catch(fail(b));
    });
    return card('📅', t('msCheckT'), t('msCheckS', { n }), '+10P', done, el('div', {}, run.node, b));
  };

  // クイズ（1セット6問・1日5セットまで。毎日すべて新しい問題。セット数は画面に出さない）
  const roundsDone = () => (m.quizDay === today ? m.quizRound || 1 : 0);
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
          .then(() => save({ quizDay: today, quizRound: r + 1, quizScore: marks.filter(Boolean).length, quizMarks: marks.map((x) => (x ? 'O' : 'X')).join('') }, quizPoints(marks)))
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
          q.lv >= 3 ? el('span', { class: 'qz-hard' }, `🔥 ${t('qzHard')}`) : null,
          el('h3', { class: 'qz-q' }, L(q.q)))),
      q.a.length > 1 ? el('p', { class: 'qz-multi' }, t('qzPick', { n: q.a.length })) : null,
      opts);
  };
  const lastLine = (marks) => el('div', { class: 'qz-last' },
    el('span', {}, t('qzLast')), el('b', {}, marks.map((x) => (x ? '⭕' : '❌')).join('')),
    el('span', { class: 'small' }, `${marks.filter(Boolean).length}/${marks.length} · +${quizPoints(marks)}P`));
  const quiz = () => {
    const r = roundsDone();
    if (!questions.length) return card('🧠', t('msQuizT'), t('qzNone'), '', false, el('span'));
    const marks = [...(r ? m.quizMarks || '' : '')].map((c) => c === 'O');
    if (r >= ROUNDS) {
      const board = marks.length && marks.length === lastQs.length ? scoreBoard(lastQs, marks, { open: false }) : null;
      const again = el('button', { type: 'button' }, `🔁 ${t('qzAgain')}`);
      again.addEventListener('click', () => playQuiz(db, lastQs, { practice: true }));
      return card('🧠', t('msQuizT'), t('qzAllDone'), '', true, el('div', {}, board, again));
    }
    return card('🧠', r ? t('qzMore') : t('msQuizT'), r ? '' : t('qzHook'), t('qzPts'), false,
      el('div', {}, marks.length ? lastLine(marks) : null, teaser()));
  };

  // 迷子のシェア：探している子を写真つきで1枚ずつ（横にめくれる）。近い地域の子が先。
  // 1日1回だけポイント。迷子がいなければ 멍켓 を知らせる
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
      return card('📣', t('msShareT'), t('msShareNone'), '+20P', done, b);
    }
    const items = lost.slice(0, 10);
    const slide = (d) => {
      const p = d.data();
      const img = el('img', { alt: p.name, loading: 'lazy' });
      if (p.photos?.[0]) getDoc(doc(db, 'photos', p.photos[0])).then((x) => { img.src = photoSrc(x); }).catch(() => img.remove());
      const b = el('button', { type: 'button', class: 'primary' }, label);
      b.addEventListener('click', () => doShare({ url: `${location.origin}/t/${d.id}`, title: t('posterTitle'), text: t('shareText', { name: p.name }) }, b));
      return el('div', { class: 'sh-slide' },
        el('a', { class: 'sh-img', href: `/t/${d.id}` }, img, el('span', { class: 'sh-tag' }, `🚨 ${t('lostMode')}`)),
        el('p', {}, t('msShareLost', { name: p.name, region: regionName(p.lostRegion) || '' })),
        b);
    };
    const n = items.length;
    return card('📣', t('msShareT'), '', '+20P', done, carousel(n, (i) => slide(items[i])));
  };

  const fail = (b) => (e) => { console.error(e); b.disabled = false; alert(`${t('saveFailed')} (${e?.code || e})`); };

  const draw = async () => {
    const lv = LEVELS.filter(([p]) => m.points >= p).length - 1;
    const nextAt = LEVELS[lv + 1]?.[0];
    main.replaceChildren(
      el('h1', {}, `🧠 ${t('msH')}`),
      el('div', { class: 'ms-score' },
        el('div', { class: 'ms-lv' }, LEVELS[lv][1]),
        el('div', {},
          el('b', {}, t(`msLv${lv}`)),
          el('div', { class: 'ms-pt' }, `${m.points} P`),
          nextAt ? el('div', { class: 'ms-bar' }, el('i', { style: `width:${Math.min(100, (m.points - LEVELS[lv][0]) / (nextAt - LEVELS[lv][0]) * 100)}%` })) : null,
          nextAt ? el('span', { class: 'small' }, t('msNext', { n: nextAt - m.points })) : null)),
      quiz(), check(), await share(),
      el('p', { class: 'small' }, t('msNote')));
  };
  await draw();
  // マイページの問題カードから：選んだ答えでそのまま答え合わせ
  const pick = Number(param('pick'));
  const order = (param('order') || '').split('.').map(Number);
  if (param('pick') !== null) {
    history.replaceState(null, '', '/mission');
    const q = questions[0];
    if (q && roundsDone() < ROUNDS && order.length === q.o.length && order.every((j) => j >= 0 && j < q.o.length) && order.includes(pick)) play({ firstOrder: order, firstPick: pick });
  }
}

// 出席のコース（7マス）。n＝いまいるマス（0＝スタート）。hop(k) で跳ねて k マス目へ
function track(n) {
  const pos = (k) => (k <= 0 ? 0 : ((k - 1) % 7) + 1);
  const at = pos(n);
  const stops = Array.from({ length: 7 }, (_, i) => el('i', { class: i + 1 <= at ? 'on' : '' }, i === 6 ? '🦴' : '🐾'));
  // 스티커처럼 강아지만（동그라미 없이）. 제자리에서 통통 뛰고, 출석하면 다음 칸까지 껑충껑충, 누르면 신나서 점프
  const body = el('span', { class: 'tr-body' }, el('img', { src: '/img/run-sticker.webp', alt: '', draggable: 'false' }));
  const dog = el('span', { class: 'tr-dog sticker', role: 'img', 'aria-label': '🐶' }, el('span', { class: 'tr-shadow' }), body);
  const puff = (n = 3) => {
    for (let i = 0; i < n; i++) {
      const d = el('i', { class: 'tr-dust' });
      d.style.setProperty('--dx', `${-10 - Math.random() * 18}px`);
      d.style.animationDelay = `${i * 0.09}s`;
      dog.append(d);
      setTimeout(() => d.remove(), 900);
    }
  };
  dog.addEventListener('click', () => {
    if (dog.classList.contains('yay')) return;
    dog.classList.add('yay');
    const h = el('b', { class: 'tr-heart' }, '♥');
    dog.append(h);
    puff(2);
    setTimeout(() => { dog.classList.remove('yay'); h.remove(); }, 900);
  });
  const left = (k) => (pos(k) ? `calc(${((pos(k) - 0.5) / 7) * 100}% - 32px)` : '-10px');
  dog.style.left = left(n);
  const node = el('div', { class: 'tr' }, el('div', { class: 'tr-road' }, stops), dog);
  const hop = (k) => new Promise((ok) => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { ok(); return; }
    if (pos(k) < at) dog.style.left = left(0); // 7日を走りきったら、また最初から
    requestAnimationFrame(() => {
      dog.classList.add('go');
      dog.style.left = left(k);
      puff(4);
      setTimeout(() => { puff(3); }, 450);
      setTimeout(() => dog.classList.remove('go'), 1000);
      stops[pos(k) - 1]?.classList.add('on', 'pop');
      node.append(el('b', { class: 'tr-plus' }, '+10P'));
      if (pos(k) === 7) node.append(el('b', { class: 'tr-plus big' }, '🎉'));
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

start();
