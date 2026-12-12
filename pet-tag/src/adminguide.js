// 관리자 화면：처음 운영하는 사람을 위한 서버·데이터베이스 설명（일본어・한국어・영어）
import { el, lang } from './core.js';

const L = (v) => v[{ ja: 0, ko: 1, en: 2 }[lang] ?? 0];

// 우리 서버를 이루는 4가지（비유 + 무료 한도）
export const SERVICES = [
  {
    ic: '🏠',
    name: ['ホスティング（Hosting）', '호스팅 (Hosting)', 'Hosting'],
    like: ['お店の「建物」', '가게 "건물"', 'The shop building'],
    what: ['サイトの「決まった部品」だけを置く所：画面の作り・ロゴ・イラスト・マンガの絵。ペットの写真はここには無く、データベースにあります。', '사이트의 "고정된 부품"만 두는 곳: 화면 틀·로고·일러스트·만화 그림. 반려동물 사진은 여기 없고 데이터베이스에 있어요.', 'Only the site’s fixed parts: page layout, logo, illustrations, comics. Pet photos are not here — they are in the database.'],
    free: ['無料：保存 10GB · 送信 1日 360MB', '무료: 보관 10GB · 전송 하루 360MB', 'Free: 10GB stored · 360MB sent a day'],
    note: ['QR 画面は約115KB。一度受け取った部品はスマホに残るので、360MB ＝ 初めて来る人 1日 約3,000人分。2回目からはほぼ使いません。', 'QR 화면은 약 115KB. 한 번 받은 부품은 휴대폰에 남아서, 360MB = 처음 오는 사람 하루 약 3,000명분. 두 번째부터는 거의 안 써요.', 'A QR page is ~115KB and phones keep it, so 360MB ≈ 3,000 first-time visitors a day; repeat visits use almost nothing.'],
  },
  {
    ic: '🗄',
    name: ['データベース（Firestore）', '데이터베이스 (Firestore)', 'Database (Firestore)'],
    like: ['お店の「帳簿・引き出し」', '가게 "장부·서랍장"', 'The shop’s ledger and drawers'],
    what: ['ペットのプロフィール・写真・タグ番号・クイズなど、変わる情報を全部しまう所。東京のサーバーにあります。', '아이 프로필·사진·태그 번호·퀴즈처럼 바뀌는 정보를 전부 넣어 두는 곳. 도쿄 서버에 있어요.', 'Holds everything that changes: pet profiles, photos, tag numbers, quizzes. Located in Tokyo.'],
    free: ['無料：保存 1GB（1,024MB）· 読む 1日5万回 · 書く 1日2万回 · 消す 1日2万回 · 送信 月10GB', '무료: 저장 1GB(1,024MB) · 읽기 하루 5만 번 · 쓰기 하루 2만 번 · 삭제 하루 2만 번 · 전송 한 달 10GB', 'Free: 1GB (1,024MB) stored · 50k reads, 20k writes, 20k deletes a day · 10GB sent a month'],
    note: ['ペットの写真もここ。写真の送信は月10GB（1枚約0.2MB → 月 約5万枚）まで無料。上の「保存スペース」がこれです。', '반려동물 사진도 여기 있어요. 사진 보내기는 한 달 10GB(1장 약 0.2MB → 한 달 약 5만 장)까지 무료. 위의 "저장 공간"이 바로 이거예요.', 'Pet photos are here too; sending them is free up to 10GB a month (~50k photos). “Storage” above is this.'],
  },
  {
    ic: '🔑',
    name: ['ログイン（Authentication）', '로그인 (Authentication)', 'Login (Authentication)'],
    like: ['お店の「会員証」', '가게 "회원증"', 'The membership card'],
    what: ['メール・Google でのログインを確認する所。パスワードはここが安全に預かり、私たちにも見えません。', '이메일·구글 로그인을 확인하는 곳. 비밀번호는 여기서 안전하게 보관하고, 우리도 볼 수 없어요.', 'Checks email and Google logins. Passwords are kept here safely; even we cannot see them.'],
    free: ['無料：メール・Google ログインは会員数の上限なし（1万人でも10万人でも0円）', '무료: 이메일·구글 로그인은 회원 수 제한 없음 (1만 명이든 10만 명이든 0원)', 'Free: email and Google login with no member limit (10k or 100k, still free)'],
    note: ['ただし①迷惑登録を防ぐため、同じネットから新規登録は1時間に約100人まで ②電話番号（SMS）ログインは有料 ③「Identity Platform」にアップグレードすると無料プランで1日3,000人の上限ができるので、アップグレードはしません。全員の一覧は Firebase コンソール → Authentication で見られます。', '단, ① 스팸 가입을 막으려고 같은 인터넷에서 새 가입은 1시간에 약 100명까지 ② 전화번호(문자) 로그인은 유료 ③ "Identity Platform"으로 업그레이드하면 무료 요금제에서 하루 3,000명 제한이 생기니 업그레이드는 하지 않아요. 전체 가입자 목록은 Firebase 콘솔 → Authentication 에서 볼 수 있어요.', 'But: about 100 new sign-ups an hour from one network (anti-spam); phone (SMS) login costs money; upgrading to “Identity Platform” adds a 3,000-a-day cap on the free plan, so we do not upgrade. See every account in Firebase console → Authentication.'],
  },
  {
    ic: '🔔',
    name: ['通知（Cloud Messaging）', '알림 (Cloud Messaging)', 'Notifications (Cloud Messaging)'],
    like: ['町内放送', '동네 방송', 'The town loudspeaker'],
    what: ['迷子が出たとき、同じ地域の会員のスマホに知らせる仕組み。', '미아가 생기면 같은 지역 회원 휴대폰에 알려 주는 기능.', 'Alerts members in the same area when a pet goes missing.'],
    free: ['送信は無料。ただし自動で送る小さなプログラムは有料プラン（Blaze）が必要', '보내는 건 무료. 단, 자동으로 보내 주는 작은 프로그램은 유료 요금제(Blaze)가 필요', 'Sending is free, but the small program that sends automatically needs the Blaze plan.'],
    note: ['いまは「お休み中」。設定タブで鍵を入れ、Blaze にしたら動きます。', '지금은 "꺼져 있음". 설정 탭에서 키를 넣고 Blaze로 바꾸면 작동해요.', 'Currently off. Works after adding the key in Settings and switching to Blaze.'],
  },
];

