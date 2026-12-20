"""Offline master render. The web build uses the checked-in plates as-is."""
import sys

from PIL import Image

import companions
import meadow
import sky
import valley
from paint import OUT, save


def derivatives():
    for name in ("valley", "valley-night", "ridge", "grass"):
        im = Image.open(OUT / f"{name}.webp")
        save(f"{name}-tall", im.resize((1540, im.height), Image.Resampling.LANCZOS), 89)

    frame = Image.new("RGBA", (1200, 630))
    for layer, width, height, top, cx in [
        ("eclipse", 1512, 630, 0, 600),
        ("valley", 1200, 315, 252, 600),
        ("ridge", 1200, 189, 441, 600),
        ("lamb", 86, 98, 418, 562),
        ("tail", 86, 84, 435, 645),
        ("cat", 86, 84, 435, 645),
        ("grass", 1200, 189, 441, 600),
    ]:
        plate = Image.open(OUT / f"{layer}.webp").convert("RGBA")
        frame.alpha_composite(plate.resize((width, height), Image.Resampling.LANCZOS), (cx - width // 2, top))
    frame.convert("RGB").save(OUT / "cover.jpg", quality=92, optimize=True)


if __name__ == "__main__":
    if "--derivatives" not in sys.argv:
        for name in ("eclipse", "aurora", "orbit"):
            sky.render(name)
            sky.render(name, portrait=True)
        valley.render()
        meadow.render()
        companions.render()
    derivatives()
