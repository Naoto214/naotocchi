"""Bake a tileable RGB bark field from displaced fibre noise (no source images)."""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

rng = np.random.default_rng(39173)
shape = (256, 512)
y, x = np.indices(shape, dtype=float)


def field(stretch_y, stretch_x):
    v = gaussian_filter(rng.normal(size=shape), (stretch_y, stretch_x), mode="wrap")
    return (v - v.mean()) / v.std()


# Longitudinal fibres wander around old damage. The ripple crosses the tile
# border continuously, so the seam also disappears on a full 360-degree orbit.
warp = 4.5 * field(15, 19) + 1.5 * field(7, 4)
bent = (y + 2.4 * field(8, 16), x + warp)
long = map_coordinates(field(26, 2.4), bent, order=1, mode="grid-wrap")
short = map_coordinates(field(6.4, .74), bent, order=1, mode="grid-wrap")
fine = field(1.3, .45)
cork = field(5.2, 6.5)
plates = np.exp(-((long + .22 * cork) / .32) ** 2)
cracks = np.clip((.8 - .25 * cork) * plates, 0, 1)
laurel = .58 + .080 * long - .29 * cracks + .082 * short + .043 * fine
palm = .56 + .091 * short + .078 * long + .088 * cork + .039 * fine
lichen = np.clip(.46 + .17 * field(9, 11) + .083 * field(2.4, 2.1) + .07 * fine, 0, 1)
rgb = np.clip(np.stack((palm, laurel, lichen), axis=2) * 255 + .5, 0, 255)
out = Path(__file__).with_name("surfaces") / "strand-bark.webp"
Image.fromarray(rgb.astype("uint8")).save(out, "WEBP", quality=92, method=6)
