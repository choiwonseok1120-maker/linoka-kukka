// 미션（출석·퀴즈·미아 공유）와 포인트. 마이페이지 안에 그대로 보인다
import { doc, getDoc, getDocs, setDoc, writeBatch, increment, serverTimestamp, collection, query, where, orderBy, limit } from 'firebase/firestore';
import { db, el, t, photoSrc } from './app.js';
import { todaysQuiz, dayNo, ROUNDS, L } from './quizdb.js';
import { playQuiz, scoreBoard, quizShareButton, quizPoints, picture, shuffledIdx, msIcon, askOneButton } from './quizplay.js';
import { shareLink, toast } from './share.js';
import { lostProfiles } from './lostlist.js';
import { regionName } from './regions.js';
import { carousel } from './carousel.js';
import { dogToy, spritePlayer, PETS } from './trdog.js';
import { photoById } from './cache.js';
import { touchDay, levelOf, levelName, levelIcon, daysFor, MAX_LEVEL } from './friendlevel.js';
import { foodStory } from './foodstory.js';
const QUIZ_V = 15;

const day = (d = new Date()) => d.toLocaleDateString('sv'); // 2026-12-10
// 퀴즈는 하루 3번 열린다：오전 8시・낮 12시・오후 4시（2026-12-18 사용자 지시. 새벽엔 새로 열지 않음）.
// 퀴즈의 '하루'는 오전 8시에 바뀐다（새벽 0~8시는 전날 문제 그대로）
const OPEN = [8, 12, 16];
const qNow = () => new Date(Date.now() - OPEN[0] * 36e5);
// e2e（127.0.0.1）에서만 시간을 무시하고 3세트 모두 열기
const openAll = () => location.hostname === '127.0.0.1' && localStorage.getItem('qzOpenAll') === '1';
const openRounds = () => {
  const h = new Date().getHours();
  return openAll() || h < OPEN[0] ? ROUNDS : OPEN.filter((x) => h >= x).length;
};
const DAYS = 10; // 출석 코스 길이：하루 출석 = 선물 상자 한 칸, 10칸（10일 연속）→ 보호소에 사료 열 끼
const MEET = 5; // 5일째에 길에서 친구를 만나 같이 걷는다
const MEAL_PTS = 100; // 포인트 100P → 사료 열 끼 기부（2026-12-18 사용자 지시）
const GIVE_MEALS = 10;
const LAP_MEALS = 10; // 10일 연속 출석 → 보호소에 사료 열 끼（2026-12-18 사용자 지시）
// 레벨은 포인트가 아니라 들어온 날로 정한다（friendlevel.js, 2026-12-20 사용자 결정：100단계 「친구」）

