// 「돈 대신 밥을 보냅니다」기부 이야기（출석 카드의 선물 상자에서 연다）
import { el, t } from './app.js';
import { L } from './quizdb.js';

const S = [
  ['h', { ja: '🐾 お金ではなく、ごはんを送ります', ko: '🐾 우리는 돈 대신, 밥을 보냅니다', en: '🐾 We send meals, not money' }],
  ['p', { ja: '道で、保護施設で、きょうもおなかをすかせた子たちが待っています。Mung Cat は小さなサービスですが、その子たちにごはん1食でも届けたいと思いました。だから、出席ひとつ、クイズひとつが本物のフードになるしくみをつくりました。',
    ko: '길에서, 보호소에서 오늘도 배고픈 아이들이 기다리고 있어요. Mung Cat은 작은 서비스지만, 그 아이들에게 밥 한 끼라도 보태고 싶었어요. 그래서 출석 체크 하나, 퀴즈 하나가 진짜 사료가 되는 방법을 만들었어요.',
    en: 'On the streets and in shelters, hungry animals are waiting today. Mung Cat is small, but we wanted to add even one meal for them, so we made every check-in and every quiz turn into real food.' }],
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
  ['b', { ja: 'みなさんにお願いしたいのは、ひとつだけ', ko: '여러분이 할 일은 하나뿐이에요', en: "There's just one thing to do" }],
  ['p', { ja: '毎日立ち寄って、出席チェックを1回。みなさんの1日1回が集まると、どこかの保護施設の子の夕ごはんになります。', ko: '매일 들러서 출석 체크 한 번. 여러분의 하루 한 번이 모이면, 어느 보호소 아이의 저녁 한 끼가 돼요.', en: 'Drop by and check in once a day. Your once a day adds up to dinner for an animal in a shelter.' }],
  ['q', { ja: 'みなさんの出席ひとつひとつが、今夜だれかのごはん皿を満たします。🍚', ko: '여러분의 출석 하나하나가 오늘 밤 누군가의 밥그릇을 채웁니다. 🍚', en: 'Each check-in fills someone’s bowl tonight. 🍚' }],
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
