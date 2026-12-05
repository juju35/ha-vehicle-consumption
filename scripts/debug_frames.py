"""Temporary debug: render the dark GIF frames many times, report frames that differ from the first render."""
import base64
import hashlib
import io
import os
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
import screenshots as s  # noqa: E402

base = Path("/tmp/dbg")
names = ("chart-dark", "driving-dark")
shots = [g for g in s.GIFS if g["file"] in names]
ARGS = ["--disable-threaded-animation", "--run-all-compositor-stages-before-draw", "--disable-gpu", "--disable-partial-raster"]
ref = {}


def load(p):
    return np.asarray(Image.open(p).convert("RGBA")).astype(int)


def crop64(a, x0, x1, y0, y1):
    buf = io.BytesIO()
    Image.fromarray(a[y0:y1, x0:x1].astype("uint8")).save(buf, "PNG")
    return base64.b64encode(buf.getvalue()).decode()


k = 0
with s.sync_playwright() as p:
    for launch in range(4):
        browser = p.chromium.launch(args=ARGS)
        for rep in range(3):
            for shot in shots:
                d = base / f"k{k}"
                os.environ["DEBUG_FRAMES"] = str(d)
                s.animate(browser, shot)
                f = shot["file"]
                bad = 0
                for png in sorted((d / f).glob("f*.png")):
                    a = load(png)
                    key = (f, png.name)
                    if key not in ref:
                        ref[key] = a
                        continue
                    diff = np.abs(ref[key] - a).max(axis=2)
                    if diff.any():
                        bad += 1
                        ys, xs = np.nonzero(diff)
                        print(f"DIFF launch{launch} rep{rep} {f} {png.name} n={len(xs)} max={diff.max()} x{xs.min()}-{xs.max()} y{ys.min()}-{ys.max()}", flush=True)
                        if bad <= 2:
                            x0, x1 = max(0, xs.min() - 30), xs.max() + 30
                            y0, y1 = max(0, ys.min() - 30), ys.max() + 30
                            print(f"CROPREF {f} {png.name} {x0} {y0} {crop64(ref[key], x0, x1, y0, y1)}", flush=True)
                            print(f"CROPNEW {f} {png.name} {x0} {y0} {crop64(a, x0, x1, y0, y1)}", flush=True)
                print(f"DONE launch{launch} rep{rep} {f} differing_frames={bad}", flush=True)
                k += 1
        browser.close()
for f in names:
    for png in sorted((Path("/tmp/frames") / f).glob("f*.png")):
        a = load(png)
        print("MAIN", f, png.name, hashlib.sha256(a.astype("uint8").tobytes()).hexdigest()[:12], "same_as_debug" if (ref[(f, png.name)] == a).all() else "DIFF_FROM_DEBUG", flush=True)
