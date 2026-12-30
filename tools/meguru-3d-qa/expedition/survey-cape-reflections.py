"""Compare the three candidate water reflections to the actual rock triangles.

Run with Python, Pillow, Node and Blender installed. Each ray leaving the
water is compared with Blender's BVH at the same range. Point sampling
isolates representation error from display resolution and antialiasing.
"""
import json
from pathlib import Path
import random
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
CAPES = [
    ('market', [-850, -80, -4740], [350, 560, -3920], [0, 1, 2]),
    ('northern', [-8840, -80, -995], [-6740, 560, 480], [2, 1, 0]),
]
HEIGHT_ROWS = 96
TILE_ROWS = 128
WIDTH = 256


def make_elevation(tree, low, extent, axes):
    """Build the front/back mask used by the rejected prototype."""
    import numpy as np
    from mathutils import Vector
    elevations = np.zeros((HEIGHT_ROWS, WIDTH, 4))
    direction = Vector([0, 0, 0])
    direction[axes[2]] = 1
    for row in range(HEIGHT_ROWS):
        for col in range(WIDTH):
            local = low + extent * [(col + .5) / WIDTH, (row + .5) / HEIGHT_ROWS, 0]
            start = Vector(local[axes])
            front = tree.ray_cast(start, direction, extent[2])[0]
            start[axes[2]] = low[2] + extent[2]
            back = tree.ray_cast(start, -direction, extent[2])[0]
            if front is not None and back is not None:
                depths = (np.array([front[axes[2]], back[axes[2]]]) - low[2]) / extent[2]
                elevations[row, col] = [*np.rint(255 * depths) / 255, 0, 1]
    return elevations


def trace_prototypes(origin, ray, low, extent, enter, leave, elevations, columns):
    import numpy as np

    def elevation_at(travel):
        uv = (origin[:2] + travel * ray[:2] - low[:2]) / extent[:2]
        col, row = np.clip((uv * [WIDTH, HEIGHT_ROWS]).astype(int), 0, [WIDTH-1, HEIGHT_ROWS-1])
        return elevations[row, col]

    # The cheapest candidate is a single slice through the two-sided image.
    face = elevation_at(enter + .42 * (leave - enter))
    flat = face[3] > .5
    first_depth = low[2] + extent[2] * face[0 if ray[2] > 0 else 1]
    next_sample = np.clip((first_depth - origin[2]) / ray[2], enter, leave)
    elevation = flat and elevation_at(next_sample)[3] > .5

    # Reproduce the bounded spatial samples used by the water fragment shader.
    occupied = False
    for step in range(8):
        point = origin + ray * (enter + (leave - enter) * (step + .5) / 8)
        uvw = (point - low) / extent
        size = [WIDTH - 1, TILE_ROWS - 1]
        col, row = np.clip(np.rint(uvw[[0, 2]] * size).astype(int), 0, size)
        floor, roof = columns[row, col, :2]
        if min(uvw[1] - floor, roof - uvw[1]) * extent[1] > 2:
            occupied = True
            break
    return {'flat': flat, 'elevation': elevation, 'columns': occupied}


def survey(work):
    import numpy as np
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    source = np.fromfile(work / 'cape.f32', dtype='<f4').reshape(-1, 3)
    vertices, ids = np.unique(source, axis=0, return_inverse=True)
    tree = BVHTree.FromPolygons(vertices.tolist(), ids.reshape(-1, 3).tolist(), all_triangles=True)
    texture = np.fromfile(work / 'columns.rgba', dtype='u1').reshape(2*TILE_ROWS, WIDTH, 4) / 255
    rng = random.Random(57)
    for tile, (name, low, high, axes) in enumerate(CAPES):
        low, high = np.array(low), np.array(high)
        extent = high - low
        center = (high + low) * .5
        elevations = make_elevation(tree, low, extent, axes)
        columns = texture[tile*TILE_ROWS:(tile+1)*TILE_ROWS]
        totals = {name: [0, 0, 0, 0] for name in ('flat', 'elevation', 'columns')}
        for index in range(3200):
            side = 1 if index % 2 else -1
            origin = center + [rng.uniform(-1, 1) * 1230, -center[1] + 3.2,
                               side * (rng.uniform(.50, 1.5) * extent[2] + 120)]
            end = center + extent * [rng.uniform(-.73, .73), rng.uniform(-.49, .60), rng.uniform(-.30, .30)]
            ray = end - origin
            ray /= np.linalg.norm(ray)
            if ray[1] < .01 or abs(ray[2]) < .12:
                continue
            near, far = (low - origin) / ray, (high - origin) / ray
            enter = max(0., np.minimum(near, far).max())
            leave = min(2000., np.maximum(near, far).min())
            if enter > leave or enter > 1800.:
                continue
            expected = tree.ray_cast(Vector(origin[axes]), Vector(ray[axes]), 2000.)[0] is not None
            observed = trace_prototypes(origin, ray, low, extent, enter, leave, elevations, columns)
            for method, actual in observed.items():
                totals[method][2 * int(expected) + int(actual)] += 1
        print(name, json.dumps(totals), '(true open, false rock, missed rock, true rock)')


if __name__ == '__main__':
    if '--' in sys.argv:
        survey(Path(sys.argv[-1]))
    else:
        from PIL import Image
        with tempfile.TemporaryDirectory() as dirname:
            work = Path(dirname)
            subprocess.run(['node', HERE / 'export-cape-bake.mjs', work], check=True)
            with Image.open(HERE.parents[2] / 'art/coast/surfaces/cape-reflection.webp') as plate:
                (work / 'columns.rgba').write_bytes(plate.convert('RGBA').tobytes())
            subprocess.run(['blender', '-b', '-t', '1', '--python-exit-code', '1',
                            '-P', __file__, '--', work], check=True)
