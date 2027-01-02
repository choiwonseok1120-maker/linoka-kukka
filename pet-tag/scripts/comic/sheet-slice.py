# 한 장에 4컷(2×2)을 그린 그림을 흰 여백으로 잘라, 컷마다 1024×1536 png 로 만든다(그 뒤 mkpage.py 로 webp).
# python3 scripts/comic/sheet-slice.py <시트.png> <출력1.png> <출력2.png> <출력3.png> <출력4.png>
# 순서: 왼쪽 위 → 오른쪽 위 → 왼쪽 아래 → 오른쪽 아래. 출력 자리에 - 를 쓰면 그 칸은 버린다.
import sys
from PIL import Image
import numpy as np
src, outs = sys.argv[1], sys.argv[2:6]
im = Image.open(src).convert('RGB')
nw = np.asarray(im).astype(int).min(axis=2) < 235
def runs(v, minlen=150):
    r, s = [], None
    for i, x in enumerate(list(v) + [False]):
        if x and s is None: s = i
        if not x and s is not None:
            if i - s >= minlen: r.append((s, i))
            s = None
    return r
cols, rows = runs(nw.mean(axis=0) > 0.3), runs(nw.mean(axis=1) > 0.3)
if len(cols) != 2 or len(rows) != 2:   # 여백을 못 찾으면 반으로 나눈다
    W, H = im.size; cols = [(0, W // 2), (W // 2, W)]; rows = [(0, H // 2), (H // 2, H)]
    print('warn: gutters not found, split in half')
k = 0
for y0, y1 in rows:
    for x0, x1 in cols:
        o = outs[k]; k += 1
        if o == '-': continue
        c = im.crop((x0, y0, x1, y1)); w, h = c.size
        if w / h > 2 / 3: nw_ = int(h * 2 / 3); c = c.crop(((w - nw_) // 2, 0, (w - nw_) // 2 + nw_, h))
        else: nh = int(w * 3 / 2); c = c.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
        c.resize((1024, 1536), Image.LANCZOS).save(o); print('ok', o, c.size)
