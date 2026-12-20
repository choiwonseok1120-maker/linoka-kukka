// 관리자 화면 「📈 방문 통계」 탭：구글 애널리틱스 숫자를 관리자 화면 안에서 보여 준다（무료）
// - 서버 없이 브라우저에서 바로 Google Analytics Data API 를 부른다（Spark 무료 요금제 그대로）
// - 관리자가 구글 계정으로 「통계 읽기」를 허락하면 1시간짜리 열쇠（액세스 토큰）를 받아 쓴다. 열쇠는 이 탭（sessionStorage）에만 둔다
// - 처음 한 번은 구글 클라우드에서 「Google Analytics Data API」「Google Analytics Admin API」 사용 설정이 필요하다
// - 보내는 쪽（analytics.js）에서 태그 번호를 /t/ 로 가렸으므로 여기에도 태그 번호는 나오지 않는다
import { GoogleAuthProvider, linkWithPopup, reauthenticateWithPopup, browserPopupRedirectResolver } from 'firebase/auth';
import { app, auth, el, LANG_IDX, lang } from './app.js';

const SCOPE = 'https://www.googleapis.com/auth/analytics.readonly';
const TOK = 'gaTok';
const PROP = 'gaProp';
const nf = (n) => Number(n || 0).toLocaleString();

// 이 파일에서만 쓰는 글：[日本語, 한국어, English]
const W = {
  h: ['📈 訪問統計（Google アナリティクス）', '📈 방문 통계 (구글 애널리틱스)', '📈 Visits (Google Analytics)'],
  help: ['最初の1回だけ、Google アカウントで「統計の閲覧」を許可してください。今日の数字は数時間遅れて出ます。', '처음 한 번만 구글 계정으로 «통계 보기»를 허락해 주세요. 오늘 숫자는 몇 시간 늦게 나와요.', 'Allow “view analytics” with your Google account once. Today’s numbers show up a few hours late.'],
  load: ['Google アカウントで統計を見る', '구글 계정으로 통계 보기', 'View stats with Google'],
  loading: ['読み込み中…', '불러오는 중…', 'Loading…'],
  reload: ['もう一度読み込む', '다시 불러오기', 'Reload'],
  d7: ['7日', '7일', '7 days'],
  d28: ['28日', '28일', '28 days'],
  now: ['いま見ている人', '지금 보는 사람', 'Right now'],
  nowSub: ['直近30分', '최근 30분', 'last 30 min'],
  users: ['訪問者', '방문자', 'Visitors'],
  views: ['ページ表示', '페이지 보기', 'Page views'],
  qr: ['QR 読み取り', 'QR 스캔', 'QR scans'],
  qrSub: ['迷子札の画面が開いた回数', '이름표 화면이 열린 횟수', 'tag page opens'],
  people: ['{n}人', '{n}명', '{n}'],
  times: ['{n}回', '{n}번', '{n}'],
  daily: ['日ごとの訪問者', '날짜별 방문자', 'Visitors by day'],
  pages: ['よく見られた画面', '많이 본 화면', 'Top screens'],
  sources: ['どこから来たか', '들어온 경로', 'Where they came from'],
  countries: ['国・地域', '나라·지역', 'Country'],
  devices: ['機器', '기기', 'Device'],
  none: ['まだ記録がありません', '아직 기록이 없어요', 'No data yet'],
  // 오류
  eApi: ['Google Cloud で「{api}」を有効にしてください（最初の1回だけ）。有効にしたら数分待って「もう一度読み込む」を押してください。', '구글 클라우드에서 «{api}» 를 «사용» 으로 켜 주세요 (처음 한 번만). 켜고 몇 분 뒤 «다시 불러오기» 를 눌러 주세요.', 'Turn on “{api}” in Google Cloud (once). Wait a few minutes, then tap Reload.'],
  eApiBtn: ['有効にする画面を開く', '켜는 화면 열기', 'Open the page to turn it on'],
  eNoProp: ['この Google アカウントでは Mung Cat の統計が見つかりません。Firebase に入っている Google アカウントで試してください。', '이 구글 계정으로는 Mung Cat 통계를 찾지 못했어요. Firebase에 들어가는 구글 계정으로 해 주세요.', 'No Mung Cat analytics found for this Google account. Use the account you use for Firebase.'],
  eDenied: ['この Google アカウントには統計を見る権限がありません。', '이 구글 계정은 통계를 볼 권한이 없어요.', 'This Google account can’t view the analytics.'],
  eCancel: ['許可がキャンセルされました。', '허락이 취소됐어요.', 'Permission was cancelled.'],
  eOther: ['読み込めませんでした', '불러오지 못했어요', 'Could not load'],
};
const w = (k, v = {}) => (W[k][LANG_IDX] ?? W[k][0]).replace(/\{(\w+)\}/g, (_, x) => (x in v ? v[x] : ''));

