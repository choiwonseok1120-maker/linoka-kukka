// 画面の通しテスト（エミュレーター + ブラウザ）
// npm run test:e2e
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { chromium, devices } from 'playwright';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDocs, collection } from 'firebase/firestore';
import { initializeApp as adminApp } from 'firebase-admin/app';
import { getFirestore as adminDb, FieldValue } from 'firebase-admin/firestore';
// 퀴즈는 연습용 문제（test/quiz）로 시험한다. 실제 문제（quiz/）는 비어 있어도 된다
process.env.QUIZ_DIR ??= new URL('./quiz', import.meta.url).pathname;
const { seedQuiz, allQuestions } = await import('../scripts/quiz-seed.mjs');



// 地域は自前の小さな選択画面（上に ✕）で選ぶ
async function chooseRegion(page, btn, code) {
  await page.locator(btn).click();
  const dlg = page.locator('dialog.region-sheet');
  await dlg.locator('.rs-close').waitFor();
  await dlg.locator(`.rs-row[data-code="${code}"]`).click();
  await dlg.waitFor({ state: 'detached' });
}

const BASE = 'http://127.0.0.1:5000';
const SHOTS = process.env.SHOTS || '';
const TAG = 'TESTTAG2';
const CODE = 'ABCDE23456';
const photo = process.argv[2] || process.env.PHOTO;

const env = await initializeTestEnvironment({
  projectId: 'demo-pettag',
  firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
});
await env.clearFirestore();
await env.withSecurityRulesDisabled(async (ctx) => {
  await setDoc(doc(ctx.firestore(), `tags/${TAG}`), { batch: 'e2e' });
  await setDoc(doc(ctx.firestore(), `claims/${CODE}`), { tagId: TAG, batch: 'e2e' });
});
process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8080';
adminApp({ projectId: 'demo-pettag' });
await seedQuiz(adminDb(), FieldValue, () => {});

const browser = await chromium.launch();
const phone = devices['iPhone 13'];
const errors = [];
async function newPage() {
  const ctx = await browser.newContext({ ...phone, locale: 'ja-JP' });
  // 퀴즈는 8・12・20시에 한 세트씩 열린다 → 테스트에서는 시간과 상관없이 3세트 모두 열기
  await ctx.addInitScript(() => localStorage.setItem('qzOpenAll', '1'));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  return page;
}
const shot = (page, name, fullPage = true) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage });
const step = (s) => console.log(`✓ ${s}`);

async function signUp(page, email) {
  await page.getByRole('button', { name: 'はじめての方は新規登録' }).click();
  await page.fill('input[name=email]', email);
  await page.fill('input[name=password]', 'secret123');
  await page.getByRole('button', { name: '新規登録してログイン' }).click();
}

// 1. 未登録のタグを読み取る
const owner = await newPage();
await owner.goto(`${BASE}/t/${TAG}`);
await owner.getByText('この迷子札はまだ登録されていません').waitFor();
step('未登録タグ：登録案内が表示される');

// 2. 登録
await owner.getByRole('link', { name: '登録する' }).click();
await signUp(owner, 'owner@example.com');
await owner.fill('input[name=code]', 'abcde-23456');
await owner.getByRole('button', { name: '登録する', exact: true }).click();
await owner.waitForURL(/\/edit\?t=TESTTAG2&new=1/);
step('登録コードで登録 → 編集画面へ');

// 3. 編集・写真・保存
await owner.fill('input[name=name]', 'モカ');
await owner.fill('input[name=breed]', 'ゴールデン・レトリーバー');
await owner.fill('textarea[name=letter]', '見つけてくださりありがとうございます。');
await owner.fill('input[name=phone]', '090-1234-5678');
if (photo) {
  await owner.setInputFiles('input[type=file]', [photo, photo]);
  // 1枚目：拡大してずらして切り抜く／2枚目：そのまま使う
  await owner.locator('.crop-pop canvas').waitFor();
  await owner.locator('.crop-tools input[type=range]').fill('2');
  const fb = await owner.locator('.crop-frame').boundingBox();
  await owner.mouse.move(fb.x + fb.width / 2, fb.y + fb.height / 2);
  await owner.mouse.down();
  await owner.mouse.move(fb.x + fb.width / 2 + 60, fb.y + fb.height / 2 + 30, { steps: 5 });
  await owner.mouse.up();
  await shot(owner, '1-crop');
  await owner.getByRole('button', { name: '✂️ この範囲で切り抜く' }).click();
  await owner.getByRole('button', { name: '切り抜かずにそのまま使う' }).click();
}
await owner.getByRole('button', { name: /写真を追加（2\/5）/ }).waitFor();
if (photo) {
  const [a, b] = await owner.locator('.photo-grid img').evaluateAll((im) => im.map((i) => [i.naturalWidth, i.naturalHeight]));
  assert.ok(Math.abs(a[0] / a[1] - 4 / 3) < 0.02 && a[0] < b[0], `crop ${a} vs ${b}`);
}
await shot(owner, '1-edit');
await owner.getByRole('button', { name: '保存する' }).click();
await owner.waitForURL(/\/mypage$/, { timeout: 20000 });
await owner.getByText('✅ 「モカ」の内容を保存しました。').waitFor();
await owner.getByRole('link', { name: '＋ 迷子札をもう1つ登録する' }).waitFor();
step('プロフィールと写真2枚を保存 → マイページに移動して「保存しました」');

// 3b. 迷子モードはマイページからオンにする
await owner.goto(`${BASE}/mypage`);
await owner.getByRole('button', { name: '🚨 迷子モードをオンにする' }).click();
await chooseRegion(owner, '.lost-switch .region-btn', 'JP-13');
await owner.fill('.lost-switch textarea', '駒沢公園の近くではぐれました');
await owner.fill('.lost-switch input:not([type])', '駒沢オリンピック公園');
// 地図をタップしてピンを立てる（いなくなった正確な場所）
await owner.locator('.lost-switch .geo-map[data-ready]').waitFor();
await owner.locator('.lost-switch .geo-map').click();
await owner.locator('.lost-switch .geo-map .geo-pin').waitFor();
await owner.getByText('ピンの場所を保存します').waitFor();
// 「本当に迷子ですか？」の確認（近所へのお知らせの前）→ はい
owner.once('dialog', (d) => d.accept());
await owner.getByRole('button', { name: 'オンにする（公開ページに大きく表示）' }).click();
await owner.getByText('迷子モード オン：公開ページの一番上に表示中').waitFor();
await owner.getByText('地図にピンの場所が出ています').waitFor();
// 状況のメッセージを空にしても「null」が出ない
await owner.locator('.geo-fix').click();
await owner.fill('.lost-switch textarea', '');
await owner.getByRole('button', { name: '保存する' }).last().click();
await owner.locator('.geo-fix').waitFor();
assert.doesNotMatch(await owner.locator('.lost-switch').innerText(), /null|undefined/);
await owner.reload();
await owner.locator('.geo-fix').waitFor();
assert.doesNotMatch(await owner.locator('.lost-switch').innerText(), /null|undefined/);
await owner.locator('.geo-fix').click();
await owner.fill('.lost-switch textarea', '駒沢公園の近くではぐれました');
await owner.getByRole('button', { name: '保存する' }).last().click();
await owner.getByText('駒沢公園の近くではぐれました').first().waitFor();
await owner.goto(`${BASE}/edit?t=${TAG}`);
await owner.fill('input[name=breed]', 'トイプードル');
await owner.getByRole('button', { name: '保存する' }).click();
await owner.getByText('✅ 「モカ」の内容を保存しました。').waitFor({ timeout: 20000 });
step('迷子モードをマイページでオン → 編集で保存しても消えない');

