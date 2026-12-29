"""Turns tools/hadrian.jpg into the pencil print pinned to the hero. Usage: python tools/sketch/portrait.py"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter, ImageOps

HERE = Path(__file__).parent
photo = Image.open(HERE.parent / "hadrian.jpg").convert("L").crop((78, 104, 378, 494)).resize((360, 468), Image.LANCZOS)
g = np.asarray(ImageOps.autocontrast(photo, cutoff=1)).astype(float) / 255
# Colour dodge against a blurred negative leaves the contours, as if traced; the tone comes back as hatching.
blur = np.asarray(Image.fromarray((255 * (1 - g)).astype(np.uint8)).filter(ImageFilter.GaussianBlur(7))).astype(float) / 255
line = np.clip(g / np.maximum(1 - blur, 0.04), 0, 1) ** 1.5
yy, xx = np.mgrid[0:g.shape[0], 0:g.shape[1]]
wave = lambda a, p: 0.5 + 0.5 * np.sin((xx * np.cos(a) + yy * np.sin(a)) * 2 * np.pi / p)
tone = np.clip(1 - g, 0, 1)
hatch = 1 - 0.62 * np.clip((tone - 0.38) * 2.2, 0, 1) * wave(0.75, 4.2) - 0.34 * np.clip((tone - 0.72) * 3, 0, 1) * wave(-0.7, 4.6)
soft = 1 - 0.3 * tone
out = np.clip(line * hatch * soft, 0, 1)
ink, paper = np.array([56, 56, 60.0]), np.array([248, 248, 246.0])
Image.fromarray((ink + (paper - ink) * out[..., None]).astype(np.uint8)).save(HERE / "portrait.webp", "WEBP", quality=72, method=6)
print((HERE / "portrait.webp").stat().st_size // 1024, "KB")