// 화면 주소 → 이름
const PAGES = {
  '/': ['ホーム', '홈', 'Home'], '/t/': ['迷子札（QR）', '이름표 (QR)', 'Tag page (QR)'],
  '/map': ['地図', '지도', 'Map'], '/places': ['お出かけ', '장소', 'Places'], '/lost': ['迷子情報', '미아 정보', 'Lost pets'],
  '/community': ['マンガ', '만화', 'Comics'], '/mission': ['クイズ', '퀴즈', 'Quiz'], '/mypage': ['マイページ', '마이페이지', 'My page'],
  '/register': ['登録', '등록', 'Register'], '/edit': ['編集', '수정', 'Edit'], '/install': ['アプリを入れる', '앱 설치', 'Install'],
};
const pageName = (p) => {
  const k = (p || '/').replace(/\.html$/, '').replace(/\/index$/, '/');
  return PAGES[k] ? `${PAGES[k][LANG_IDX] ?? PAGES[k][0]}  ${k}` : k;
};
const DEV = { mobile: ['スマホ', '휴대폰', 'Phone'], desktop: ['パソコン', '컴퓨터', 'Computer'], tablet: ['タブレット', '태블릿', 'Tablet'] };
const SRC = { '(direct)': ['直接・QR・アプリ', '직접 입력·QR·앱', 'Direct / QR / app'], '(not set)': ['不明', '알 수 없음', 'Unknown'] };
let regionNames;
try { regionNames = new Intl.DisplayNames([lang], { type: 'region' }); } catch { /* 古いブラウザ */ }
const countryName = (id) => { try { return (id && id !== '(not set)' && regionNames?.of(id)) || id; } catch { return id; } };

class ApiErr extends Error {
  constructor(status, body) {
    super(body?.error?.message || `HTTP ${status}`);
    this.status = status;
    this.body = body;
  }
}

// ---------- 열쇠（액세스 토큰） ----------
function savedToken() {
  try {
    const s = JSON.parse(sessionStorage.getItem(TOK) || 'null');
    return s && s.exp > Date.now() ? s.tok : '';
  } catch { return ''; }
}
async function askToken() {
  const user = auth.currentUser;
  const p = new GoogleAuthProvider();
  p.addScope(SCOPE);
  let tok = '';
  try {
    // 관리자 계정에 구글 로그인이 이미 붙어 있으면 다시 확인만, 없으면 붙인다（비밀번호 로그인은 그대로 남는다）
    const hasGoogle = user.providerData.some((d) => d.providerId === 'google.com');
    const r = hasGoogle
      ? await reauthenticateWithPopup(user, p, browserPopupRedirectResolver)
      : await linkWithPopup(user, p, browserPopupRedirectResolver);
    tok = GoogleAuthProvider.credentialFromResult(r)?.accessToken || '';
  } catch (e) {
    // 다른 계정에 이미 쓰인 구글 계정이어도 통계용 열쇠는 받을 수 있다
    tok = GoogleAuthProvider.credentialFromError(e)?.accessToken || '';
    if (!tok) throw e;
  }
  if (!tok) throw new Error('no token');
  try { sessionStorage.setItem(TOK, JSON.stringify({ tok, exp: Date.now() + 50 * 60e3 })); } catch { /* 無視 */ }
  return tok;
}

async function api(tok, url, body) {
  const r = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${tok}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiErr(r.status, j);
  return j;
}

// Mung Cat 의 애널리틱스 속성 번호 찾기（측정 ID 가 같은 웹 스트림）
async function findProperty(tok) {
  try { const s = localStorage.getItem(PROP); if (s) return s; } catch { /* 無視 */ }
  const mid = app.options.measurementId || '';
  const sum = await api(tok, 'https://analyticsadmin.googleapis.com/v1beta/accountSummaries?pageSize=200');
  const props = (sum.accountSummaries || []).flatMap((a) => (a.propertySummaries || []).map((p) => p.property));
  let found = '';
  for (const p of props) {
    const ds = await api(tok, `https://analyticsadmin.googleapis.com/v1beta/${p}/dataStreams?pageSize=50`).catch(() => ({}));
    if ((ds.dataStreams || []).some((d) => d.webStreamData?.measurementId === mid)) { found = p; break; }
  }
  if (!found && props.length === 1) found = props[0];
  if (!found) throw new ApiErr(404, { error: { status: 'NO_PROPERTY' } });
  try { localStorage.setItem(PROP, found); } catch { /* 無視 */ }
  return found;
}