// 자주 묻는 질문（누르면 펼쳐짐）
export const FAQ = [
  [['サーバーって何？', '서버가 뭐예요?', 'What is a server?'],
    ['24時間つけっぱなしの、遠くにあるコンピューターです。私たちは Google のコンピューター（Firebase）を借りています。自分で機械を買ったり、電源を管理したりする必要はありません。', '24시간 켜져 있는, 멀리 있는 컴퓨터예요. 우리는 구글의 컴퓨터(Firebase)를 빌려 쓰고 있어요. 직접 기계를 사거나 전원을 관리할 필요가 없어요.', 'A computer far away that is on 24/7. We rent Google’s (Firebase), so there is no machine to buy or look after.']],
  [['データベースって何？', '데이터베이스가 뭐예요?', 'What is a database?'],
    ['情報をきちんと整理してしまう「デジタルの引き出し」です。たとえば「タグ TEST0000 の子はモカ、写真はこれ、電話はこれ」のように入っています。QR を読むと、この引き出しから必要な分だけ取り出して画面に出します。', '정보를 정리해서 넣어 두는 "디지털 서랍장"이에요. 예를 들어 "태그 TEST0000 아이는 모카, 사진은 이것, 전화는 이것"처럼 들어 있어요. QR을 찍으면 이 서랍에서 필요한 것만 꺼내 화면에 보여 줘요.', 'A tidy “digital drawer”: e.g. “tag TEST0000 is Moka, this photo, this phone number”. Scanning a QR takes just what is needed and shows it.']],
  [['「読む」「書く」って？', '"읽기"·"쓰기"가 뭐예요?', 'What are “reads” and “writes”?'],
    ['引き出しを開けて見るのが「読む」、しまう・直すのが「書く」です。QR を1回読むと「読む」が最大7回。プロフィールを保存すると「書く」が数回。1日5万回読めるので、1日約7,000回スキャンまで無料です。', '서랍을 열어 보는 게 "읽기", 넣거나 고치는 게 "쓰기"예요. QR 한 번 찍으면 읽기 최대 7번, 프로필 저장은 쓰기 몇 번. 하루 5만 번 읽을 수 있어서 하루 약 7,000번 스캔까지 무료예요.', 'Opening the drawer is a read; putting in or changing is a write. One QR scan ≈ up to 7 reads, so 50k reads ≈ 7,000 scans a day for free.']],
  [['無料の量をこえたら？', '무료 한도를 넘으면 어떻게 돼요?', 'What if we go over the free tier?'],
    ['今の無料プラン（Spark）では料金は一切かかりません。その日の残り時間だけ止まり、毎日（日本時間の夕方5時ごろ）また使えるようになります。保存スペース 1GB は毎日リセットされないので、80% を超えたら有料プランを考えます。', '지금 무료 요금제(Spark)에서는 돈이 절대 나가지 않아요. 그날 남은 시간 동안만 멈추고, 매일(한국·일본 시간 오후 5시쯤) 다시 쓸 수 있어요. 저장 공간 1GB는 매일 다시 채워지지 않으니, 80%를 넘으면 유료 요금제를 생각해요.', 'On the free Spark plan nothing is ever charged; it just pauses until the daily reset (around 5pm Japan time). Storage (1GB) does not reset, so consider upgrading past 80%.']],
  [['有料プラン（Blaze）にすると？', '유료 요금제(Blaze)로 바꾸면?', 'What changes on the Blaze plan?'],
    ['無料分はそのままで、こえた分だけ払います。予算アラート（例：500円）を必ず設定します。メダルを売り始めたころなら月0円〜数百円の見込みです。', '무료 분량은 그대로이고, 넘은 만큼만 내요. 예산 알림(예: 5,000원)을 꼭 설정해요. 메달 판매 초기라면 월 0원~몇백 원 정도 예상이에요.', 'The free amounts stay; you pay only for extra. Always set a budget alert. Early on, expect ¥0 to a few hundred yen a month.']],
  [['バックアップは？', '백업은 어떻게 돼요?', 'What about backups?'],
    ['Google のサーバーは何か所にもコピーして守っています。ただ「間違って消した」ときに戻す自動バックアップは、有料プランで設定できます。いまは消す操作を管理者だけにして、確認画面を出しています。', '구글 서버는 여러 곳에 복사해서 지켜요. 다만 "실수로 지운 것"을 되돌리는 자동 백업은 유료 요금제에서 설정할 수 있어요. 지금은 지우는 기능을 관리자만 쓰게 하고, 확인 창을 띄워요.', 'Google keeps copies in several places. Undo-style automatic backups need the Blaze plan; for now only admins can delete, with a confirmation.']],
  [['個人情報で気をつけることは？', '개인정보는 뭘 조심해야 해요?', 'What about personal data?'],
    ['会員のメール・電話・住所は外に出さない、スクリーンショットを人に送らない、管理者はむやみに増やさない。この3つを守ってください。', '회원 이메일·전화·주소를 밖으로 내보내지 않기, 화면 캡처를 남에게 보내지 않기, 관리자를 함부로 늘리지 않기. 이 3가지를 지켜 주세요.', 'Never share members’ emails, phones or addresses; don’t send screenshots; keep the admin list small.']],
];

