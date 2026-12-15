// メニューの開閉
const btn = document.querySelector('.menu-btn');
const nav = document.getElementById('nav');
const labels = {
  ja: ['メニューを開く', 'メニューを閉じる'],
  ko: ['메뉴 열기', '메뉴 닫기'],
  en: ['Open menu', 'Close menu'],
}[document.documentElement.lang] || ['Menu', 'Close'];
const toggle = (open) => {
  btn.setAttribute('aria-expanded', open);
  btn.setAttribute('aria-label', labels[open ? 1 : 0]);
  nav.classList.toggle('is-open', open);
  document.body.style.overflow = open ? 'hidden' : '';
};
btn.addEventListener('click', () => toggle(btn.getAttribute('aria-expanded') !== 'true'));
nav.querySelectorAll('a').forEach(a => a.addEventListener('click', () => toggle(false)));

// スクロールでヘッダーの線と下部ボタンを表示
const header = document.querySelector('.header');
const cta = document.querySelector('.cta-bar');
const contact = document.getElementById('contact');
const onScroll = () => {
  const y = window.scrollY;
  header.classList.toggle('is-scrolled', y > 10);
  const nearContact = contact.getBoundingClientRect().top < window.innerHeight;
  cta.classList.toggle('is-visible', y > 500 && !nearContact);
};
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

// 画面に入ったらふわっと表示
const io = new IntersectionObserver((entries) => {
  entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
}, { rootMargin: '0px 0px -10% 0px' });
document.querySelectorAll('.reveal').forEach(el => io.observe(el));

// Instagram 最新3件（insta/insta.json があれば差し替え、無ければ仮の写真のまま）
const insta = document.querySelector('.insta[data-feed]');
if (insta) {
  fetch(insta.dataset.feed, { cache: 'no-cache' })
    .then(r => r.ok ? r.json() : Promise.reject())
    .then(data => {
      const posts = (data.posts || []).slice(0, 3);
      if (posts.length < 3) return;
      const grid = insta.querySelector('.insta__grid');
      const base = insta.dataset.feed.replace(/insta\.json$/, '');
      grid.replaceChildren(...posts.map(p => {
        const a = document.createElement('a');
        a.href = p.permalink; a.target = '_blank'; a.rel = 'noopener';
        if (p.video) a.className = 'is-video';
        const img = document.createElement('img');
        img.src = base + p.image; img.loading = 'lazy';
        img.alt = (p.caption || grid.dataset.alt).slice(0, 80);
        a.append(img);
        return a;
      }));
    })
    .catch(() => {});
}

// ギャラリー：アルバムのタブ切り替え
const tabs = document.querySelectorAll('.albums [role="tab"]');
tabs.forEach(tab => tab.addEventListener('click', () => {
  tabs.forEach(t => {
    const on = t === tab;
    t.setAttribute('aria-selected', on);
    document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
  });
  const panel = document.getElementById(tab.getAttribute('aria-controls'));
  panel.querySelector('.gallery__scroll').scrollLeft = 0;
}));

// ギャラリー：タップで拡大（左右で前後の写真）
const zooms = document.querySelectorAll('.gallery .zoom, .styles .zoom, .media .zoom');
if (zooms.length && window.HTMLDialogElement) {
  const t = { ja: ['閉じる', '前の写真', '次の写真'], ko: ['닫기', '이전 사진', '다음 사진'], en: ['Close', 'Previous photo', 'Next photo'] }[document.documentElement.lang] || ['Close', 'Prev', 'Next'];
  const lb = document.createElement('dialog');
  lb.className = 'lightbox';
  lb.innerHTML = `<img alt=""><p></p><button class="lb-close" aria-label="${t[0]}">×</button><button class="lb-prev" aria-label="${t[1]}">‹</button><button class="lb-next" aria-label="${t[2]}">›</button>`;
  document.body.append(lb);
  const img = lb.querySelector('img'), cap = lb.querySelector('p');
  let list = [], idx = 0;
  const show = i => {
    idx = (i + list.length) % list.length;
    const fig = list[idx].closest('figure');
    const src = list[idx].querySelector('img');
    img.src = src.currentSrc || src.src; img.alt = src.alt;
    cap.innerHTML = fig.querySelector('figcaption').innerHTML + `<small>${idx + 1} / ${list.length}</small>`;
  };
  zooms.forEach(z => z.addEventListener('click', () => {
    list = [...z.closest('.gallery__scroll, .styles__grid, .media__shots').querySelectorAll('.zoom')];
    show(list.indexOf(z)); lb.showModal();
  }));
  lb.querySelector('.lb-close').onclick = () => lb.close();
  lb.querySelector('.lb-prev').onclick = () => show(idx - 1);
  lb.querySelector('.lb-next').onclick = () => show(idx + 1);
  lb.addEventListener('click', e => { if (e.target === lb) lb.close(); });
  lb.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(idx - 1); if (e.key === 'ArrowRight') show(idx + 1); });
  let x0 = null;
  lb.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1)); x0 = null; });
}

