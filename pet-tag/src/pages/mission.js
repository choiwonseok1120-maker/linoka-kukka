// /mission：예전 주소. 마이페이지와 같은 미션 묶음을 보여 준다（마이페이지 퀴즈 카드에서 온 ?pick 도 처리）
import { $, requireLogin, accountBar, t, el, param } from '../app.js';
import { ROUNDS, question, L } from '../quizdb.js';
import { picture, msIcon } from '../quizplay.js';
import { db } from '../app.js';
import { missionBox } from '../missions.js';

const main = $('#main');

// 공유받은 문제 하나：로그인 없이 바로 풀어 보고, 정답・해설 → 오늘의 퀴즈로
async function tryOne(id) {
  const q = await question(db, id).catch(() => null);
  if (!q || q.on === false || !q.o?.length) return false;
  const why = el('div', { class: 'qz-why', hidden: '' });
  const opts = el('div', { class: 'quiz-opts' }, q.o.map((o, j) => {
    const b = el('button', { type: 'button' }, `${'ABCDE'[j]}. ${L(o)}`);
    b.addEventListener('click', () => {
      const ok = q.a.includes(j);
      opts.querySelectorAll('button').forEach((x, k) => { x.disabled = true; if (q.a.includes(k)) x.classList.add('right'); });
      if (!ok) b.classList.add('wrong');
      why.hidden = false;
      why.replaceChildren(el('b', { class: 'qz-verdict' }, msIcon(ok ? 'ok' : 'ng'), ` ${t(ok ? 'qzTryOk' : 'qzTryNg')}`), el('p', {}, L(q.w)),
        el('a', { class: 'btn primary', href: '/mission' }, `🧠 ${t('qzTryMore')}`),
        el('a', { class: 'btn', href: '/' }, t('qzTryAbout')));
    });
    return b;
  }));
  main.replaceChildren(el('section', { class: 'card qz-try' },
    el('p', { class: 'qz-try-h' }, `🤔 ${t('qzTryH')}`),
    picture(db, q), el('h2', { class: 'qz-q' }, L(q.q)), opts, why));
  return true;
}

async function start() {
  const tryId = param('try');
  if (tryId && /^q\d{4,6}$/.test(tryId) && await tryOne(tryId)) return;
  const user = await requireLogin(main, { title: t('missionLogin') });
  accountBar(user);
  const ms = await missionBox(user);
  main.replaceChildren(el('h1', {}, `🧠 ${t('msH')}`), ms.box);
  const pick = Number(param('pick'));
  const order = (param('order') || '').split('.').map(Number);
  if (param('pick') !== null) {
    history.replaceState(null, '', '/mission');
    const q = ms.firstQuestion();
    if (q && ms.roundsDone() < ROUNDS && order.length === q.o.length && order.every((j) => j >= 0 && j < q.o.length) && order.includes(pick)) ms.play({ firstOrder: order, firstPick: pick });
  }
}

start();