// ---------- 숫자 받기 ----------
async function fetchAll(tok, days) {
  const prop = await findProperty(tok);
  const base = `https://analyticsdata.googleapis.com/v1beta/${prop}`;
  const range = [{ startDate: `${days - 1}daysAgo`, endDate: 'today' }];
  const run = (dims, metric, limit = 10, extra = {}) => api(tok, `${base}:runReport`, {
    dateRanges: range, dimensions: dims.map((name) => ({ name })), metrics: [{ name: metric }],
    limit, orderBys: [{ metric: { metricName: metric }, desc: true }], ...extra,
  });
  const rows = (r) => (r.rows || []).map((x) => [x.dimensionValues?.[0]?.value, Number(x.metricValues?.[0]?.value || 0)]);
  const [totals, daily, pages, sources, countries, devices, qr, live] = await Promise.all([
    api(tok, `${base}:runReport`, { dateRanges: range, metrics: [{ name: 'activeUsers' }, { name: 'screenPageViews' }] }),
    api(tok, `${base}:runReport`, { dateRanges: range, dimensions: [{ name: 'date' }], metrics: [{ name: 'activeUsers' }], orderBys: [{ dimension: { dimensionName: 'date' } }], limit: 40 }),
    run(['pagePath'], 'screenPageViews', 10),
    run(['sessionSource'], 'sessions', 8),
    run(['countryId'], 'activeUsers', 8),
    run(['deviceCategory'], 'activeUsers', 4),
    api(tok, `${base}:runReport`, {
      dateRanges: range, metrics: [{ name: 'screenPageViews' }],
      dimensionFilter: { filter: { fieldName: 'pagePath', stringFilter: { matchType: 'BEGINS_WITH', value: '/t/', caseSensitive: false } } },
    }),
    api(tok, `${base}:runRealtimeReport`, { metrics: [{ name: 'activeUsers' }] }).catch(() => ({})),
  ]);
  const tv = totals.rows?.[0]?.metricValues || [];
  return {
    users: Number(tv[0]?.value || 0), views: Number(tv[1]?.value || 0),
    qr: Number(qr.rows?.[0]?.metricValues?.[0]?.value || 0),
    live: Number(live.rows?.[0]?.metricValues?.[0]?.value || 0),
    daily: rows(daily), pages: rows(pages), sources: rows(sources), countries: rows(countries), devices: rows(devices),
  };
}

// ---------- 화면 ----------
function tile(icon, label, value, sub) {
  return el('div', { class: 'u-tile' },
    el('span', { class: 'u-ic', 'aria-hidden': 'true' }, icon),
    el('span', { class: 'u-lb' }, label),
    el('b', { class: 'u-v' }, value),
    sub ? el('span', { class: 'u-sub' }, sub) : null);
}
function list(title, items, name) {
  const max = Math.max(1, ...items.map(([, n]) => n));
  return el('section', { class: 'card usage ga-list' }, el('h2', {}, title),
    items.length ? el('ul', {}, items.map(([k, n]) => el('li', {},
      el('span', { class: 'ga-k' }, name(k)),
      el('b', { class: 'ga-n' }, nf(n)),
      el('i', { class: 'ga-bar', style: `width:${Math.max(2, (n / max) * 100)}%` }))))
      : el('p', { class: 'small' }, w('none')));
}
function dailyChart(items) {
  const max = Math.max(1, ...items.map(([, n]) => n));
  return el('section', { class: 'card usage' }, el('h2', {}, w('daily')),
    items.length ? el('div', { class: 'ga-days', role: 'img', 'aria-label': w('daily') }, items.map(([d, n]) => el('div', { class: 'ga-day', title: `${d.slice(4, 6)}/${d.slice(6)} ${nf(n)}` },
      el('span', { class: 'ga-dn' }, n ? nf(n) : ''),
      el('i', { style: `height:${Math.max(2, (n / max) * 100)}%` }),
      el('span', { class: 'ga-dd' }, `${Number(d.slice(6))}`))))
      : el('p', { class: 'small' }, w('none')));
}

