// クイズを解く画面（全画面）と、採点表
import { el, t } from './core.js';
import { L, quizImage } from './quizdb.js';
import { shareLink } from './share.js';

// 입체 아이콘（img/ms/*.webp）
export const msIcon = (name, cls = '') => el('img', { class: `ms-ic ${cls}`.trim(), src: `/img/ms/${name}.webp`, alt: '', width: 24, height: 24 });
// 맞음・틀림 동그라미 줄（간격을 두고, 몇 번째 문제인지도 보이게）
export const markRow = (marks) => el('div', { class: 'mk-row' }, marks.map((m, i) => el('span', { class: `mk ${m ? 'ok' : 'ng'}`, title: `${i + 1}` }, msIcon(m ? 'ok' : 'ng'))));

const same = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

export function picture(db, q) {
  const emoji = () => (q.emoji ? el('span', { class: 'qz-emoji' }, q.emoji) : '');
  // 絵があるときは絵だけを出す（読みこむまでは空の枠。先に絵文字がちらっと出ないように）
  const box = el('div', { class: 'qz-pic' }, q.art || q.img ? '' : emoji());
  const show = (src) => {
    const im = el('img', { src, alt: '', decoding: 'async' });
    const put = () => box.replaceChildren(im);
    if (im.complete && im.naturalWidth) put();
    else { im.addEventListener('load', put); im.addEventListener('error', () => box.replaceChildren(emoji())); }
  };
  if (q.img) quizImage(db, q.img).then((src) => (src ? show(src) : q.art ? show(`/img/quiz/${q.art}.webp`) : box.replaceChildren(emoji())));
  else if (q.art) show(`/img/quiz/${q.art}.webp`);
  if (!q.emoji && !q.img && !q.art) box.hidden = true;
  return box;
}

// 次の問題の絵を先に読みこんでおく
export function preloadArt(questions) {
  for (const q of questions || []) if (q.art && !q.img) { const i = new Image(); i.src = `/img/quiz/${q.art}.webp`; }
}

// 1問ずつ出して、最後に採点表。onDone(marks) は最後まで答えたときに1回だけ呼ぶ
export function playQuiz(db, questions, { onDone, practice = false, next: nextRound, firstOrder, firstPick } = {}) {
  preloadArt(questions);
  const marks = [];
  const picked = [];
  const orders = []; // 문제마다 보기 순서（이전 문제로 돌아가도 같은 순서로）
  const close = el('button', { type: 'button', class: 'v-close', 'aria-label': t('close') }, '✕');
  const body = el('div', { class: 'qz-body' });
  // 화면 가운데의 작은 창（뒤는 흐리게）. 바깥을 누르거나 ✕ 로 닫는다
  const pop = el('div', { class: 'qz-pop', role: 'dialog', 'aria-modal': 'true' }, close, body);
  const dim = el('div', { class: 'qz-dim' }, pop);
  dim.addEventListener('click', (e) => { if (e.target === dim) close.click(); });
  close.addEventListener('click', () => { dim.remove(); document.body.classList.remove('no-scroll'); });
  document.body.classList.add('no-scroll');
  document.body.append(dim);

  const ask = (i) => {
    const q = questions[i];
    const multi = q.a.length > 1;
    const chosen = new Set();
    const why = el('div', { class: 'qz-why', hidden: '' });
    const next = el('button', { type: 'button', class: 'primary qz-next', hidden: '' }, i + 1 < questions.length ? t('qzNext') : t('qzResult'));
    const submit = el('button', { type: 'button', class: 'primary qz-next', hidden: '', disabled: '' }, t('qzSubmit', { n: q.a.length }));
    const opts = el('div', { class: 'quiz-opts' });
    // 답한 결과를 보여 준다（이미 푼 문제로 돌아왔을 때도 같은 화면. 다시 풀 수는 없다）
    const reveal = (ans) => {
      const ok = marks[i];
      const done = new Set(ans);
      for (const b of opts.children) {
        b.disabled = true;
        if (q.a.includes(+b.dataset.j)) b.classList.add('right');
        else if (done.has(+b.dataset.j)) b.classList.add('wrong');
      }
      why.replaceChildren(el('strong', { class: 'qz-verdict' }, msIcon(ok ? 'ok' : 'ng'), ok ? t('msRight') : t('qzWrong')), el('p', {}, L(q.w)));
      why.hidden = false; submit.hidden = true; next.hidden = false;
    };
    const judge = () => {
      const ans = [...chosen];
      marks[i] = same(ans, q.a); picked[i] = ans;
      reveal(ans);
      next.focus();
    };
    // 選択肢は毎回まぜる（正解がいつも同じ位置にならないように）
    const order = (orders[i] ??= i === 0 && firstOrder ? firstOrder : shuffledIdx(q.o.length));
    order.forEach((j) => {
      const o = q.o[j];
      const b = el('button', { type: 'button', 'data-j': j }, L(o));
      b.addEventListener('click', () => {
        if (!multi) { chosen.add(j); judge(); return; }
        if (chosen.has(j)) chosen.delete(j); else if (chosen.size < q.a.length) chosen.add(j);
        b.classList.toggle('picked', chosen.has(j));
        submit.disabled = chosen.size !== q.a.length;
      });
      opts.append(b);
    });
    const answered = picked[i] !== undefined;
    if (multi && !answered) submit.hidden = false;
    submit.addEventListener('click', judge);
    if (answered) reveal(picked[i]);
    const back = i > 0 ? el('button', { type: 'button', class: 'link qz-back' }, `← ${t('qzPrev')}`) : null;
    back?.addEventListener('click', () => ask(i - 1));
    next.addEventListener('click', () => (i + 1 < questions.length ? ask(i + 1) : finish()));
    body.replaceChildren(...[
      el('div', { class: 'qz-top' },
        el('div', { class: 'qz-dots' }, questions.map((_, k) => el('i', { class: k === i ? 'now' : picked[k] !== undefined ? (marks[k] ? 'ok' : 'ng') : '' }))),
        el('span', { class: 'small' }, `${i + 1} / ${questions.length}`)),
      picture(db, q),
      el('h2', { class: 'qz-q' }, L(q.q)),
      multi ? el('p', { class: 'qz-multi' }, t('qzPick', { n: q.a.length })) : null,
      opts, submit, why, askOneButton(q), next, back].filter(Boolean));
    pop.scrollTop = 0;
  };

  const finish = () => {
    if (!practice) onDone?.(marks);
    body.replaceChildren(scoreBoard(questions, marks, { picked, practice }));
    if (nextRound && !practice) {
      const more = el('button', { type: 'button', class: 'primary' }, `▶ ${nextRound.label}`);
      more.addEventListener('click', () => { close.click(); nextRound.go(); });
      body.append(more);
    }
    const done = el('button', { type: 'button', class: nextRound && !practice ? '' : 'primary' }, t('close'));
    done.addEventListener('click', () => close.click());
    body.append(done);
    pop.scrollTop = 0;
  };
  ask(0);
  // カードの1問目で押した答えをそのまま反映
  if (firstPick != null) body.querySelector(`.quiz-opts button[data-j="${firstPick}"]`)?.click();
}

