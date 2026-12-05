"""Temporary debug: render the chart/driving GIF frames 3 times, report differing frames and regions."""
import hashlib
import os
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
import screenshots as s  # noqa: E402

base = Path("/tmp/dbg")
with s.sync_playwright() as p:
    browser = p.chromium.launch(args=["--disable-threaded-animation", "--run-all-compositor-stages-before-draw", "--disable-gpu", "--disable-partial-raster"])
    shots = [g for g in s.GIFS if g["file"] in ("chart-dark", "driving-dark", "chart")]
    for rep in range(3):
        os.environ["DEBUG_FRAMES"] = str(base / f"r{rep}")
        for shot in shots:
            s.animate(browser, shot)
    browser.close()
for shot in shots:
    f = shot["file"]
    d0 = base / "r0" / f
    for png in sorted(d0.glob("f*.png")):
        arrs = [np.asarray(Image.open(base / f"r{r}" / f / png.name).convert("RGBA")).astype(int) for r in range(3)]
        h = [hashlib.sha256(a.tobytes()).hexdigest()[:10] for a in arrs]
        line = f"{f} {png.name} {' '.join(h)}"
        for r in (1, 2):
            diff = np.abs(arrs[0] - arrs[r]).max(axis=2)
            if diff.any():
                ys, xs = np.nonzero(diff)
                line += f" | r0-r{r}: n={len(xs)} max={diff.max()} bbox=x{xs.min()}-{xs.max()} y{ys.min()}-{ys.max()}"
                y, x = ys[0], xs[0]
                line += f" px({x},{y})={arrs[0][y, x].tolist()}vs{arrs[r][y, x].tolist()}"
        print(line, flush=True)
