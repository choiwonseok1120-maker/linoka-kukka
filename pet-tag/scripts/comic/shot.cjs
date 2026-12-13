const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const OUT = process.env.OUT || '/tmp/comic-shots'; require('fs').mkdirSync(OUT, { recursive: true });
const [ep, n, name] = process.argv.slice(2).map((x, i) => (i < 2 ? +x : x));
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: +(process.env.VW||384), height: 820 } });
  await p.addInitScript(() => localStorage.setItem('lang', 'ko'));
  await p.goto('http://localhost:8765/community.html'); await p.waitForSelector('.cs-slide');
  for (let k = 0; k < ep; k++) { await p.click('.ep-btn:has-text("다음 사례")'); await p.waitForTimeout(400); }
  const card = p.locator('.comic-card'); const files = [];
  for (let i = 0; i < n; i++) {
    await p.evaluate((i) => { const s = document.querySelector('.cs-strip'); s.scrollLeft = i * s.clientWidth; }, i);
    await p.waitForTimeout(300);
    const f = `${OUT}/${name}-${i}.png`; await card.screenshot({ path: f }); files.push(f);
  }
  await b.close();
  require('child_process').execSync(`python3 -c "
from PIL import Image
fs='${files.join(',')}'.split(',')
ims=[Image.open(f) for f in fs]; w,h=ims[0].size; c=4; r=(len(ims)+c-1)//c
S=Image.new('RGB',(w*c,h*r),'white')
for k,im in enumerate(ims): S.paste(im,((k%c)*w,(k//c)*h))
S.save('${OUT}/${name}-sheet.png')"`);
})();