// 관리자가 할 일（체크리스트）
export const TODO = [
  ['毎日やることはありません。アプリは自動で動きます。', '매일 할 일은 없어요. 앱은 알아서 돌아가요.', 'Nothing to do daily — the app runs on its own.'],
  ['月に1回くらい：売上・注文を確認', '한 달에 한 번쯤: 매출·주문 확인', 'About once a month: check sales and orders'],
  ['月に1回くらい：「使用量」タブが赤くなっていないか見る（80%までは大丈夫）', '한 달에 한 번쯤: "사용량" 탭이 빨갛지 않은지 보기 (80%까지는 괜찮아요)', 'About once a month: glance at the Usage tab (fine until 80%)'],
  ['ひまなときに：おでかけ場所の「確認待ち」を公開・非公開', '시간 날 때: 주변 장소 "확인 대기"를 공개·비공개', 'When you have time: approve pending places'],
  ['アプリが開かない・おかしいときだけ：画面を撮って Claude に送る', '앱이 안 열리거나 이상할 때만: 화면을 찍어서 Claude에게 보내기', 'Only if something breaks: send a screenshot to Claude'],
];

export function serviceCards(extra = {}) {
  return el('div', { class: 'svc-grid' }, SERVICES.map((s, i) => el('div', { class: 'svc' },
    el('div', { class: 'svc-h' }, el('span', { class: 'svc-ic', 'aria-hidden': 'true' }, s.ic),
      el('div', {}, el('b', {}, L(s.name)), el('span', { class: 'svc-like' }, `= ${L(s.like)}`))),
    el('p', {}, L(s.what)),
    el('p', { class: 'svc-free' }, L(s.free)),
    extra[i] || null,
    el('p', { class: 'small' }, L(s.note)))));
}

