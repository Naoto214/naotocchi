"""Bake a seamless shallow-water field. No photographed or third-party inputs."""
from pathlib import Path

import numpy as np
from PIL import Image

SIZE = 256
y, x = np.mgrid[:SIZE, :SIZE] / SIZE


def periodic_noise(rng, columns, rows, u=x, v=y):
    knots = rng.random((rows, columns))
    px, py = u*columns, v*rows
    ix, iy = np.floor(px).astype(int), np.floor(py).astype(int)
    fx, fy = px-ix, py-iy
    fx, fy = fx*fx*(3-2*fx), fy*fy*(3-2*fy)
    def k(i, j):
        return knots[(iy+j) % rows, (ix+i) % columns]
    return (1-fy)*((1-fx)*k(0,0)+fx*k(1,0)) + fy*((1-fx)*k(0,1)+fx*k(1,1))


def bake():
    rng = np.random.default_rng(6621)
    warp_x, warp_y = periodic_noise(rng, 4, 3), periodic_noise(rng, 3, 5)
    u, v = x+.15*warp_x, y+.17*warp_y
    # Long sandy channels between outcrops, with a little coarse gravel.
    bed = .56*periodic_noise(rng, 6, 4, u, v)+.29*periodic_noise(rng, 13, 11, u, v)
    bed += .15*periodic_noise(rng, 37, 23, u, v)
    bed = np.clip((bed-.25)/.54, 0, 1)
    # Periodic Voronoi boundaries produce a mobile network of refracted light.
    size = 9
    nuclei = rng.uniform(.12, .88, (size, size, 2))
    uv_x, uv_y = (x+.03*warp_y)*size, (y+.045*warp_x)*size
    gx, gy = np.floor(uv_x).astype(int), np.floor(uv_y).astype(int)
    distances = []
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            p = nuclei[(gy+dy) % size, (gx+dx) % size]
            distances.append((gx+dx+p[...,0]-uv_x)**2 + (gy+dy+p[...,1]-uv_y)**2)
    first, second = np.sort(distances, axis=0)[:2]
    light = np.exp(-np.square((np.sqrt(second)-np.sqrt(first))*13))
    # A slowly varying, low-frequency exposure field breaks up individual waves.
    shelter = .75*periodic_noise(rng, 5, 3, u, v)+.25*periodic_noise(rng, 12, 7, u, v)
    image = np.uint8(np.clip(np.stack((bed, light, shelter), axis=-1), 0, 1)*255+.5)
    Image.fromarray(image).save(Path(__file__).parent/'surfaces'/'bay-floor.webp', lossless=True, method=6)


if __name__ == '__main__':
    bake()