// 마이페이지（와 /mission）에 넣는 미션 묶음：점수·퀴즈·출석（강아지）·미아 공유. 스스로 다시 그린다
export async function missionBox(user, { member, afterScore, share: withShare = true, catFirst } = {}) {
  const box = el('div', { class: 'ms-box' });
  // 날짜는 마이페이지를 열 때마다 새로 계산한다（2026-12-14：앱을 켜 둔 채 다음 날이 되어도 어제 문제가 그대로 나왔다）
  const today = day();
  const yesterday = day(new Date(Date.now() - 864e5));
  const qDay = day(qNow());
  const qDayNo = dayNo(qNow());
  const ref = doc(db, 'missions', user.uid);
  // 오늘 처음 들어왔으면 들어온 날 +1（레벨용）. 그다음 기록을 읽는다
  await touchDay(db, user.uid);
  const m = { points: 0, streak: 0, ...((await getDoc(ref).catch(() => null))?.data() || {}) };
  delete m.updatedAt;
  // 고양이만 키우는 집은 출석 친구가 고양이부터（푸들 → 고양이 → 시바 순서를 한 칸 밀기）
  const start = (await Promise.resolve(catFirst).catch(() => false)) ? 1 : 0;
  // 마이페이지가 이미 읽은 회원 정보가 있으면 다시 읽지 않는다
  const region = (await (member || getDoc(doc(db, 'members', user.uid)).catch(() => null).then((s) => s?.data())))?.region || localStorage.getItem('region') || '';

  // meal：사료（열 끼）를 모두의 상자（stats/food）에 같이 담고, 기부자 명단（donors）에 우리 아이 이름과 끼니 수를 남긴다
  // quiz：{ n, ok } 푼 문제・맞힌 문제를 내 누적（qn/qok）과 모두의 분포（stats/quiz）에 같이 더한다
  const save = async (change, add, { meal = false, quiz = null } = {}) => {
    // 2026-12-18：휴대폰의 기록（m）이 서버보다 오래되면（다른 창・백그라운드에서 이미 저장됨 등）누적 숫자가 어긋나
    // permission-denied 가 계속 났다 → 저장 직전에 서버의 최신 기록을 다시 읽어 그 위에 더한다
    const fresh = (await getDoc(ref).catch(() => null))?.data();
    if (fresh) { delete fresh.updatedAt; for (const k of ['points', 'streak', 'laps', 'gave', 'qn', 'qok', 'qx', 'qw', 'qv', 'days', 'seenAt']) if (k in fresh) m[k] = fresh[k]; }
    const writes = [];
    if (quiz) {
      const p0 = m.qn || 0;
      const k0 = m.qok || 0;
      // 2026-12-17：레벨 점수（qx）. 맞히면 +1, 10점마다 1레벨. 하루에 틀린 문제가 5개 모일 때마다 10점（레벨 1）내려간다（0 아래로는 안 내려감）
      // qw＝오늘 틀린 수（퀴즈 날짜가 바뀌면 0부터）. firestore.rules 의 quizX 와 같게
      const x0 = xOf(m);
      const w0 = fresh && fresh.quizDay === change.quizDay ? fresh.qw || 0 : 0;
      const w1 = w0 + quiz.n - quiz.ok;
      const x1 = Math.max(0, x0 + quiz.ok - LV * (Math.floor(w1 / 5) - Math.floor(w0 / 5)));
      // qv＝2：새 레벨 표（g, 10점 한 칸）에 들어가 있음. 처음이면 새 칸에 +1 만
      const first = fresh?.qv !== 2;
      Object.assign(change, { qn: p0 + quiz.n, qok: k0 + quiz.ok, qx: x1, qw: w1, qv: 2 });
      const ob = qBucket(x0);
      const nb = qBucket(x1);
      const g = {};
      if (first || ob !== nb) g[nb] = increment(1);
      if (!first && ob !== nb) g[ob] = increment(-1);
      // 2026-12-18：칸이 그대로일 때 빈 맵（{}）을 merge 로 보내면 맵 전체가 지워지는 것으로 처리돼 permission-denied 가 났다 → 바뀔 때만 보낸다
      writes.push([doc(db, 'stats', 'quiz'), { ...(p0 ? {} : { users: increment(1) }), ...(first ? { u2: increment(1) } : {}), n: increment(quiz.n), ok: increment(quiz.ok), ...(Object.keys(g).length ? { g } : {}) }, { merge: true }]);
      qstat.u2 = (qstat.u2 || 0) + (first ? 1 : 0);
      qstat.g = { ...qstat.g };
      if (g[nb]) qstat.g[nb] = (qstat.g[nb] || 0) + 1;
      if (g[ob]) qstat.g[ob] = (qstat.g[ob] || 0) - 1;
    }
    // meal：보내는 끼니 수（10일 완주도 100P 기부도 언제나 10）
    if (meal) {
      writes.push([doc(db, 'stats', 'food'), { meals: increment(meal) }, { merge: true }]);
      writes.push([doc(collection(db, 'donors')), { pet: await petName(), at: serverTimestamp(), n: meal }]);
    }
    const next = { ...m, ...change, points: m.points + add, updatedAt: serverTimestamp() };
    if (writes.length) {
      const b = writeBatch(db);
      b.set(ref, next);
      for (const [r, d, o] of writes) (o ? b.set(r, d, o) : b.set(r, d));
      // 모두의 통계（stats）가 규칙에 걸려도 내 기록과 포인트는 저장한다（통계 한 번 빠지는 것보다 저장 실패가 더 나쁘다）
      await b.commit().catch((e) => { if (!quiz || meal || e?.code !== 'permission-denied') throw e; return setDoc(ref, next); });
      if (meal) food.meals = (food.meals || 0) + meal;
    } else await setDoc(ref, next);
    Object.assign(m, change, { points: next.points });
    draw();
  };
  // 기부자 명단에 쓰는 이름：내가 등록한 첫 아이의 이름（이메일은 쓰지 않는다）
  const petName = async () => {
    try {
      const own = await getDocs(query(collection(db, 'owners'), where('uid', '==', user.uid), limit(5)));
      for (const o of own.docs) {
        const name = (await getDoc(doc(db, 'profiles', o.id))).data()?.name;
        if (name) return String(name).slice(0, 20);
      }
    } catch (e) { console.error(e); }
    return '';
  };
  // 퀴즈 지식 레벨：레벨 점수 10점마다 1레벨. 모두의 분포에서 내 위치（상위 몇 %）
  const qstat = (await getDoc(doc(db, 'stats', 'quiz')).catch(() => null))?.data() || { u2: 0, g: {} };
  const rank = () => {
    if (!m.qn) return null;
    const mine = Number(qBucket(xOf(m)));
    const above = Object.entries(qstat.g || {}).reduce((a, [k, v]) => a + (Number(k) > mine ? v : 0), 0);
    const users = Math.max(qstat.u2 || 0, above + 1); // 나보다 위에 있는 사람 비율（같은 칸은 같이 위로）
    // 단계로만 보여 준다（5·10·20·30·40·50·60%）. 정답률로 정한 칸보다 좋게는 안 나오고, 아무리 틀려도 60% 보다 나쁘게는 안 나온다
    const p = Math.ceil((100 * above) / users);
    const acc = (m.qok || 0) / m.qn;
    const cap = acc >= 1 ? 5 : acc >= 0.9 ? 10 : acc >= 0.8 ? 20 : acc >= 0.7 ? 30 : acc >= 0.5 ? 40 : acc >= 0.1 ? 50 : 60;
    const tier = [5, 10, 20, 30, 40, 50, 60].find((x) => x >= p) || 60;
    return { lv: mine + 1, top: Math.max(cap, tier) };
  };
  const rankBadge = () => {
    const r = rank();
    return r ? el('span', { class: 'qz-rank' }, '📚 ', t('qzRank', { lv: r.lv, top: r.top })) : null;
  };
  const food = (await getDoc(doc(db, 'stats', 'food')).catch(() => null))?.data() || { meals: 0 };

  // 出席：10日のコース。1日1マス、5日目に友だちと合流、10日目で保護施設にフード10食
  const check = () => {
    const done = m.lastCheck === today;
    const n = m.lastCheck === today || m.lastCheck === yesterday ? m.streak : 0;
    const next = m.lastCheck === yesterday ? m.streak + 1 : 1;
    const laps = m.laps || 0;
    const pet = PETS[(laps + start) % PETS.length];
    const friend = PETS[(laps + start + 1) % PETS.length];
    const run = track(n, pet, friend);
    const at = n ? ((n - 1) % DAYS) + 1 : 0;
    // 2026-12-21：원님이 고른「섞은 안 1」. 파스텔 카드 안에 발자국 10개（오늘 찍을 자리는 콩콩）＋ 하트 ＋「N번째 발자국 찍기」.
    // 출석한 뒤엔 같은 카드가 차분해지고「✓ 오늘 완료」. 위쪽「연속 N일」은 이 카드의「N일째 함께 걷는 중」으로 옮겼다
    const filled = done ? at : at % DAYS; // 10칸을 다 채운 다음 날은 새 길
    const steps = el('div', { class: 'ck-paws' }, Array.from({ length: DAYS }, (_, i) => el('i', { class: i < filled ? 'on' : !done && i === filled ? 'now' : '' }, pawSvg())));
    const b = el('button', { type: 'button', class: `ck-mix${done ? ' done' : ''}`, disabled: done ? '' : null },
      el('span', { class: 'ck-top' }, el('b', {}, n ? t('ckWalk', { n }) : t('ckStart')), el('span', {}, t('ckNear'))),
      steps,
      el('span', { class: 'ck-row' }, el('span', { class: 'ck-heart', 'aria-hidden': 'true' }, done ? '✓' : '💗'),
        el('b', {}, done ? t('msDone') : t('ckStep', { k: filled + 1 })),
        done ? null : el('span', { class: 'ck-go' }, '+10P ›')));
    b.addEventListener('click', async () => {
      b.disabled = true;
      await run.hop(next);
      const lap = next % DAYS === 0;
      if (next % DAYS === MEET) toast(t('msFriendJoin', { pet: friend.icon }));
      try {
        await save({ lastCheck: today, streak: next, ...(lap ? { laps: laps + 1 } : {}) }, 10, { meal: lap ? LAP_MEALS : 0 });
        if (lap) fanfare(food.meals);
      } catch (e) { fail(b)(e); }
    });
    return card(msIcon('checkin', 'big'), t('msCheckT'), '', null, done,
      el('div', {}, run.node, b,
        el('p', { class: 'fd-line' }, t('msFoodLine1'), el('br'), t('msFoodLine2'), el('br'), el('br'), t('msFoodLine3')),
        foodBox(at)), el('span', { class: 'ms-pts ck-pts' }, '+10P'));
  };


  // 선물 상자：내가 모은 사료（10칸）＋ 모두가 모은 사료 끼니 수 ＋ 포인트로 기부
  const foodBox = (at) => {
    const img = el('img', { class: 'fd-img', src: `/img/food/heart${at >= 8 ? 3 : at >= 4 ? 2 : at >= 1 ? 1 : 0}.webp`, alt: '', width: 96, height: 96 });
    const give = el('button', { type: 'button', class: 'fd-give', disabled: m.points < MEAL_PTS ? '' : null }, `🎁 ${t('msGive', { p: MEAL_PTS })}`);
    give.addEventListener('click', async () => {
      if (!confirm(t('msGiveAsk', { p: MEAL_PTS }))) return;
      give.disabled = true;
      try { await save({ gave: (m.gave || 0) + 1 }, -MEAL_PTS, { meal: GIVE_MEALS }); toast(t('msGiveDone')); } catch (e) { fail(give)(e); }
    });
    // 윗줄엔 그림 + 제목 + 점만, 나머지는 카드 폭 전체로（좁은 오른쪽 칸에 몰려 그림 밑이 비던 문제）
    return el('div', { class: 'fd-box' },
      el('div', { class: 'fd-top' }, img,
        el('div', {},
          el('b', {}, t('msBoxT', { n: at, d: DAYS })),
          el('div', { class: 'fd-dots' }, Array.from({ length: DAYS }, (_, i) => el('i', { class: i < at ? 'on' : '' }))))),
      el('div', { class: 'fd-body' },
        (() => { const a = el('button', { type: 'button', class: 'fd-total' }, t('msMeals', { n: food.meals || 0 }), el('small', {}, ` ${t('dnSee')} ›`)); a.addEventListener('click', () => donorList(food.meals || 0)); return a; })(),
        (() => { const a = el('button', { type: 'button', class: 'fd-donors' }, `💝 ${t('dnBtn')}`); a.addEventListener('click', () => donorList(food.meals || 0)); return a; })(),
        give,
        m.points < MEAL_PTS ? el('div', { class: 'small' }, t('msGiveNeed', { n: MEAL_PTS - m.points })) : null,
        el('div', { class: 'small fd-note' }, t('msFoodNote')),
        (() => { const a = el('button', { type: 'button', class: 'fd-more' }, `💌 ${t('msStory')}`); a.addEventListener('click', foodStory); return a; })()));
  };

  // クイズ（1セット6問・1日3セットまで。毎日すべて新しい問題。セット数は画面に出さない）
  // 문제를 크게 고친 날은 QUIZ_V 를 올린다 → 그날 푼 기록이 초기화되어 고친 문제를 처음부터 다시 풀 수 있다
  const roundsDone = () => (m.quizDay === qDay && (m.quizV || 0) >= QUIZ_V ? m.quizRound || 1 : 0);
  let questions = await todaysQuiz(db, qDayNo, roundsDone() % ROUNDS).catch(() => []);
  let lastQs = roundsDone() ? await todaysQuiz(db, qDayNo, roundsDone() - 1).catch(() => []) : [];
  let ready = Promise.resolve();
  const play = (first = {}) => {
    const r = roundsDone();
    if (r >= openRounds()) return;
    const qs = questions;
    playQuiz(db, qs, {
      ...first,
      onDone: (marks) => {
        lastQs = qs;
        // 次のセットを先に読みこんでから保存（画面の描き直しで新しいセットが出るように）
        // 2026-12-15：저장이 늦으면 화면엔 푼 세트의 1번 문제가 남고 실제로는 다음 세트가 열려, 고른 답이 다른 문제에 매겨졌다.
        // → 다음 세트를 읽으면 서버 저장을 기다리지 않고 바로 '푼 것'으로 바꿔 다시 그린다
        const change = { quizDay: qDay, quizV: QUIZ_V, quizRound: r + 1, quizScore: marks.filter(Boolean).length, quizMarks: marks.map((x) => (x ? 'O' : 'X')).join('') };
        ready = (r + 1 < ROUNDS ? todaysQuiz(db, qDayNo, r + 1).catch(() => []) : Promise.resolve([]))
          .then((n) => { if (n.length) questions = n; Object.assign(m, change); draw(); })
          .then(() => save({ ...change }, quizPoints(marks), { quiz: { n: marks.length, ok: marks.filter(Boolean).length } }))
          .catch((e) => { console.error(e); alert(`${t('saveFailed')} (${e?.code || e})`); });
      },
      next: r + 1 < openRounds() ? { label: t('qzMore'), go: () => ready.then(() => play()) } : null,
    });
  };
  // 1問目をカードにそのまま出す：押すとすぐ答え合わせ → 続きは全画面で
  const teaser = () => {
    const q = questions[0];
    const order = shuffledIdx(q.o.length);
    const opts = el('div', { class: 'quiz-opts' }, order.map((j) => {
      const b = el('button', { type: 'button' }, L(q.o[j]));
      // 카드의 문제가 지금 풀 세트의 문제와 다르면（이미 푼 세트가 화면에 남은 경우）답을 매기지 않고 새로 그린다
      b.addEventListener('click', () => (questions[0] === q && roundsDone() < openRounds() ? play({ firstOrder: order, firstPick: j }) : draw()));
      return b;
    }));
    return el('div', { class: 'qz-teaser' },
      el('div', { class: 'qz-t-head' }, picture(db, q),
        el('div', {}, el('span', { class: 'small' }, `1 / ${questions.length}`),
          el('h3', { class: 'qz-q' }, L(q.q)))),
      q.a.length > 1 ? el('p', { class: 'qz-multi' }, t('qzPick', { n: q.a.length })) : null,
      opts, askOneButton(q));
  };
  // 방금 결과：맞음・틀림 동그라미（간격을 두고）＋ 점수 ＋ 받은 포인트
  const lastLine = (marks) => el('div', { class: 'qz-last' },
    el('div', { class: 'ql-top' },
      el('span', { class: 'ql-label' }, t('qzLast')),
      el('span', { class: 'ql-score' }, el('b', {}, `${marks.filter(Boolean).length}`), ` / ${marks.length}`),
      el('span', { class: 'ql-pts' }, msIcon('coin'), `+${quizPoints(marks)}P`)));
  const waitText = (r) => {
    const at = new Date(); at.setHours(OPEN[r], 0, 0, 0);
    const min = Math.max(1, Math.ceil((at - Date.now()) / 6e4));
    return min >= 60 ? t('qzNextInH', { n: Math.ceil(min / 60) }) : t('qzNextInM', { n: min });
  };
  const quiz = () => {
    const r = roundsDone();
    if (!questions.length) return card(msIcon('quiz', 'big'), t('msQuizT'), t('qzNone'), '', false, el('span'));
    const marks = [...(r ? m.quizMarks || '' : '')].map((c) => c === 'O');
    // 한 세트를 풀고 나면（다음 세트를 기다릴 때도, 오늘 3세트를 다 풀었을 때도）：
    // 방금 결과 ＋ 공유 버튼 ＋ 다시 풀기 ＋ 결과・문제 다시 보기（접어 둠）
    const after = () => {
      const has = marks.length && marks.length === lastQs.length;
      const again = el('button', { type: 'button' }, `🔁 ${t('qzAgainShort')}`);
      again.addEventListener('click', () => playQuiz(db, lastQs, { practice: true }));
      const fold = has ? el('details', { class: 'qz-fold' }, el('summary', {}, `📋 ${t('qzFold')}`), scoreBoard(lastQs, marks, { open: false, share: false, head: false })) : null;
      return [marks.length ? lastLine(marks) : null, has ? el('div', { class: 'qz-acts' }, quizShareButton(lastQs, marks), again) : null, fold];
    };
    if (r >= ROUNDS) {
      const rk = rank();
      return card(msIcon('quiz', 'big'), t('msQuizT'), t('qzAllDone'), '', true,
        el('div', {},
          rk ? el('p', { class: 'qz-now' }, '📚 ', t('qzRankNow', { lv: rk.lv, top: rk.top })) : null,
          m.qn && m.qok / m.qn < 0.5 ? el('p', { class: 'qz-cheer' }, `🌱 ${t('qzCheer')}`) : null,
          ...after()), rankBadge());
    }
    // 다음 세트가 아직 안 열렸으면：몇 시간（1시간 안이면 몇 분）뒤에 도착하는지
    if (r >= openRounds()) {
      return card(msIcon('quiz', 'big'), t('msQuizT'), el('span', { class: 'qz-wait' }, waitText(r)), '', true, el('div', {}, ...after()), rankBadge());
    }
    return card(msIcon('quiz', 'big'), t('msQuizT'), r ? '' : t('qzHook'), t('qzPts'), false,
      el('div', {}, ...after().slice(0, 2), teaser()), rankBadge());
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
    // 친구 레벨：발자국 동그라미 안에 레벨 숫자（「레벨 N」글줄은 따로 두지 않음, 2026-12-20 사용자）
    const days = Math.max(1, m.days || 1);
    const lv = levelOf(days);
    const next = lv < MAX_LEVEL ? daysFor(lv + 1) : 0;
    box.replaceChildren(
      el('div', { class: 'ms-score' },
        el('div', { class: 'ms-lv', title: `Lv.${lv}` }, msIcon(levelIcon(lv), 'big'), el('span', { class: 'ms-lv-n' }, String(lv))),
        el('div', {},
          el('b', { class: 'ms-name' }, levelName(lv)),
          el('div', { class: 'ms-pt' }, `${m.points} P`),
          next ? el('div', { class: 'ms-bar' }, el('i', { style: `width:${Math.min(100, (days - daysFor(lv)) / (next - daysFor(lv)) * 100)}%` })) : null,
          // 레벨은 「만나다」로 말한다（접속・로그인이라고 하지 않음, 2026-12-20 사용자：유대감）
          el('span', { class: 'small ms-meet' }, next ? (next - days === 1 ? t('msNextFriend1') : t('msNextFriend', { n: next - days })) : t('msFriendMax')))),
      afterScore || null, // 마이페이지：레벨 바로 아래에 내 아이들
      quiz(), check(), withShare ? await share() : null,
      el('p', { class: 'small' }, t('msNote')));
  };
  await draw();
  // 앱을 켜 둔 채 시간이 지나면：퀴즈 날이 바뀌면（아침 8시）새로 읽고, 다음 세트가 열리면（낮 12시・오후 4시）다시 그린다
  let seen = openRounds();
  const tick = () => {
    if (!box.isConnected) { clearInterval(timer); document.removeEventListener('visibilitychange', tick); return; }
    if (document.hidden || document.querySelector('.qz-pop')) return; // 퀴즈를 푸는 중에는 건드리지 않는다
    if (day(qNow()) !== qDay || day() !== today) { location.reload(); return; }
    if (openRounds() !== seen) { seen = openRounds(); draw(); return; }
    const w = box.querySelector('.qz-wait'); // 「○시간 뒤에 새로운 퀴즈가 도착해요」를 1분마다 새로
    if (w && roundsDone() < ROUNDS) w.textContent = waitText(roundsDone());
  };
  const timer = setInterval(tick, 60e3);
  document.addEventListener('visibilitychange', tick);
  // 마이페이지 '우리 동네' 칸에서 공유하면 여기서 포인트（하루 1번）
  const shared = () => (m.shareDay === today ? Promise.resolve() : save({ shareDay: today }, 20));
  return { box, play, firstQuestion: () => questions[0], roundsDone, shared, sharedToday: () => m.shareDay === today };
}

