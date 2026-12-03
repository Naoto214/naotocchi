"""Measure displacement of textured scenery in paired screenshots from camera.html.

Usage: python verify-framing.py /path/to/private/dist/camera
Requires Pillow, numpy, scipy. The JSON output records ambiguous and obscured views.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.signal import correlate


def luminance(path):
    with Image.open(path) as frame:
        return np.asarray(frame.convert("L"), dtype=float)


def intersects(x, y, radius, box):
    left, top, width, height = box
    return (left - radius < x < left + width + radius and
            top - radius < y < top + height + radius)


def landmarks(first, second, boxes):
    height, width = first.shape
    radius, search = 12, 6
    results = []
    for y in range(round(height * .28), round(height * .65), 30):
        for x in range(radius + search, width - radius - search, 35):
            if any(intersects(x, y, radius + search, box) for box in boxes):
                continue
            patch = first[y-radius:y+radius+1, x-radius:x+radius+1]
            if patch.std() < 8:
                continue
            template = patch - patch.mean()
            r = radius + search
            region = second[y-r:y+r+1, x-r:x+r+1]
            ones = np.ones(patch.shape)
            sums = correlate(region, ones, mode="valid", method="fft")
            squares = correlate(region**2, ones, mode="valid", method="fft")
            norm = np.sqrt(np.maximum(squares - sums**2 / patch.size, 1e-10))
            score = correlate(region, template, mode="valid", method="fft")
            score /= np.linalg.norm(template) * norm
            dy, dx = np.unravel_index(score.argmax(), score.shape)
            if score[dy, dx] >= .9:
                results.append((int(dx)-search, int(dy)-search))
    return results


def main(folder):
    measurements = json.loads((Path(__file__).parent / "camera" / "measurements.json").read_text())
    output = {}
    for key, public in sorted(measurements.items()):
        viewport, edition, region = key.split("/")
        if edition != "public":
            continue
        trial = measurements[f"{viewport}/baseline-game/{region}"]
        for moment, state in public.items():
            boxes = [view[role] for view in (state, trial[moment])
                     for role in ("hero", "partner", "friend")]
            paths = [folder / viewport / name / region / f"{moment}.webp"
                     for name in ("public", "baseline-game")]
            shifts = landmarks(*(luminance(path) for path in paths), boxes)
            output[f"{viewport}/{region}/{moment}"] = {
                "matched": len(shifts), "stationary": shifts.count((0, 0)),
                "displacementsPx": sorted(set(shifts))}
    print(json.dumps(output, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main(Path(sys.argv[1]))
