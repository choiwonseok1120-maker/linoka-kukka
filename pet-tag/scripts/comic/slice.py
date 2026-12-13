import sys
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGB'); W, H = im.size
g = im.convert('L')
def white_line(axis, pos):
    if axis == 'x': px = [g.getpixel((pos, y)) for y in range(0, H, 4)]
    else: px = [g.getpixel((x, pos)) for x in range(0, W, 4)]
    return sum(p > 240 for p in px) / len(px) > 0.9
def runs(axis, n):
    L = W if axis == 'x' else H
    wl = [white_line(axis, i) for i in range(L)]
    # content segments
    segs, s = [], None
    for i, w in enumerate(wl + [True]):
        if not w and s is None: s = i
        if w and s is not None:
            if i - s > L // (n * 3): segs.append((s, i))
            s = None
    return segs
xs, ys = runs('x', 2), runs('y', int(sys.argv[3]) if len(sys.argv) > 3 else 3)
print(src, xs, ys)
import os; os.makedirs(out, exist_ok=True)
k = 1
for (y0, y1) in ys:
    for (x0, x1) in xs:
        c = im.crop((x0 + 2, y0 + 2, x1 - 2, y1 - 2))
        SW = int(os.environ.get('SLICE_W', 480))  # 고화질：SLICE_W=960
        c = c.resize((SW, round(SW * c.height / c.width)), Image.LANCZOS)
        c.save(f'{out}/{k}.webp', quality=82); k += 1
