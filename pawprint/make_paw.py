"""Ink-pad paw print generator, pad layout traced from the reference photo."""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom

rng = np.random.default_rng(7)
W = H = 2000
S = 2.6          # photo px -> canvas px
OX, OY = -40, 50  # photo -> canvas offset (before scale)

yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)


def P(x, y):
    return ((x + OX) * S, (y + OY) * S)


def ell_sdf(cx, cy, rx, ry, ang=0.0):
    cx, cy = P(cx, cy)
    rx, ry = rx * S, ry * S
    a = np.deg2rad(ang)
    dx, dy = xx - cx, yy - cy
    u = dx * np.cos(a) + dy * np.sin(a)
    v = -dx * np.sin(a) + dy * np.cos(a)
    k = np.sqrt((u / rx) ** 2 + (v / ry) ** 2)
    return (k - 1.0) * min(rx, ry)  # approx signed distance (px)


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def fnoise(scales, weights):
    out = np.zeros((H, W), np.float32)
    for s, w in zip(scales, weights):
        small = rng.standard_normal((H // s + 2, W // s + 2)).astype(np.float32)
        big = zoom(small, s, order=3)[:H, :W]
        out += w * big
    return out / sum(weights)


# ---- pad shapes (photo coordinates) ----
from scipy.ndimage import distance_transform_edt as edt

def union_mask(sdfs, soften=10):
    m = np.min(sdfs, axis=0) < 0
    m = gaussian_filter(m.astype(np.float32), soften * S / 2.6) > 0.5   # round inner notches
    return m

def sdf_of(m):
    return edt(~m) - edt(m)

toe_m = union_mask([ell_sdf(338, 198, 57, 74, -8)], 2) | union_mask([ell_sdf(452, 196, 56, 74, 6)], 2) \
      | union_mask([ell_sdf(243, 300, 42, 64, -24)], 2) | union_mask([ell_sdf(556, 296, 46, 68, 22)], 2)
main_m = union_mask([ell_sdf(400, 338, 76, 56), ell_sdf(400, 400, 128, 58),
                     ell_sdf(312, 425, 58, 52, -15), ell_sdf(494, 410, 52, 56, 15),
                     ell_sdf(400, 446, 82, 46)], 14)
dew_m = union_mask([ell_sdf(612, 478, 25, 15, -35)], 2)
claw_m = union_mask([ell_sdf(362, 82, 6, 9, 10), ell_sdf(418, 80, 6, 9, -8),
                     ell_sdf(238, 184, 5, 8, -25), ell_sdf(545, 186, 5, 8, 20)], 1)
sdf = sdf_of(toe_m | main_m | dew_m).astype(np.float32)
claw_sdf = sdf_of(claw_m).astype(np.float32)

# ---- ragged edges ----
edge_noise = fnoise([50, 14, 4], [1.0, 0.55, 0.3])
sdf_r = sdf + edge_noise * 7
claw_r = claw_sdf + edge_noise * 4

# ---- ink coverage ----
fill = np.clip(0.5 - sdf_r / 2.5, 0, 1)
# slight ink pooling at the rim
rim = np.exp(-((sdf_r + 6) / 7) ** 2) * 0.12
# pressure: uneven, lighter toward top-left and pad tips
pres_n = fnoise([200, 70], [1.0, 0.6])
press = 0.93 + 0.07 * np.tanh(-sdf_r / 40) + 0.06 * pres_n
press -= 0.10 * np.clip((1100 - yy) / 900, 0, 1) * np.clip((1000 - xx) / 800, 0, 1)

# papillae texture: fine pores that print as light speckle
pap = gaussian_filter(rng.standard_normal((H, W)).astype(np.float32), 1.6)
pap = (pap - pap.mean()) / pap.std()
pap_mask = np.clip(0.5 + 0.5 * fnoise([90, 30], [1, .5]) * 2, 0.15, 1)  # pores vary by region
pap_holes = np.clip((pap - 1.35) * 1.5, 0, 1) * pap_mask
blot = fnoise([35, 10], [1.0, 0.6])
blot_holes = np.clip((blot - 1.05) * 1.6, 0, 1)
mott = fnoise([8, 3], [1, .7])
grain = gaussian_filter(rng.standard_normal((H, W)).astype(np.float32), 0.6)

ink = fill * np.clip(press, 0, 1) * 0.94
ink *= 1 - 0.65 * pap_holes
ink *= 1 - 0.55 * blot_holes * np.clip(-sdf_r / 20, 0, 1)
ink *= 1 - 0.08 * np.clip(mott, -1, 1)
ink += rim * fill
ink += grain * 0.04 * fill
claw_ink = np.clip(0.5 - claw_r / 2.5, 0, 1) * 0.35 * (1 - 0.7 * pap_holes)
# claws omitted: ink pads rarely print them
sp = rng.random((H, W)) < 0.000015
spat = gaussian_filter(sp.astype(np.float32), 2.0) * 45
spat *= np.exp(-np.clip(sdf, 0, None) / 30)
ink = np.clip(ink + np.clip(spat, 0, 0.7), 0, 1)

# ---- paper ----
paper = np.ones((H, W, 3), np.float32) * np.array([0.965, 0.95, 0.925])
fib = fnoise([3, 1], [1.0, 0.5]) * 0.015 + fnoise([250], [1.0]) * 0.006
paper += fib[..., None]
inkc = np.array([0.07, 0.07, 0.09])
img = paper * (1 - ink[..., None]) + inkc * ink[..., None]
img = np.clip(img, 0, 1)

Image.fromarray((img * 255).astype(np.uint8)).save("paw_on_paper.png")
rgba = np.zeros((H, W, 4), np.uint8)
rgba[..., :3] = (inkc * 255).astype(np.uint8)
rgba[..., 3] = (ink * 255).astype(np.uint8)
Image.fromarray(rgba).save("paw_transparent.png")
print("done")
