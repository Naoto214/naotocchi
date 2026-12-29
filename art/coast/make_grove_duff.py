"""Bake a seamless coastal forest-floor field. R is relief, G leaves, B moss."""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter

SIZE = 384
rng = np.random.default_rng(4278)


def field(radius):
    raw = rng.normal(size=(SIZE, SIZE))
    smooth = gaussian_filter(raw, radius, mode="wrap")
    return (smooth - smooth.mean()) / smooth.std()


# Sand grains, decomposing fibres and bryophyte cushions have distinct scales.
grit = field(.72)
soil = field(5.0)
hummock = field(21)
moss = np.clip((hummock + .35 * soil + .17 * grit - .25) / 1.42, 0, 1)
height = .37 + .065 * grit + .057 * soil + .043 * hummock + .12 * moss
bed = Image.fromarray(np.uint8(255 * np.clip(height, 0, 1)))
litter = Image.new("L", (SIZE, SIZE))
relief_draw, leaf_draw = ImageDraw.Draw(bed), ImageDraw.Draw(litter)


def paint(points, elevation, pigment, stroke=0):
    for ox in (-SIZE, 0, SIZE):
        for oy in (-SIZE, 0, SIZE):
            path = [(round(x + ox), round(y + oy)) for x, y in points]
            if stroke:
                relief_draw.line(path, fill=elevation, width=stroke)
                leaf_draw.line(path, fill=pigment, width=stroke)
            else:
                relief_draw.polygon(path, fill=elevation)
                leaf_draw.polygon(path, fill=pigment)


# Follow the fall line in loose drifts. Individual leaves curl, tear and cast
# shallow relief instead of repeating identical black silhouettes.
for i in range(310):
    x, y = rng.uniform(0, SIZE, 2)
    if hummock[int(y), int(x)] > .35 and rng.random() < .67:
        continue
    angle = rng.normal(.85 + .9 * soil[int(y), int(x)], .81)
    forward = np.array([np.cos(angle), np.sin(angle)])
    side = np.array([-forward[1], forward[0]])
    length = rng.uniform(7, 24)
    width = length * rng.uniform(.09, .26)
    bend = rng.uniform(-.26, .26) * length
    base = np.array([x, y])

    def point(t, w):
        return base + forward * length * t + side * (bend * t * t + width * w)

    pigment = int(rng.uniform(95, 232))
    if i % 4 == 0:  # weathered palm fibres and broken petioles
        paint([point(0, 0), point(.45, -.13), point(1.6, 0)], 154, pigment, 1)
        continue
    spine = [point(t, 0) for t in (0, .31, .67, 1)]
    for sign in (-1, 1):
        edges = [point(.73, .60 * sign), point(.42, sign), point(.16, .44 * sign)]
        paint(spine + edges, int(rng.uniform(130, 178)), pigment)
    paint(spine, 185, min(249, pigment + 20), 1)

output = Image.merge("RGB", (bed, litter, Image.fromarray(np.uint8(moss * 255))))
output.save(Path(__file__).with_name("surfaces") / "grove-duff.webp", quality=84, method=6)