export function faq() {
  return el('div', { class: 'faq' }, FAQ.map(([q, a]) => el('details', {}, el('summary', {}, L(q)), el('p', {}, L(a)))));
}

export function todo() {
  return el('ul', { class: 'adm-todo' }, TODO.map((x) => el('li', {}, L(x))));
}

// 푸시 알림이 하는 일（설정 카드에 작은 글씨로）
export const PUSH = [
  ['🔔 何をする？', '🔔 무슨 기능?', '🔔 What it does'],
  ['迷子が出たことを、同じ地域の会員のスマホに「災害メール」のように知らせます。', '미아가 생긴 걸 같은 지역 회원 휴대폰에 "재난 문자"처럼 알려 줘요.', 'Tells members in the same area that a pet is missing, like an emergency alert.'],
  ['⏰ いつ届く？', '⏰ 언제 가요?', '⏰ When'],
  ['飼い主がマイページで「迷子モード」をオンにした瞬間に1回。見つかってオフにすると「再会できました」がもう1回。', '주인이 마이페이지에서 "미아 모드"를 켜는 순간 1번. 찾아서 끄면 "다시 만났어요"가 1번 더.', 'Once when an owner turns on missing mode, and once more (“reunited”) when they turn it off.'],
  ['👥 だれに届く？', '👥 누구한테 가요?', '👥 To whom'],
  ['迷子の場所と「住んでいる地域」が同じで、マイページで通知をオンにした会員だけ。相手のスマホの言葉（日・韓・英）で届きます。iPhone はホーム画面に追加した人だけ受け取れます。', '미아 지역과 "사는 지역"이 같고, 마이페이지에서 알림을 켠 회원에게만. 받는 사람 휴대폰 언어(일·한·영)로 가요. 아이폰은 홈 화면에 추가한 사람만 받을 수 있어요.', 'Only members whose area matches and who turned notifications on, in their phone’s language. iPhones need the app added to the home screen.'],
  ['🛠 使うまでの準備', '🛠 켜려면 필요한 것', '🛠 To turn it on'],
  ['① Firebase を有料プラン（Blaze）に（予算アラート設定）② 下に公開鍵を保存 ③ GitHub の変数 FIREBASE_PUSH = on。いまは準備前なので届きません。', '① Firebase를 유료 요금제(Blaze)로 (예산 알림 설정) ② 아래에 공개 키 저장 ③ GitHub 변수 FIREBASE_PUSH = on. 지금은 준비 전이라 알림이 가지 않아요.', '① Switch Firebase to Blaze (set a budget alert) ② save the public key below ③ set the GitHub variable FIREBASE_PUSH = on. Not active yet.'],
  ['💰 費用', '💰 비용', '💰 Cost'],
  ['通知の送信は無料。自動で送るプログラムも月200万回まで無料なので、ほぼ0円です。', '알림 보내기는 무료. 자동으로 보내는 프로그램도 월 200만 번까지 무료라 거의 0원이에요.', 'Sending is free, and the sender program is free up to 2M runs a month — about ¥0.'],
];
export function pushHelp() {
  const rows = [];
  for (let i = 0; i < PUSH.length; i += 2) rows.push(el('div', {}, el('dt', {}, L(PUSH[i])), el('dd', {}, L(PUSH[i + 1]))));
  return el('dl', { class: 'small push-help' }, rows);
}

