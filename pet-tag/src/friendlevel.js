// 「친구」레벨 100단계：만난 날（로그인한 채 사이트를 연 날, 연속 아니어도 됨）로 오른다（2026-12-20 사용자 결정）
// 화면 글에서는 「만나다」로 말한다（접속・로그인이라는 말은 쓰지 않음：유대감）
// - 1~7레벨：들어온 날 하루마다 1레벨（첫날 = 1레벨）
// - 8~11레벨：이틀마다 1레벨
// - 12레벨부터：사흘마다 1레벨 → 50레벨 = 132일, 100레벨 = 282일
// 포인트（출석・공유・퀴즈・기부）는 그대로 쓰고, 레벨에는 쓰지 않는다
// 이름은 [日本語, 한국어, English]. 100레벨만 「친구」없이 그 말 그대로
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { LANG_IDX } from './core.js';

export const MAX_LEVEL = 100;
export const NAMES = [
  ["はじめて会ったなかま", "처음 만난 친구", "A friend I just met"],
  ["二回目に会ったなかま", "두 번째 만난 친구", "A friend I met again"],
  ["しっぽをふるなかま", "꼬리 흔드는 친구", "A tail-wagging friend"],
  ["おやつを分けたいなかま", "간식 나눠 주고 싶은 친구", "A friend I want to share treats with"],
  ["おさんぽなかま", "산책 친구", "A walk buddy"],
  ["会うとほえるなかま", "만나면 짖는 친구", "A friend who barks hello"],
  ["前足でふみふみしてくれるなかま", "앞발로 꾹꾹 눌러 주는 친구", "A friend who kneads with their paws"],
  ["あくびの多いなかま", "하품 많이 하는 친구", "A friend who yawns a lot"],
  ["おすわりが上手ななかま", "앉아 잘하는 친구", "A friend who sits nicely"],
  ["ようちえんのなかま", "유치원 친구", "A kindergarten friend"],
  ["お手をするなかま", "손 내미는 친구", "A friend who gives a paw"],
  ["いっしょにかけまわるなかま", "같이 뛰어노는 친구", "A friend to run around with"],
  ["おやつを見ると目の色が変わるなかま", "간식만 보면 눈깔 도는 친구", "A friend whose eyes light up at treats"],
  ["おならをするなかま", "방귀 뀌는 친구", "A friend who toots"],
  ["おしっこが多いなかま", "오줌 많이 싸는 친구", "A friend who pees a lot"],
  ["おさんぽのたびにうんちするなかま", "산책할 때마다 똥 싸는 친구", "A friend who poops on every walk"],
  ["うんちしてもふかないなかま", "똥 싸고 안 닦는 친구", "A friend who never wipes after pooping"],
  ["ママの言うことを聞かないなかま", "엄마 말 잘 안 듣는 친구", "A friend who doesn’t listen to Mom"],
  ["ママの言うことをよく聞くなかま", "엄마 말 잘 듣는 친구", "A friend who listens to Mom"],
  ["おなかを見せてくれるなかま", "배 보여 주는 친구", "A friend who shows their belly"],
  ["においでわたしを覚えているなかま", "냄새로 나를 알아보는 친구", "A friend who knows me by smell"],
  ["ごきげんだとゴロゴロ言うなかま", "기분 좋으면 그르릉 소리 내는 친구", "A friend who purrs when happy"],
  ["おひるねするなかま", "낮잠 자는 친구", "A napping friend"],
  ["いびきをかくなかま", "코 고는 친구", "A snoring friend"],
  ["ねごとを言うなかま", "잠꼬대하는 친구", "A friend who talks in their sleep"],
  ["ふとんをとるなかま", "이불 뺏는 친구", "A blanket-stealing friend"],
  ["足のにおいが好きななかま", "발냄새 좋아하는 친구", "A friend who loves smelly feet"],
  ["くつしたどろぼうのなかま", "양말 훔치는 친구", "A sock-stealing friend"],
  ["スリッパをかじるなかま", "슬리퍼 물어뜯는 친구", "A slipper-chewing friend"],
  ["ティッシュを全部出すなかま", "휴지 다 뽑는 친구", "A friend who pulls out all the tissues"],
  ["箱を見ると入るなかま", "박스만 보면 들어가는 친구", "A friend who climbs into every box"],
  ["窓の外をながめるなかま", "창밖 구경하는 친구", "A window-watching friend"],
  ["鳥を見るとこうふんするなかま", "새만 보면 흥분하는 친구", "A friend who gets excited by birds"],
  ["虫をつかまえるなかま", "벌레 잡는 친구", "A bug-catching friend"],
  ["しっぽを追いかけるなかま", "꼬리 쫓는 친구", "A tail-chasing friend"],
  ["自分のかげにびっくりするなかま", "자기 그림자에 놀라는 친구", "A friend scared of their own shadow"],
  ["そうじきがこわいなかま", "청소기 무서워하는 친구", "A friend afraid of the vacuum"],
  ["おふろがきらいななかま", "목욕 싫어하는 친구", "A friend who hates baths"],
  ["毛がたくさんぬけるなかま", "털 엄청 빠지는 친구", "A friend who sheds a lot"],
  ["毛がついても平気ななかま", "털 묻어도 괜찮은 친구", "A friend worth the fur on my clothes"],
  ["ガムをかくすなかま", "개껌 숨기는 친구", "A friend who hides chews"],
  ["おやつのふくろの音でかけてくるなかま", "간식 봉지 소리에 달려오는 친구", "A friend who runs at the sound of a treat bag"],
  ["ごはんのお皿をなめるなかま", "밥그릇 핥는 친구", "A friend who licks the bowl clean"],
  ["ごはんの好ききらいがあるなかま", "사료 편식하는 친구", "A picky eater friend"],
  ["こっそりテーブルにのるなかま", "몰래 식탁 올라가는 친구", "A friend who sneaks onto the table"],
  ["れいぞうこの前で待つなかま", "냉장고 앞에서 기다리는 친구", "A friend who waits by the fridge"],
  ["おやつポーチのにおいをかぐなかま", "간식 주머니 냄새 맡는 친구", "A friend who sniffs the treat pouch"],
  ["食べてすぐねるなかま", "먹고 바로 자는 친구", "A friend who sleeps right after eating"],
  ["ちょっぴりぽっちゃりなかま", "살짝 통통한 친구", "A slightly chubby friend"],
  ["ダイエット中のなかま", "다이어트 중인 친구", "A friend on a diet"],
  ["ボールを取ってくるなかま", "공 물어 오는 친구", "A ball-fetching friend"],
  ["ボールを返さないなかま", "공 안 돌려주는 친구", "A friend who won’t give the ball back"],
  ["おもちゃを全部こわすなかま", "장난감 다 망가뜨리는 친구", "A friend who breaks every toy"],
  ["ぬいぐるみをだいてねるなかま", "인형 끌어안고 자는 친구", "A friend who sleeps hugging a plush toy"],
  ["つなひき遊びのなかま", "줄다리기 놀이 친구", "A tug-of-war friend"],
  ["かくれんぼのなかま", "숨바꼭질 친구", "A hide-and-seek friend"],
  ["急に走りまわるなかま", "갑자기 막 뛰어다니는 친구", "A friend with sudden zoomies"],
  ["明け方に起こすなかま", "새벽에 깨우는 친구", "A friend who wakes me at dawn"],
  ["高いところにのぼるなかま", "높은 데 올라가는 친구", "A friend who climbs up high"],
  ["いっしょに泳ぎに行きたいなかま", "같이 수영 가고 싶은 친구", "A friend I want to go swimming with"],
  ["朝のおさんぽなかま", "아침 산책 친구", "A morning walk friend"],
  ["夕方のおさんぽなかま", "저녁 산책 친구", "An evening walk friend"],
  ["雨でも出かけたいなかま", "비 와도 나가자는 친구", "A friend who wants to go out even in the rain"],
  ["雪の上をころがるなかま", "눈밭 뒹구는 친구", "A friend who rolls in the snow"],
  ["水たまりでバシャバシャするなかま", "웅덩이 첨벙 친구", "A puddle-splashing friend"],
  ["リードを引っぱるなかま", "산책 줄 끄는 친구", "A leash-pulling friend"],
  ["家の前で帰りたがらないなかま", "집 앞에서 안 들어가려는 친구", "A friend who won’t go inside"],
  ["電柱ごとにあいさつするなかま", "전봇대마다 인사하는 친구", "A friend who greets every pole"],
  ["町のにおいを全部知っているなかま", "동네 냄새 다 아는 친구", "A friend who knows every smell in town"],
  ["公園の常連なかま", "공원 단골 친구", "A park regular friend"],
  ["インターホンにほえるなかま", "초인종에 짖는 친구", "A friend who barks at the doorbell"],
  ["配達の人を歓迎するなかま", "택배 아저씨 반기는 친구", "A friend who welcomes the delivery person"],
  ["玄関で待っているなかま", "현관에서 기다리는 친구", "A friend who waits at the door"],
  ["ドアを開けてとたのむなかま", "문 열어 달라는 친구", "A friend who asks to open the door"],
  ["トイレまでついてくるなかま", "화장실까지 따라오는 친구", "A friend who follows me to the bathroom"],
  ["キーボードの上にねるなかま", "키보드 위에 눕는 친구", "A friend who lies on the keyboard"],
  ["ひざをひとりじめするなかま", "무릎 차지하는 친구", "A lap-hogging friend"],
  ["ソファの半分をとるなかま", "소파 반 차지하는 친구", "A friend who takes half the sofa"],
  ["ベッドのまんなかでねるなかま", "침대 가운데 자는 친구", "A friend who sleeps in the middle of the bed"],
  ["ふとんの中のなかま", "이불 속 친구", "An under-the-blanket friend"],
  ["目で話すなかま", "눈빛으로 말하는 친구", "A friend who talks with their eyes"],
  ["首をかしげるなかま", "고개 갸웃하는 친구", "A head-tilting friend"],
  ["舌を出してねるなかま", "혀 내밀고 자는 친구", "A friend who sleeps with their tongue out"],
  ["えがおのなかま", "웃는 얼굴 친구", "A smiley friend"],
  ["チューが多いなかま", "뽀뽀 많이 하는 친구", "A friend with lots of kisses"],
  ["だっこしてとせがむなかま", "안아 달라는 친구", "A friend who asks to be held"],
  ["やきもちをやくなかま", "질투하는 친구", "A jealous friend"],
  ["すねると背中を向けるなかま", "삐지면 등 돌리는 친구", "A friend who turns their back when sulking"],
  ["すぐ機嫌がなおるなかま", "금방 풀리는 친구", "A friend who forgives quickly"],
  ["いつも変わらないなかま", "한결같은 친구", "A friend who never changes"],
  ["誕生日をお祝いしたいなかま", "생일 축하해 주고 싶은 친구", "A friend whose birthday I want to celebrate"],
  ["写真をとるとそっぽを向くなかま", "사진 찍으면 고개 돌리는 친구", "A friend who looks away from the camera"],
  ["どの写真にもうつっているなかま", "사진마다 나오는 친구", "A friend who is in every photo"],
  ["町の人気者のなかま", "동네 인기 친구", "The most popular friend in the neighborhood"],
  ["ねこにも好かれるなかま", "고양이도 좋아하는 친구", "A friend even cats like"],
  ["いぬにも好かれるなかま", "강아지도 좋아하는 친구", "A friend even dogs like"],
  ["最後までいっしょにさがすなかま", "끝까지 같이 찾는 친구", "A friend who keeps searching to the end"],
  ["また会わせてくれたなかま", "다시 만나게 해 준 친구", "A friend who brought us back together"],
  ["百回会ってもはじめてのようにしっぽをふるなかま", "백 번을 만나도 처음처럼 꼬리 흔드는 친구", "A friend who wags like it’s the first time, even the 100th time"],
  ["生まれ変わっても、きっとまた会おうね", "다시 태어나도 우리 꼭 만나요", "Even in another life, let’s meet again"],
];

