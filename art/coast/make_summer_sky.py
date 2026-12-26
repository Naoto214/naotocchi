"""Bake the original angular density and star field for Meguru's coastal sky."""
from pathlib import Path

import numpy as np
from PIL import Image


def make(width=1024, height=256):
    rng = np.random.default_rng(717)
    y, x = np.mgrid[:height, :width]
    phi = (x + .5) * (2 * np.pi / width) - np.pi
    elevation = (1 - (y + .5) / height) * (np.pi / 2)
    a = np.cos(elevation) * np.cos(phi)
    b = np.sin(elevation)
    c = np.cos(elevation) * np.sin(phi)
    # A great-circle dust band follows the sphere even at the 0/360 seam.
    latitude = a * .51 - b * .55 + c * .66
    cloud = np.zeros_like(latitude)
    for frequency, weight in [(4, .44), (9, .28), (17, .15), (38, .08), (77, .035)]:
        direction = rng.normal(size=3)
        cloud += weight * np.sin(frequency * (a * direction[0] + b * direction[1] + c * direction[2]) + rng.uniform(0, 6))
    dust = np.exp(-((latitude - .022 * cloud) / .15)**2) * np.clip(.53 + cloud, .06, 1)
    lane = np.exp(-((latitude - cloud * .025 + .013) / .038)**2)
    dust *= 1 - .7 * lane
    haze = np.exp(-(latitude / .31)**2) * (.56 + .27 * cloud)
    stars = np.zeros_like(latitude)
    for _ in range(3100):
        xx = rng.integers(width)
        yy = min(height - 1, int((1 - np.arcsin(rng.random()) * 2 / np.pi) * height))
        if rng.random() > .29 + .65 * dust[yy, xx]:
            continue
        value = rng.uniform(.24, 1)**1.6
        stars[yy, xx] = max(stars[yy, xx], value)
        if value > .74:
            stars[yy, (xx + 1) % width] = max(stars[yy, (xx + 1) % width], value * .37)
            stars[max(0, yy - 1), xx] = max(stars[max(0, yy - 1), xx], value * .30)
    field = np.stack([dust, haze, stars], axis=-1)
    return Image.fromarray(np.uint8(255 * np.clip(field, 0, 1)))


if __name__ == '__main__':
    make().save(Path(__file__).parent / 'surfaces' / 'summer-sky.webp', lossless=True, method=6)
