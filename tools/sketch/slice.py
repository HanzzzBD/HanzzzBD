"""Cuts the reference drawing into transparent ink layers for the animated hero (tools/build.mjs).

Usage: python tools/sketch/slice.py <drawing.png>   -> writes tools/sketch/*.webp and layers.json
Needs Pillow, numpy and scipy. Only re-run it when the drawing changes; the layers are committed.
Every layer is written several times with a slightly different wobble: flipping between them is the
"line boil" of hand-drawn animation.
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, map_coordinates

OUT = Path(__file__).parent
FRAMES = 3
INK = (58, 58, 62)

img = np.asarray(Image.open(sys.argv[1]).convert("L")).astype(float)
H, W = img.shape
alpha = np.clip((240 - img) / (240 - 70), 0, 1) ** 0.85

# Polygons in drawing pixels. Earlier layers claim their ink first; "clouds" get what is left.
ERASE = [  # redrawn as vectors in the hero, so they can move on their own
    [(740, 222), (792, 222), (792, 280), (740, 280)], [(904, 98), (934, 98), (934, 128), (904, 128)],
    [(960, 420), (996, 420), (996, 472), (960, 472)], [(1138, 486), (1160, 486), (1160, 508), (1138, 508)],
    [(1532, 254), (1564, 254), (1564, 294), (1532, 294)], [(1672, 345), (1698, 345), (1698, 374), (1672, 374)],
    [(1956, 92), (1992, 92), (1992, 128), (1956, 128)], [(1840, 0), (2172, 0), (2172, 196), (1928, 170), (1840, 80)],
    [(2130, 190), (2150, 190), (2150, 216), (2130, 216)],
    [(1400, 412), (1400, 396), (1836, 236), (1846, 252)], [(372, 322), (650, 322), (650, 345), (590, 345), (445, 425), (430, 410), (500, 360), (372, 350)],
    [(194, 648), (340, 648), (340, 662), (194, 662)],
    [(1624, 176), (1646, 176), (1646, 198), (1624, 198)], [(1198, 360), (1216, 360), (1216, 376), (1198, 376)],
]
LAYERS = {
    "leaf1": [(225, 268), (306, 268), (306, 332), (225, 332)],
    "leaf2": [(588, 456), (642, 456), (642, 497), (588, 497)],
    "leaf3": [(1692, 118), (1736, 118), (1736, 152), (1692, 152)],
    "leaf4": [(1850, 182), (1926, 182), (1926, 250), (1850, 250)],
    "leaf5": [(1580, 458), (1636, 458), (1636, 491), (1580, 491)],
    "tree": [(0, 0), (790, 0), (790, 205), (450, 267), (226, 264), (90, 262), (30, 338), (0, 350)],
    "moon": [(850, 8), (1642, 8), (1642, 210), (1420, 250), (1230, 335), (850, 352)],
    "lantern": [(214, 520), (252, 520), (252, 630), (214, 630)],
    "roof": [(0, 350), (60, 384), (200, 446), (326, 474), (326, 500), (314, 536), (214, 519), (194, 530), (194, 724), (0, 724)],
    "torii": [(1746, 492), (1960, 466), (2090, 438), (2172, 402), (2172, 470), (2158, 482), (2158, 552), (2104, 562), (2112, 724), (2064, 724), (2060, 572), (1862, 600), (1862, 724), (1812, 724), (1816, 602), (1778, 602), (1778, 572), (1820, 566), (1820, 538), (1768, 530)],
    "bush": [(1925, 724), (1990, 655), (2062, 628), (2104, 632), (2172, 560), (2172, 724)],
    "mountain": [(820, 668), (900, 636), (1110, 590), (1240, 528), (1300, 532), (1411, 472), (1530, 528), (1672, 568), (1672, 582), (1560, 600), (1425, 625), (1400, 648), (1230, 652), (1200, 680), (1000, 690)],
    "cloudsL": [(0, 300), (1130, 480), (1130, 724), (0, 724)],
    "cloudsR": [(1130, 640), (1420, 560), (1640, 490), (1640, 330), (1900, 170), (2172, 170), (2172, 724), (1130, 724)],
}

def mask(poly):
    m = Image.new("L", (W, H), 0)
    ImageDraw.Draw(m).polygon(poly, fill=255)
    return np.asarray(m) > 0

taken = np.zeros((H, W), bool)
for p in ERASE:
    taken |= mask(p)
yy, xx = np.mgrid[0:H, 0:W].astype(float)
disc = np.hypot(xx - 1119, yy - 227)
taken |= (disc > 91) & (disc < 103)  # the moon's outline is redrawn too

rng = np.random.default_rng(7)
wobble = []
for f in range(FRAMES):
    n = [gaussian_filter(rng.standard_normal((H, W)), 9) for _ in range(2)]
    wobble.append([a / a.std() * 0.75 for a in n])

meta, total = {}, 0
for name, poly in LAYERS.items():
    m = mask(poly) & ~taken
    taken |= m
    a = np.where(m, alpha, 0)
    a[a < 0.05] = 0
    ys, xs = np.nonzero(a > 0.12)
    x0, x1, y0, y1 = max(0, xs.min() - 4), min(W, xs.max() + 5), max(0, ys.min() - 4), min(H, ys.max() + 5)
    meta[name] = [int(x0), int(y0), int(x1 - x0), int(y1 - y0)]
    for f in range(FRAMES):
        dy, dx = wobble[f]
        w = map_coordinates(a, [yy + dy, xx + dx], order=1, mode="nearest")[y0:y1, x0:x1]
        rgba = np.zeros((*w.shape, 4), np.uint8)
        rgba[..., :3] = INK
        rgba[..., 3] = np.round(w * 15) * 17  # 16 opacity steps compress far better and look the same
        path = OUT / f"{name}-{f}.webp"
        Image.fromarray(rgba).save(path, "WEBP", quality=60, alpha_quality=70, method=6)
        total += path.stat().st_size
left = np.where(taken, 0, alpha)
print("ink left over:", int((left > 0.2).sum()), "px at", [(int(x), int(y)) for y, x in np.argwhere(left > 0.2)[::200]][:20])
(OUT / "layers.json").write_text(json.dumps(meta))
print(f"{len(LAYERS)} layers, {total / 1024:.0f} KB")
