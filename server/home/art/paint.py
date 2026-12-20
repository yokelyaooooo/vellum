"""Small deterministic painting primitives, used only when re-rendering the plates."""
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parents[1] / "public" / "_yokel"
OUT.mkdir(parents=True, exist_ok=True)
FIELD = np.random.default_rng(20261213).standard_normal((512, 512), dtype=np.float32)


def grid(w, h, x0, x1, y0, y1):
    return np.meshgrid(np.linspace(x0, x1, w, dtype="f"), np.linspace(y0, y1, h, dtype="f"))


def rgb(*values):
    return np.asarray(values, dtype="f")


def saturate(t):
    return np.clip(t, 0, 1)


def smooth(low, high, v):
    t = saturate((v - low) / (high - low))
    return t * t * (3 - 2 * t)


def mix(a, b, amount):
    return a + (b - a) * amount[..., None]


def ramp(y, stops):
    """Piecewise colour ramp in display space."""
    rows = np.array(stops, dtype="f")
    return np.stack([np.interp(y, rows[:, 0], c).astype("f") for c in rows[:, 1:].T], -1)


def noise(x, y, octaves=1, persistence=.51, seed=0):
    x, y = np.broadcast_arrays(x, y)
    result = np.zeros(x.shape, dtype="f")
    px, py = x + 7.13 * seed, y - 13.73 * seed
    amp = 1.
    for i in range(octaves):
        result += amp * cv2.remap(FIELD, px.astype("f"), py.astype("f"), cv2.INTER_CUBIC,
                                  borderMode=cv2.BORDER_WRAP)
        if i + 1 < octaves:
            px, py = 1.62 * px - 1.24 * py + 19, 1.24 * px + 1.62 * py - 37
            amp *= persistence
    return result


def blur(field, sigma):
    return cv2.GaussianBlur(field, (0, 0), sigma)


def film(color, grain=1.55):
    # A shoulder on the highlights keeps colour around the brightest solar flares.
    limit = 206.
    light = np.maximum(color - limit, 0)
    result = np.minimum(limit, color) + (255 - limit) * (1 - np.exp(-light / (255 - limit)))
    rng = np.random.default_rng(423)
    result += rng.standard_normal((*color.shape[:2], 1), dtype="f") * grain
    return np.uint8(np.clip(result + .5, 0, 255))


def save(name, image, quality=91):
    if not isinstance(image, Image.Image):
        image = Image.fromarray(image)
    path = OUT / (name + ".webp")
    image.save(path, "WEBP", quality=quality, method=6)
    print(f"{name:20s} {image.width} x {image.height}   {path.stat().st_size / 1024:.0f} KiB", flush=True)
