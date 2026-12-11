// /mission：예전 주소. 마이페이지와 같은 미션 묶음을 보여 준다（마이페이지 퀴즈 카드에서 온 ?pick 도 처리）
import { $, requireLogin, accountBar, t, el, param } from '../app.js';
import { ROUNDS } from '../quizdb.js';
import { missionBox } from '../missions.js';

const main = $('#main');

async function start() {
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
