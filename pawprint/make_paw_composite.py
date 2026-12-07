"""Composite: warp a real ink paw print onto the dog's own pad layout (thin-plate spline).
usage: python3 make_paw_composite.py <reference_print.png>"""
import sys
import numpy as np
from PIL import Image
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import map_coordinates, gaussian_filter, zoom

ref = np.asarray(Image.open(sys.argv[1]).convert("L"), np.float32) / 255
rh, rw = ref.shape
ink_src = np.clip((0.94 - ref) / 0.72, 0, 1)
ink_src[95:135, 425:470] = 0          # stray blot in the reference, not part of the paw

W = H = 2000
S, OX, OY = 2.6, -40, 50


def P(x, y):
    return ((x + OX) * S, (y + OY) * S)


# (target in dog-photo coords) -> (source in reference print coords)
pairs = [
    ((338, 198), (225, 102)),   # inner-left toe
    ((452, 196), (335, 106)),   # inner-right toe
    ((243, 300), (155, 226)),   # outer-left toe
    ((556, 296), (408, 240)),   # outer-right toe
    ((400, 322), (270, 292)),   # main pad top
    ((312, 425), (178, 398)),   # main pad left lobe
    ((494, 412), (368, 402)),   # main pad right lobe
    ((400, 452), (275, 425)),   # main pad bottom centre
    ((395, 276), (275, 240)),   # gap between toes and main pad (fur)
    # toe tips / bases keep toe proportions
    ((338, 126), (225, 38)), ((340, 266), (240, 172)),
    ((452, 124), (335, 40)), ((450, 264), (330, 175)),
    ((232, 238), (150, 165)), ((258, 360), (175, 290)),
    ((570, 230), (420, 182)), ((540, 360), (395, 298)),
    # main pad lower corners
    ((300, 478), (180, 438)), ((500, 470), (370, 465)),
]
dst = np.array([P(*t) for t, _ in pairs], np.float64)
src = np.array([s for _, s in pairs], np.float64)

# anchor the far field with a least-squares affine so the edges don't fly off
A = np.c_[dst, np.ones(len(dst))]
aff, *_ = np.linalg.lstsq(A, src, rcond=None)
anch = np.array([(x, y) for x in (0, W / 2, W) for y in (0, H / 2, H) if not (x == W / 2 and y == H / 2)])
dst_all = np.vstack([dst, anch])
src_all = np.vstack([src, np.c_[anch, np.ones(len(anch))] @ aff])

tps = RBFInterpolator(dst_all, src_all, kernel="thin_plate_spline", smoothing=0.5)
step = 8
gy, gx = np.mgrid[0:H:step, 0:W:step]
m = tps(np.c_[gx.ravel(), gy.ravel()]).reshape(gy.shape + (2,))
sx = zoom(m[..., 0], step, order=1)[:H, :W]
sy = zoom(m[..., 1], step, order=1)[:H, :W]

ink = map_coordinates(ink_src, [sy, sx], order=3, mode="constant", cval=0)
ink = np.clip(ink, 0, 1)

# dewclaw: a small piece of real pad texture
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
dcx, dcy = P(612, 478)
a = np.deg2rad(-35)
u = (xx - dcx) * np.cos(a) + (yy - dcy) * np.sin(a)
v = -(xx - dcx) * np.sin(a) + (yy - dcy) * np.cos(a)
rx, ry = 25 * S, 15 * S
e = (u / rx) ** 2 + (v / ry) ** 2
# shrink a whole real toe print (edges included) into the dewclaw spot
tex = map_coordinates(ink_src, [240 + (v / ry) * 62, 408 + (u / rx) * 50], order=3, mode="constant")
ink = np.maximum(ink, tex * np.clip((2.0 - e) / 0.7, 0, 1) * 0.85)

# restore crispness lost by upscaling + fine grain
blur = gaussian_filter(ink, 2.0)
ink = np.clip(ink + 0.9 * (ink - blur), 0, 1)
rng = np.random.default_rng(3)
grain = gaussian_filter(rng.standard_normal((H, W)).astype(np.float32), 0.8)
ink = np.clip(ink * (1 + 0.18 * grain), 0, 1)
ink[ink < 0.04] = 0

paper = np.ones((H, W, 3), np.float32) * np.array([0.985, 0.98, 0.97])
inkc = np.array([0.09, 0.09, 0.10])
img = np.clip(paper * (1 - ink[..., None]) + inkc * ink[..., None], 0, 1)
Image.fromarray((img * 255).astype(np.uint8)).save("paw_composite_on_paper.png")
rgba = np.zeros((H, W, 4), np.uint8)
rgba[..., :3] = (inkc * 255).astype(np.uint8)
rgba[..., 3] = (ink * 255).astype(np.uint8)
Image.fromarray(rgba).save("paw_composite_transparent.png")
print("done")
