# 잘라 둔 컷(정사각형)들을 4:5 세로 "장(페이지)"으로 묶는다（인스타그램 세로 게시물과 같은 비율, 480×600）.
#   python3 scripts/comic/pages.py <출력폴더> <이름 꼬리(-v2 등, 없으면 "")> <컷폴더1> [컷폴더2 …] -- <배치…>
# 배치（장마다 하나）:
#   a1      컷 하나로 한 장：정사각형 컷의 가운데 80%(폭)를 4:5 로
#   a2|a3   세로로 나눈 장：두 컷의 가운데 40%(폭)만 잘라 좌우로 나란히
#   a5/a6   가로로 나눈 장：두 컷의 가운데(폭 80%·높이 49%)를 위아래로
# 컷 이름：a＝첫 번째 컷폴더, b＝두 번째 … , 숫자＝그 폴더의 n.webp
# 예) ... /tmp/A /tmp/B -- a1 'a2|a3' a4 'a5/a6' b1 b2 b3 b4 b5 b6
import os
import sys
from PIL import Image

args = sys.argv[1:]
cut = args.index('--')
out, tail, dirs, layout = args[0], args[1], args[2:cut], args[cut + 1:]
os.makedirs(out, exist_ok=True)
W = int(os.environ.get('PAGE_W', 480))  # 고화질：PAGE_W=960 → 960×1200
H, GAP = W * 5 // 4, max(8, W // 60)


def cell(name):
    im = Image.open(os.path.join(dirs[ord(name[0]) - 97], f'{name[1:]}.webp')).convert('RGB')
    return im.resize((H, H), Image.LANCZOS)  # 600×600


def center(c, w, h):
    x0, y0 = (H - w) // 2, (H - h) // 2
    return c.crop((x0, y0, x0 + w, y0 + h))


for k, spec in enumerate(layout, 1):
    page = Image.new('RGB', (W, H), 'white')
    if '|' in spec:
        w = (W - GAP) // 2
        for i, n in enumerate(spec.split('|')):
            page.paste(center(cell(n), w, H), (i * (w + GAP), 0))
    elif '/' in spec:
        h = (H - GAP) // 2
        for i, n in enumerate(spec.split('/')):
            page.paste(center(cell(n), W, h), (0, i * (h + GAP)))
    else:
        page = center(cell(spec), W, H)
    page.save(os.path.join(out, f'{k}{tail}.webp'), quality=int(os.environ.get('Q', 82)))
    print(k, spec)
