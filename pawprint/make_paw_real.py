"""Realistic ink-pad paw print: stippled papillae pads + fur streaks.
Pad layout traced from the reference photo of the dog's paw."""
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, zoom, distance_transform_edt as edt
from scipy.spatial import cKDTree

rng = np.random.default_rng(11)
W = H = 2000
S = 2.6
OX, OY = -40, 50
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)


def P(x, y):
    return ((x + OX) * S, (y + OY) * S)


def ell(cx, cy, rx, ry, ang=0.0):
    cx, cy = P(cx, cy)
    rx, ry = rx * S, ry * S
    a = np.deg2rad(ang)
    dx, dy = xx - cx, yy - cy
    u = dx * np.cos(a) + dy * np.sin(a)
    v = -dx * np.sin(a) + dy * np.cos(a)
    return (u / rx) ** 2 + (v / ry) ** 2 < 1


def soft_union(masks, s):
    m = np.any(masks, axis=0).astype(np.float32)
    return gaussian_filter(m, s) > 0.5


def fnoise(scales, weights):
    out = np.zeros((H, W), np.float32)
    for s, w in zip(scales, weights):
        small = rng.standard_normal((H // s + 2, W // s + 2)).astype(np.float32)
        out += w * zoom(small, s, order=3)[:H, :W]
    return out / sum(weights)


def sdf_of(m):
    return (edt(~m) - edt(m)).astype(np.float32)


# ---------------- pads ----------------
pads = [
    (soft_union([ell(338, 198, 57, 74, -8)], 4), 1.00),
    (soft_union([ell(452, 196, 56, 74, 6)], 4), 0.95),
    (soft_union([ell(243, 300, 42, 64, -24)], 4), 0.90),
    (soft_union([ell(556, 296, 46, 68, 22)], 4), 0.92),
    (soft_union([ell(400, 338, 76, 56), ell(400, 400, 128, 58),
                 ell(312, 425, 58, 52, -15), ell(494, 410, 52, 56, 15),
                 ell(400, 446, 82, 46)], 36), 1.00),
    (soft_union([ell(612, 478, 25, 15, -35)], 3), 0.45),
]
all_m = np.any([m for m, _ in pads], axis=0)
sdf_all = sdf_of(all_m)

edge_n = fnoise([40, 12], [1, .5])
press = np.zeros((H, W), np.float32)
for m, strength in pads:
    d = sdf_of(m) + edge_n * 10
    depth = np.sqrt(m.sum() / np.pi)           # pad "radius"
    inner = np.clip(-d / (depth * 0.32), 0, 1)
    p = (0.35 + 0.75 * inner ** 0.7) * strength * (d < 0)
    p += np.clip(1 - np.clip(d, 0, None) / 10, 0, 1) * 0.3 * (d >= 0)  # dissolving rim
    press = np.maximum(press, p)

# uneven pressure: heel lobes and lower parts darker, upper areas lighter
press *= 0.9 + 0.2 * np.clip((yy - 600) / 900, 0, 1)
press *= 1 + 0.16 * fnoise([160, 60], [1, .6])
press = np.clip(press, 0, 1.15)

# ---------------- papillae (cobblestone bumps) ----------------
g = 6.0
gy, gx = np.mgrid[0:H + g:g, 0:W + g:g]
pts = np.stack([gx.ravel(), gy.ravel()], 1).astype(np.float32)
pts += rng.uniform(-0.45, 0.45, pts.shape).astype(np.float32) * g
rad = rng.uniform(0.75, 1.15, len(pts)).astype(np.float32) * g * 0.62
tree = cKDTree(pts)
d, idx = tree.query(np.stack([xx.ravel(), yy.ravel()], 1), k=1, workers=-1)
bump = np.clip(1 - d / rad[idx], 0, 1).reshape(H, W).astype(np.float32)
bump = bump ** 0.8

thr = np.maximum(1.0 - press * 1.05, 0.10)
ink_pad = np.clip((bump - thr) / 0.12, 0, 1)
pores = np.clip((0.12 - bump) / 0.12, 0, 1) * (rng.random((H, W)) < 0.5)
gapfill = np.clip((press - 0.85) / 0.35, 0, 1) * 0.55 * (0.5 + 0.5 * bump) * (1 - pores)
ink_pad = np.maximum(ink_pad, gapfill)  # fills gaps under hard pressure
tone = np.clip(0.35 + 0.6 * np.clip(press, 0, 1.1) + 0.22 * fnoise([140, 45], [1, .6]), 0.3, 1)
ink_pad *= tone

# ---------------- fur streaks ----------------
hull = gaussian_filter(all_m.astype(np.float32), 55) > 0.18
fur_w = np.where(all_m, 0, np.where(hull, 1.0, np.exp(-np.clip(sdf_all, 0, None) / 22) * 0.35))
fur_w *= np.clip(0.6 + 0.6 * fnoise([90], [1]), 0.1, 1.4)
fur_w[sdf_all > 140] = 0
prob = fur_w.ravel() / fur_w.sum()
N = 4200
sel = rng.choice(H * W, N, p=prob)
cy0, cx0 = P(400, 300)
fur = Image.new("L", (W, H), 0)
dr = ImageDraw.Draw(fur)
for k in sel:
    y, x = divmod(k, W)
    base = np.arctan2(y - cy0, x - cx0) + rng.normal(0, 0.55)
    L = rng.uniform(10, 34)
    curv = rng.normal(0, 0.012)
    n = 6
    ptsl = []
    a = base
    px, py = float(x), float(y)
    for _ in range(n):
        ptsl.append((px, py))
        px += np.cos(a) * L / n
        py += np.sin(a) * L / n
        a += curv * L / n
    ptsl.append((px, py))
    val = int(rng.uniform(90, 255))
    dr.line(ptsl, fill=val, width=1)
fur = np.asarray(fur, np.float32) / 255
fur = gaussian_filter(fur, 0.6)
fur *= (rng.random((H, W)) > 0.35)            # broken, grainy strokes
fur = gaussian_filter(fur, 0.4) * 1.3

# loose ink specks
sp = (rng.random((H, W)) < 0.0009 * np.clip(fur_w, 0, 1.2)).astype(np.float32)
sp = gaussian_filter(sp, 0.9) * 5

ink = np.clip(ink_pad + fur * 0.8 + sp, 0, 1)
ink = gaussian_filter(ink, 0.5)
ink *= 1 + 0.06 * gaussian_filter(rng.standard_normal((H, W)).astype(np.float32), 0.7)
ink = np.clip(ink, 0, 1)

# ---------------- output ----------------
paper = np.ones((H, W, 3), np.float32) * np.array([0.985, 0.98, 0.97])
paper += (fnoise([2, 1], [1, .5]) * 0.008)[..., None]
inkc = np.array([0.10, 0.10, 0.11])
img = np.clip(paper * (1 - ink[..., None]) + inkc * ink[..., None], 0, 1)
Image.fromarray((img * 255).astype(np.uint8)).save("paw_real_on_paper.png")

rgba = np.zeros((H, W, 4), np.uint8)
rgba[..., :3] = (inkc * 255).astype(np.uint8)
rgba[..., 3] = (ink * 255).astype(np.uint8)
Image.fromarray(rgba).save("paw_real_transparent.png")
print("done")