// 3b-2. 迷子チラシ画像・トップの「いま探している子たち」
await owner.goto(`${BASE}/mypage`);
await owner.getByText('トップページの「いま探している子たち」に掲載中').waitFor();
await owner.getByRole('button', { name: '🖼 迷子チラシ画像を作る' }).click();
await owner.locator('.poster-pop img').waitFor();
const posterW = await owner.locator('.poster-pop img').evaluate((i) => i.decode().then(() => i.naturalWidth));
assert.equal(posterW, 1200);
await shot(owner, '1b-poster');
await owner.locator('.poster-pop .v-close').click();
// トップ：ログイン中なら登録中の子と「もう1匹登録する」
await owner.goto(`${BASE}/`);
await owner.getByText('登録中の子（1）').waitFor();
await owner.locator('.my-pet', { hasText: 'モカ' }).waitFor();
await owner.getByRole('link', { name: '＋ もう1匹登録する' }).waitFor();
const top = await newPage();
await top.goto(`${BASE}/`);
await top.locator('#lost-list .lost-card', { hasText: 'モカ' }).waitFor();
await top.locator('#lost-list .lost-card').first().click();
await top.waitForURL(/\/t\/TESTTAG2$/);
await top.getByRole('button', { name: '📢 まわりの人にシェアする' }).waitFor();
await top.locator('.loc .loc-contact a.call').waitFor();
step('迷子チラシ画像（A4・1200px）・トップに掲載・公開ページにシェアボタン');
// 댓글：아직 없음 → 로그인한 사람이 글 + 사진 → 목록 카드에 💬 1 과 NEW, 공유 수
await top.getByText('最初にシェアして、見つける人を増やしてください').waitFor();
await top.locator('#cheers').getByText('まだコメントがありません').waitFor();
await owner.goto(`${BASE}/t/${TAG}`);
await owner.locator('.ch-form textarea').fill('駒沢公園の近くで似た子を見ました');
await owner.locator('.ch-form input[type=file]').setInputFiles(photo);
await owner.locator('.ch-form .ch-prev img').waitFor();
await owner.locator('.ch-form').getByRole('button', { name: '登録' }).click();
await owner.locator('#cheers .ch-item', { hasText: '駒沢公園の近くで似た子を見ました' }).waitFor();
await owner.locator('#cheers .ch-pic img[src^="blob:"]').waitFor();
await owner.locator('#cheers .ch-count', { hasText: '1件' }).waitFor();
await top.evaluate(() => sessionStorage.clear());
await top.goto(`${BASE}/lost`);
const item = top.locator('#lost-list .lost-item', { hasText: 'モカ' });
await item.locator('.buzz-line', { hasText: '💬 1' }).locator('.nb-new').waitFor();
top.once('dialog', (d) => d.accept());
await item.getByRole('button', { name: '📤 わたしもシェアする' }).click();
await top.waitForFunction(() => Object.keys(sessionStorage).some((k) => k.startsWith('buzz:') && JSON.parse(sessionStorage.getItem(k)).d.s === 1));
if (SHOTS) await item.screenshot({ path: `${SHOTS}/1c-lost-buzz.png` });
// 본 뒤에는 NEW 가 사라진다
await top.goto(`${BASE}/t/${TAG}`);
await top.locator('#cheers .ch-item.is-new').waitFor();
await top.getByText('これまで 1 回シェアされました。ありがとうございます！').waitFor();
await top.evaluate(() => sessionStorage.clear());
await top.goto(`${BASE}/lost`);
await item.locator('.buzz-line', { hasText: '💬 1' }).waitFor();
assert.equal(await item.locator('.nb-new').count(), 0);
step('迷子の投稿：コメント（写真つき）・コメント数・NEW・シェア数');

// 3b-3. 住んでいる地域を選ぶと、同じ地域の迷子がマイページに出る
await owner.goto(`${BASE}/mypage`);
await owner.getByText('東京都の利用者のマイページにも表示中').waitFor();
// 地域は1つのボタン → 小さな選択画面で2つまで（3つ目は選べない）・上の ✕ で閉じると保存
const pickRegions = async (codes) => {
  await owner.locator('.nearby .region-btn').click();
  const dlg = owner.locator('dialog.region-sheet');
  await dlg.waitFor();
  await dlg.getByRole('button', { name: '選び直す' }).click();
  for (const c of codes) await dlg.locator(`input[value="${c}"]`).check();
  return dlg;
};
let dlg = await pickRegions(['JP-27']);
await dlg.locator('.rs-close').click();
await owner.getByText('大阪府でいま探している子はいません。').waitFor();
// 地域は2つまで：大阪府＋東京都。3つ目は押せない
dlg = await pickRegions(['JP-27', 'JP-13']);
assert.ok(await dlg.locator('input[value="JP-01"]').isDisabled());
await dlg.getByText('2/2').waitFor();
await dlg.getByRole('button', { name: '決定' }).click();
await owner.getByText('大阪府 · 東京都でいま 1 匹を探しています').waitFor();
await owner.reload();
await owner.getByText('大阪府 · 東京都でいま 1 匹を探しています').waitFor();
dlg = await pickRegions(['JP-13']);
await dlg.locator('.rs-close').click();
await owner.getByText(/^🚨 東京都でいま 1 匹を探しています/).waitFor();
// 地域に「日本全国」も選べる
// 全国を選ぶと、それ1つだけ（先に選んだ東京都は外れ、ほかは押せない）
dlg = await pickRegions(['JP-13', 'JP']);
assert.ok(!(await dlg.locator('input[value="JP-13"]').isChecked()));
assert.ok(await dlg.locator('input[value="JP-01"]').isDisabled());
await dlg.locator('.rs-close').click();
await owner.getByText(/^🚨 日本全国でいま 1 匹を探しています/).waitFor();
dlg = await pickRegions(['JP-13']);
await dlg.locator('.rs-close').click();
await owner.getByText(/^🚨 東京都でいま 1 匹を探しています/).waitFor();
assert.equal(await owner.evaluate(() => localStorage.getItem('region')), 'JP-13');
// 우리 동네 칸 = 미아 공유 칸（사진 슬라이드 ＋ 공유하기）. 마이페이지에 따로 된 공유 카드는 없다
await owner.locator('.nearby .sh-slide .sh-img img[src^="blob:"]').waitFor();
await owner.locator('.nearby .sh-slide', { hasText: '「モカ」を探しています' }).getByRole('button', { name: '📤 シェアする' }).waitFor();
assert.equal(await owner.locator('.ms-box .sh-slide').count(), 0);
if (SHOTS) await owner.locator('.nearby').screenshot({ path: `${SHOTS}/6d-nearby-share.png` });
// プッシュ通知：できることを説明（鍵の設定前は「まもなく」）
await owner.locator('.nearby', { hasText: 'スマホにすぐお知らせが届きます' }).waitFor();
await owner.locator('.push-box .push-soon').waitFor();
step('地域：迷子の場所を東京都に → 東京都に住む人のマイページに表示');

