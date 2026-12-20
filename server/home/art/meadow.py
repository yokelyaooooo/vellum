"""Two passes of backlit grasses; the front one hides the characters' feet."""
import math
import random

import numpy as np
from PIL import Image, ImageDraw

from paint import film, grid, mix, noise, rgb, save, smooth

W, H = 4400, 760
S = H / .30


def crest(x):
    falloff = 1 - np.exp(-(x * 2.91) ** 2)
    highlands = .011 * np.sin(x * 8.3) + .006 * np.sin(x * 24.7) + .004 * np.sin(x * 46)
    return .805 + (.054 + highlands) * falloff


def draw_pass(front):
    rng = random.Random(1729 + int(front))
    uniform = rng.uniform
    x, y = grid(W, H, -1, 1, .70, 1.)
    height = crest(x)
    grain = noise(x * 48, y * 220, 5, .6)
    edge = height + .0017 * grain
    rim = np.exp(-np.abs(y - height) * 109.) * (.66 - .5 * np.abs(x))
    c = mix(rgb(10, 13, 31), rgb(4, 6, 16), smooth(.791, .974, y))
    c += ((rim * .6 + np.maximum(0, grain * .54)) * smooth(.974, .786, y))[..., None] * rgb(8, 6, 9)
    c += rim[..., None] * rgb(126, 69, 30)
    image = Image.fromarray(film(c, 1.4))
    image.putalpha(Image.fromarray(np.uint8((y > edge + (.012 if front else 0)) * 255)))
    brush = ImageDraw.Draw(image)
    skyline = S * (crest(np.linspace(-1, 1, W)) - .70)

    def sprig(u, v, length, bend, thickness, color):
        brush.polygon([(u - thickness, v), (u + bend * .28 - thickness * .55, v - length * .55),
                       (u + bend, v - length), (u + bend * .28 + thickness * .55, v - length * .55),
                       (u + thickness, v)], fill=color)

    for _ in range(3200 if front else 4600):
        center = rng.randrange(W)
        f = center * 2 / W - 1
        hill = skyline[center]
        slope = uniform(-.006, .091 if front else .038)
        base = hill + S * (slope + (.015 if front else .004))
        # A valley breeze bends entire tussocks in the same direction.
        wind = -.18 + .19 * math.sin(f * 37) + .12 * math.cos(f * 144)
        growth = uniform(.25, 1.3) * (.37 + .54 * min(1., abs(f * 6)))
        scale = growth * uniform(.008, .034) * S
        if front:
            scale *= .66
        light = max(0., 1.05 - slope * 26) * math.exp(-abs(f) * 1.61)
        for _ in range(rng.randint(3, 12)):
            u = center + uniform(-10, 10)
            v = base + uniform(-6, 5)
            length = scale * uniform(.43, 1.45)
            bend = length * (wind + uniform(-.61, .61))
            width = uniform(.42, 2.45)
            glow = uniform(.13, 1.) ** 2.5 * light
            value = rng.randint(0, 7)
            color = (8 + value + int(glow * 144), 10 + value + int(glow * 73), 20 + value + int(glow * 23))
            sprig(u, v, length, bend, width, color)
            if uniform(0, 1) < .18 and glow > .1:
                brush.line((u + .13 * bend, v - .28 * length, u + bend, v - length),
                           (int(82 + 140 * glow), int(30 + 115 * glow), int(24 + 88 * glow)))

    for _ in range(530 if not front else 230):
        u = rng.randrange(W)
        f = u * 2 / W - 1
        if abs(f) < .18:
            continue
        slope = uniform(0, .072) if front else uniform(.003, .033)
        length = (.02 + rng.random() ** 2 * .061) * S * (.55 + .6 * abs(f))
        bend = length * uniform(-.64, .43)
        v = skyline[u] + S * slope
        sprig(u, v, length, bend, uniform(.92, 2.25), (21, 17, 31))
        tint = rng.choices([(238, 155, 78), (249, 190, 100), (252, 220, 171),
                            (141, 152, 219), (192, 112, 70)], [1, 3, 2, 3, 3])[0]
        lit = uniform(.33, 1.) * max(.1, 1 - 13 * slope)
        for j in range(rng.randint(5, 22)):
            t = 1 - j * .013
            px = u + (1.6 * t - .6) * bend + uniform(-3, 3)
            py = v - length * t + uniform(-3.4, 3.4)
            col = tuple(int(a * lit * uniform(.6, 1)) + 5 for a in tint)
            r = uniform(.41, 2.34)
            brush.ellipse((px - r, py - r * 1.5, px + r, py + r * 1.5), fill=col)
    save("grass" if front else "ridge", image.resize((3300, 570), Image.Resampling.LANCZOS), 91)


def render():
    draw_pass(False)
    draw_pass(True)


if __name__ == "__main__":
    render()