// 앞으로 관리자 화면에 만들 것（모든 탭 맨 아래）
export const ROADMAP = [
  ['🚨', ['迷子の一覧', '미아 현황 목록', 'Missing-pet list'], ['いま迷子の子・長く続いている迷子をまとめて見る', '지금 미아인 아이, 오래된 미아를 한 번에 보기', 'See current and long-running cases'], 1],
  ['📢', ['お知らせバナー', '공지 배너', 'Notice banner'], ['トップに点検・イベントのお知らせを出す', '첫 화면에 점검·이벤트 공지 띄우기', 'Show maintenance or event notices'], 1],
  ['🔔', ['プッシュ通知をオン', '푸시 알림 켜기', 'Turn on push'], ['有料プラン（Blaze）にしてから', '유료 요금제(Blaze)로 바꾼 뒤', 'After switching to Blaze'], 2],
  ['💬', ['問い合わせ箱', '문의함', 'Inbox'], ['利用者からの質問をまとめて受ける', '사용자 문의를 한곳에 모아 보기', 'Collect user questions'], 2],
  ['👥', ['会員の管理', '회원 관리', 'Members'], ['問題のある会員の停止（個人情報に注意）', '문제 회원 정지 (개인정보 주의)', 'Suspend abusive accounts'], 2],
  ['📈', ['統計グラフ', '통계 그래프', 'Stats'], ['日ごとのスキャン・登録の数', '날짜별 스캔·등록 수', 'Daily scans and registrations'], 3],
  ['🚩', ['通報の処理', '신고 처리', 'Reports'], ['コミュニティを開くときに必要', '커뮤니티 열 때 필요', 'Needed when the community opens'], 3],
  ['💾', ['自動バックアップ', '자동 백업', 'Auto backup'], ['有料プランで毎日コピー', '유료 요금제에서 매일 복사', 'Daily copies on Blaze'], 3],
];
const PRI = { 1: ['次に', '다음 차례', 'Next'], 2: ['そのあと', '그다음', 'Later'], 3: ['いつか', '나중에', 'Someday'] };
export function roadmap(title, help) {
  return el('section', { class: 'card adm-road' }, el('h2', {}, `🗺 ${title}`), el('p', { class: 'small' }, help),
    el('ul', {}, ROADMAP.map(([ic, name, what, p]) => el('li', {},
      el('span', { class: 'rd-ic', 'aria-hidden': 'true' }, ic),
      el('span', {}, el('b', {}, L(name)), ' ', el('span', { class: 'small' }, L(what))),
      el('span', { class: `rd-p p${p}` }, L(PRI[p]))))));
}
