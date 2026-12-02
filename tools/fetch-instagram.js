// Instagram の最新3件を取得して site/insta/ に保存します（GitHub Actions で毎日実行）
// 使い方: BEHOLD_FEED_URL=https://feeds.behold.so/xxxx node tools/fetch-instagram.js
// URL が無い・失敗した場合は何もせず終了（サイトは仮の写真のまま表示されます）
const fs = require('fs');
const path = require('path');

const FEED = process.env.BEHOLD_FEED_URL;
const OUT = path.join(__dirname, '..', 'site', 'insta');

async function main() {
  if (!FEED) { console.log('BEHOLD_FEED_URL 未設定: スキップ'); return; }
  const res = await fetch(FEED);
  if (!res.ok) throw new Error('feed ' + res.status);
  const data = await res.json();
  const list = Array.isArray(data) ? data : (data.posts || []);
  const posts = [];
  for (const p of list) {
    if (posts.length === 3) break;
    const s = p.sizes || {};
    const src = (s.medium && s.medium.mediaUrl) || (s.small && s.small.mediaUrl)
      || p.thumbnailUrl || p.mediaUrl;
    if (!src) continue;
    const img = await fetch(src);
    if (!img.ok) continue;
    fs.mkdirSync(OUT, { recursive: true });
    const name = `${posts.length + 1}.jpg`;
    fs.writeFileSync(path.join(OUT, name), Buffer.from(await img.arrayBuffer()));
    posts.push({
      permalink: p.permalink,
      image: name,
      video: p.mediaType === 'VIDEO',
      caption: (p.prunedCaption || p.caption || '').replace(/\s+/g, ' ').trim(),
    });
  }
  if (posts.length < 3) { console.log('投稿が3件未満: スキップ'); return; }
  fs.writeFileSync(path.join(OUT, 'insta.json'),
    JSON.stringify({ updated: new Date().toISOString(), posts }, null, 2));
  console.log('保存しました:', posts.map(p => p.permalink).join(', '));
}

main().catch(e => { console.log('取得失敗（仮の写真のまま公開）:', e.message); });
