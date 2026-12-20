// 일본에서 반려동물과 살 때 꼭 알아 둘 수칙（법・조례・매너）. 마이페이지에서 옆으로 넘겨 본다
// who：dog / cat / all. months：그 달이면 맨 앞에（계절 카드）
import { el, t, lang } from './core.js';
import { carousel } from './carousel.js';

const R = [
  { id: 'rabies', who: 'dog', icon: '💉', months: [3, 4, 5, 6], law: true,
    h: ['狂犬病の予防注射は毎年', '광견병 예방주사는 매년', 'Rabies shot every year'],
    b: ['生後91日以上の犬は、毎年1回（4〜6月）狂犬病の予防注射が法律で義務です。受けたら「注射済票」を首輪などに付けます。', '생후 91일 이상의 개는 매년 1번(4~6월) 광견병 예방주사를 맞아야 해요. 법으로 정해진 의무예요. 맞으면 받는 "주사 완료표"를 목걸이 등에 달아요.', 'Dogs over 91 days old must get a rabies shot once a year (April–June) by law, and wear the tag they get.'] },
  { id: 'register', who: 'dog', icon: '📝', law: true,
    h: ['犬は市区町村に登録', '개는 구청·시청에 등록', 'Register your dog'],
    b: ['犬を飼い始めたら30日以内（子犬は生後91日を過ぎてから）に市区町村へ登録します（一生に1回）。もらった「鑑札」は首輪に付けておきます。', '개를 키우기 시작하면 30일 안에(강아지는 생후 91일이 지난 뒤) 구청·시청에 등록해요. 평생 1번이에요. 받은 "감찰(등록표)"은 목걸이에 달아 둬요.', 'Within 30 days of getting a dog (after 91 days of age), register it with your city office — once in its life — and put the licence tag on its collar.'] },
  { id: 'chip', who: 'all', icon: '🔖', law: true,
    h: ['マイクロチップの情報変更', '마이크로칩 정보 바꾸기', 'Update the microchip'],
    b: ['2022年6月から、お店やブリーダーが売る犬・猫にはマイクロチップが入っています。迎えたら30日以内に、持ち主の情報を自分に変更する登録が必要です。', '2022년 6월부터 가게나 브리더가 파는 개·고양이에는 마이크로칩이 들어 있어요. 데려온 뒤 30일 안에 주인 정보를 내 이름으로 바꾸는 등록을 해야 해요.', 'Since June 2022, dogs and cats sold by shops and breeders are microchipped. Within 30 days, change the owner details to yours.'] },
  { id: 'move', who: 'all', icon: '📦', law: true,
    h: ['引っ越し・お別れのとき', '이사·이별할 때', 'Moving or saying goodbye'],
    b: ['引っ越したら新しい市区町村に届け出（犬の登録）、マイクロチップの住所も変更します。亡くなったときも届け出が必要です。', '이사하면 새 구청·시청에 신고하고(개 등록), 마이크로칩의 주소도 바꿔요. 아이가 세상을 떠났을 때도 신고해야 해요.', 'When you move, notify the new city (dog registration) and update the microchip address. A death must also be reported.'] },
  { id: 'leash', who: 'dog', icon: '🦮', law: true,
    h: ['外ではリード', '밖에서는 목줄', 'Leash outside'],
    b: ['多くの都道府県の条例で、犬の放し飼いは禁止です。ドッグランなど決められた場所以外ではリードを付け、短めに持ちます。', '많은 도도부현 조례로 개를 풀어 놓는 건 금지예요. 도그런처럼 정해진 곳 말고는 목줄을 하고, 짧게 잡아요.', 'Most prefectures ban letting dogs roam. Keep a short leash everywhere except designated places like dog runs.'] },
  { id: 'poop', who: 'dog', icon: '🧻', law: false,
    h: ['ふんは持ち帰り・おしっこは水で', '똥은 가져가고, 오줌은 물로', 'Bag the poop, rinse the pee'],
    b: ['ふんは必ず持ち帰ります（放置を条例で禁止している地域も多いです）。おしっこは、ペットボトルの水でさっと流すのが日本のマナーです。', '똥은 꼭 가져가요(놔두는 걸 조례로 금지한 지역도 많아요). 오줌은 페트병 물로 바로 흘려보내는 게 일본의 매너예요.', 'Always take the poop home (many areas ban leaving it). Rinsing pee with a bottle of water is standard manners in Japan.'] },
  { id: 'train', who: 'all', icon: '🚃', law: false,
    h: ['電車に乗るとき', '지하철·전철을 탈 때', 'Taking the train'],
    b: ['多くの鉄道は、ケースに体が全部入れば乗れます。例：JR東日本はケース3辺の合計120cm以内・ケース込み10kg以内で、手回り品料金290円。顔を出さず、混む時間は避けましょう。', '많은 철도는 이동장에 몸 전체가 들어가면 탈 수 있어요. 예: JR 동일본은 이동장 세 변 합 120cm 이내, 이동장 포함 10kg 이내이고 수하물 요금 290엔이에요. 얼굴을 내밀지 않게 하고, 붐비는 시간은 피해요.', 'Most railways allow pets fully inside a carrier. e.g. JR East: carrier up to 120 cm (sum of 3 sides), 10 kg with carrier, ¥290 fee. Keep heads in and avoid rush hour.'] },
  { id: 'heat', who: 'all', icon: '🌡️', months: [6, 7, 8, 9], law: false,
    h: ['夏の車内とアスファルト', '여름 차 안과 아스팔트', 'Summer: cars and asphalt'],
    b: ['夏の車内は数分で危険な暑さになります。短い時間でも置いていかないで。散歩は朝早くか夜に、地面を手で触って熱くないか確かめてから。', '여름 차 안은 몇 분 만에 위험할 만큼 더워져요. 잠깐이라도 두고 내리지 마세요. 산책은 이른 아침이나 밤에, 땅을 손으로 만져 보고 뜨겁지 않은지 확인한 뒤에 해요.', 'A summer car turns deadly within minutes — never leave pets inside. Walk early or late, and touch the ground first to check the heat.'] },
  { id: 'bite', who: 'dog', icon: '🩹', law: true,
    h: ['人をかんでしまったら', '사람을 물었다면', 'If your dog bites someone'],
    b: ['相手のけがの手当てと連絡先の交換をします。多くの自治体では24時間以内に保健所などへ届け出て、獣医師に狂犬病の検診をしてもらう決まりです。', '다친 분을 먼저 돌보고 연락처를 주고받아요. 많은 지자체에서는 24시간 안에 보건소 등에 신고하고, 수의사에게 광견병 검진을 받아야 해요.', 'Help the person and exchange contacts. Many cities require reporting within 24 hours and a rabies check by a vet.'] },
  { id: 'cat', who: 'cat', icon: '🏠', law: false,
    h: ['猫は室内飼いが基本', '고양이는 실내에서 키우기', 'Keep cats indoors'],
    b: ['環境省も室内飼いをすすめています。事故・病気・迷子を防げます。窓や玄関からの脱走に気をつけ、不妊・去勢手術も考えましょう。猫には登録や狂犬病注射の義務はありません。', '환경성(일본 정부)도 실내에서 키우기를 권해요. 사고·병·미아를 막을 수 있어요. 창문과 현관으로 나가지 않게 조심하고, 중성화 수술도 생각해 보세요. 고양이는 등록이나 광견병 주사 의무가 없어요.', 'Japan’s Ministry of the Environment recommends keeping cats indoors to prevent accidents, illness and loss. Watch doors and windows and consider spay/neuter. Cats need no registration or rabies shot.'] },
  { id: 'disaster', who: 'all', icon: '🎒', law: false,
    h: ['災害のときは「同行避難」', '재해 때는 "함께 대피"', 'Evacuate together'],
    b: ['災害時はペットと一緒に避難するのが基本です（避難所の中で一緒に過ごせるとは限りません）。フードと水を5日分以上、ケース、写真、迷子札を用意しておきましょう。', '재해 때는 반려동물과 함께 대피하는 게 기본이에요(대피소 안에서 같이 지낼 수 있는 건 아니에요). 사료와 물 5일분 이상, 이동장, 사진, 미아 이름표를 준비해 두세요.', 'In a disaster, evacuate with your pet (you may not stay together inside the shelter). Keep 5+ days of food and water, a carrier, photos and an ID tag ready.'] },
  { id: 'abandon', who: 'all', icon: '⚖️', law: true,
    h: ['捨てる・傷つけるのは犯罪', '버리거나 해치는 건 범죄', 'Abandonment is a crime'],
    b: ['動物愛護管理法で、ペットを捨てると1年以下の懲役または100万円以下の罰金、傷つけたり殺したりすると5年以下の懲役または500万円以下の罰金です。最後まで責任をもって飼いましょう。', '동물애호관리법에 따라 반려동물을 버리면 1년 이하의 징역 또는 100만 엔 이하의 벌금, 다치게 하거나 죽이면 5년 이하의 징역 또는 500만 엔 이하의 벌금이에요. 끝까지 책임지고 키워요.', 'Under Japan’s animal welfare law, abandoning a pet can mean up to 1 year in prison or ¥1M fine; harming or killing, up to 5 years or ¥5M. Care for them for life.'] },
];

const pick = (v) => v[['ja', 'ko', 'en'].indexOf(lang)] || v[0];

export function rulesBox() {
  const m = new Date().getMonth() + 1;
  // 지금 계절에 맞는 카드（4~6월 광견병, 여름 더위）를 맨 앞에
  const list = [...R].sort((a, b) => (b.months?.includes(m) || 0) - (a.months?.includes(m) || 0));
  const slide = (r) => el('div', { class: 'sh-slide rule' },
    el('div', { class: 'rl-top' },
      el('span', { class: 'rl-ic', 'aria-hidden': 'true' }, r.icon),
      el('span', { class: `rl-tag ${r.who}` }, t(`rule_${r.who}`)),
      r.law ? el('span', { class: 'rl-tag law' }, t('ruleLaw')) : null),
    el('b', { class: 'rl-h' }, pick(r.h)),
    el('p', {}, pick(r.b)));
  return el('section', { class: 'card rules' },
    el('h2', {}, `📘 ${t('rulesH')}`),
    el('p', { class: 'small' }, t('rulesSub')),
    carousel(list.length, (i) => slide(list[i]), { auto: 2000 }));
}
