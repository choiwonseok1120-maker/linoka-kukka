// 운영팀이 정리한 도쿄 도그런（places/tokyo-dogruns.json 과 같은 id）
// 카드에 그림·넓이·요금·시간을 보여 주고, 이름은 고른 언어로 보여 준다. 그림은 직접 만든 일러스트（사진 저작권 문제 없음）
import { lang } from './i18n.js';

const L = (ja, ko, en) => ({ ja, ko, en });
const FREE = L('無料', '무료', 'Free');
const H24 = L('24時間', '24시간', 'Open 24h');
const REG = L('事前登録が必要', '사전 등록 필요', 'Registration needed');
const ZONES = L('大型・小型エリア', '대형·소형견 구역', 'Large & small dog areas');

export const DOGRUNS = {
  'dr-yoyogi': { img: 'yoyogi', name: L('代々木公園ドッグラン', '요요기 공원 도그런', 'Yoyogi Park Dog Run'), area: 3500, tags: [FREE, H24, ZONES],
    desc: L('都心でいちばん大きな無料ドッグラン。大型・中型・小型のエリアに分かれています。', '도심에서 가장 큰 무료 도그런이에요. 대형·중형·소형견 구역이 나뉘어 있어요.', 'The biggest free dog run in central Tokyo, with large, medium and small dog areas.') },
  'dr-kiba': { img: 'kiba', name: L('木場公園ドッグラン', '키바 공원 도그런', 'Kiba Park Dog Run'), area: 2040, tags: [FREE, H24, ZONES],
    desc: L('大型・小型のエリアあり。週末はにぎやかです。', '대형·소형견 구역이 있고, 주말엔 친구들이 많아요.', 'Large and small dog areas. Busy and fun on weekends.') },
  'dr-mizumoto': { img: 'mizumoto', name: L('水元公園ドッグラン', '미즈모토 공원 도그런', 'Mizumoto Park Dog Run'), area: 3500, tags: [FREE, H24],
    desc: L('水辺の大きな公園。ドッグランのあとのお散歩も気持ちいい。', '물가의 큰 공원이라 도그런 뒤 산책까지 즐기기 좋아요.', 'A big waterside park — great for a walk after the run.') },
  'dr-komazawa': { img: 'komazawa', name: L('駒沢オリンピック公園ドッグラン', '고마자와 올림픽 공원 도그런', 'Komazawa Olympic Park Dog Run'), area: 1200, tags: [FREE, H24, ZONES],
    desc: L('公園のジョギングコースも犬連れに人気です。', '공원 조깅 코스도 강아지와 함께 걷기 인기예요.', 'The park jogging path is popular with dog walkers too.') },
  'dr-shinozaki': { img: 'shinozaki', name: L('篠崎公園ドッグラン', '시노자키 공원 도그런', 'Shinozaki Park Dog Run'), area: 1608, tags: [FREE],
    desc: L('江戸川沿いの緑の多い公園です。', '에도가와 강변의 초록이 많은 공원이에요.', 'A green park along the Edogawa river.') },
  'dr-tatsumi': { img: 'tatsumi', name: L('辰巳の森海浜公園ドッグラン', '다쓰미노모리 해변공원 도그런', 'Tatsumi-no-mori Seaside Park Dog Run'), area: 1730, tags: [FREE],
    desc: L('湾岸エリアの開けたドッグラン。海風が気持ちいい。', '바닷가 쪽의 탁 트인 도그런이에요. 바닷바람이 시원해요.', 'An open dog run by the bay with a fresh sea breeze.') },
  'dr-sumida': { img: 'sumida', name: L('隅田公園 ペットコミュニティエリア', '스미다 공원 반려견 구역', 'Sumida Park Pet Community Area'), tags: [REG],
    desc: L('隅田川沿いの台東区のドッグラン。使う前に区への登録が必要です。', '스미다강 옆 다이토구 도그런이에요. 쓰기 전에 구청 등록이 필요해요.', 'Taito City dog run by the Sumida river. Register with the city before use.') },
  'dr-mejirodai': { img: 'mejirodai', name: L('目白台運動公園 わんわん広場', '메지로다이 운동공원 멍멍 광장', 'Mejirodai Park Wan-wan Plaza'), tags: [REG],
    desc: L('文京区の小さなドッグラン。使う前に区への登録が必要です。', '분쿄구의 아담한 도그런이에요. 쓰기 전에 구청 등록이 필요해요.', 'A cozy Bunkyo City dog run. Register with the city before use.') },
};

const pick = (o) => o[lang] || o.ja;
export function dogrun(id) {
  const d = DOGRUNS[id];
  if (!d) return null;
  return {
    img: `/img/dogrun/v1/${d.img}.webp`,
    name: pick(d.name), desc: pick(d.desc), jaName: d.name.ja,
    facts: [d.area ? `${d.area.toLocaleString()}㎡` : null, ...d.tags.map(pick)].filter(Boolean),
  };
}