// 出席のコース（10マス）。n＝いまいるマス（0＝スタート）。hop(k) で跳ねて k マス目へ
// 道にはフードの粒。5マス目で友だちが待っていて、そこからいっしょに歩く。10マス目はプレゼント箱
// 출석 카드의 발자국 하나（색은 글자색을 따라감: 찍은 칸·오늘 칸·빈칸）. 2026-12-21 빠져 있어 마이페이지가 멈췄다
function pawSvg(size = 22) {
  const n = el('span', { class: 'ck-pw', 'aria-hidden': 'true' });
  n.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}"><g fill="currentColor"><ellipse cx="12" cy="16.5" rx="5" ry="4.2"/><circle cx="6" cy="10.5" r="2.3"/><circle cx="18" cy="10.5" r="2.3"/><circle cx="9.3" cy="6.3" r="2.2"/><circle cx="14.7" cy="6.3" r="2.2"/></g></svg>`;
  return n;
}

function track(n, pet = PETS[0], friend = PETS[1], ask = false) {
  const pos = (k) => (k <= 0 ? 0 : ((k - 1) % DAYS) + 1);
  const at = pos(n);
  const stops = Array.from({ length: DAYS }, (_, i) => {
    if (i === DAYS - 1) return el('i', { class: `tr-gift${i + 1 <= at ? ' on' : ''}` }, '🎁');
    if (i === MEET - 1) return el('i', { class: `tr-meet${i + 1 <= at ? ' on' : ''}` });
    return el('i', { class: `tr-kb${i + 1 <= at ? ' on' : ''}` });
  });
  const sticker = (p) => {
    const art = el('span', { class: `tr-art pet-${p.id}` });
    const body = el('span', { class: 'tr-body' }, art);
    const sprite = spritePlayer(art, p.frames);
    const move = el('span', { class: 'tr-move' }, el('span', { class: 'tr-shadow' }), body);
    const node = el('span', { class: 'tr-dog sticker', role: 'img', 'aria-label': p.icon }, move);
    return { node, move, body, sprite };
  };
  const me = sticker(pet);
  const dog = me.node;
  const pal = sticker(friend);
  pal.node.classList.add('tr-pal');
  const puff = (n = 3) => {
    for (let i = 0; i < n; i++) {
      const d = el('i', { class: 'tr-dust' });
      d.style.setProperty('--dx', `${-10 - Math.random() * 18}px`);
      d.style.animationDelay = `${i * 0.09}s`;
      dog.append(d);
      setTimeout(() => d.remove(), 900);
    }
  };
  dogToy(dog, me.move, me.body, puff, me.sprite); // 누르는 방법마다 다른 반응
  const left = (k) => (pos(k) ? `calc(${((pos(k) - 0.5) / DAYS) * 100}% - 33px)` : '-10px');
  // 친구：5칸째에서 기다리다가, 만나면 강아지 바로 뒤를 따라 걷는다
  const palAt = (k) => (pos(k) >= MEET ? `calc(${((pos(k) - 0.5) / DAYS) * 100}% - 60px)` : `calc(${((MEET - 0.5) / DAYS) * 100}% - 33px)`);
  dog.style.left = left(n);
  pal.node.style.left = palAt(n);
  pal.node.classList.toggle('wait', at < MEET);
  const node = el('div', { class: `tr tr10${ask ? ' ask' : ''}` }, el('div', { class: 'tr-road' }, stops), pal.node, dog);
  // 아직 출석 전이면 내 아이가 말풍선으로 기다린다
  const bubble = ask ? el('span', { class: `tr-ask${at > DAYS / 2 ? ' r' : ''}` }, t('msAsk')) : null;
  if (bubble) dog.append(bubble);
  const hop = (k) => new Promise((ok) => {
    bubble?.remove();
    const p = pos(k);
    const fin = () => {
      stops[p - 1]?.classList.add('on', 'pop');
      node.append(el('b', { class: 'tr-plus' }, '+10P'));
      if (p === DAYS) node.append(el('b', { class: 'tr-plus big' }, '🎉'));
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { fin(); ok(); return; }
    if (p < at) { dog.style.left = left(0); pal.node.style.left = palAt(0); pal.node.classList.add('wait'); } // 10日を走りきったら、また最初から
    requestAnimationFrame(() => {
      dog.classList.add('go');
      me.sprite.set('run');
      dog.style.left = left(k);
      if (p >= MEET) {
        setTimeout(() => { pal.node.classList.remove('wait'); pal.node.classList.add('go'); pal.sprite.set('run'); pal.node.style.left = palAt(k); }, p === MEET ? 900 : 150);
        setTimeout(() => { pal.node.classList.remove('go'); pal.sprite.set('sit'); }, p === MEET ? 1900 : 1150);
      }
      puff(4);
      setTimeout(() => { puff(3); }, 450);
      setTimeout(() => { dog.classList.remove('go'); me.sprite.set('sit'); }, 1000);
      fin();
      setTimeout(ok, p === MEET ? 1900 : 1100);
    });
  });
  return { node, hop };
}

// 10日完走：紙ふぶき → フードがいっぱいの箱 → みんなで集めたフードの数
function fanfare(meals) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const colors = ['#f2b233', '#e8607a', '#7cc47f', '#6aa9e9', '#c98bdb', '#ff9f43'];
  const bits = calm ? [] : Array.from({ length: 48 }, (_, i) => {
    const b = el('i', { class: 'fan-bit' });
    b.style.left = `${Math.random() * 100}%`;
    b.style.background = colors[i % colors.length];
    b.style.animationDelay = `${Math.random() * 0.8}s`;
    b.style.animationDuration = `${2.2 + Math.random() * 1.6}s`;
    b.style.setProperty('--r', `${Math.random() * 720 - 360}deg`);
    return b;
  });
  const ok = el('button', { type: 'button', class: 'primary' }, t('msFanOk'));
  const wrap = el('div', { class: 'fan', role: 'dialog', 'aria-modal': 'true' }, bits,
    el('div', { class: 'fan-card' },
      el('div', { class: 'fan-t' }, t('msFanT')),
      el('img', { class: 'fan-img', src: '/img/food/heart3.webp', alt: '', width: 180, height: 180 }),
      el('p', { class: 'fan-s' }, t('msFanS')),
      el('div', { class: 'fan-total' }, t('msMeals', { n: meals })),
      ok));
  ok.addEventListener('click', () => wrap.remove());
  document.body.append(wrap);
}

