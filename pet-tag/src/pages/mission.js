// /mission：今日のミッション（出席・クイズ・迷子のシェア）とポイント
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db, el, $, requireLogin, accountBar, t, LANG_IDX } from '../app.js';
import { QUIZ } from '../quiz.js';
import { shareLink } from '../share.js';
import { lostProfiles } from '../lostlist.js';
import { regionName } from '../regions.js';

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

  // 出席
  const check = () => {
    const done = m.lastCheck === today;
    const b = el('button', { type: 'button', class: 'primary', disabled: done ? '' : null }, done ? `✓ ${t('msDone')}` : t('msCheckBtn'));
    b.addEventListener('click', () => { b.disabled = true; save({ lastCheck: today, streak: m.lastCheck === yesterday ? m.streak + 1 : 1 }, 10).catch(fail(b)); });
    return card('📅', t('msCheckT'), t('msCheckS', { n: m.lastCheck === today || m.lastCheck === yesterday ? m.streak : 0 }), '+10P', done, b);
  };

  // クイズ（日替わり）
  const quiz = () => {
    const n = Math.floor(Date.now() / 864e5 - new Date().getTimezoneOffset() / 1440);
    const Q = QUIZ[n % QUIZ.length];
    const L = LANG_IDX;
    const done = m.quizDay === today;
    const result = el('p', { class: 'small quiz-why' });
    const order = [0, 1, 2].sort((a, b) => ((a * 7 + n) % 3) - ((b * 7 + n) % 3));
    const opts = el('div', { class: 'quiz-opts' }, order.map((i) => {
      const b = el('button', { type: 'button', disabled: done ? '' : null }, Q.a[i][L]);
      b.addEventListener('click', () => {
        for (const x of opts.children) x.disabled = true;
        b.classList.add(i === 0 ? 'right' : 'wrong');
        result.textContent = `${i === 0 ? `⭕ ${t('msRight')}` : `❌ ${t('msWrong', { a: Q.a[0][L] })}`} ${Q.why[L]}`;
        save({ quizDay: today }, i === 0 ? 10 : 3).catch(fail(b));
      });
      return b;
    }));
    if (done) result.textContent = `✓ ${t('msDone')} · ${Q.why[L]}`;
    return card('🧠', t('msQuizT'), Q.q[L], '+10P', done, el('div', {}, opts, result));
  };

  // 迷子のシェア（近くに迷子がいなければ、멍켓 を知らせる）
  const share = async () => {
    const done = m.shareDay === today;
    const lost = await lostProfiles(30).catch(() => []);
    const near = lost.find((d) => d.data().lostRegion === region) || lost[0];
    const target = near
      ? { url: `${location.origin}/t/${near.id}`, title: t('posterTitle'), text: t('shareText', { name: near.data().name }) }
      : { url: `${location.origin}/install`, title: 'Mung Cat', text: t('msShareApp') };
    const sub = near
      ? t('msShareLost', { name: near.data().name, region: regionName(near.data().lostRegion) || '' })
      : t('msShareNone');
    const b = el('button', { type: 'button', class: 'primary' }, done ? `📤 ${t('msShareAgain')}` : `📤 ${t('msShareBtn')}`);
    b.addEventListener('click', async () => {
      await shareLink(target);
      if (m.shareDay !== today) save({ shareDay: today }, 20).catch(fail(b));
    });
    return card('📣', t('msShareT'), sub, '+20P', done, b);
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
      check(), quiz(), await share(),
      el('p', { class: 'small' }, t('msNote')));
  };
  draw();
}

function card(icon, title, sub, pt, done, action) {
  return el('section', { class: `card ms-card${done ? ' done' : ''}` },
    el('div', { class: 'ms-head' }, el('span', { class: 'ms-icon' }, icon),
      el('div', {}, el('b', {}, title), el('span', { class: 'ms-pts' }, pt))),
    el('p', {}, sub), action);
}

start();