export function shuffledIdx(n) {
  const order = Array.from({ length: n }, (_, j) => j);
  for (let k = n - 1; k > 0; k--) { const r = Math.floor(Math.random() * (k + 1)); [order[k], order[r]] = [order[r], order[k]]; }
  return order;
}

// 採点表：点数・○×の並び・1問ずつの答えと解説
// 친구에게 퀴즈 보내기（2026-12-18 사용자：결과보다 문제를 공유하고 싶어 한다）
// 글에 문제와 보기 A/B/C/D, 링크를 열면 로그인 없이 그 문제를 풀어 볼 수 있다（점수는 넣지 않는다）
export function shareQuestion(q) {
  return shareLink({
    url: `${location.origin}/mission?try=${q.id}`, title: 'Mung Cat',
    text: `🤔 ${t('qzTryH')}\nQ. ${L(q.q)}\n${q.o.map((o, j) => `${'ABCDE'[j]}. ${L(o)}`).join('\n')}\n\n${t('qzTryLink')}`,
  });
}
// 문제마다 붙는 「이 문제 친구에게 내기」（2026-12-20 사용자：받은 사람이 메시지 창에서 문제를 보고 궁금해지게）
export function askOneButton(q) {
  if (!q?.id) return null;
  const b = el('button', { type: 'button', class: 'qz-share-one' }, `📤 ${t('qzAskOne')}`);
  b.addEventListener('click', (e) => { e.stopPropagation(); shareQuestion(q); });
  return b;
}
// 한 세트 중 한 문제를 골라 내기：틀린 문제（없으면 어려운 문제）
export function quizShareButton(questions, marks) {
  const pool = questions.filter((q) => q.id && q.a.length === 1);
  const tease = pool.find((q) => !marks[questions.indexOf(q)]) || pool.find((q) => q.lv >= 3) || pool[0];
  const b = el('button', { type: 'button' }, `📤 ${t('qzAsk')}`);
  b.addEventListener('click', () => (tease ? shareQuestion(tease) : shareLink({ url: `${location.origin}/mission`, title: 'Mung Cat', text: t('qzTryH') })));
  return b;
}
export function scoreBoard(questions, marks, { picked = [], practice = false, open = true, share = true, head = true } = {}) {
  const score = marks.filter(Boolean).length;
  const face = msIcon(score === questions.length ? 'trophy' : score >= questions.length - 2 ? 'medal' : score >= 2 ? 'sparkle' : 'bone', 'big');
  const shareBtn = share ? quizShareButton(questions, marks) : null;
  return el('div', { class: 'qz-board' },
    head && el('div', { class: 'qz-score' },
      el('div', { class: 'qz-face' }, face),
      el('div', {}, el('b', {}, t('qzScore', { s: score, n: questions.length })),
        markRow(marks),
        practice ? el('span', { class: 'small' }, t('qzPractice')) : el('span', { class: 'small' }, t('qzPoints', { p: quizPoints(marks) })))),
    el('div', { class: 'qz-review' }, questions.map((q, i) => el('details', open && !marks[i] ? { open: '' } : {},
      el('summary', {}, msIcon(marks[i] ? 'ok' : 'ng', 'sum'), ` ${i + 1}. ${L(q.q)}`),
      el('p', {}, el('b', {}, `${t('qzAnswer')}: `), q.a.map((j) => L(q.o[j])).join(' / ')),
      picked[i] && !marks[i] ? el('p', { class: 'small' }, `${t('qzYours')}: ${picked[i].map((j) => L(q.o[j])).join(' / ')}`) : null,
      el('p', { class: 'small' }, L(q.w))))),
    shareBtn);
}

// ポイント：1問 2P、全問正解でボーナス 5P（最大 17P）
export const quizPoints = (marks) => marks.filter(Boolean).length * 2 + (marks.length && marks.every(Boolean) ? 5 : 0);