// 상담·신청 버튼 → LINE 팝업 (내용을 미리 채워 LINE 공식 계정으로 보내기)
(() => {
  const btns = document.querySelectorAll('[data-line]');
  if (!btns.length || !window.HTMLDialogElement) return;
  const LINE_ID = '@399fyvno';
  const ADD_URL = 'https://lin.ee/BamOBTk';
  const lang = document.documentElement.lang;
  const T = {
    ja: {
      ui: { kicker: 'LINEでかんたん相談', lead: '下の内容を書きかえて「LINEで送る」を押すと、LINEが開いてメッセージが入力された状態になります。', send: 'LINEで送る', copy: '内容をコピー', copied: 'コピーしました', form: 'フォームに入力して送る', note: 'LINEが開かない場合は、先に友だち追加をしてからもう一度お試しください。', add: '友だち追加', close: '閉じる' },
      wedding: { title: 'ウエディングのご相談', text: '【ウエディングのご相談】\nお名前：\n挙式日：\n会場：\nご希望（ブーケ／ヘッドドレス／会場装花など）：\n素材（生花／アーティフィシャル・プリザーブド）：\nドレスのイメージ（写真もお送りください）：\nご予算：' },
      lesson: { title: '体験レッスン・ワークショップのお申込み', text: '【体験レッスン・ワークショップ申込み】\nお名前：\nご希望のコース（趣味／ディプロマ／ワークショップ）：\nご希望日時（第1希望）：\nご希望日時（第2希望）：\n人数：\nご質問など：' },
      offering: { title: 'お供え花のお見積・ご相談', text: '【お供え花のご相談】\nお名前：\nご用途（お寺・納骨堂・ご自宅など）：\n素材（生花／アーティフィシャル）：\nサイズ・ご予算：\nお届け希望日：' },
    },
    ko: {
      ui: { kicker: 'LINE으로 간편 상담', lead: '아래 내용을 고친 뒤 「LINE으로 보내기」를 누르면 LINE이 열리고 메시지가 입력된 상태가 됩니다.', send: 'LINE으로 보내기', copy: '내용 복사', copied: '복사했어요', form: '양식에 입력해서 보내기', note: 'LINE이 열리지 않으면 먼저 친구 추가를 한 뒤 다시 시도해 주세요.', add: '친구 추가', close: '닫기' },
      wedding: { title: '웨딩 상담', text: '【웨딩 상담】\n성함:\n예식일:\n예식장:\n희망 품목 (부케/헤드드레스/회장 장식 등):\n소재 (생화/아티피셜·프리저브드):\n드레스 이미지 (사진도 보내 주세요):\n예산:' },
      lesson: { title: '체험 레슨·워크숍 신청', text: '【체험 레슨·워크숍 신청】\n성함:\n희망 코스 (취미/디플로마/워크숍):\n희망 일시 (1순위):\n희망 일시 (2순위):\n인원:\n질문:' },
      offering: { title: '추모·공양 꽃 견적·상담', text: '【추모·공양 꽃 상담】\n성함:\n용도 (사찰·납골당·자택 등):\n소재 (생화/아티피셜):\n크기·예산:\n희망 배송일:' },
    },
    en: {
      ui: { kicker: 'Quick chat on LINE', lead: 'Edit the message below and tap “Send on LINE”. LINE opens with your message ready to send.', send: 'Send on LINE', copy: 'Copy text', copied: 'Copied', form: 'Fill in the form instead', note: 'If LINE does not open, add us as a friend first and try again.', add: 'Add friend', close: 'Close' },
      wedding: { title: 'Wedding consultation', text: '[Wedding consultation]\nName:\nWedding date:\nVenue:\nWhat you need (bouquet / headpiece / venue flowers):\nMaterials (fresh / artificial or preserved):\nYour dress (please send photos too):\nBudget:' },
      lesson: { title: 'Trial lesson / workshop booking', text: '[Trial lesson / workshop]\nName:\nCourse (hobby / diploma / workshop):\nPreferred date & time (1st):\nPreferred date & time (2nd):\nNumber of people:\nQuestions:' },
      offering: { title: 'Memorial flowers: quote & consultation', text: '[Memorial flowers]\nName:\nFor (temple / columbarium / home):\nMaterials (fresh / artificial):\nSize & budget:\nDelivery date:' },
    },
  }[lang] || null;
  if (!T) return;

  const dlg = document.createElement('dialog');
  dlg.className = 'line-modal';
  dlg.innerHTML = `
    <div class="line-modal__head"><p>${T.ui.kicker}</p><h3></h3>
      <button type="button" class="line-modal__close" aria-label="${T.ui.close}">×</button></div>
    <div class="line-modal__body">
      <p>${T.ui.lead}</p>
      <textarea aria-label="message"></textarea>
      <button type="button" class="line-modal__send">${T.ui.send}</button>
      <div class="line-modal__sub">
        <button type="button" class="line-modal__copy">${T.ui.copy}</button>
        <a href="#contact" class="line-modal__form">${T.ui.form}</a>
      </div>
      <p class="line-modal__note">${T.ui.note} <a href="${ADD_URL}" target="_blank" rel="noopener">${T.ui.add}</a></p>
    </div>`;
  document.body.append(dlg);
  const title = dlg.querySelector('h3'), ta = dlg.querySelector('textarea'), copyBtn = dlg.querySelector('.line-modal__copy');

  btns.forEach(b => b.addEventListener('click', e => {
    const kind = T[b.dataset.line];
    if (!kind) return;
    e.preventDefault();
    title.textContent = kind.title;
    ta.value = kind.text;
    copyBtn.textContent = T.ui.copy;
    dlg.showModal();
  }));
  dlg.querySelector('.line-modal__close').onclick = () => dlg.close();
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  dlg.querySelector('.line-modal__send').onclick = () => {
    window.open(`https://line.me/R/oaMessage/${encodeURIComponent(LINE_ID)}/?${encodeURIComponent(ta.value)}`, '_blank', 'noopener');
  };
  copyBtn.onclick = async () => {
    try { await navigator.clipboard.writeText(ta.value); } catch { ta.select(); document.execCommand('copy'); }
    copyBtn.textContent = T.ui.copied;
  };
  dlg.querySelector('.line-modal__form').onclick = () => dlg.close();
})();

