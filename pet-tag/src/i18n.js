// 言語の切り替え（日本語・한국어・English）
// 文言は D に [日本語, 한국어, English] の順で入れる。{name} は差し込み。
export const LANGS = [['ja', '日本語'], ['ko', '한국어'], ['en', 'English']];
const CODES = LANGS.map(([c]) => c);

function detect() {
  try {
    const saved = localStorage.getItem('lang');
    if (CODES.includes(saved)) return saved;
  } catch { /* 保存できない環境 */ }
  for (const l of navigator.languages || [navigator.language || '']) {
    const c = (l || '').slice(0, 2).toLowerCase();
    if (CODES.includes(c)) return c;
  }
  return 'en';
}

export const lang = detect();
const IDX = CODES.indexOf(lang);
export const LANG_IDX = IDX;

const D = {
  // 共通
  brand: ['迷子札', 'QR 이름표', 'QR Pet Tag'],
  loading: ['読み込み中…', '불러오는 중…', 'Loading…'],
  noscript: ['この画面を表示するには JavaScript を有効にしてください。', '이 화면을 보려면 JavaScript를 켜 주세요.', 'Please enable JavaScript to view this page.'],
  loggedInAs: ['ログイン中：{who}（{how}）', '로그인 중: {who} ({how})', 'Signed in as {who} ({how})'],
  emailLogin: ['メール', '이메일', 'email'],
  mypage: ['マイページ', '마이페이지', 'My page'],
  logout: ['ログアウト', '로그아웃', 'Log out'],
  language: ['言語', '언어', 'Language'],
  tagNo: ['タグ番号', '태그 번호', 'Tag number'],
  claimCode: ['登録コード', '등록 코드', 'Registration code'],
  notFoundTitle: ['ページが見つかりません', '페이지를 찾을 수 없습니다', 'Page not found'],
  backHome: ['トップへ戻る', '처음으로 돌아가기', 'Back to home'],

  // トップ
  homeTitle: ['QR 迷子札', 'QR 이름표', 'QR Pet Tag'],
  homeH1: ['QR コードの迷子札', 'QR 코드 미아 방지 이름표', 'QR code pet ID tag'],
  homeLead: [
    '迷子札の QR コードを読み取ると、その子の写真とプロフィール、飼い主への連絡方法が表示されます。見つけてくださった方はログイン不要です。',
    '이름표의 QR 코드를 스캔하면 아이의 사진과 프로필, 보호자 연락 방법이 표시됩니다. 발견한 분은 로그인할 필요가 없습니다.',
    'Scan the QR code on the tag to see the pet\'s photos, profile and how to contact the owner. No login needed for finders.'],
  homeOwners: ['飼い主の方へ', '보호자분들께', 'For owners'],
  homeStep1: ['同封のカードにある「タグ番号」と「登録コード」を用意します。', '함께 들어 있는 카드의 「태그 번호」와 「등록 코드」를 준비합니다.', 'Find the tag number and registration code on the card in the package.'],
  homeStep2: ['下の「迷子札を登録する」から、ログインして登録します。', '아래 「이름표 등록하기」에서 로그인 후 등록합니다.', 'Tap "Register a tag" below, log in and register.'],
  homeStep3: ['写真（最大5枚）とプロフィール、連絡先を入力して保存します。', '사진(최대 5장)과 프로필, 연락처를 입력하고 저장합니다.', 'Add photos (up to 5), a profile and contact details, then save.'],
  homeNote: [
    '引っ越しや電話番号が変わったときも、内容を変えるだけで迷子札はそのまま使えます。迷子になったときは「迷子モード」をオンにしてください。',
    '이사하거나 전화번호가 바뀌어도 내용만 고치면 이름표는 그대로 쓸 수 있습니다. 아이를 잃어버렸을 때는 「미아 모드」를 켜 주세요.',
    'If you move or change your phone number, just update the page — the tag keeps working. If your pet goes missing, turn on "Lost mode".'],
  homeRegister: ['迷子札を登録する', '이름표 등록하기', 'Register a tag'],
  homeEdit: ['マイページ（編集）', '마이페이지 (수정)', 'My page (edit)'],

  homeKicker: ['QR 迷子札', 'QR 이름표', 'QR PET TAG'],
  heroTitle: ['もしもの時、QR がうちの子をおうちへ', '혹시 모를 순간, QR이 우리 아이를 집으로', 'If they ever get lost, the QR brings them home'],
  heroSub: ['首輪の QR を読み取った人が、ボタンひとつで「いまの場所」を飼い主に送れます。電話・LINE ですぐにつながります。', '목걸이 QR을 스캔한 사람이 버튼 하나로 「지금 위치」를 보호자에게 보낼 수 있어요. 전화·LINE으로 바로 연결돼요.', 'Whoever scans the QR can send you their current location with one tap — and call or LINE you right away.'],
  makerH: ['つくった人たち', '만든 사람들', 'Who made this'],
  makerText: ['ペットタトゥーアーティストのふたりが、「うちの子をもっと守りたい」という想いから QR メダルとこのサービスをつくりました。メダルのデザインから製作・販売まで、自分たちで手がけています。', '반려동물 타투 아티스트 두 명이 「우리 아이를 더 지켜주고 싶다」는 마음으로 QR 메달과 이 서비스를 만들었어요. 메달 디자인부터 제작·판매까지 직접 하고 있어요.', 'Two pet tattoo artists made the QR medal and this service to help keep our pets safe. We design, make and sell the medals ourselves.'],
  makerFund: ['最初の販売はクラウドファンディングで行います。', '첫 판매는 크라우드펀딩으로 진행해요.', 'Our first sale will be through crowdfunding.'],
  vsH: ['ふつうの迷子札と、なにがちがうの？', '그냥 이름표랑 뭐가 달라요?', 'How is this different from a regular ID tag?'],
  vsLead: ['電話番号を刻んだ迷子札は、電話がつながらなければそこで終わり。QR メダルは、見つけた人と飼い主を何通りもの方法でつなぎます。', '전화번호를 새긴 이름표는 전화가 안 되면 거기서 끝이에요. QR 메달은 발견한 사람과 보호자를 여러 방법으로 이어줘요.', 'An engraved phone number is useless if the call doesn\'t go through. The QR medal connects the finder with you in many ways.'],
  vsOld: ['ふつうの迷子札', '일반 이름표', 'Regular tag'],
  vsNew: ['QR メダル', 'QR 메달', 'QR medal'],
  vs1T: ['引っ越し・番号変更', '이사·번호 변경', 'Moved or new number'],
  vs1a: ['作り直し', '다시 제작', 'Make a new tag'],
  vs1b: ['スマホでいつでも書きかえ。メダルはそのまま', '휴대폰으로 언제든 수정. 메달은 그대로', 'Edit anytime on your phone — same medal'],
  vs2T: ['電話に出られないとき', '전화를 못 받을 때', 'When you can\'t answer'],
  vs2a: ['つながらずに終わり', '연결 안 되면 끝', 'The chance is lost'],
  vs2b: ['見つけた場所が地図で届き、記録に残る', '발견 위치가 지도로 오고 기록이 남아요', 'The location arrives as a map and is saved'],
  vs3T: ['伝えられる情報', '전할 수 있는 정보', 'Information'],
  vs3a: ['名前と電話番号くらい', '이름과 전화번호 정도', 'Name and a number'],
  vs3b: ['写真5枚・持病やアレルギー・性格・病院', '사진 5장·지병·알레르기·성격·병원', '5 photos, health, allergies, personality, vet'],
  vs4T: ['連絡の方法', '연락 방법', 'Ways to reach you'],
  vs4a: ['電話だけ', '전화만', 'Phone only'],
  vs4b: ['電話・LINE・メール・位置の送信', '전화·LINE·메일·위치 전송', 'Phone, LINE, email, location'],
  vs5T: ['迷子になったとき', '잃어버렸을 때', 'When they go missing'],
  vs5a: ['いつもと同じ表示', '평소와 똑같아요', 'Nothing changes'],
  vs5b: ['迷子モードで「探しています」を大きく表示', '미아 모드로 「찾고 있어요」를 크게 표시', 'Lost mode shows a big "missing" banner'],
  vs6T: ['外国の人が見つけたら', '외국인이 발견하면', 'If a foreigner finds them'],
  vs6a: ['読めないことも', '못 읽을 수도', 'May not understand'],
  vs6b: ['相手のスマホの言語で表示（日・韓・英）', '상대 휴대폰 언어로 표시 (일·한·영)', 'Shown in their phone\'s language (ja/ko/en)'],
  vs7T: ['個人情報', '개인정보', 'Privacy'],
  vs7a: ['番号がいつも見える', '번호가 항상 보여요', 'Number always visible'],
  vs7b: ['見せる連絡先を自分で選べる', '보여줄 연락처를 직접 선택', 'You choose what to show'],
  storyH: ['もしもの時、再会までの4ステップ', '혹시 모를 순간, 다시 만나기까지 4단계', 'From lost to found in 4 steps'],
  st1T: ['「ママ、どこ？」', '「엄마 어디 있지?」', '"Where\'s my mom?"'],
  st1: ['お散歩中にはぐれてしまっても、首輪には QR メダルがついています。', '산책 중 길을 잃어도, 목걸이에는 QR 메달이 달려 있어요.', 'Even if they wander off on a walk, the QR medal is on their collar.'],
  st2T: ['見つけた人が QR を読み取る', '발견한 사람이 QR 스캔', 'A finder scans the QR'],
  st2: ['スマホのカメラをかざすだけ。アプリは不要で、うちの子のページがすぐ開きます。', '휴대폰 카메라만 대면 끝. 앱 없이 우리 아이 페이지가 바로 열려요.', 'Just point a phone camera. No app — your pet\'s page opens right away.'],
  st3T: ['いまの場所が飼い主に届く', '지금 위치가 보호자에게 전송', 'The location reaches you'],
  st3: ['ボタンひとつで、見つけた場所の地図リンクが SMS やメールで届きます。マイページにも記録されます。', '버튼 하나로 발견 위치의 지도 링크가 문자·메일로 와요. 마이페이지에도 기록돼요.', 'One tap sends a map link by SMS or email, and it is saved on your My page.'],
  st4T: ['そして、再会', '그리고, 다시 만남', 'And you\'re together again'],
  st4: ['電話や LINE ですぐに連絡がとれて、うちの子がおうちへ帰ってきます。', '전화나 LINE으로 바로 연락이 닿아 우리 아이가 집으로 돌아와요.', 'You can call or LINE each other right away and bring them home.'],
  walkT: ['今日も、安心して自由にお散歩', '오늘도 안심하고 자유롭게 산책', 'Enjoy carefree walks, every day'],
  walk: ['もしもの備えがあるから、毎日のお散歩をもっと楽しく。', '혹시 모를 순간에 대비했으니, 매일 산책이 더 즐거워요.', 'Being prepared for the unexpected makes every walk more fun.'],
  howH: ['使い方', '이용 방법', 'How it works'],
  how1T: ['読み取る', '스캔', 'Scan'],
  how1: ['見つけた人がスマホのカメラで QR を読み取ります。アプリは不要です。', '발견한 사람이 휴대폰 카메라로 QR을 스캔해요. 앱은 필요 없어요.', 'The finder scans the QR with their phone camera. No app needed.'],
  how2T: ['場所を送る', '위치 공유', 'Share location'],
  how2: ['「いまの場所を知らせる」を押すと、地図の位置が飼い主に届きます。', '「지금 위치 알리기」를 누르면 지도 위치가 보호자에게 전달돼요.', 'One tap sends the spot on a map to the owner.'],
  how3T: ['飼い主につながる', '보호자와 연결', 'Reach the owner'],
  how3: ['電話・LINE・メールですぐ連絡。届いた位置はマイページに記録されます。', '전화·LINE·메일로 바로 연락. 전달된 위치는 마이페이지에 기록돼요.', 'Call, LINE or email right away. Shared spots are saved on your page.'],
  featH: ['特徴', '특징', 'Features'],
  feat1T: ['写真は5枚まで', '사진 최대 5장', 'Up to 5 photos'],
  feat1: ['特徴が伝わる写真で、見つけやすく。', '특징이 잘 보이는 사진으로 찾기 쉽게.', 'Show what makes them easy to recognise.'],
  feat2T: ['迷子モード', '미아 모드', 'Lost mode'],
  feat2: ['オンにすると、ページの一番上に大きくお知らせ。', '켜면 페이지 맨 위에 크게 알려요.', 'A big banner at the top of the page.'],
  feat3T: ['いつでも書き換え', '언제든 수정', 'Update anytime'],
  feat3: ['引っ越しや電話番号の変更も、タグはそのまま。', '이사나 전화번호가 바뀌어도 태그는 그대로.', 'Moved or new number? The tag still works.'],
  feat4T: ['3か国語', '3개 언어', '3 languages'],
  feat4: ['見つけた人のスマホの言語で表示（日本語・한국어・English）。', '발견한 사람의 휴대폰 언어로 표시 (日本語·한국어·English).', 'Shown in the finder\'s language (日本語, 한국어, English).'],
  feat5T: ['見せる情報は自分で', '공개 정보는 직접 선택', 'You choose what\'s shown'],
  feat5: ['入力した連絡先だけが表示されます。', '입력한 연락처만 보여요.', 'Only the contacts you enter are shown.'],
  feat6T: ['見つかった場所の記録', '발견 위치 기록', 'Sighting history'],
  feat6: ['見つけた人が送った場所と時間が、マイページにたまります。', '발견한 사람이 보낸 위치와 시간이 마이페이지에 쌓여요.', 'Locations and times sent by finders are saved for you.'],
  previewH: ['見つけた人にはこう見えます', '발견한 사람에게는 이렇게 보여요', 'What the finder sees'],
  sampleName: ['モカ', '모카', 'Mocha'],
  sampleInfo: ['トイプードル・3歳・東京都世田谷区', '토이푸들 · 3살 · 도쿄도 세타가야구', 'Toy poodle · 3 yrs · Setagaya, Tokyo'],
  sampleCall: ['電話する', '전화하기', 'Call'],
  ctaH: ['迷子札が届いたら', '이름표를 받으면', 'When your tag arrives'],
  ctaText: ['同封のカードの「タグ番号」と「登録コード」で、すぐに登録できます。', '함께 든 카드의 「태그 번호」와 「등록 코드」로 바로 등록할 수 있어요.', 'Register it with the tag number and code on the card inside.'],
  installH: ['ホーム画面に追加', '홈 화면에 추가', 'Add to home screen'],
  installText: ['iPhone は共有ボタン →「ホーム画面に追加」、Android はメニュー →「ホーム画面に追加」で、アプリのように開けます。', 'iPhone은 공유 버튼 → 「홈 화면에 추가」, Android는 메뉴 → 「홈 화면에 추가」를 누르면 앱처럼 열 수 있어요.', 'iPhone: Share → "Add to Home Screen". Android: menu → "Add to Home screen".'],
  tabHome: ['ホーム', '홈', 'Home'],
  tabRegister: ['登録', '등록', 'Register'],
  tabMy: ['マイページ', '마이페이지', 'My page'],

  // ログイン
  login: ['ログイン', '로그인', 'Log in'],
  email: ['メールアドレス', '이메일 주소', 'Email'],
  password: ['パスワード（6文字以上）', '비밀번호 (6자 이상)', 'Password (6+ characters)'],
  toSignup: ['はじめての方は新規登録', '처음이신 분은 회원가입', 'New here? Sign up'],
  toLogin: ['すでに登録済みの方はログイン', '이미 가입하신 분은 로그인', 'Already have an account? Log in'],
  signupLogin: ['新規登録してログイン', '가입하고 로그인', 'Sign up and log in'],
  forgot: ['パスワードを忘れた方', '비밀번호를 잊으셨나요?', 'Forgot password?'],
  forgotNeedEmail: ['メールアドレスを入力してから押してください。', '이메일 주소를 입력한 뒤 눌러 주세요.', 'Enter your email first.'],
  resetSent: ['再設定のメールを送りました。', '비밀번호 재설정 메일을 보냈습니다.', 'We sent you a password reset email.'],
  or: ['または', '또는', 'or'],
  google: ['Google でログイン', 'Google로 로그인', 'Log in with Google'],
  'auth/invalid-email': ['メールアドレスの形式が正しくありません。', '이메일 주소 형식이 올바르지 않습니다.', 'That email address is not valid.'],
  'auth/missing-password': ['パスワードを入力してください。', '비밀번호를 입력해 주세요.', 'Please enter a password.'],
  'auth/weak-password': ['パスワードは6文字以上にしてください。', '비밀번호는 6자 이상으로 해 주세요.', 'Use at least 6 characters.'],
  'auth/email-already-in-use': ['このメールアドレスはすでに登録されています。「ログイン」を選んでください。', '이미 가입된 이메일입니다. 「로그인」을 선택해 주세요.', 'This email is already registered. Please log in.'],
  'auth/invalid-credential': ['メールアドレスまたはパスワードが違います。', '이메일 또는 비밀번호가 틀렸습니다.', 'Wrong email or password.'],
  'auth/wrong-password': ['メールアドレスまたはパスワードが違います。', '이메일 또는 비밀번호가 틀렸습니다.', 'Wrong email or password.'],
  'auth/user-not-found': ['このメールアドレスは登録されていません。「新規登録」を選んでください。', '가입되지 않은 이메일입니다. 「회원가입」을 선택해 주세요.', 'No account with this email. Please sign up.'],
  'auth/too-many-requests': ['試行回数が多すぎます。しばらくしてからお試しください。', '시도 횟수가 너무 많습니다. 잠시 후 다시 시도해 주세요.', 'Too many attempts. Please try again later.'],
  'auth/popup-closed-by-user': ['ログインがキャンセルされました。', '로그인이 취소되었습니다.', 'Login was cancelled.'],
  authUnknown: ['エラーが発生しました（{code}）', '오류가 발생했습니다 ({code})', 'Something went wrong ({code})'],

  // 公開ページ
  petTitle: ['{name}｜迷子札', '{name}｜QR 이름표', '{name} | QR Pet Tag'],
  photoAlt: ['{name}の写真{n}', '{name} 사진 {n}', 'Photo {n} of {name}'],
  lostTitle: ['迷子になっています', '잃어버린 아이입니다', 'This pet is lost'],
  lostDefault: ['見つけてくださった方は、下のボタンから飼い主に連絡をお願いします。', '발견하신 분은 아래 버튼으로 보호자에게 연락 부탁드립니다.', 'If you found this pet, please contact the owner with the buttons below.'],
  f_kind: ['種類', '종류', 'Type'],
  f_sex: ['性別', '성별', 'Sex'],
  f_birthday: ['誕生日', '생일', 'Birthday'],
  f_area: ['住んでいるところ', '사는 곳', 'Home area'],
  f_owner: ['飼い主', '보호자', 'Owner'],
  f_likes: ['好きなもの', '좋아하는 것', 'Likes'],
  f_personality: ['性格', '성격', 'Personality'],
  f_medical: ['気をつけてほしいこと（持病・アレルギー）', '주의해 주세요 (지병·알레르기)', 'Please note (health & allergies)'],
  f_vet: ['かかりつけの動物病院', '다니는 동물병원', 'Vet clinic'],
  f_microchip: ['マイクロチップ番号', '마이크로칩 번호', 'Microchip number'],
  letterTitle: ['見つけてくださった方へ', '발견해 주신 분께', 'To the person who found me'],
  contactTitle: ['飼い主に連絡する', '보호자에게 연락하기', 'Contact the owner'],
  call: ['電話する（{phone}）', '전화하기 ({phone})', 'Call ({phone})'],
  lineBtn: ['LINE で連絡する', 'LINE으로 연락하기', 'Contact via LINE'],
  mailBtn: ['メールで連絡する', '메일로 연락하기', 'Send an email'],
  mailSubject: ['{name}を見つけました', '{name}를 발견했습니다', 'I found {name}'],
  ownerEdit: ['飼い主の方：内容を編集する', '보호자분: 내용 수정하기', 'Owner: edit this page'],
  tagNotFound: ['迷子札が見つかりません', '이름표를 찾을 수 없습니다', 'Tag not found'],
  scanAgain: ['QR コードをもう一度読み取ってください。', 'QR 코드를 다시 스캔해 주세요.', 'Please scan the QR code again.'],
  tagUnknown: ['タグ番号「{id}」は登録されていません。', '태그 번호 「{id}」는 등록되어 있지 않습니다.', 'Tag number "{id}" does not exist.'],
  unclaimedTitle: ['この迷子札はまだ登録されていません', '아직 등록되지 않은 이름표입니다', 'This tag has not been registered yet'],
  unclaimedText: ['飼い主の方は、同封のカードにある登録コードで登録してください。', '보호자분은 함께 들어 있는 카드의 등록 코드로 등록해 주세요.', 'Owners: please register with the code on the card in the package.'],
  registerBtn: ['登録する', '등록하기', 'Register'],
  loadFailed: ['読み込めませんでした', '불러오지 못했습니다', 'Could not load'],
  checkNetwork: ['通信状況を確認して、もう一度お試しください。', '인터넷 연결을 확인하고 다시 시도해 주세요.', 'Please check your connection and try again.'],

  locH: ['この子を見つけた方へ', '이 아이를 발견하셨나요?', 'Found this pet?'],
  locHelp: ['ボタンを押すと、いまの場所（地図の位置）が飼い主に届きます。', '버튼을 누르면 지금 위치(지도 좌표)가 보호자에게 전달돼요.', 'Tap the button to send your current location to the owner.'],
  locNotePh: ['ひとこと（例：コンビニの前で保護しています）', '한마디 (예: 편의점 앞에서 보호하고 있어요)', 'A short note (e.g. I\'m with them outside the convenience store)'],
  locSend: ['いまの場所を飼い主に知らせる', '지금 위치를 보호자에게 알리기', 'Send my location to the owner'],
  locNoGps: ['この端末では位置情報が使えません。', '이 기기에서는 위치 정보를 쓸 수 없어요.', 'Location is not available on this device.'],
  locFinding: ['場所を確認しています…', '위치를 확인하고 있어요…', 'Finding your location…'],
  locSms: ['{name}を見つけました。いまここにいます：{url}', '{name}를 발견했어요. 지금 여기 있어요: {url}', 'I found {name}. We are here: {url}'],
  locSent: ['飼い主に場所を届けました。下のボタンから直接知らせることもできます。', '보호자에게 위치를 전달했어요. 아래 버튼으로 직접 알릴 수도 있어요.', 'Location sent to the owner. You can also message them directly below.'],
  locBySms: ['SMS で場所を送る', '문자로 위치 보내기', 'Send location by SMS'],
  locByMail: ['メールで場所を送る', '메일로 위치 보내기', 'Send location by email'],
  locMap: ['地図で見る', '지도에서 보기', 'Open map'],
  locDenied: ['位置情報の利用が許可されていません。ブラウザの設定で許可してください。', '위치 정보 사용이 허용되지 않았어요. 브라우저 설정에서 허용해 주세요.', 'Location permission was denied. Please allow it in your browser settings.'],
  locFail: ['場所を取得できませんでした。屋外でもう一度お試しください。', '위치를 가져오지 못했어요. 밖에서 다시 시도해 주세요.', 'Could not get your location. Please try again outdoors.'],
  sightH: ['見つけた人から届いた場所（{n}件）', '발견한 사람이 보낸 위치 ({n}건)', 'Locations from finders ({n})'],
  sightHelp: ['QR を読み取った人が「いまの場所を知らせる」で送った位置です。', 'QR을 스캔한 사람이 「지금 위치 알리기」로 보낸 위치예요.', 'Sent by people who scanned the QR and tapped "Send my location".'],
  sightAcc: ['誤差 約{m}m', '오차 약 {m}m', '±{m} m'],
  sightDel: ['削除', '삭제', 'Delete'],
  sightBadge: ['発見位置 {n}件', '발견 위치 {n}건', '{n} sightings'],
  showCode: ['コードを見る', '코드 보기', 'Show code'],

  // 登録
  registerLogin: ['登録の前にログインしてください', '등록하기 전에 로그인해 주세요', 'Please log in to register'],
  registerH1: ['迷子札を登録する', '이름표 등록하기', 'Register a tag'],
  registerLead: ['迷子札に同封されたカードの「タグ番号」と「登録コード」を入力してください。', '이름표와 함께 들어 있는 카드의 「태그 번호」와 「등록 코드」를 입력해 주세요.', 'Enter the tag number and registration code from the card in the package.'],
  registerWrong: ['タグ番号または登録コードが違います。カードをもう一度ご確認ください。', '태그 번호 또는 등록 코드가 틀렸습니다. 카드를 다시 확인해 주세요.', 'The tag number or code is wrong. Please check the card again.'],
  registerTaken: ['この迷子札はすでに別のアカウントで登録されています。ご自分で登録した場合は、そのとき使ったアカウント（Google またはメール）でログインし直してください。心当たりがない場合はお問い合わせください。', '이 이름표는 이미 다른 계정으로 등록되어 있어요. 직접 등록하셨다면 그때 쓴 계정(구글 또는 이메일)으로 다시 로그인해 주세요. 짐작 가는 바가 없다면 문의해 주세요.', 'This tag is already registered with another account. If you registered it yourself, log in with the account you used then (Google or email). Otherwise, please contact us.'],
  registerFailed: ['登録できませんでした。通信状況を確認して、もう一度お試しください。', '등록하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.', 'Registration failed. Please check your connection and try again.'],

  // 編集
  editLogin: ['編集するにはログインしてください', '수정하려면 로그인해 주세요', 'Please log in to edit'],
  editNoTag: ['タグ番号がありません。マイページから選んでください。', '태그 번호가 없습니다. 마이페이지에서 선택해 주세요.', 'No tag number. Please choose one from My page.'],
  editDenied: ['この迷子札を編集する権限がありません', '이 이름표를 수정할 권한이 없습니다', 'You cannot edit this tag'],
  editDeniedText: ['まだ登録していない場合は、登録コードで登録してください。', '아직 등록하지 않았다면 등록 코드로 등록해 주세요.', 'If you have not registered it yet, register with your code.'],
  editH1: ['迷子札の内容を編集', '이름표 내용 수정', 'Edit your tag'],
  editNew: ['登録が完了しました。内容を入力して保存してください。', '등록이 완료되었습니다. 내용을 입력하고 저장해 주세요.', 'Registered! Fill in the details and save.'],
  viewPublic: ['公開ページを見る', '공개 페이지 보기', 'View public page'],
  editNotice: ['ここに入力した内容と写真は、QR コードを読み取った人に公開されます。', '여기에 입력한 내용과 사진은 QR 코드를 스캔한 사람에게 공개됩니다.', 'Everything you enter here, including photos, is shown to anyone who scans the QR code.'],
  lostMovedHint: ['迷子モードは、保存したあとマイページからいつでもオンにできます。', '미아 모드는 저장한 뒤 마이페이지에서 언제든 켤 수 있어요.', 'You can turn on lost mode anytime from My page after saving.'],
  lostNeedProfile: ['プロフィールを保存すると、迷子モードが使えるようになります。', '프로필을 저장하면 미아 모드를 쓸 수 있어요.', 'Save the profile first to use lost mode.'],
  lostOn: ['迷子モードをオンにする', '미아 모드 켜기', 'Turn on lost mode'],
  lostOnGo: ['オンにする（公開ページに大きく表示）', '켜기 (공개 페이지에 크게 표시)', 'Turn on (shown large on the public page)'],
  lostOnNow: ['迷子モード オン：公開ページの一番上に表示中', '미아 모드 켜짐: 공개 페이지 맨 위에 표시 중', 'Lost mode ON: shown at the top of the public page'],
  lostOff: ['見つかったのでオフにする', '찾았어요 · 끄기', 'Found — turn off'],
  regionNone: ['選ばない', '선택 안 함', 'Not set'],
  regionPick: ['地域を選ぶ', '지역 선택', 'Choose a region'],
  regionAll: ['すべての地域', '모든 지역', 'All regions'],
  regionEmpty: ['この地域でいま探している子はいません。', '이 지역에서 지금 찾고 있는 아이는 없어요.', 'No pets are being searched for in this region.'],
  regionSaved: ['地域を保存しました。', '지역을 저장했어요.', 'Region saved.'],
  countryJP: ['日本', '일본', 'Japan'],
  countryKR: ['韓国', '한국', 'Korea'],
  myRegion: ['住んでいる地域', '사는 지역', 'Where you live'],
  nearbyH: ['近所で迷子になっている子', '우리 동네에서 찾고 있는 아이', 'Missing pets near you'],
  nearbyNoRegion: ['住んでいる地域を選ぶと、同じ地域で迷子になった子がここに表示されます。見かけたら知らせてあげてください。', '사는 지역을 고르면, 같은 지역에서 잃어버린 아이가 여기에 나와요. 보시면 알려 주세요.', 'Choose where you live to see pets that went missing in your region. Let the owner know if you see one.'],
  nearbyCount: ['{region}でいま {n} 匹を探しています', '{region}에서 지금 {n}마리를 찾고 있어요', '{n} pet(s) missing in {region} right now'],
  nearbyNone: ['{region}でいま探している子はいません。', '{region}에서 지금 찾고 있는 아이는 없어요.', 'No missing pets in {region} right now.'],
  lostWhere: ['迷子になった地域（同じ地域の利用者のマイページに表示されます）', '잃어버린 지역 (같은 지역 회원의 마이페이지에 표시돼요)', 'Region where they went missing (shown to members in that region)'],
  lostRegionNow: ['{region}の利用者のマイページにも表示中', '{region} 회원들의 마이페이지에도 표시 중', 'Shown to members in {region}'],
  shareBtn: ['この子の情報をシェア', '이 아이 소식 공유하기', 'Share this pet'],
  shareText: ['「{name}」を探しています。見かけた方はご連絡ください。', '「{name}」 아이를 찾고 있어요. 보신 분은 연락 부탁드려요.', 'We are looking for {name}. Please contact us if you see them.'],
  shareCopied: ['リンクをコピーしました。カカオトーク・LINE・インスタに貼り付けてください。', '링크를 복사했어요. 카카오톡·LINE·인스타에 붙여넣어 주세요.', 'Link copied. Paste it into KakaoTalk, LINE or Instagram.'],
  shareCopy: ['このリンクをコピーしてください', '이 링크를 복사해 주세요', 'Copy this link'],
  posterBtn: ['迷子チラシ画像を作る', '실종 전단지 이미지 만들기', 'Make a lost-pet poster'],
  posterTitle: ['迷子の子を探しています', '우리 아이를 찾고 있어요', 'LOST PET — PLEASE HELP'],
  posterScan: ['QR で写真と連絡先', 'QR로 사진·연락처 보기', 'Scan for photos & contact'],
  posterSave: ['画像を保存', '이미지 저장', 'Save image'],
  posterSaved: ['保存しました。SNS や印刷に使えます。', '저장했어요. SNS나 인쇄에 쓰세요.', 'Saved. Use it on social media or print it.'],
  lostPublicCheck: ['トップページの「いま探している子たち」と、同じ地域の利用者にも知らせる（だれでも見られます）', '첫 화면 「지금 찾고 있는 아이들」과 같은 지역 회원에게도 알리기 (누구나 볼 수 있어요)', 'Also show on the home page and to members in the same region (anyone can see it)'],
  lostPublicNow: ['トップページの「いま探している子たち」に掲載中', '첫 화면 「지금 찾고 있는 아이들」에 올라가 있어요', 'Listed on the home page'],
  lostListH: ['いま探している子たち', '지금 찾고 있는 아이들', 'Pets we are looking for'],
  lostListHelp: ['見かけたら、カードを押して飼い主に知らせてください。', '보시면 카드를 눌러 보호자에게 알려 주세요.', 'If you see one, tap the card to let the owner know.'],
  demoSpecies: ['犬', '개', 'Dog'],
  demoBreed: ['トイプードル', '토이푸들', 'Toy poodle'],
  demoSex: ['女の子', '여아', 'Girl'],
  demoArea: ['東京都世田谷区', '도쿄도 세타가야구', 'Setagaya, Tokyo'],
  demoOwner: ['さとう', '사토', 'Sato'],
  demoLikes: ['ボール遊び・ささみ', '공놀이 · 닭가슴살', 'Playing ball, chicken jerky'],
  demoLostMsg: ['12月10日の夕方、駒沢公園の近くではぐれました。見かけた方はご連絡ください。', '12월 10일 저녁, 고마자와 공원 근처에서 잃어버렸어요. 보신 분은 연락 부탁드려요.', 'Went missing near Komazawa Park on the evening of Dec 10. Please contact us if you see her.'],
  demoLetter: ['見つけてくださって本当にありがとうございます。こわがりなので、やさしく声をかけてあげてください。', '찾아주셔서 정말 감사해요. 겁이 많으니 부드럽게 말을 걸어 주세요.', 'Thank you so much for finding her. She is shy, so please speak gently.'],
  demoBanner: ['これは見本の画面です', '예시 화면이에요', 'This is a sample page'],
  previewTap: ['タップで実際の画面を見る', '눌러서 실제 화면 보기', 'Tap to see the real screen'],
  lostMode: ['迷子モード', '미아 모드', 'Lost mode'],
  lostCheck: ['迷子になっている（公開ページの一番上に大きく表示します）', '잃어버렸어요 (공개 페이지 맨 위에 크게 표시됩니다)', 'My pet is lost (shown in large text at the top of the public page)'],
  lostWhat: ['迷子になった状況', '잃어버린 상황', 'What happened'],
  lostPlaceholder: ['例：12月10日 夕方に〇〇公園付近ではぐれました。', '예: 12월 10일 저녁, ○○공원 근처에서 잃어버렸습니다.', 'e.g. Went missing near ○○ Park on the evening of Dec 10.'],
  photosH: ['写真（最大{max}枚・1枚目が一番上に表示されます）', '사진 (최대 {max}장 · 첫 번째 사진이 맨 위에 보입니다)', 'Photos (up to {max}; the first one is shown on top)'],
  addPhoto: ['写真を追加（{n}/{max}）', '사진 추가 ({n}/{max})', 'Add photo ({n}/{max})'],
  photoDel: ['写真{n}を削除', '사진 {n} 삭제', 'Delete photo {n}'],
  toFirst: ['先頭へ', '맨 앞으로', 'Move to first'],
  preparing: ['写真を準備しています…', '사진을 준비하고 있습니다…', 'Preparing photos…'],
  photoBad: ['「{file}」は読み込めませんでした。', '「{file}」을(를) 읽지 못했습니다.', 'Could not read "{file}".'],
  profileH: ['プロフィール', '프로필', 'Profile'],
  contactH: ['連絡先（入力したものだけ公開されます）', '연락처 (입력한 것만 공개됩니다)', 'Contact (only what you fill in is shown)'],
  e_name: ['なまえ（必須）', '이름 (필수)', 'Name (required)'],
  e_species: ['種類（犬・猫など）', '종류 (개·고양이 등)', 'Type (dog, cat…)'],
  e_breed: ['品種', '품종', 'Breed'],
  e_sex: ['性別', '성별', 'Sex'],
  e_birthday: ['誕生日', '생일', 'Birthday'],
  e_area: ['住んでいるところ（例：東京都世田谷区）', '사는 곳 (예: 도쿄도 세타가야구)', 'Home area (e.g. Setagaya, Tokyo)'],
  e_ownerName: ['飼い主のお名前', '보호자 이름', 'Owner\'s name'],
  e_likes: ['好きなもの', '좋아하는 것', 'Likes'],
  e_personality: ['性格', '성격', 'Personality'],
  e_medical: ['持病・アレルギー・気をつけてほしいこと（見つけた人に目立つように表示）', '지병·알레르기·주의할 점 (발견한 사람에게 눈에 띄게 표시돼요)', 'Health, allergies & cautions (shown prominently to the finder)'],
  ph_medical: ['例：鶏肉アレルギーなのでおやつはあげないでください／心臓の薬を1日2回飲んでいます／目がよく見えません／暑さに弱いので日陰で休ませてください', '예: 닭고기 알레르기가 있어 간식은 주지 마세요 / 심장약을 하루 2번 먹어요 / 눈이 잘 안 보여요 / 더위에 약하니 그늘에서 쉬게 해주세요', 'e.g. Chicken allergy — please don\'t give treats / Takes heart medicine twice a day / Poor eyesight / Weak in heat, please keep in the shade'],
  ph_personality: ['例：こわがりなので急につかまえると逃げます。名前を呼んでゆっくり近づいてください', '예: 겁이 많아서 갑자기 잡으려 하면 도망가요. 이름을 부르며 천천히 다가와 주세요', 'e.g. Shy — may run if grabbed. Call their name and approach slowly'],
  e_vet: ['かかりつけの動物病院', '다니는 동물병원', 'Vet clinic'],
  e_microchip: ['マイクロチップ番号', '마이크로칩 번호', 'Microchip number'],
  e_letter: ['見つけてくださった方への手紙', '발견해 주신 분께 보내는 편지', 'A letter to whoever finds your pet'],
  e_phone: ['電話番号', '전화번호', 'Phone number'],
  e_line: ['LINE ID または友だち追加 URL', 'LINE ID 또는 친구 추가 URL', 'LINE ID or add-friend URL'],
  e_email: ['メールアドレス', '이메일 주소', 'Email'],
  save: ['保存する', '저장하기', 'Save'],
  saving: ['保存しています…', '저장하고 있습니다…', 'Saving…'],
  saved: ['保存しました。', '저장했습니다.', 'Saved.'],
  saveFailed: ['保存できませんでした。入力内容と通信状況を確認してください。', '저장하지 못했습니다. 입력 내용과 인터넷 연결을 확인해 주세요.', 'Could not save. Please check your entries and connection.'],

  // マイページ
  mypageLogin: ['マイページにログイン', '마이페이지 로그인', 'Log in to My page'],
  noPhoto: ['写真なし', '사진 없음', 'No photo'],
  noName: ['（未入力）', '(미입력)', '(no name)'],
  edit: ['編集', '수정', 'Edit'],
  publicPage: ['公開ページ', '공개 페이지', 'Public page'],
  noTags: ['まだ登録した迷子札はありません。', '아직 등록한 이름표가 없습니다.', 'You have not registered any tags yet.'],

  // 管理画面
  adminTitle: ['管理画面｜迷子札', '관리 화면｜QR 이름표', 'Admin | QR Pet Tag'],
  adminLogin: ['管理者ログイン', '관리자 로그인', 'Admin login'],
  adminH1: ['管理画面', '관리 화면', 'Admin'],
  notAdmin: ['管理者ではありません', '관리자가 아닙니다', 'You are not an admin'],
  notAdminText: ['管理者に追加してもらう必要があります。', '관리자에게 추가해 달라고 요청해야 합니다.', 'Ask an admin to add you.'],
  yourUid: ['あなたのユーザーID：{uid}', '내 사용자 ID: {uid}', 'Your user ID: {uid}'],
  bootstrapH: ['管理者の初期設定', '관리자 초기 설정', 'Admin setup'],
  bootstrapText: ['まだ管理者がいません。このアカウントを最初の管理者にします（一度だけ可能）。', '아직 관리자가 없습니다. 이 계정을 첫 관리자로 등록합니다 (한 번만 가능).', 'There is no admin yet. Make this account the first admin (only once).'],
  bootstrapBtn: ['最初の管理者として登録する', '첫 관리자로 등록하기', 'Become the first admin'],
  popupBlocked: ['ポップアップを許可してください。', '팝업을 허용해 주세요.', 'Please allow pop-ups.'],
  printTitle: ['登録カード', '등록 카드', 'Registration cards'],
  csvBtn: ['CSV をダウンロード（{n}件）', 'CSV 다운로드 ({n}개)', 'Download CSV ({n})'],
  csvUrl: ['QR の URL', 'QR URL', 'QR URL'],
  zipBtn: ['QR 画像をダウンロード（{n}個・ZIP）', 'QR 이미지 다운로드 ({n}개·ZIP)', 'Download QR images ({n}, ZIP)'],
  printBtn: ['登録カードを印刷', '등록 카드 인쇄', 'Print registration cards'],
  genH: ['タグを発行する', '태그 발행하기', 'Issue tags'],
  genHelp: ['タグ番号と登録コードを作り、データベースに登録します。QR には「QR の基本 URL/t/タグ番号」が入ります。独自ドメインを使う場合は、そのドメインにしてください。', '태그 번호와 등록 코드를 만들어 데이터베이스에 저장합니다. QR에는 「QR 기본 URL/t/태그 번호」가 들어갑니다. 우리 도메인을 쓸 경우 그 도메인으로 해 주세요.', 'Creates tag numbers and registration codes. The QR contains "base URL/t/tag number". Use your own domain here if you have one.'],
  genCount: ['発行する数（1〜500）', '발행 개수 (1~500)', 'How many (1–500)'],
  genBatch: ['まとまりの名前（工場への発注ごとなど）', '묶음 이름 (공장 주문 단위 등)', 'Batch name (e.g. per factory order)'],
  genBase: ['QR の基本 URL', 'QR 기본 URL', 'QR base URL'],
  genGo: ['発行する', '발행하기', 'Issue'],
  genWorking: ['{n}件を発行しています…', '{n}개를 발행하고 있습니다…', 'Issuing {n} tags…'],
  genDone: ['{n}件を発行しました。CSV を工場への入稿に、登録カードを同封用に使ってください。', '{n}개를 발행했습니다. CSV는 공장 입고용, 등록 카드는 동봉용으로 쓰세요.', 'Issued {n} tags. Send the CSV to the factory and include the cards in the package.'],
  genFailed: ['発行できませんでした。', '발행하지 못했습니다.', 'Could not issue tags.'],
  reH: ['発行済みのタグを書き出す', '발행한 태그 다시 내보내기', 'Export issued tags'],
  batch: ['まとまりの名前', '묶음 이름', 'Batch name'],
  load: ['読み込む', '불러오기', 'Load'],
  notFound: ['見つかりませんでした。', '찾지 못했습니다.', 'Not found.'],
  histH: ['発行の履歴', '발행 이력', 'Issued tags'],
  histLoad: ['最新にする', '새로고침', 'Refresh'],
  histEmpty: ['まだ発行していません。', '아직 발행한 태그가 없습니다.', 'No tags issued yet.'],
  histTotal: ['合計 {n}個発行・{r}個登録済み', '총 {n}개 발행 · {r}개 등록됨', '{n} issued · {r} registered'],
  histCount: ['{n}個・登録 {r}', '{n}개 · 등록 {r}', '{n} tags · {r} registered'],
  histOwned: ['登録済み', '등록됨', 'Registered'],
  lookupH: ['タグを調べる（問い合わせ対応）', '태그 조회 (문의 대응)', 'Look up a tag (support)'],
  lookupGo: ['調べる', '조회하기', 'Look up'],
  notIssued: ['このタグ番号は発行されていません。', '발행되지 않은 태그 번호입니다.', 'This tag number has not been issued.'],
  release: ['飼い主の登録を解除する', '보호자 등록 해제하기', 'Remove the owner'],
  releaseConfirm: ['登録を解除すると、同じ登録コードで別の方が登録できるようになります。公開ページも削除します。よろしいですか？', '등록을 해제하면 같은 등록 코드로 다른 사람이 등록할 수 있게 됩니다. 공개 페이지도 삭제됩니다. 계속할까요?', 'After removal, someone else can register with the same code, and the public page is deleted. Continue?'],
  resetBtn: ['初期化（登録を解除）', '초기화 (등록 해제)', 'Reset (remove registration)'],
  released: ['解除しました。', '해제했습니다.', 'Removed.'],
  batchLabel: ['まとまり', '묶음', 'Batch'],
  status: ['登録状況', '등록 상태', 'Status'],
  claimedBy: ['登録済み（ユーザーID：{uid}）', '등록됨 (사용자 ID: {uid})', 'Registered (user ID: {uid})'],
  unclaimed: ['未登録', '미등록', 'Not registered'],
  codeHidden: ['（未登録のため表示しません）', '(미등록이라 표시하지 않음)', '(hidden until registered)'],
  petName: ['なまえ', '이름', 'Name'],
  openPublic: ['公開ページを開く', '공개 페이지 열기', 'Open public page'],
  addAdminH: ['管理者を追加する', '관리자 추가하기', 'Add an admin'],
  addAdminHelp: ['追加したい人にこの管理画面へログインしてもらい、表示された「ユーザーID」を入力してください。', '추가할 사람이 이 관리 화면에 로그인하면 나오는 「사용자 ID」를 입력해 주세요.', 'Ask the person to log in to this admin page and enter the "user ID" they see.'],
  uid: ['ユーザーID', '사용자 ID', 'User ID'],
  add: ['追加する', '추가하기', 'Add'],
  added: ['追加しました。', '추가했습니다.', 'Added.'],
  addFailed: ['追加できませんでした。', '추가하지 못했습니다.', 'Could not add.'],
};