// 그 레벨이 되는 데 필요한 들어온 날 수
export function daysFor(level) {
  if (level <= 7) return level;
  if (level <= 11) return 7 + 2 * (level - 7);
  return 15 + 3 * (level - 11);
}

export function levelOf(days) {
  let lv = 0;
  while (lv < MAX_LEVEL && daysFor(lv + 1) <= days) lv++;
  return Math.max(1, lv);
}

export const levelName = (lv) => (NAMES[Math.min(MAX_LEVEL, Math.max(1, lv)) - 1] || NAMES[0])[LANG_IDX] || NAMES[0][1];

// 레벨 그림（예전 4단계 그림을 구간별로）
export const levelIcon = (lv) => (lv >= 71 ? 'lv3' : lv >= 31 ? 'lv2' : lv >= 11 ? 'lv1' : 'lv0');

// 도쿄 날짜（서버 규칙과 같은 기준）
const tokyoDay = (ms) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);

// 오늘 처음 들어왔으면 들어온 날 +1. 들어온 날 수를 돌려준다
// 예전 회원：처음 한 번은 지금까지의 출석（10일 완주 × 10 + 지금 연속 출석）을 들어온 날로 옮겨 온다
export async function touchDay(db, uid) {
  const ref = doc(db, 'missions', uid);
  try {
    const snap = await getDoc(ref);
    const o = snap.data() || {};
    if (o.seenAt?.toMillis && tokyoDay(o.seenAt.toMillis()) === tokyoDay(Date.now())) return o.days || 1;
    const days = typeof o.days === 'number' ? o.days + 1 : Math.max(1, (o.laps || 0) * 10 + (o.streak || 0));
    await setDoc(ref, { days, seenAt: serverTimestamp(), updatedAt: serverTimestamp(), ...(snap.exists() ? {} : { points: 0, streak: 0 }) }, { merge: true });
    return days;
  } catch (e) {
    console.warn('touchDay', e?.code || e);
    return null;
  }
}
