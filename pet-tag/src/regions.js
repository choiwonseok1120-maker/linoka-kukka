// 地域（日本の都道府県・韓国の市道）。迷子の場所と「住んでいる地域」をこのコードで合わせる
import { el, t, LANG_IDX } from './core.js';

const JP = [
  ['01', '北海道', '홋카이도', 'Hokkaido'], ['02', '青森県', '아오모리현', 'Aomori'], ['03', '岩手県', '이와테현', 'Iwate'],
  ['04', '宮城県', '미야기현', 'Miyagi'], ['05', '秋田県', '아키타현', 'Akita'], ['06', '山形県', '야마가타현', 'Yamagata'],
  ['07', '福島県', '후쿠시마현', 'Fukushima'], ['08', '茨城県', '이바라키현', 'Ibaraki'], ['09', '栃木県', '도치기현', 'Tochigi'],
  ['10', '群馬県', '군마현', 'Gunma'], ['11', '埼玉県', '사이타마현', 'Saitama'], ['12', '千葉県', '지바현', 'Chiba'],
  ['13', '東京都', '도쿄도', 'Tokyo'], ['14', '神奈川県', '가나가와현', 'Kanagawa'], ['15', '新潟県', '니가타현', 'Niigata'],
  ['16', '富山県', '도야마현', 'Toyama'], ['17', '石川県', '이시카와현', 'Ishikawa'], ['18', '福井県', '후쿠이현', 'Fukui'],
  ['19', '山梨県', '야마나시현', 'Yamanashi'], ['20', '長野県', '나가노현', 'Nagano'], ['21', '岐阜県', '기후현', 'Gifu'],
  ['22', '静岡県', '시즈오카현', 'Shizuoka'], ['23', '愛知県', '아이치현', 'Aichi'], ['24', '三重県', '미에현', 'Mie'],
  ['25', '滋賀県', '시가현', 'Shiga'], ['26', '京都府', '교토부', 'Kyoto'], ['27', '大阪府', '오사카부', 'Osaka'],
  ['28', '兵庫県', '효고현', 'Hyogo'], ['29', '奈良県', '나라현', 'Nara'], ['30', '和歌山県', '와카야마현', 'Wakayama'],
  ['31', '鳥取県', '돗토리현', 'Tottori'], ['32', '島根県', '시마네현', 'Shimane'], ['33', '岡山県', '오카야마현', 'Okayama'],
  ['34', '広島県', '히로시마현', 'Hiroshima'], ['35', '山口県', '야마구치현', 'Yamaguchi'], ['36', '徳島県', '도쿠시마현', 'Tokushima'],
  ['37', '香川県', '가가와현', 'Kagawa'], ['38', '愛媛県', '에히메현', 'Ehime'], ['39', '高知県', '고치현', 'Kochi'],
  ['40', '福岡県', '후쿠오카현', 'Fukuoka'], ['41', '佐賀県', '사가현', 'Saga'], ['42', '長崎県', '나가사키현', 'Nagasaki'],
  ['43', '熊本県', '구마모토현', 'Kumamoto'], ['44', '大分県', '오이타현', 'Oita'], ['45', '宮崎県', '미야자키현', 'Miyazaki'],
  ['46', '鹿児島県', '가고시마현', 'Kagoshima'], ['47', '沖縄県', '오키나와현', 'Okinawa'],
].map(([c, ...n]) => [`JP-${c}`, ...n]);

const KR = [
  ['11', 'ソウル特別市', '서울특별시', 'Seoul'], ['26', '釜山広域市', '부산광역시', 'Busan'], ['27', '大邱広域市', '대구광역시', 'Daegu'],
  ['28', '仁川広域市', '인천광역시', 'Incheon'], ['29', '光州広域市', '광주광역시', 'Gwangju'], ['30', '大田広域市', '대전광역시', 'Daejeon'],
  ['31', '蔚山広域市', '울산광역시', 'Ulsan'], ['50', '世宗特別自治市', '세종특별자치시', 'Sejong'], ['41', '京畿道', '경기도', 'Gyeonggi'],
  ['42', '江原道', '강원특별자치도', 'Gangwon'], ['43', '忠清北道', '충청북도', 'North Chungcheong'], ['44', '忠清南道', '충청남도', 'South Chungcheong'],
  ['45', '全羅北道', '전북특별자치도', 'North Jeolla'], ['46', '全羅南道', '전라남도', 'South Jeolla'], ['47', '慶尚北道', '경상북도', 'North Gyeongsang'],
  ['48', '慶尚南道', '경상남도', 'South Gyeongsang'], ['49', '済州特別自治道', '제주특별자치도', 'Jeju'],
].map(([c, ...n]) => [`KR-${c}`, ...n]);

const ALL = new Map([...JP, ...KR].map(([c, ...n]) => [c, n]));

export const regionName = (code) => (ALL.get(code) || [])[LANG_IDX] || '';

// <select>：国ごとにまとめる。value は地域コード（空 = 選ばない）
export function regionSelect(value = '', { emptyLabel } = {}) {
  const opt = ([c, ...n]) => el('option', { value: c }, n[LANG_IDX]);
  const s = el('select', { class: 'region' },
    el('option', { value: '' }, emptyLabel || t('regionNone')),
    el('optgroup', { label: t('countryJP') }, JP.map(opt)),
    el('optgroup', { label: t('countryKR') }, KR.map(opt)));
  s.value = value || '';
  return s;
}