export function t(key, vars = {}) {
  const row = D[key];
  const s = row ? (row[IDX] ?? row[0]) : key;
  return s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? vars[k] : `{${k}}`));
}
export const has = (key) => key in D;

export function setLang(code) {
  try { localStorage.setItem('lang', code); } catch { /* 無視 */ }
  location.reload();
}

// HTML の data-i18n="キー" を訳し、上部に言語の選択を出す
function applyPage() {
  document.documentElement.lang = lang;
  for (const e of document.querySelectorAll('[data-i18n]')) e.textContent = t(e.dataset.i18n);
  for (const a of document.querySelectorAll('.tabbar a')) {
    const path = location.pathname.replace(/\.html$/, '').replace(/\/index$/, '/');
    const match = a.dataset.match ? new RegExp(a.dataset.match).test(path) : a.getAttribute('href') === path;
    if (match) a.setAttribute('aria-current', 'page');
  }
  const header = document.querySelector('header.top');
  if (header && !header.querySelector('.lang')) {
    const sel = document.createElement('select');
    sel.className = 'lang';
    sel.setAttribute('aria-label', 'Language / 言語 / 언어');
    for (const [code, name] of LANGS) {
      const o = document.createElement('option');
      o.value = code;
      o.textContent = name;
      o.selected = code === lang;
      sel.append(o);
    }
    sel.addEventListener('change', () => setLang(sel.value));
    header.append(sel);
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applyPage);
else applyPage();