// 3b-4. 下のタブ：迷子・発見／地図／ミッション
await owner.goto(`${BASE}/lost`);
await owner.locator('#lost-list .lost-card', { hasText: 'モカ' }).waitFor();
await owner.getByText('東京都 · 駒沢オリンピック公園').waitFor();
// 「日本全国」でも絞り込める（韓国全域では出ない）
await chooseRegion(owner, '#lost-list .region-btn', 'KR');
assert.ok(await owner.locator('#lost-list .lost-card', { hasText: 'モカ' }).isHidden());
await chooseRegion(owner, '#lost-list .region-btn', 'JP');
await owner.locator('#lost-list .lost-card', { hasText: 'モカ' }).waitFor();
await owner.locator('#lost-list .lost-card', { hasText: 'モカ' }).getByText(/から · 1日目$/).waitFor();
assert.equal(await owner.locator('.tabbar a[aria-current=page]').innerText(), '迷子・発見');
// 迷子・発見はホームのすぐ隣（2番目）
assert.deepEqual(await owner.locator('.tabbar a').evaluateAll((a) => a.map((x) => x.getAttribute('href'))), ['/', '/lost', '/map', '/community', '/mypage']);
// 커뮤니티：만화를 옆으로 넘겨 바로 본다（누르고 들어갈 필요 없음）
{
  const com = await newPage();
  await com.goto(`${BASE}/community`);
  await com.locator('.cs-slide').first().waitFor();
  assert.equal(await com.locator('.cs-slide').count(), 21);
  await com.locator('.cs-count', { hasText: '1 / 21' }).waitFor();
  await com.locator('.cs-nav.next').click();
  await com.locator('.cs-count', { hasText: '2 / 21' }).waitFor();
  await com.locator('.ep-n', { hasText: '1 / 25' }).waitFor();
  // 마지막 장까지 보면 기억 → 다음 접속은 다음 편부터
  await com.locator('.cs-strip').evaluate((s) => { s.scrollLeft = s.scrollWidth; });
  await com.waitForFunction(() => (localStorage.getItem('comicSeen') || '').includes('bob'));
  await com.locator('.ep-btn', { hasText: '次の事例' }).click();
  await com.locator('.ep-n', { hasText: '2 / 25' }).waitFor();
  await com.locator('.cs-head', { hasText: '子猫を育てた柴犬エンと、恩返しした猫ちまき' }).waitFor();
  assert.equal(await com.locator('.cs-src a').getAttribute('href'), 'https://maidonanews.jp/article/14843941');
  if (SHOTS) await com.screenshot({ path: `${SHOTS}/7-community.png` });
  await com.reload();
  await com.locator('.ep-n', { hasText: '2 / 25' }).waitFor();
  // 이 이야기를 친구에게 → 받은 링크（?c=id）를 열면 그 편이 바로 나온다
  await com.locator('.com-share', { hasText: 'この話を友だちに送る' }).waitFor();
  await com.goto(`${BASE}/community?c=ito`);
  await com.locator('.cs-head', { hasText: '5年後に見つかった犬くま' }).waitFor();
  await com.close();
}
await shot(owner, '1c-lost');
// 探している子の地図は「迷子・発見」に。ピンは写真
await owner.locator('#lost-map .geo-big .geo-pin .gp img[src^="blob:"]').waitFor();
await owner.locator('#lost-map .geo-pin').first().click();
await owner.locator('.geo-pop', { hasText: 'モカ' }).waitFor();
await owner.goto(`${BASE}/map`);
assert.equal(await owner.locator('.tabbar a[aria-current=page]').innerText(), '近くの場所');
assert.equal(await owner.locator('#map-app .region-btn').getAttribute('data-value'), '');
// 地図は OpenFreeMap（無料）。「動物病院」は OpenStreetMap の病院を赤い丸で。下のリンクは Google マップで同じ分類を探す
await owner.locator('#map-app .near-map[data-ready] canvas').waitFor();
assert.match(decodeURIComponent(await owner.locator('#map-app .map-foot a').getAttribute('href')), /ペット 東京都/);
await owner.getByRole('button', { name: '動物病院', exact: true }).click();
await owner.getByText('動物病院の情報は OpenStreetMap から').waitFor();
// 지도에 보이는 병원 목록（오픈스트리트맵）
await owner.locator('#map-app .in-view .pl-card').first().waitFor();
assert.ok(await owner.locator('#map-app .in-view .pl-card').count() <= 10);
assert.match(await owner.locator('#map-app .in-view .pl-card a.btn').first().getAttribute('href'), /^https:\/\/www\.google\.com\/maps\//);
// 목록을 누르면 지도 위 안내 카드
await owner.locator('#map-app .in-view .pl-card .pl-head').first().click();
await owner.locator('.near-peek', { hasText: '動物病院' }).waitFor();
// OpenStreetMap の病院にも Mung Cat 口コミ（場所ごとの番号つき osm-pets-v3）
await owner.locator('.near-peek .rv-open').click();
await owner.locator('.near-rv .rv').getByText('まだ口コミがありません').waitFor();
await owner.locator('.near-rv').getByRole('link', { name: /OpenStreetMap に知らせる/ }).waitFor();
await owner.locator('.near-peek .rv-open').click();
assert.match(decodeURIComponent(await owner.locator('#map-app .map-foot a').getAttribute('href')), /動物病院 東京都/);
// 운영팀이 조사한 도쿄 산책 공원（dogruns-tokyo-v1）：시간・요금 줄과 출처
await owner.locator('#map-app').getByRole('button', { name: '散歩コース', exact: true }).click();
await owner.locator('#map-app .in-view .pl-card', { hasText: 'Mung Cat が整理' }).first().locator('.pl-head').click();
await owner.locator('.near-peek', { hasText: '犬と散歩できる公園' }).waitFor();
await owner.locator('.near-peek .gp-from', { hasText: '公開情報をもとに' }).waitFor();
await owner.locator('.near-peek .peek-scene img[src^="/img/dr/"]').waitFor();
await owner.locator('.near-peek .rv-open').waitFor();
await owner.getByRole('button', { name: '動物病院', exact: true }).click();
await chooseRegion(owner, '#map-app .region-btn', 'KR-11');
await owner.waitForFunction(() => /동물병원/.test(decodeURIComponent(document.querySelector('#map-app .map-foot a')?.href || '')));
// ✕ で閉じると何も変わらない
await owner.locator('#map-app .region-btn').click();
await owner.locator('dialog.region-sheet .rs-close').click();
assert.equal(await owner.locator('#map-app .region-btn').getAttribute('data-value'), 'KR-11');
await chooseRegion(owner, '#map-app .region-btn', '');
await shot(owner, '1d-map');
// 함께 가요：場所も業者もすぐ公開（承認なし）・50m 以内の似た場所は先に知らせる・Mung Cat 口コミと報告
await owner.goto(`${BASE}/places`);
assert.equal(await owner.locator('.tabbar a[aria-current=page]').innerText(), '近くの場所'); // 함께 가요는 지도 탭 안으로
await owner.getByText('まだ登録がありません').waitFor();
await owner.getByRole('button', { name: '＋ 場所・イベントを教える' }).click();
await owner.locator('.icon-pick label', { hasText: 'ノーリードOK' }).click();
assert.ok(await owner.locator('input[name=kind][value=offleash]').isChecked());
await owner.fill('input[name=name]', '駒沢公園ドッグラン');
await chooseRegion(owner, '.pl-form .region-btn', 'JP-13');
await owner.fill('textarea[name=desc]', '小型犬エリアあり');
await owner.locator('.pl-form .geo-map[data-ready]').waitFor();
await owner.locator('.pl-form .geo-map').click();
await owner.locator('.pl-form .geo-map .geo-pin').waitFor();
await owner.getByRole('button', { name: '登録する', exact: true }).click();
await owner.getByText('確認のチェックを入れてください').waitFor();
await owner.locator('.pl-form > .check input').check();
await owner.getByRole('button', { name: '登録する', exact: true }).click();
await owner.getByText('✅ 登録しました').waitFor();
await owner.locator('.pl-list .pl-card', { hasText: '駒沢公園ドッグラン' }).waitFor();
// 분류는 위 한 줄뿐：고르면 지도와 아래 목록이 같이 바뀐다
await owner.getByRole('button', { name: '動物病院', exact: true }).click();
assert.equal(await owner.locator('.pl-list:not(.pl-events) .pl-card').count(), 0);
await owner.getByRole('button', { name: 'ドッグラン・ノーリード', exact: true }).click();
await owner.locator('.pl-list .pl-card', { hasText: '駒沢公園ドッグラン' }).waitFor();
// 위 지도에도 같은 장소가 핀으로. 누르면 아래에 작은 안내（길찾기・자세히）
await owner.locator('#map-app .near-map').scrollIntoViewIfNeeded();
// （자동 시험에서는 화면이 부드럽게 움직이는 중이라 위치 클릭이 흔들려서, 핀에 직접 누름 신호를 보낸다）
// （오픈스트리트맵 도그런 핀도 함께 있으니, 직접 등록한 장소의 핀을 고른다. 묶여 있으면 목록에서 고른다）
const peek = owner.locator('.near-peek', { hasText: '駒沢公園ドッグラン' });
for (let i = 0; i < 6 && !(await peek.count()); i += 1) {
  await owner.locator('#map-app .near-map .geo-pin:has(.ep:not(.osm))').first().dispatchEvent('click');
  await owner.waitForTimeout(1500);
  const pinList = owner.locator('.geo-pop-list .geo-pop', { hasText: '駒沢公園ドッグラン' });
  if (await pinList.count()) await pinList.click();
}
await owner.locator('.near-peek', { hasText: '駒沢公園ドッグラン' }).waitFor();
// Mung Cat 口コミ：星・当てはまるもの・ひとこと・写真
await owner.locator('.near-peek .rv-open').click();
await owner.locator('.near-rv .rv').getByText('まだ口コミがありません').waitFor();
await owner.locator('.near-rv .rv-write').click();
await owner.locator('.near-rv .rv-form').getByRole('button', { name: '口コミを載せる' }).click();
await owner.getByText('星をえらんでください').waitFor();
await owner.locator('.near-rv .rv-pick button').nth(3).click();
await owner.locator('.near-rv .rv-tagpick label', { hasText: '大型犬OK' }).click();
await owner.locator('.near-rv .rv-form textarea').fill('広くて大型犬も安心');
await owner.locator('.near-rv .rv-form input[type=file]').setInputFiles([photo]);
await owner.locator('.near-rv .rv-form').getByRole('button', { name: '口コミを載せる' }).click();
await owner.getByText('口コミを載せました').waitFor();
const myRv = owner.locator('.near-rv .rv-item', { hasText: '広くて大型犬も安心' });
await myRv.locator('.rv-pics img[src^="blob:"]').waitFor();
assert.equal(await myRv.locator('.rv-stars').innerText(), '★★★★☆');
await myRv.getByText('大型犬OK').waitFor();
await owner.locator('.near-rv .rv-sum').getByText('★ 4.0（1件）').waitFor();
await shot(owner, '1e-review');
// 報告：運営の一覧にすぐ出る（3人で自動で非表示）
await owner.locator('.near-rv .rp-btn').click();
await owner.locator('.near-rv .rp-form label', { hasText: '名前・場所がちがう' }).click();
await owner.locator('.near-rv .rp-form input[maxlength="200"]').fill('入口は北側');
await owner.locator('.near-rv .rp-form').getByRole('button', { name: '報告する' }).click();
await owner.getByText('報告しました').waitFor();
await owner.locator('.near-rv .rp-btn').click();
await owner.getByText('この場所はすでに報告済みです').waitFor();
// 口コミの写真があれば、地図の案内カードのアイコンの代わりに1枚目（ピンを押し直す）
await owner.locator('.near-peek .peek-x').click();
for (let i = 0; i < 6 && !(await peek.isVisible()); i += 1) {
  await owner.locator('#map-app .near-map .geo-pin:has(.ep:not(.osm))').first().dispatchEvent('click');
  await owner.waitForTimeout(1500);
  const pinList = owner.locator('.geo-pop-list .geo-pop', { hasText: '駒沢公園ドッグラン' });
  if (await pinList.count()) await pinList.click();
}
await owner.locator('.near-peek .near-peek-h img.peek-pic[src^="blob:"]').waitFor();
await owner.locator('.near-peek button', { hasText: 'くわしく' }).click();
await shot(owner, '1e-map-pin');
await owner.locator('.pl-events h2').waitFor();
// 누르면 구글 지도（사진·리뷰）로
assert.match(await owner.locator('.pl-list .pl-card', { hasText: '駒沢公園ドッグラン' }).locator('a.pl-head').getAttribute('href'), /^https:\/\/www\.google\.com\/maps\//);
// 同じ所（50m 以内・似た業種・似た名前）をもう一度登録しようとすると、先に知らせる
await owner.getByRole('button', { name: '＋ 場所・イベントを教える' }).click();
await owner.locator('.icon-pick label', { hasText: 'ドッグラン' }).first().click();
await owner.fill('input[name=name]', '駒沢公園 ドッグラン');
await chooseRegion(owner, '.pl-form .region-btn', 'JP-13');
await owner.locator('.pl-form .geo-map[data-ready]').waitFor();
await owner.locator('.pl-form .geo-map').click();
await owner.locator('.pl-form .geo-map .geo-pin').waitFor();
await owner.locator('.pl-form > .check input').check();
await owner.getByRole('button', { name: '登録する', exact: true }).click();
await owner.getByText('近くに似た場所がすでにあります：「駒沢公園ドッグラン」').waitFor();
await owner.locator('.pl-form').getByRole('button', { name: 'やめる' }).click();
// 地図のすぐ下の「お店・病院を登録」でも同じ登録フォームが開く
await owner.locator('.map-add').getByRole('button', { name: '🏢 お店・病院を登録' }).click();
await owner.locator('.pl-form h2', { hasText: '業者として宣伝する' }).waitFor();
await owner.locator('.pl-form').getByRole('button', { name: 'やめる' }).click();
// 業者もすぐ公開。動物取扱業の番号は該当する場合だけ（空でも登録できる）
await owner.getByRole('button', { name: 'すべて', exact: true }).click();
await owner.getByRole('button', { name: '業者として宣伝する' }).click();
await owner.locator('.icon-pick label', { hasText: 'ペット葬儀' }).click();
await owner.fill('input[name=name]', 'にじの橋ペット葬儀');
assert.equal(await owner.locator('input[name=regNA]').count(), 0);
await chooseRegion(owner, '.pl-form .region-btn', 'JP-13');
await owner.locator('.pl-form > .check input').check();
await owner.getByRole('button', { name: '登録する', exact: true }).click();
await owner.getByText('✅ 登録しました').waitFor();
await owner.locator('.pl-list .pl-card', { hasText: 'にじの橋ペット葬儀' }).waitFor();
assert.equal(await owner.getByText('確認待ち').count(), 0);
await owner.getByRole('button', { name: 'ドッグラン・ノーリード', exact: true }).click();
assert.equal(await owner.locator('.pl-list:not(.pl-events) .pl-card').count(), 1);
await shot(owner, '1e-places');
const guest = await newPage();
await guest.goto(`${BASE}/places`);
await guest.locator('.pl-list .pl-card', { hasText: '駒沢公園ドッグラン' }).waitFor();
await guest.locator('.pl-list .pl-card', { hasText: 'にじの橋ペット葬儀' }).waitFor();
// ログインしていない人も口コミは読める
await guest.locator('.pl-list .pl-card', { hasText: '駒沢公園ドッグラン' }).getByRole('button', { name: '💬 口コミ' }).click();
await guest.locator('.rv-item', { hasText: '広くて大型犬も安心' }).waitFor();
await guest.close();
await owner.goto(`${BASE}/mission`);
await owner.getByText('0 P').waitFor();
await owner.locator('.tr .tr-dog:not(.tr-pal)').waitFor();
// 강아지 놀이：탭·더블탭·꾹 누르기마다 반응（2초 안에）
{
  const dogEl = owner.locator('.tr .tr-dog:not(.tr-pal)');
  const toy = () => owner.evaluate(() => document.getAnimations().filter((x) => x.id === 'toy').length);
  await owner.waitForFunction(() => !document.querySelector('.tr-dog.go'));
  await dogEl.click();
  await owner.waitForFunction(() => document.getAnimations().some((x) => x.id === 'toy'), null, { timeout: 2000 });
  await owner.waitForFunction(() => !document.getAnimations().some((x) => x.id === 'toy'), null, { timeout: 3000 });
  await dogEl.dblclick();
  await owner.waitForFunction(() => document.getAnimations().some((x) => x.id === 'toy'), null, { timeout: 1000 });
  await owner.waitForFunction(() => !document.getAnimations().some((x) => x.id === 'toy'), null, { timeout: 3000 });
  const box = await dogEl.boundingBox();
  await owner.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await owner.mouse.down();
  await owner.waitForTimeout(800);
  assert.ok(await dogEl.evaluate((e) => e.classList.contains('charge')));
  await owner.waitForTimeout(500);
  await owner.mouse.up();
  assert.ok(!(await dogEl.evaluate((e) => e.classList.contains('charge'))));
  await owner.waitForFunction(() => document.getAnimations().some((x) => x.id === 'toy'), null, { timeout: 500 });
  assert.ok(await toy() >= 1);
  await owner.waitForFunction(() => !document.getAnimations().some((x) => x.id === 'toy'), null, { timeout: 3000 });
  // 2초 동안 누르고 있으면 저절로 출발
  await owner.mouse.down();
  await owner.waitForFunction(() => document.getAnimations().some((x) => x.id === 'toy'), null, { timeout: 2600 });
  await owner.mouse.up();
  await owner.waitForFunction(() => !document.getAnimations().some((x) => x.id === 'toy'), null, { timeout: 3000 });
}
await owner.locator('.ck-press', { hasText: 'タップして1歩目の足あと' }).waitFor();
await owner.locator('.ck-mix').click();
await owner.locator('.tr-plus').waitFor();
await shot(owner, '1f-checkin', false);
await owner.getByText('10 P').waitFor();
await owner.getByText('1日目、いっしょに歩いてるよ').waitFor();
assert.equal(await owner.locator('.tr-road i.on').count(), 1);
// 10일 코스：길에 사료, 10칸째 「사료」 선물 상자（친구 고양이는 2026-12-22 뺌）. 아래에 기부 안내와 상자
assert.equal(await owner.locator('.tr-road > i').count(), 10);
await owner.locator('.tr-road .tr-gift', { hasText: 'フード' }).waitFor();
assert.equal(await owner.locator('.tr-pal').count(), 0);
await owner.getByText('出席チェックだけで、動物たちの助けになります。').waitFor();
await owner.getByText('10日あつめるとフード10食プレゼント・いま1日').waitFor();
await owner.getByText('みんなで集めたフード：0食').waitFor();
assert.ok(await owner.locator('.fd-give').isDisabled());
// 사료 끼니 수를 누르면 기부자 명단（아직 없음）
await owner.locator('.fd-total').click();
await owner.getByText('まだいません。最初の1食を届けてみませんか？').waitFor();
await owner.getByText('連続出席で、フード10食がみなさんの子の名前で届けられています。').waitFor();
await owner.locator('.dn-card').getByRole('button', { name: '閉じる' }).click();
// 따로 만든 「기부한 아이들 보기」 버튼도 같은 명단을 연다
await owner.locator('.fd-donors').click();
await owner.locator('.dn-card').getByRole('button', { name: '閉じる' }).click();
await owner.locator('.fd-more').click();
await owner.getByText('お金は渡しません。動物が本当に食べるもの・使うものだけを送ります。').waitFor();
await owner.locator('.fd-story').getByRole('button', { name: '閉じる' }).click();
if (SHOTS) await owner.locator('.ms-card', { has: owner.locator('.tr-road') }).screenshot({ path: `${SHOTS}/1f-checkin-card.png` });
// クイズ：1セット6問を全部正解 → 2P×6 + 5P = 17P。続けて2セット目も（1日3セットまで）
const allQ = allQuestions();
const DAY0 = Number(readFileSync(new URL('../src/quizdb.js', import.meta.url), 'utf8').match(/DAY0 = (\d+)/)[1]);
const now = new Date(Date.now() - 8 * 36e5); // 퀴즈의 하루는 오전 8시에 바뀐다
const dayN = Math.floor((now.getTime() - now.getTimezoneOffset() * 6e4) / 864e5);
const mod = (n, m) => ((n % m) + m) % m;
const setOf = (round, d = dayN) => Array.from({ length: 6 }, (_, k) => allQ[mod((d - DAY0) * 18 + round * 6 + k, allQ.length)]);
// 毎日すべて新しい問題：きのうの30問と今日の30問は1問も重ならない
// （문제가 60개 이상일 때만 확인. 새로 시작한 첫날은 30문제뿐）
if (allQ.length >= 36) { const ids = (d) => new Set([0, 1, 2].flatMap((r) => setOf(r, d).map((q) => q.q.ja))); const y = ids(dayN - 1); assert.equal([...ids(dayN)].filter((x) => y.has(x)).length, 0); }
async function solve(qs, shotName, fromCard = true) {
  // 1問目はミッションのカードに出ている：答えを押すと全画面で答え合わせ
  const q0 = qs[0];
  if (fromCard) {
    await owner.locator('.qz-teaser .qz-q', { hasText: q0.q.ja }).waitFor();
    if (shotName) await shot(owner, `${shotName}-card`, false);
    await owner.locator('.qz-teaser .quiz-opts button').filter({ hasText: q0.o[q0.a[0]].ja }).first().click();
  }
  for (const [i, q] of qs.entries()) {
    await owner.locator('.qz-pop .qz-q', { hasText: q.q.ja }).waitFor();
    if (q.art) await owner.locator(`.qz-pop .qz-pic img[src="/img/quiz/${q.art}.webp"]`).waitFor();
    assert.doesNotMatch(await owner.locator('.qz-body').innerText(), /null|undefined/);
    const opts = owner.locator('.qz-pop .quiz-opts button');
    const answers = i === 0 && fromCard ? q.a.slice(1) : q.a;
    if (i > 0 || !fromCard) assert.equal(await owner.locator('.qz-pop button.qz-next:visible').count(), q.a.length > 1 ? 1 : 0);
    if (i === 1 && shotName) await shot(owner, shotName, false);
    for (const j of answers) await opts.filter({ hasText: q.o[j].ja }).first().click();
    if (q.a.length > 1) await owner.getByRole('button', { name: `${q.a.length}つ選んで答える` }).click();
    await owner.locator('.qz-why').getByText('正解').first().waitFor();
    await owner.getByRole('button', { name: i < 5 ? '次の問題 →' : '採点表を見る' }).click();
    // 前の問題にもどれる：答えはそのまま（選び直せない）
    if (i === 1 && shotName === '1e-quiz') {
      await owner.locator('.qz-pop .qz-back').click();
      await owner.locator('.qz-pop .qz-q', { hasText: q.q.ja }).waitFor();
      await owner.locator('.qz-pop .qz-why').getByText('正解').waitFor();
      assert.ok(await owner.locator('.qz-pop .quiz-opts button').first().isDisabled());
      await owner.getByRole('button', { name: '次の問題 →' }).click();
      await owner.locator('.qz-pop .qz-q', { hasText: qs[2].q.ja }).waitFor();
    }
  }
  await owner.locator('.qz-pop').getByText('6問中 6問 正解').waitFor();
  await owner.locator('.qz-pop').getByText('+17P もらいました').waitFor();
}
await owner.getByText('知ってる？ 答えだと思うものをタッチ！').waitFor();

await solve(setOf(0), '1e-quiz');
await shot(owner, '1e-score', false);
// 결과 공유：글에 문제 하나（보기 A/B/C）＋ 링크를 열면 로그인 없이 그 문제를 풀 수 있다
await owner.evaluate(() => { navigator.share = async (d) => { window.__shared = d; }; });
await owner.locator('.qz-pop').getByRole('button', { name: '📤 友だちにクイズを送る' }).click();
const qs = await owner.evaluate(() => window.__shared);
assert.match(qs.text, /この問題、わかる？\nQ\. .+\nA\. /);
assert.doesNotMatch(qs.text, /⭕|\d\/6/);
const tryUrl = new URL(qs.url);
assert.match(tryUrl.search, /^\?try=q\d{4}$/);
{
  const anon = await newPage();
  await anon.goto(`${BASE}/mission${tryUrl.search}`);
  await anon.locator('.qz-try .quiz-opts button').first().click();
  await anon.locator('.qz-try .quiz-opts button.right').waitFor();
  await anon.getByRole('link', { name: '🧠 今日のクイズ6問に挑戦する' }).waitFor();
  if (SHOTS) await anon.screenshot({ path: `${SHOTS}/1g-try.png`, fullPage: true });
  await anon.close();
}
await owner.locator('.qz-pop').getByRole('button', { name: '▶ クイズをもっと解く' }).click();
await solve(setOf(1), '', false);
await owner.locator('.qz-pop .qz-board ~ button', { hasText: '閉じる' }).click();
await owner.getByText(/^44 P$/).waitFor();
await owner.locator('.qz-last .ql-score', { hasText: '6' }).waitFor();
assert.equal(await owner.locator('.qz-last .mk').count(), 0);
if (SHOTS) await owner.locator('.ms-card', { has: owner.locator('.qz-last') }).screenshot({ path: `${SHOTS}/1f-last.png` });
await owner.locator('.qz-teaser .qz-q', { hasText: setOf(2)[0].q.ja }).waitFor();
await owner.getByText('「モカ」を探しています', { exact: false }).waitFor();
await owner.locator('.sh-slide .sh-img img[src^="blob:"]').waitFor();
await owner.getByRole('button', { name: '📤 シェアする' }).click();
await owner.getByText(/^64 P$/).waitFor();
await owner.reload();
await owner.getByText(/^64 P$/).waitFor();
await owner.locator('.qz-teaser .qz-q', { hasText: setOf(2)[0].q.ja }).waitFor();
await owner.getByRole('button', { name: '✓ 今日は完了' }).waitFor();
await owner.locator('.qz-acts button', { hasText: '友だちにクイズを送る' }).waitFor();
assert.equal(await owner.locator('.qz-last .mk-row').count(), 0);
await owner.locator('.qz-acts button', { hasText: 'もう一度解く' }).waitFor();
// 지식 레벨：2세트 모두 정답（12문제＝12점）→ Lv.2（10점마다 1레벨）, 다 맞혀도 최고 단계는 상위 5%
await owner.locator('.qz-rank', { hasText: '知識Lv.2・上位5%' }).waitFor();
await shot(owner, '1e-mission');
// ミッションは下のタブではなく、マイページから
assert.equal(await owner.locator('.tabbar a[href="/mission"]').count(), 0);
assert.equal(await owner.locator('.tabbar a[aria-current=page]').innerText(), 'マイページ');
await owner.goto(`${BASE}/mypage`);
// 「ペットの知識を育てよう」：今日の問題がそのまま見えて、答えを押すとすぐ答え合わせ
// 마이페이지에 미션（점수・퀴즈・출석 강아지・공유）이 전부 보이고, 퀴즈는 같은 화면의 작은 창으로 열린다
await owner.locator('.ms-box .qz-teaser .qz-q', { hasText: setOf(2)[0].q.ja }).waitFor();
await owner.getByText('64 P').waitFor();
await owner.locator('.ms-box .tr-dog:not(.tr-pal)').first().waitFor();
// 반려생활 수칙：옆으로 넘기는 카드（광견병 주사 등）
await owner.locator('.rules .rl-h', { hasText: '狂犬病の予防注射は毎年' }).first().waitFor({ state: 'attached' });
if (SHOTS) { await owner.locator('.rules').scrollIntoViewIfNeeded(); await owner.waitForTimeout(1500); await owner.locator('.rules').screenshot({ path: `${SHOTS}/6f-rules.png` }); }
await owner.locator('.ms-box .qz-teaser .quiz-opts button').first().click();
await owner.locator('.qz-dim .qz-pop .qz-why').waitFor();
if (!/\/mypage$/.test(owner.url())) throw new Error('quiz left mypage: ' + owner.url());
await owner.locator('.qz-pop .v-close').click();
await owner.locator('.qz-dim').waitFor({ state: 'detached' });
step('下のタブ：迷子・発見（最後に見た場所）・地図（病院・地域の言葉で検索）・ミッション（出席・クイズ・シェアでポイント）');

// 3c. トップの見本：押すと実際の画面がポップアップ
const home = await newPage();
await home.goto(`${BASE}/`);
await home.getByRole('button', { name: 'タップで実際の画面を見る' }).click();
const demo = home.frameLocator('.demo-pop iframe');
await demo.getByText('これは見本の画面です').waitFor();
await demo.getByText('迷子になっています').waitFor();
await demo.locator('.care').waitFor();
assert.equal(await demo.locator('.gallery img').count(), 5);
await home.locator('.demo-pop .v-close').click();
assert.equal(await home.locator('.demo-pop').count(), 0);
step('トップの見本画面がポップアップで開く');

// 4. 見つけた人（ログインなし）
const finder = await newPage();
await finder.goto(`${BASE}/t/${TAG}`);
await finder.getByRole('heading', { name: 'モカ' }).waitFor();
await finder.getByText('迷子になっています').waitFor();
await finder.locator('.lost .geo-seen .geo-pin').waitFor();
assert.match(await finder.getByRole('link', { name: /Google マップで開く・道案内/ }).getAttribute('href'), /query=-?\d+\.\d+,-?\d+\.\d+$/);
const tel = await finder.getByRole('link', { name: /電話する/ }).first().getAttribute('href');
assert.equal(tel, 'tel:09012345678');
await finder.waitForFunction(() => [...document.querySelectorAll('.gallery img')].every((i) => i.src));
const imgs = await finder.$$eval('.gallery img', (els) => Promise.all(els.map((i) => i.decode()
  .then(() => fetch(i.src)).then((r) => r.blob()).then((b) => [i.naturalWidth, b.size]))));
assert.equal(imgs.length, 2);
assert.ok(imgs[0][0] > 0 && imgs[0][0] <= 1280, `photo width ${imgs[0][0]}`);
const bytes = imgs[0][1];
assert.ok(bytes <= 280 * 1024, `photo ${bytes} bytes`);
await shot(finder, '2-public');
step(`公開ページ：名前・迷子表示・電話・写真（幅 ${imgs[0][0]}px、${Math.round(bytes / 1024)}KB）`);

// 4-loc. 見つけた人が位置を送る → 飼い主の編集画面とマイページに届く
{
  const ctx = await browser.newContext({ ...phone, locale: 'ja-JP', geolocation: { latitude: 35.6467, longitude: 139.6531 }, permissions: ['geolocation'] });
  const f = await ctx.newPage();
  f.on('pageerror', (e) => errors.push(e.message));
  await f.goto(`${BASE}/t/${TAG}`);
  await f.fill('textarea[name=note]', 'コンビニの前で保護しています');
  await f.getByRole('button', { name: /いまの場所を飼い主に知らせる/ }).click();
  await f.getByText('場所を保存しました。飼い主のマイページに表示されます').waitFor();
  await f.locator('.loc a.call').waitFor();
  const sms = await f.getByRole('link', { name: 'SMS で場所を送る' }).getAttribute('href');
  assert.match(decodeURIComponent(sms), /^sms:09012345678\?&body=.*maps\?q=35\.646700,139\.653100/s);
  await shot(f, '2-public-loc');
  await ctx.close();
  await owner.goto(`${BASE}/edit?t=${TAG}`);
  await owner.getByText('見つけた人から届いた場所（1件）').waitFor();
  await owner.getByText('コンビニの前で保護しています').waitFor();
  assert.match(await owner.locator('textarea[name=letter]').getAttribute('placeholder'), /^例）/);
  owner.once('dialog', (d) => d.accept());
  await owner.getByRole('button', { name: '✍️ 見本 2 を入れる' }).click();
  assert.match(await owner.locator('textarea[name=letter]').inputValue(), /^5年間、わが子のように/);
  assert.ok(!(await finder.locator('main').innerText()).includes('null'), 'null が表示されている');
step('発見位置：見つけた人が送信 → SMS の地図リンク → 飼い主の画面に届く');
}

// 4a. QR の大文字アドレス（/T/）でも同じページが開く
await finder.goto(`${BASE}/T/${TAG}`);
await finder.getByRole('heading', { name: 'モカ' }).waitFor();
step('大文字のアドレス /T/ でも公開ページが開く');

// 4b. 言語：韓国語の端末では韓国語、選ぶと英語に切り替わる
{
  const ctx = await browser.newContext({ ...phone, locale: 'ko-KR' });
  const ko = await ctx.newPage();
  ko.on('pageerror', (e) => errors.push(e.message));
  await ko.goto(`${BASE}/t/${TAG}`);
  await ko.getByText('잃어버린 아이입니다').waitFor();
  await ko.getByRole('link', { name: /전화하기/ }).first().waitFor();
  await shot(ko, '2-public-ko');
  await ko.selectOption('select.lang', 'en');
  await ko.getByText('This pet is lost').waitFor();
  await ko.goto(`${BASE}/`);
  await ko.getByRole('heading', { name: 'If they ever get lost, the QR brings them home' }).waitFor();
  await shot(ko, '0-home-en');
  await ctx.close();
  step('言語：韓国語の端末は韓国語、英語に切り替えると次の画面も英語');
}

// 5. 他人は編集できない
const other = await newPage();
await other.goto(`${BASE}/edit?t=${TAG}`);
await signUp(other, 'other@example.com');
await other.getByText('この迷子札を編集する権限がありません').waitFor();
step('他人は編集画面に入れない');

// 6. マイページ
await owner.goto(`${BASE}/mypage`);
await owner.locator('.badge', { hasText: '迷子モード' }).waitFor();
await owner.getByText('発見位置 1件').waitFor();
await owner.waitForLoadState('networkidle');
assert.equal(await owner.locator('.adm-slide').count(), 0); // 관리자 아님 → 버튼 없음
step('マイページに登録した迷子札が表示される');

// 6b. プッシュ通知の準備（鍵あり）→ 説明とボタンが出る
await env.withSecurityRulesDisabled(async (ctx) => {
  await setDoc(doc(ctx.firestore(), 'config/push'), { vapidKey: 'BTEST' });
});
await owner.reload();
await owner.getByRole('button', { name: '🔔 近所の迷子のお知らせを受け取る' }).waitFor();
const home2 = await newPage();
await home2.goto(`${BASE}/`);
await home2.getByText('ご近所のスマホが、いっせいに').waitFor();
step('プッシュ通知：鍵が設定されると、マイページにボタン・トップに説明');

// 6c. 再会：迷子モードをオフ → お祝い → 公開ページとトップに「再会できた」
await owner.evaluate(() => scrollTo(0, 0));
await owner.locator('.ms-box .my-pets .tag-item').first().waitFor();
await shot(owner, '6b-mypage-top', false);
await owner.locator('.found-btn').scrollIntoViewIfNeeded();
if (SHOTS) await owner.locator('.lost-switch.on').screenshot({ path: `${SHOTS}/6c-found-btn.png` });
await owner.getByRole('button', { name: '見つかったのでオフにする' }).click();
// お祝いの窓は出ずに、すぐ「お礼のことば」の窓ひとつ：押すと公開ページに保存（シェアはしない）
await owner.evaluate(() => { navigator.share = async (d) => { window.__shared = d; }; });
await owner.getByRole('heading', { name: '助けてくれた方へ、お礼のことば' }).waitFor();
await owner.locator('.celebrate.step .thanks-input').fill('上野公園で見かけて知らせてくださった方、本当にありがとうございました。');
await owner.getByRole('button', { name: '💌 お礼を届ける' }).click();
await owner.locator('.celebrate').waitFor({ state: 'detached' });
assert.equal(await owner.evaluate(() => window.__shared), undefined);
await finder.goto(`${BASE}/t/${TAG}`);
await finder.getByText('🎉 モカはおうちに帰りました！').waitFor();
await finder.getByText('上野公園で見かけて知らせてくださった方、本当にありがとうございました。').waitFor();
assert.equal(await finder.getByText('迷子になっています').count(), 0);
// ✕ で閉じると、もう一度開いても出ない
await finder.locator('.reunited .ru-close').click();
await finder.reload();
await finder.locator('h1.pet-name').waitFor();
assert.equal(await finder.locator('.reunited').count(), 0);
// 一覧は3分間スマホに保存される：3分たったことにして（保存を消して）読み直す
await home2.evaluate(() => sessionStorage.clear());
await home2.reload();
await home2.locator('#reunited-list .lost-card', { hasText: 'モカ' }).waitFor();
assert.equal(await home2.locator('#lost-list .lost-card').count(), 0);
if (SHOTS) { await owner.goto(`${BASE}/mypage`); await owner.locator('.my-pets .lost-switch.idle button.danger').waitFor(); await owner.locator('.my-pets').screenshot({ path: `${SHOTS}/6e-pet-card.png` }); }
step('再会：お祝い画面・公開ページに「おうちに帰りました」・トップの「再会できた子たち」');

// 7. 管理画面：最初の管理者 → 発行
const admin = await newPage();
await admin.goto(`${BASE}/admin`);
await signUp(admin, 'admin@example.com');
await admin.getByRole('button', { name: '最初の管理者として登録する' }).click();
await admin.getByRole('heading', { name: '管理画面' }).waitFor();
// 관리자는 마이페이지에서 밀어서 관리자 모드로（톡 눌러 건너뛰기는 안 됨）
await admin.goto(`${BASE}/mypage`);
const slide = admin.locator('.adm-slide-in');
await slide.waitFor();
await slide.evaluate((r) => { r.value = 100; r.dispatchEvent(new Event('input')); r.dispatchEvent(new Event('change')); });
assert.equal(await slide.inputValue(), '0');
await slide.evaluate((r) => { for (let v = 5; v <= 100 && !r.disabled; v += 5) { r.value = v; r.dispatchEvent(new Event('input')); } });
await admin.waitForURL(/\/admin$/);
await admin.getByRole('heading', { name: '管理画面' }).waitFor();
// 현황（처음 열리는 탭）：회원・태그・미아 숫자
await admin.locator('.dash .u-tiles').waitFor();
assert.match(await admin.locator('.dash').innerText(), /会員[\s\S]*発行したタグ[\s\S]*登録されたタグ[\s\S]*登録率 \d+%[\s\S]*今日から記録を始めました/);
await shot(admin, '3-admin-dash');
// 사용량：저장 공간（MB）・서버 설명・Q&A
await admin.getByRole('tab', { name: '使用量' }).click();
await admin.locator('.usage .batt[role=meter]').first().waitFor();
assert.match(await admin.locator('.usage .u-store-n').innerText(), /\/ 1,024MB$/);
await admin.getByText('データベース（Firestore）').waitFor();
await admin.locator('.u-legend tr', { hasText: '口コミの写真' }).waitFor(); // 후기 사진도 용량 막대에 따로
await admin.locator('.faq summary', { hasText: 'サーバーって何？' }).click();
await admin.getByText('24時間つけっぱなし', { exact: false }).waitFor();
await admin.locator('.adm-road', { hasText: '迷子の一覧' }).waitFor();
await admin.getByRole('tab', { name: '設定' }).click();
await admin.locator('.push-help', { hasText: 'だれに届く？' }).waitFor();
await shot(admin, '3-admin-settings');
await admin.getByRole('tab', { name: '使用量' }).click();
await shot(admin, '3-admin-usage');
await admin.getByRole('tab', { name: 'タグ' }).click();
await admin.fill('input[name=count]', '3');
await admin.getByRole('button', { name: '発行する' }).click();
await admin.getByText('3件を発行しました').waitFor();
const [download] = await Promise.all([admin.waitForEvent('download'), admin.getByRole('button', { name: /CSV をダウンロード/ }).click()]);
const csvText = readFileSync(await download.path(), 'utf8');
assert.equal(csvText.trim().split('\n').length, 4);
const [csvTag, , csvCode] = csvText.trim().split('\n')[1].split(',').map((v) => v.replace(/"/g, ''));
const cardUrl = `${BASE}/register?t=${csvTag}&c=${csvCode.replace('-', '')}`;
const [zipDl] = await Promise.all([admin.waitForEvent('download'), admin.getByRole('button', { name: /QR 画像をダウンロード/ }).click()]);
const zipPath = await zipDl.path();
const { execFileSync } = await import('node:child_process');
const names = execFileSync('unzip', ['-Z1', zipPath], { encoding: 'utf8' }).trim().split('\n').sort();
assert.equal(names.length, 7);
assert.ok(names.includes('list.csv') && names.filter((n) => /^[0-9A-Z]{8}\.png$/.test(n)).length === 3
  && names.filter((n) => /^svg\/[0-9A-Z]{8}\.svg$/.test(n)).length === 3, names.join());
const png1 = execFileSync('unzip', ['-p', zipPath, names.find((n) => n.endsWith('.png'))]);
assert.equal(png1.subarray(1, 4).toString(), 'PNG');
const qrUrl = csvText.trim().split('\n')[1].split(',')[1].replace(/"/g, '');
assert.match(qrUrl, /^HTTP:\/\/127\.0\.0\.1:5000\/T\/[0-9A-Z]{8}$/);
execFileSync('unzip', ['-o', '-q', zipPath, '-d', process.env.SHOTS || '/tmp']);
await admin.getByRole('button', { name: '最新にする' }).click();
await admin.getByText('合計 4個発行・1個登録済み').waitFor();
await admin.locator('details.batch summary').first().click();
await admin.locator('details.batch[open] .tag-rows li').nth(2).waitFor();
assert.equal(await admin.locator('details.batch[open] .tag-rows li').count(), 3);
await admin.locator('details.batch[open] .code-reveal').first().click();
assert.match(await admin.locator('details.batch[open] .code-reveal').first().textContent(), /^[0-9A-Z]{5}-[0-9A-Z]{5}$/);
await shot(admin, '3-admin');
await admin.locator('details.batch[open] .qr-btn').first().click();
await admin.locator('.qr-pop img').waitFor();
assert.ok(await admin.locator('.qr-pop img').evaluate((i) => i.complete && i.naturalWidth > 300));
await admin.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: undefined }); }); // 実機の iPhone は共有シート
const [pngDl] = await Promise.all([admin.waitForEvent('download'), admin.getByRole('button', { name: /PNG/ }).dispatchEvent('click')]);
assert.equal(readFileSync(await pngDl.path()).subarray(1, 4).toString(), 'PNG');
await shot(admin, '3-admin-qr');
await admin.locator('.qr-x').click();
// クイズの問題：直す・追加する
await admin.getByRole('tab', { name: 'クイズ' }).click();
const qa = admin.locator('.quiz-admin');
await qa.getByText(`全部で ${allQ.length}問`).waitFor();
// 번호 페이지（한 페이지 20문제）
{ const pages = Math.ceil(allQ.length / 20); await qa.getByText(`1 / ${pages} ページ`).waitFor();
  if (pages > 1) { await qa.locator('.qa-pg', { hasText: /^2$/ }).click(); await qa.getByText(`2 / ${pages} ページ`).waitFor(); await qa.locator('.qa-row .qa-no', { hasText: /^21$/ }).waitFor(); await qa.locator('.qa-pg', { hasText: /^1$/ }).click(); } }
await qa.locator('.qa-row .qa-no', { hasText: /^1$/ }).waitFor();
await qa.locator('.qa-row').first().click();
const fm = qa.locator('form.qa-edit');
await fm.locator('textarea[data-lang=ja]').first().fill('テスト：犬のしっぽは何本？');
await fm.getByRole('button', { name: '保存する' }).click();
await fm.getByText('保存しました。').waitFor();
await qa.locator('.qa-row', { hasText: 'テスト：犬のしっぽは何本？' }).waitFor();
await qa.getByRole('button', { name: '＋ 問題を追加' }).click();
await fm.getByRole('button', { name: '保存する' }).click();
await fm.getByText('問題と選択肢を入れてください', { exact: false }).waitFor();
await fm.locator('fieldset').first().locator('textarea[data-lang=ko]').fill('짖고 있는 강아지를 본다면?');
const rows = fm.locator('.qa-opt');
for (const [i, v] of ['조용히 거리를 둔다', '손을 강아지 입에 물려준다', '같이 짖는다'].entries()) await rows.nth(i).locator('input[data-lang=ko]').fill(v);
await rows.nth(0).locator('input[type=checkbox]').check();
await fm.locator('input[maxlength="20"]').fill('🐶');
await fm.getByRole('button', { name: '保存する' }).click();
await fm.getByText('保存しました。').waitFor();
await qa.getByText(`全部で ${allQ.length + 1}問`).waitFor();
await shot(admin, '3-quiz-admin');
step('管理画面：最初の管理者登録・3件発行・CSV・QR 画像 ZIP・発行の履歴');
// 管理者「場所」タブ：1人の報告でもすぐ出る・最近の口コミ
await admin.goto(`${BASE}/admin#places`);
const rep = admin.locator('.ap-card', { hasText: '駒沢公園ドッグラン' }).filter({ hasText: '報告 1件' });
await rep.waitFor();
await rep.getByText('“入口は北側”').waitFor();
await admin.locator('.ap-card', { hasText: '広くて大型犬も安心' }).waitFor();
await shot(admin, '3-places-admin');
await rep.getByRole('button', { name: '✅ 問題なし' }).click();
await admin.getByText('報告はありません').waitFor();
await admin.goto(`${BASE}/admin#tags`);
step('おでかけ：場所も業者もすぐ公開・口コミ・報告は管理者の一覧へ');

// 7b. 番号とコード入りの登録 URL：入力なしで登録 → 2回目は編集画面
const buyer = await newPage();
await buyer.goto(cardUrl.replace(/^https?:\/\/[^/]+/, BASE));
await signUp(buyer, 'buyer@example.com');
await buyer.waitForURL(/\/edit\?t=[0-9A-Z]{8}&new=1/);
await buyer.goto(cardUrl.replace(/^https?:\/\/[^/]+/, BASE));
await buyer.waitForURL(/\/edit\?t=[0-9A-Z]{8}$/);
step('登録 URL（番号＋コード）：入力なしで登録、2回目は編集画面が開く');

// 7c. 管理画面の履歴から TESTTAG2 を初期化 → 同じコードで登録し直せる
await admin.reload();
await admin.getByText('合計 4個発行・2個登録済み').waitFor();
const e2eBatch = admin.locator('details.batch', { has: admin.locator('summary b', { hasText: /^e2e$/ }) });
await e2eBatch.locator('summary').click();
admin.once('dialog', (d) => d.accept());
await e2eBatch.getByRole('button', { name: '初期化（登録を解除）' }).click();
await e2eBatch.getByText('解除しました。').waitFor();
await other.goto(`${BASE}/register?t=${TAG}&c=${CODE}`);
await other.waitForURL(/\/edit\?t=TESTTAG2&new=1/);
step('管理画面：初期化ボタンで登録を外す → 別のアカウントで登録し直せる');

// 7d. インストール用のリンク /install
const inst = await newPage();
await inst.goto(`${BASE}/install`);
await inst.getByRole('heading', { name: 'Mung Cat をインストール' }).waitFor();
await inst.getByText('下にスクロールして「ホーム画面に追加」を押す').waitFor();
const kctx = await browser.newContext({ ...phone, locale: 'ko-KR', userAgent: `${phone.userAgent} KAKAOTALK 10.0.0` });
const kakao = await kctx.newPage();
await kakao.route('kakaotalk://**', (r) => r.abort());
await kakao.goto(`${BASE}/install`);
assert.match(await kakao.getByRole('link', { name: 'Safari로 열기' }).getAttribute('href'), /^kakaotalk:\/\/web\/openExternal\?url=/);
step('インストール用リンク：ふつうのブラウザは手順、カカオトーク内は外のブラウザで開き直す');

// 8. 2人目は管理者になれない
await other.goto(`${BASE}/admin`);
await other.getByText('管理者ではありません').waitFor();
step('2人目は勝手に管理者になれない');

await env.withSecurityRulesDisabled(async (ctx) => {
  const n = (await getDocs(collection(ctx.firestore(), 'tags'))).size;
  assert.equal(n, 4);
});


if (process.env.READS) {
  // 하루 사용량 측정：보통 사용자가 하루에 둘러보는 화면마다 Firestore 「읽기」가 몇 번인지（요금이 붙는 단위로 계산）
  // runQuery = 받은 문서 수（0건이어도 1）· 문서 1개 GET = 1 · batchGet = 받은 수
  let reads = 0;
  owner.on('response', async (r) => {
    const u = r.url();
    if (!u.includes(':8080/') || !u.includes('/documents')) return;
    const m = r.request().method();
    let body = '';
    try { body = await r.text(); } catch { return; }
    if (u.includes(':runQuery') || u.includes(':runAggregationQuery')) {
      try { const a = JSON.parse(body); const n = Math.max(1, a.filter((x) => x.document).length); reads += n;
        if (process.env.READS === '2') console.log('  q', n, JSON.stringify(JSON.parse(r.request().postData() || '{}').structuredQuery?.from), u.replace(/.*documents/, '').slice(0, 60)); } catch { reads += 1; }
    } else if (u.includes(':batchGet')) {
      try { const f = JSON.parse(body).filter((x) => x.found || x.missing); reads += f.length;
        if (process.env.READS === '2') for (const x of f) console.log('  b', (x.found?.name || x.missing).replace(/.*documents/, '')); } catch { reads += 1; }
    } else if (m === 'GET') { reads += 1; if (process.env.READS === '2') console.log('  g', u.replace(/.*documents/, '').replace(/\?.*/, '')); }
  });
  const rows = [];
  const visit = async (name, fn) => { if (process.env.READS === '2') console.log('--', name); const r0 = reads; await fn(); await owner.waitForTimeout(1500); rows.push([name, reads - r0]); };
  await visit('トップ', async () => { await owner.goto(`${BASE}/`); await owner.waitForLoadState('networkidle'); });
  await visit('マイページ', async () => { await owner.goto(`${BASE}/mypage`); await owner.locator('.ms-box').waitFor({ timeout: 60000 }); await owner.locator('.nearby').waitFor(); await owner.waitForLoadState('networkidle'); });
  await visit('クイズ1セット（6問）', async () => {
    const q0 = await owner.locator('.ms-box .qz-teaser .qz-q').innerText();
    const r = [0, 1, 2].find((k) => setOf(k)[0].q.ja === q0.trim());
    await solve(setOf(r), '', true).catch((e) => console.log('quiz', r, e.message.split('\n')[0]));
  });
  await visit('迷子・発見', async () => { await owner.goto(`${BASE}/lost`); await owner.waitForLoadState('networkidle'); });
  await visit('近くの場所', async () => { await owner.goto(`${BASE}/places`); await owner.waitForLoadState('networkidle'); });
  await visit('マイページ（2回目）', async () => { await owner.goto(`${BASE}/mypage`); await owner.locator('.ms-box').waitFor({ timeout: 60000 }); await owner.waitForLoadState('networkidle'); });
  await visit('トップ（2回目）', async () => { await owner.goto(`${BASE}/`); await owner.waitForLoadState('networkidle'); });
  for (const [n, c] of rows) console.log(`READS ${String(c).padStart(4)}  ${n}`);
  console.log(`READS ${String(rows.reduce((a, [, c]) => a + c, 0)).padStart(4)}  合計`);
  process.exit(0);
}
if (process.env.PERF) {
  // 느린 휴대폰 회선（왕복 150ms）에서 마이페이지가 무엇을 기다리는지 시간순으로 기록
  const cdp = await owner.context().newCDPSession(owner);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.5e6 / 8 * 8, uploadThroughput: 750e3 });
  await owner.goto(`${BASE}/`);
  await owner.waitForTimeout(1500);
  const t0 = Date.now();
  const log = [];
  const on = (r) => log.push(`${String(Date.now() - t0).padStart(5)} → ${r.method()} ${r.url().replace(/^https?:\/\/[^/]+/, '').replace(/\?.*/, '').slice(0, 90)}`);
  const done = (r) => log.push(`${String(Date.now() - t0).padStart(5)} ✓ ${r.url().replace(/^https?:\/\/[^/]+/, '').replace(/\?.*/, '').slice(0, 90)}`);
  owner.on('request', on); owner.on('requestfinished', done);
  await owner.goto(`${BASE}/mypage`);
  await owner.locator('h1', { hasText: 'マイページ' }).waitFor({ timeout: 60000 });
  log.push(`${String(Date.now() - t0).padStart(5)} ★ マイページ表示`);
  await owner.waitForFunction(() => !document.querySelector('#main .loading'), null, { timeout: 60000 });
  log.push(`${String(Date.now() - t0).padStart(5)} ★ 迷子札リスト`);
  await owner.locator('.ms-box').waitFor({ timeout: 60000 });
  log.push(`${String(Date.now() - t0).padStart(5)} ★ 상식 카드`);
  await owner.locator('.nearby').waitFor({ timeout: 60000 });
  log.push(`${String(Date.now() - t0).padStart(5)} ★ 우리 동네`);
  await owner.waitForTimeout(500);
  console.log(log.join('\n'));
  process.exit(0);
}
await browser.close();
await env.cleanup();
assert.deepEqual(errors, [], `page errors: ${errors.join('\n')}`);
console.log('すべて成功');