function errorBox(e) {
  const msg = el('div', { class: 'msg error' });
  const detail = e?.body?.error;
  const why = (detail?.details || []).find((d) => d.reason || d.metadata) || {};
  if (detail?.status === 'NO_PROPERTY') { msg.append(w('eNoProp')); return msg; }
  if (why.reason === 'SERVICE_DISABLED' || /has not been used|is disabled/i.test(detail?.message || '')) {
    const svc = why.metadata?.service || '';
    const name = /admin/.test(svc) ? 'Google Analytics Admin API' : 'Google Analytics Data API';
    msg.append(el('p', {}, w('eApi', { api: name })));
    // 구글이 알려 준 «켜는 화면» 주소（구글 콘솔 주소일 때만）
    const url = why.metadata?.activationUrl || '';
    if (/^https:\/\/console\.(developers|cloud)\.google\.com\//.test(url)) {
      msg.append(el('a', { class: 'btn primary', href: url, target: '_blank', rel: 'noopener' }, w('eApiBtn')));
    }
    return msg;
  }
  if (e?.status === 403 || detail?.status === 'PERMISSION_DENIED') { msg.append(w('eDenied')); return msg; }
  if (/popup-closed|cancelled-popup|user-cancelled/.test(e?.code || '')) { msg.append(w('eCancel')); return msg; }
  msg.append(`${w('eOther')} (${e?.code || e?.status || e?.message || e})`);
  return msg;
}

export function gaStats() {
  let days = 7;
  const body = el('div', {});
  const head = el('section', { class: 'card' }, el('h2', {}, w('h')), el('p', { class: 'small' }, w('help')));
  const rangeBtns = [7, 28].map((d) => el('button', { type: 'button', class: 'btn ga-range', 'aria-pressed': String(d === days), onclick: () => { days = d; rangeBtns.forEach((b, i) => b.setAttribute('aria-pressed', String([7, 28][i] === d))); load(false); } }, w(d === 7 ? 'd7' : 'd28')));
  const loadBtn = el('button', { type: 'button', class: 'btn primary', onclick: () => load(true) }, w('load'));
  const reloadBtn = el('button', { type: 'button', class: 'btn', onclick: () => load(false) }, w('reload'));
  const bar = el('div', { class: 'ga-bar-row' }, ...rangeBtns, reloadBtn);
  head.append(loadBtn);

  async function load(ask) {
    let tok = savedToken();
    if (!tok && !ask) { loadBtn.hidden = false; return; }
    body.replaceChildren(el('p', { class: 'small' }, w('loading')));
    try {
      if (!tok) tok = await askToken();
      loadBtn.hidden = true;
      if (!bar.isConnected) head.append(bar);
      let s;
      try { s = await fetchAll(tok, days); } catch (e) {
        if (e.status === 401) { sessionStorage.removeItem(TOK); tok = await askToken(); s = await fetchAll(tok, days); } else throw e;
      }
      body.replaceChildren(
        el('section', { class: 'card usage' }, el('div', { class: 'u-tiles' },
          tile('🟢', w('now'), w('people', { n: nf(s.live) }), w('nowSub')),
          tile('👤', w('users'), w('people', { n: nf(s.users) }), w(days === 7 ? 'd7' : 'd28')),
          tile('📄', w('views'), w('times', { n: nf(s.views) }), w(days === 7 ? 'd7' : 'd28')),
          tile('🏷', w('qr'), w('times', { n: nf(s.qr) }), w('qrSub')))),
        dailyChart(s.daily),
        list(w('pages'), s.pages, pageName),
        list(w('sources'), s.sources, (k) => (SRC[k] ? SRC[k][LANG_IDX] ?? SRC[k][0] : k)),
        list(w('countries'), s.countries, countryName),
        list(w('devices'), s.devices, (k) => (DEV[k] ? DEV[k][LANG_IDX] ?? DEV[k][0] : k)),
      );
    } catch (e) {
      if (e?.status === 404 || e?.body?.error?.status === 'NOT_FOUND') { try { localStorage.removeItem(PROP); } catch { /* 無視 */ } }
      body.replaceChildren(errorBox(e));
      loadBtn.hidden = !!savedToken();
      if (savedToken() && !bar.isConnected) head.append(bar);
    }
  }
  load(false);
  return [head, body];
}
