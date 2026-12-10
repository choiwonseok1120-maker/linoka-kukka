// /mission：今日のミッション（出席・クイズ・迷子のシェア）とポイント
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db, el, $, requireLogin, accountBar, t, photoSrc } from '../app.js';
import { todaysQuiz, dayNo, ROUNDS } from '../quizdb.js';
import { playQuiz, scoreBoard, quizPoints, picture, shuffledIdx } from '../quizplay.js';
import { L } from '../quizdb.js';
import { shareLink } from '../share.js';
import { lostProfiles } from '../lostlist.js';
import { regionName } from '../regions.js';

const main = $('#main');
const day = (d = new Date()) => d.toLocaleDateString('sv'); // 2026-12-10
const today = day();
const yesterday = day(new Date(Date.now() - 864e5));
const CARE = [['a', '🍚'], ['b', '💧'], ['c', '🚶'], ['d', '🎾'], ['e', '🪥'], ['f', '🌙']];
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

  // クイズ（1セット6問・1日5セットまで。毎日3問ずつ入れかわる。セット数は画面に出さない）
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
    const slides = lost.slice(0, 10).map((d) => {
      const p = d.data();
      const img = el('img', { alt: p.name, loading: 'lazy' });
      if (p.photos?.[0]) getDoc(doc(db, 'photos', p.photos[0])).then((x) => { img.src = photoSrc(x); }).catch(() => img.remove());
      const b = el('button', { type: 'button', class: 'primary' }, label);
      b.addEventListener('click', () => doShare({ url: `${location.origin}/t/${d.id}`, title: t('posterTitle'), text: t('shareText', { name: p.name }) }, b));
      return el('div', { class: 'sh-slide' },
        el('a', { class: 'sh-img', href: `/t/${d.id}` }, img, el('span', { class: 'sh-tag' }, `🚨 ${t('lostMode')}`)),
        el('p', {}, t('msShareLost', { name: p.name, region: regionName(p.lostRegion) || '' })),
        b);
    });
    const strip = el('div', { class: 'sh-strip' }, slides);
    const dots = slides.length > 1 ? el('div', { class: 'sh-dots' }, slides.map((_, i) => el('i', { class: i ? '' : 'on' }))) : null;
    strip.addEventListener('scroll', () => {
      const i = Math.round(strip.scrollLeft / strip.clientWidth);
      dots?.querySelectorAll('i').forEach((x, j) => x.classList.toggle('on', i === j));
    }, { passive: true });
    return card('📣', t('msShareT'), slides.length > 1 ? `👉 ${t('msShareSwipe', { n: slides.length })}` : '', '+20P', done, el('div', {}, strip, dots));
  };

  // 今日のお世話：ごはん・水・散歩・遊び・お手入れ・夜ごはん。1つ +2P。時間帯でいまやることを光らせる
  const care = () => {
    const done = m.careDay === today ? m.care || '' : '';
    const h = new Date().getHours();
    const now = h < 11 ? 'a' : h < 17 ? 'c' : 'f';
    const btns = CARE.map(([k, icon]) => {
      const on = done.includes(k);
      const b = el('button', { type: 'button', class: `care-b${on ? ' on' : ''}${!on && k === now ? ' now' : ''}`, 'aria-pressed': String(on) },
        el('span', { class: 'care-i' }, on ? '✅' : icon), el('span', {}, t(`care_${k}`)));
      if (!on) {
        b.addEventListener('click', async () => {
          b.disabled = true;
          b.classList.add('pop');
          save({ careDay: today, care: [...new Set(done + k)].sort().join('') }, 2).catch(fail(b));
        });
      }
      return b;
    });
    const n = done.length;
    return card('🧺', t('careT'), n === CARE.length ? `🎉 ${t('careAll')}` : t('careS', { n, all: CARE.length }), `+2P × ${CARE.length}`, n === CARE.length,
      el('div', { class: 'care-grid' }, btns));
  };

  const fail = (b) => (e) => { console.error(e); b.disabled = false; alert(`${t('saveFailed')} (${e?.code || e})`); };

  const draw = async () => {
    const lv = LEVELS.filter(([p]) => m.points >= p).length - 1;
    const nextAt = LEVELS[lv + 1]?.[0];
    main.replaceChildren(
      el('h1', {}, `⭐ ${t('msH')}`),
      el('div', { class: 'ms-score' },
        el('div', { class: 'ms-lv' }, LEVELS[lv][1]),
        el('div', {},
          el('b', {}, t(`msLv${lv}`)),
          el('div', { class: 'ms-pt' }, `${m.points} P`),
          nextAt ? el('div', { class: 'ms-bar' }, el('i', { style: `width:${Math.min(100, (m.points - LEVELS[lv][0]) / (nextAt - LEVELS[lv][0]) * 100)}%` })) : null,
          nextAt ? el('span', { class: 'small' }, t('msNext', { n: nextAt - m.points })) : null)),
      check(), care(), quiz(), await share(),
      el('p', { class: 'small' }, t('msNote')));
  };
  draw();
}

// 出席のコース（7マス）。n＝いまいるマス（0＝スタート）。hop(k) で跳ねて k マス目へ
function track(n) {
  const pos = (k) => (k <= 0 ? 0 : ((k - 1) % 7) + 1);
  const at = pos(n);
  const stops = Array.from({ length: 7 }, (_, i) => el('i', { class: i + 1 <= at ? 'on' : '' }, i === 6 ? '🦴' : '🐾'));
  const dog = el('span', { class: 'tr-dog img' }, el('img', { src: '/img/quiz/run.webp', alt: '' }));
  const left = (k) => (pos(k) ? `calc(${((pos(k) - 0.5) / 7) * 100}% - 19px)` : '-4px');
  dog.style.left = left(n);
  const node = el('div', { class: 'tr' }, el('div', { class: 'tr-road' }, stops), dog);
  const hop = (k) => new Promise((ok) => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { ok(); return; }
    if (pos(k) < at) dog.style.left = left(0); // 7日を走りきったら、また最初から
    requestAnimationFrame(() => {
      dog.classList.add('hop');
      dog.style.left = left(k);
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
