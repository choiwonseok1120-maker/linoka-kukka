# 격자 그림(4x4 = 16칸, 예전 3x3 = 9칸)을 칸마다 잘라 public/img/quiz/{이름}.webp 로 저장한다.
# 사용법: python3 scripts/slice-grid.py grid.png 이름1 이름2 … 이름16   (건너뛸 칸은 -)
#   이름이 16개면 4x4, 9개면 3x3 으로 자른다.
# 칸 사이의 흰 줄(거터)을 찾아서 자르고, 바깥의 흰 여백은 조금 다듬는다.
# 퀴즈 그림은 화면에서 최대 160px(고화질 화면 320px)로만 보이므로 320px 로 저장한다.
#   → 1024x1024 한 장에 16칸(칸당 약 256px)이면 충분하다. 크게 만들 필요 없음.
import sys
from pathlib import Path
from PIL import Image, ImageStat

OUT = Path(__file__).resolve().parent.parent / 'public' / 'img' / 'quiz'
SIZE = 320


def whiteness(im, axis, pos):
    box = (pos, 0, pos + 1, im.height) if axis == 'x' else (0, pos, im.width, pos + 1)
    st = ImageStat.Stat(im.crop(box).convert('L'))
    return st.mean[0] - st.stddev[0] * 2


def cuts(im, axis, g):
    n = im.width if axis == 'x' else im.height
    out = [0]
    for k in range(1, g):
        c = n * k // g
        w = n // (g * 5)
        best = max(range(c - w, c + w), key=lambda p: whiteness(im, axis, p))
        # 흰 줄의 폭만큼 양쪽으로 넓힌다
        a = b = best
        while a > c - w and whiteness(im, axis, a - 1) > 235:
            a -= 1
        while b < c + w and whiteness(im, axis, b + 1) > 235:
            b += 1
        out += [a, b + 1]
    out.append(n)
    return [(out[i], out[i + 1]) for i in range(0, 2 * g, 2)]


def main():
    src, names = sys.argv[1], sys.argv[2:]
    assert len(names) in (9, 16), '이름 16개(4x4) 또는 9개(3x3)가 필요해요 (건너뛸 칸은 -)'
    g = 4 if len(names) == 16 else 3
    im = Image.open(src).convert('RGB')
    xs, ys = cuts(im, 'x', g), cuts(im, 'y', g)
    OUT.mkdir(parents=True, exist_ok=True)
    for i, name in enumerate(names):
        if name == '-':
            continue
        (x0, x1), (y0, y1) = xs[i % g], ys[i // g]
        cell = im.crop((x0, y0, x1, y1))
        m = max(2, min(cell.size) // 60)  # 테두리 몇 px 정리
        cell = cell.crop((m, m, cell.width - m, cell.height - m))
        s = min(cell.size)
        cell = cell.crop(((cell.width - s) // 2, (cell.height - s) // 2, (cell.width + s) // 2, (cell.height + s) // 2))
        cell.resize((SIZE, SIZE), Image.LANCZOS).save(OUT / f'{name}.webp', 'WEBP', quality=78, method=6)
        print(OUT / f'{name}.webp')


main()