function card(icon, title, sub, pt, done, action, badge = null) {
  return el('section', { class: `card ms-card${done ? ' done' : ''}` },
    el('div', { class: 'ms-head' }, el('span', { class: 'ms-icon' }, icon),
      // 제목 한 줄, 그 아래 포인트・레벨 딱지（딱지는 줄바꿈 없이 통째로）
      // 아이콘・제목・레벨 딱지를 한 줄에, 포인트 딱지는 그 아래
      el('div', { class: 'ms-ttl' }, el('div', { class: 'ms-ttl-row' }, el('b', {}, title), badge), pt ? el('div', { class: 'ms-meta' }, el('span', { class: 'ms-pts' }, pt)) : null)),
    sub ? el('p', {}, sub) : null, action);
}


// 레벨 점수：qx 가 없던 예전 기록은 맞힌 수（qok）그대로
const xOf = (m) => m.qx ?? m.qok ?? 0;
// 레벨 점수 10점마다 한 칸（100칸까지）. firestore.rules 의 qBucket 과 같게
const LV = 10;
const qBucket = (x) => String(x >= 1000 ? 100 : Math.floor(x / LV));

// 기부자 명단：사료를 보낸 아이들의 이름（최근 순）
async function donorList(meals) {
  const ok = el('button', { type: 'button', class: 'primary' }, t('close'));
  const list = el('ol', { class: 'dn-list' }, el('li', { class: 'loading' }, t('loading')));
  const wrap = el('div', { class: 'fan', role: 'dialog', 'aria-modal': 'true' },
    el('div', { class: 'fan-card fd-story dn-card' },
      el('h2', {}, `🎁 ${t('dnTitle')}`),
      el('p', { class: 'dn-sum' }, t('msMeals', { n: meals })),
      el('p', { class: 'dn-note' }, `💝 ${t('dnNote')}`),
      list, ok));
  ok.addEventListener('click', () => wrap.remove());
  wrap.addEventListener('click', (e) => { if (e.target === wrap) wrap.remove(); });
  document.body.append(wrap);
  const snap = await getDocs(query(collection(db, 'donors'), orderBy('at', 'desc'), limit(100))).catch((e) => { console.error(e); return null; });
  const rows = snap?.docs.map((d) => d.data()) || [];
  list.replaceChildren(...(rows.length ? rows.map((d) => el('li', {},
    el('b', {}, `${d.dev ? '🛠' : '🐾'} ${d.dev ? t('dnDev') : d.pet || t('dnAnon')}`),
    el('span', { class: 'small' }, ` ${t('dnMeals', { n: d.n || 10 })}${d.at?.toDate ? ` · ${d.at.toDate().toLocaleDateString()}` : ''}`)))
    : [el('li', { class: 'dn-empty' }, t('dnEmpty'))]));
}
