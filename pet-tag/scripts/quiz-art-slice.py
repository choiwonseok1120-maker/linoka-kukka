# 3×2 격자 그림 한 장을 흰 여백으로 잘라 360×360 webp 6장으로 만든다.
# python3 scripts/quiz-art-slice.py <원본.png> <첫 번호> <이름 앞부분>  예) sheet.png 1 d-2026-12-13  → public/img/quiz/d-2026-12-13-1.webp …
import sys
from PIL import Image
import numpy as np
src, first, prefix = sys.argv[1], int(sys.argv[2]), sys.argv[3]
im = Image.open(src).convert('RGB')
nw = np.asarray(im).astype(int).min(axis=2) < 235
def runs(v, minlen=100):
    r, s = [], None
    for i, x in enumerate(list(v) + [False]):
        if x and s is None: s = i
        if not x and s is not None:
            if i - s >= minlen: r.append((s, i))
            s = None
    return r
cols, rows = runs(nw.mean(axis=0) > 0.3), runs(nw.mean(axis=1) > 0.3)
assert len(cols) == 3 and len(rows) == 2, (cols, rows)
k = first
for y0, y1 in rows:
    for x0, x1 in cols:
        c = im.crop((x0, y0, x1, y1)); s = min(c.size)
        c = c.crop(((c.width - s) // 2, (c.height - s) // 2, (c.width - s) // 2 + s, (c.height - s) // 2 + s)).resize((360, 360), Image.LANCZOS)
        c.save(f'public/img/quiz/{prefix}-{k}.webp', quality=82); k += 1
print('ok', first, k - 1)
