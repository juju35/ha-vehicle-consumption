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
    shots = [g for g in s.GIFS if g["file"] in ("chart-dark", "driving-dark", "driving")]
    for rep in range(1):
        os.environ["DEBUG_FRAMES"] = str(base / f"r{rep}")
        for shot in shots:
            s.animate(browser, shot)
    browser.close()
import base64
for shot in shots:
    f = shot["file"]
    pngs = sorted((base / "r0" / f).glob("f*.png"))
    for png in pngs:
        a = np.asarray(Image.open(png).convert("RGBA"))
        print("HASH", f, png.name, hashlib.sha256(a.tobytes()).hexdigest()[:12], flush=True)
    for png in (pngs[0], pngs[len(pngs) // 2]):
        print("B64", f, png.name, base64.b64encode(png.read_bytes()).decode(), flush=True)