// 문의 양식 → 입력 내용을 LINE 메시지로 만들어 공식 계정 채팅 열기
(() => {
  const form = document.querySelector('[data-line-form]');
  if (!form) return;
  const LINE_ID = '@399fyvno';
  const lang = document.documentElement.lang;
  const T = {
    ja: { head: '【ホームページからのお問い合わせ】', type: 'お問い合わせ事項', name: 'お名前', email: 'メール', tel: '電話番号', msg: '内容', done: 'LINEが開きます。メッセージを確認して「送信」を押してください。開かない場合は内容をコピーしたので、LINEに貼り付けて送ってください。' },
    ko: { head: '【홈페이지 문의】', type: '문의 항목', name: '성함', email: '이메일', tel: '전화번호', msg: '내용', done: 'LINE이 열립니다. 메시지를 확인하고 「전송」을 눌러 주세요. 열리지 않으면 내용을 복사해 두었으니 LINE에 붙여 넣어 보내 주세요.' },
    en: { head: '[Inquiry from the website]', type: 'Inquiry type', name: 'Name', email: 'Email', tel: 'Phone', msg: 'Message', done: 'LINE will open. Check the message and tap Send. If it does not open, the text has been copied, so paste it into LINE.' },
  }[lang] || null;
  if (!T) return;
  const sep = lang === 'ja' ? '：' : ': ';
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const d = new FormData(form);
    const rows = [T.head];
    for (const k of ['type', 'name', 'email', 'tel']) {
      const v = (d.get(k) || '').trim();
      if (v) rows.push(T[k] + sep + v);
    }
    const msg = (d.get('message') || '').trim();
    if (msg) rows.push(T.msg + sep, msg);
    const text = rows.join('\n');
    try { await navigator.clipboard.writeText(text); } catch {}
    window.open(`https://line.me/R/oaMessage/${encodeURIComponent(LINE_ID)}/?${encodeURIComponent(text)}`, '_blank', 'noopener');
    let note = form.querySelector('.form__done');
    if (!note) { note = document.createElement('p'); note.className = 'form__done'; note.setAttribute('role', 'status'); form.append(note); }
    note.textContent = T.done;
  });
})();
