"""Bake the normal slopes and crevice mask from a moulded Japanese pantile.

One periodic tile across the roof, one lap uphill. The edge mesh samples the
same profile. Usage: python bake-kawara.py /path/to/kawara-relief.webp
"""
from pathlib import Path
import math
import sys
import numpy as np
from PIL import Image

size = 128
# PNG/WebP rows are top-down; WebGL texture v=0 is uploaded from the bottom.
u, v = np.meshgrid((np.arange(size) + .5) / size, 1 - (np.arange(size) + .5) / size)
def height(u, v):
    # A convex roll meets the concave water channel, with an exposed lower lap.
    u = u - .017 * np.sin(2 * np.pi * v)
    roll = .5 + .5 * np.cos(2 * math.pi * u)
    across = .038 + .058 * roll + .142 * roll ** 3
    along = (v + .5) % 1
    lip = .057 * np.exp(-((along - .52) / .075) ** 2) - .032 * np.exp(-((along - .41) / .045) ** 2)
    return across + lip

step = .5 / size
normal_u = -(height(u + step, v) - height(u - step, v)) / (2 * step)
normal_v = -(height(u, v + step) - height(u, v - step)) / (2 * step) * 21 / 23
# Encode signed slopes in RG, keeping an independent soft cavity term in B.
cavity = np.exp(-(((v + .5) % 1 - .42) / .07) ** 2)
cavity += .29 * (1 - (.5 + .5 * np.cos(2 * np.pi * u))) ** 2
packed = np.stack([.5 + np.clip(normal_u, -1.6, 1.6) / 3.2,
                   .5 + np.clip(normal_v, -1.6, 1.6) / 3.2,
                   np.clip(1 - .43 * cavity, 0, 1)], -1)
Image.fromarray(np.rint(packed * 255).astype('uint8'), 'RGB').save(Path(sys.argv[1]), lossless=True, method=6)
