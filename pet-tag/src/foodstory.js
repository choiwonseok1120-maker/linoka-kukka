// 「우리가 이 일을 하는 이유」+「돈 대신 밥을 보냅니다」기부 이야기（출석 카드의 선물 상자에서 연다）
import { el, t } from './app.js';
import { L } from './quizdb.js';

// 2026-12-22 원님：「왜 이 일을 하는지」를 맨 앞에（바쁜 일상·작은 실천·꾸준한 관심）. 예전 첫 문단과 맨 끝「할 일은 하나뿐」은 이 글과 겹쳐서 뺐다
const S = [
  ['h', { ja: '🐾 わたしたちがこれを続ける理由', ko: '🐾 우리가 이 일을 하는 이유', en: '🐾 Why we do this' }],
  ['p', { ja: '忙しい毎日のなかで、寄付やボランティアの時間をつくるのは簡単ではありません。気持ちはあっても時間がなくて、何から始めればいいかわからず、つい後回しになってしまいますよね。',
    ko: '바쁜 하루 속에서 기부나 봉사를 따로 챙기기는 쉽지 않아요. 마음은 있어도 시간이 없고, 어디서부터 해야 할지 몰라 자꾸 미루게 되죠.',
    en: "In a busy day, it's hard to make time for donating or volunteering. The heart is there, but time isn't, and not knowing where to start, we keep putting it off." }],
  ['p', { ja: 'だから Mung Cat は、いちばん小さな一歩を用意しました。1日1回、足あとをつけること。その小さな指先が集まると、おなかをすかせた子たちの空っぽのごはん皿が満たされます。',
    ko: '그래서 멍캣은 가장 작은 실천을 준비했어요. 하루에 한 번, 발자국을 찍는 것. 그 작은 손짓이 모이면 불쌍한 아이들의 빈 밥그릇이 채워져요.',
    en: 'So Mung Cat made the smallest step possible: leaving one paw print a day. When those small taps add up, empty bowls of animals in need get filled.' }],
  ['p', { ja: '一度の大きな寄付よりも、毎日つづく小さな関心のほうが、子たちには大きな力になります。一度助けるのは簡単でも、ずっとそばにいつづけるのはむずかしいから。そのむずかしいことを、これからは1日1回の出席でいっしょに。',
    ko: '한 번의 큰 기부보다, 매일 이어지는 작은 관심이 아이들에게는 더 큰 힘이 돼요. 한 번 돕는 건 쉽지만, 꾸준히 곁에 있어 주는 건 어렵거든요. 그 어려운 일을 이제 하루 한 번의 출석으로 함께해요.',
    en: "Small care that continues every day means more to them than one big gift. Helping once is easy; staying by their side is hard. Now we can do that hard part together, one check-in a day." }],
  ['p', { ja: 'みなさんの名前で、そしてみなさんの子の名前で。きょうつけた足あとひとつが、どこかで待っている子の1食になります。',
    ko: '여러분의 이름으로, 그리고 여러분 아이의 이름으로. 오늘 찍은 발자국 하나가 어딘가에서 기다리는 아이의 한 끼가 됩니다.',
    en: "In your name, and in your pet's name. One paw print today becomes a meal for an animal waiting somewhere." }],
  ['q', { ja: 'Mung Cat といっしょに、きょうも一歩。🐾', ko: '멍캣과 함께, 오늘도 한 걸음. 🐾', en: 'With Mung Cat, one more step today. 🐾' }],
  ['b', { ja: 'なぜお金で寄付しないの？', ko: '왜 돈으로 기부하지 않을까요?', en: 'Why not donate money?' }],
  ['p', { ja: 'お金の寄付はいちばん手軽です。でも、途中でどう使われたか確かめにくく、善意で集めたお金がすべて動物に届かないこともあります。だから私たちは約束しました。',
    ko: '돈으로 기부하는 게 가장 쉬운 방법이에요. 하지만 돈은 중간에 어디로 쓰였는지 확인하기 어렵고, 좋은 마음으로 모은 돈이 동물에게 다 가지 못하는 일도 있어요. 그래서 저희는 약속했어요.',
    en: "Money is the easiest to give, but it's hard to see where it goes, and kindly given money doesn't always reach the animals. So we made a promise." }],
  ['q', { ja: 'お金は渡しません。動物が本当に食べるもの・使うものだけを送ります。', ko: '돈은 전달하지 않습니다. 동물이 정말 먹고 쓰는 물건만 보냅니다.', en: 'We never hand over money. We send only what animals actually eat and use.' }],
  ['b', { ja: 'こうして届けます', ko: '이렇게 전달해요', en: 'How it works' }],
  ['ol', [
    { ja: '🐕 みなさんが出席し、クイズを解き、ポイントで寄付します。', ko: '🐕 여러분이 출석하고, 퀴즈를 풀고, 포인트로 기부해요.', en: '🐕 You check in, solve quizzes and donate points.' },
    { ja: '🎁 集まった食数ぶん、私たちがフードと必要な物を直接買います。', ko: '🎁 모인 끼니 수만큼 저희가 사료와 필요한 물품을 직접 사요.', en: '🎁 We buy food and supplies for every meal collected.' },
    { ja: '📦 保護施設に、物のまま直接送ります。', ko: '📦 보호소에 물건으로 바로 보내요.', en: '📦 We ship the goods straight to shelters.' },
    { ja: '📸 何をどこに送ったか、写真といっしょに公開します。', ko: '📸 무엇을 어디에 보냈는지 사진과 함께 공개해요.', en: '📸 We post what we sent and where, with photos.' },
  ]],
  ['b', { ja: 'だれの名前で届けるの？', ko: '누구 이름으로 전달되나요?', en: 'In whose name?' }],
  ['p', { ja: 'フードは、ログインしているみなさんの子の名前で届けます。保護施設に送るときの実際の寄付者名に、みなさんの子の名前が載ります。「いま寄付した子たちを見る」でも確かめられます。',
    ko: '사료는 로그인한 여러분 아이의 이름으로 전달돼요. 보호소에 보낼 때 실제 기부자 이름에 여러분 아이 이름이 올라가게 됩니다. "지금까지 기부한 아이들 보기"에서도 확인할 수 있어요.',
    en: "Meals are given in the name of your pet on your account. Your pet's name goes on the actual donor list when we ship to shelters. You can see it under \"See everyone who donated\"." }],
  ['b', { ja: '何を送るの？', ko: '무엇을 보내나요?', en: 'What do we send?' }],
  ['ul', [
    { ja: '保護施設が「必要」と教えてくれたフード', ko: '보호소에서 꼭 필요하다고 알려 준 사료', en: 'Food the shelter tells us it needs' },
    { ja: '病気の子のための療法食・おやつ', ko: '아픈 아이들을 위한 처방식, 간식', en: 'Prescription diets and treats for sick animals' },
    { ja: 'ペットシーツ・猫砂・毛布などの生活用品', ko: '배변 패드, 모래, 담요 같은 생활용품', en: 'Pee pads, litter, blankets and other essentials' },
  ]],
  ['p', { ja: '施設ごとに必要な物はちがうので、送る前に聞いて、本当に必要な物だけを送ります。', ko: '보호소마다 필요한 게 달라서, 보내기 전에 먼저 물어보고 정말 필요한 것만 보내요.', en: 'Every shelter needs different things, so we ask first and send only what they really need.' }],
];

export function foodStory() {
  const ok = el('button', { type: 'button', class: 'primary' }, t('close'));
  const body = S.map(([k, v]) => (k === 'h' ? el('h2', {}, L(v))
    : k === 'b' ? el('h3', {}, L(v))
      : k === 'q' ? el('blockquote', {}, L(v))
        : k === 'ol' || k === 'ul' ? el(k, {}, v.map((x) => el('li', {}, L(x))))
          : el('p', {}, L(v))));
  const wrap = el('div', { class: 'fan', role: 'dialog', 'aria-modal': 'true' },
    el('div', { class: 'fan-card fd-story' }, ...body, ok));
  ok.addEventListener('click', () => wrap.remove());
  wrap.addEventListener('click', (e) => { if (e.target === wrap) wrap.remove(); });
  document.body.append(wrap);
}
