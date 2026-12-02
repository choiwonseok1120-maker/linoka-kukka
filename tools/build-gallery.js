// ギャラリーを作り直すスクリプト
//   node tools/build-gallery.js
// 1) tools/gallery-data.json の写真を Wix から取得
//    - サイト用（最大900px）: site/img/gallery/<アルバム>/<場所>-01.jpg
//    - 元の大きい写真:        archive/gallery-original/<アルバム>/<場所>-01.jpg（GitHubには上げない）
//    既にあるファイルはスキップ（Wix解約後も再実行OK）
// 2) 3言語の index.html の <!-- GALLERY:START --> 〜 <!-- GALLERY:END --> を書き換え
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'gallery-data.json'), 'utf8'));
const WIX = 'https://static.wixstatic.com/media/';
// id は「~mv2.jpg」を省略した形。古い写真は「~mv2_d_1500_2000_s_2.jpg」のように完全なファイル名
const file = id => id.includes('~') ? id : id + '~mv2.jpg';

const LANGS = {
  ja: { file: 'site/index.html', pre: 'img/', hint: '← スワイプ →', count: n => `${n}枚`, open: '拡大して見る' },
  ko: { file: 'site/ko/index.html', pre: '../img/', hint: '← 옆으로 넘겨 보기 →', count: n => `${n}장`, open: '크게 보기' },
  en: { file: 'site/en/index.html', pre: '../img/', hint: '← Swipe →', count: n => `${n} photos`, open: 'View larger' },
};

const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// 写真リストを展開
const photos = [];
for (const a of data.albums) for (const g of a.groups) g.ids.forEach((id, i) => {
  const name = `${g.slug}-${String(i + 1).padStart(2, '0')}.jpg`;
  photos.push({ a, g, id, web: `img/gallery/${a.slug}/${name}`, orig: `archive/gallery-original/${a.slug}/${name}` });
});

async function download(url, dest) {
  const full = path.join(ROOT, dest);
  if (fs.existsSync(full) && fs.statSync(full).size > 0) return 'skip';
  fs.mkdirSync(path.dirname(full), { recursive: true });
  for (let t = 0; t < 3; t++) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(r.status);
      fs.writeFileSync(full, Buffer.from(await r.arrayBuffer()));
      return 'ok';
    } catch (e) { if (t === 2) throw new Error(`${dest}: ${e.message}`); }
  }
}

function jpegSize(file) {
  const b = fs.readFileSync(file);
  let i = 2;
  while (i < b.length) {
    if (b[i] !== 0xFF) { i++; continue; }
    const m = b[i + 1];
    if (m >= 0xC0 && m <= 0xC3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + b.readUInt16BE(i + 2);
  }
  return [900, 900];
}

async function fetchAll() {
  const jobs = [];
  for (const p of photos) {
    jobs.push(() => download(`${WIX}${file(p.id)}/v1/fit/w_900,h_900,q_80/p.jpg`, 'site/' + p.web));
    jobs.push(() => download(`${WIX}${file(p.id)}`, p.orig));
  }
  let n = 0, fail = [];
  const worker = async () => { while (jobs.length) { const j = jobs.shift(); try { await j(); } catch (e) { fail.push(e.message); } if (++n % 50 === 0) console.log(`  ${n} / ${photos.length * 2}`); } };
  await Promise.all(Array.from({ length: 6 }, worker));
  if (fail.length) { console.log('取得失敗:', fail); }
  return fail.length;
}

function html(lang) {
  const L = LANGS[lang];
  const out = [];
  out.push(`  <div class="albums" role="tablist">`);
  data.albums.forEach((a, i) => {
    const n = a.groups.reduce((s, g) => s + g.ids.length, 0);
    out.push(`    <button type="button" role="tab" id="tab-${a.slug}" aria-controls="album-${a.slug}" aria-selected="${i === 0}">${esc(a.tab[lang])}<small>${n}</small></button>`);
  });
  out.push(`  </div>`);
  data.albums.forEach((a, i) => {
    const n = a.groups.reduce((s, g) => s + g.ids.length, 0);
    out.push(`  <div class="album" id="album-${a.slug}" role="tabpanel" aria-labelledby="tab-${a.slug}"${i ? ' hidden' : ''}>`);
    out.push(`    <div class="album__head"><h3>${esc(a.title[lang])}</h3><p>${esc(a.desc[lang])}</p></div>`);
    out.push(`    <div class="gallery__scroll" tabindex="0" aria-label="${esc(a.title[lang])}">`);
    for (const p of photos.filter(p => p.a === a)) {
      const [w, h] = jpegSize(path.join(ROOT, 'site', p.web));
      const place = p.g.place[lang], label = p.g.label[lang];
      const alt = label ? `${place}｜${label}` : place;
      out.push(`      <figure><button type="button" class="zoom" aria-label="${esc(L.open)}"><img src="${L.pre}${p.web.slice(4)}" width="${w}" height="${h}" alt="${esc(alt)}" loading="lazy"></button><figcaption><b>${esc(place)}</b>${esc(label)}</figcaption></figure>`);
    }
    out.push(`    </div>`);
    out.push(`    <p class="swipe-hint">${L.hint}<span>${L.count(n)}</span></p>`);
    out.push(`  </div>`);
  });
  return out.join('\n');
}

(async () => {
  console.log(`写真 ${photos.length}枚を取得中…`);
  const failed = await fetchAll();
  for (const lang of Object.keys(LANGS)) {
    const f = path.join(ROOT, LANGS[lang].file);
    let s = fs.readFileSync(f, 'utf8');
    const A = '<!-- GALLERY:START -->', B = '<!-- GALLERY:END -->';
    if (!s.includes(A)) { console.log('マーカーがありません:', f); continue; }
    s = s.slice(0, s.indexOf(A) + A.length) + '\n' + html(lang) + '\n  ' + s.slice(s.indexOf(B));
    fs.writeFileSync(f, s);
    console.log('更新:', LANGS[lang].file);
  }
  console.log(failed ? `完了（失敗 ${failed}件）` : '完了');
})();
