"""Paint the two original travellers with distance fields and short fibre strokes."""
import random

import cv2
import numpy as np
from PIL import Image, ImageDraw

from paint import blur, film, grid, mix, noise, rgb, save, smooth


def curve(start, *strokes):
    points = [start]
    t = np.linspace(0, 1, 49)[:, None]
    for stroke in strokes:
        if len(stroke) == 2:
            points.append(stroke)
        else:
            a, b, c = np.array(stroke).reshape(3, 2)
            path = ((1 - t) ** 3 * np.array(points[-1]) + 3 * (1 - t) ** 2 * t * a
                    + 3 * (1 - t) * t ** 2 * b + t ** 3 * c)
            points.extend(path[1:])
    return np.rint(points).astype("i")


class Painter:
    def __init__(self, height):
        self.image = Image.new("RGBA", (544, height))
        self.x, self.y = grid(544, height, 0, 543, 0, height - 1)
        self.random = random.Random(9711)

    def outline(self, *parts):
        mask = np.zeros_like(self.x, dtype="uint8")
        for part in parts:
            if len(part) == 4 and isinstance(part, tuple):
                x, y, a, b = part
                cv2.ellipse(mask, (x, y), (a, b), 0, 0, 360, 1, -1)
            else:
                cv2.fillPoly(mask, [part], 1)
        return cv2.distanceTransform(mask, cv2.DIST_L2, 5) - cv2.distanceTransform(1 - mask, cv2.DIST_L2, 5)

    def layer(self, sdf, shade, hair=0, grain=2):
        pixels = film(shade, grain)
        layer = Image.fromarray(pixels)
        layer.putalpha(Image.fromarray(np.uint8(smooth(-1, 1, sdf) * 255)))
        if hair:
            # Cut the silhouette with individual tufts in the direction of the fur.
            draw = ImageDraw.Draw(layer)
            dy, dx = np.gradient(blur(sdf, 2))
            uniform = self.random.uniform
            rows, cols = np.where((sdf > -.1) & (sdf <= 1.55))
            for i, j in zip(rows, cols):
                u = j - hair * (uniform(.22, 1) * dx[i, j] + uniform(-.22, .22))
                v = i + hair * (uniform(-.3, .9) - .54 * dy[i, j])
                color = tuple(map(int, pixels[i, j])) + (self.random.randint(72, 218),)
                draw.line((j, i, u, v), fill=color)
        self.image.alpha_composite(layer)

    def wool(self, sdf, seed, value, clumps=1., backlight=1.):
        x, y = self.x / clumps, self.y / clumps
        large = noise(x / 24, y / 22, 4, .61, seed)
        small = noise(x / 6 + large * .84, y / 6 - large, 4, .68, seed + 17)
        sdf = blur(sdf, 3) + (4.3 * large + 1.42 * small) * clumps
        # Crimped locks break up the rim; their shaded sides stay cool.
        depth = blur(sdf, 12) + (large * 6 + small * 1.88) * clumps
        dy, dx = np.gradient(depth)
        sheen = (dy - .38 * dx) / np.sqrt(dy * dy + dx * dx + 2.2)
        soft = np.exp(-np.maximum(0, sdf) / (21 * clumps))
        albedo = value + sheen * 26 + large * 8 + small * 7
        exposed = backlight * (.19 + .81 * smooth(-1., .48, dy))
        c = albedo[..., None] * rgb(.96, .94, 1.02)
        c += (exposed * soft * (.87 + .19 * sheen))[..., None] * rgb(147, 89, 31)
        c += (exposed * np.exp(-np.maximum(0, sdf) / 4.7))[..., None] * rgb(207, 157, 60)
        self.layer(sdf, c, 9, 5.1)

    def dark_fur(self, sdf, base, length=8):
        x, y = self.x, self.y
        fibre = noise(x / 1.8 + 1.1 * np.sin(y / 27), y / 18, 3, .46, 11)
        sdf = sdf + .81 * fibre
        d = np.maximum(0., sdf)
        dy, dx = np.gradient(blur(sdf, 6))
        k = (.63 + .29 * dx + .27 * dy) * smooth(515, 420, y)
        c = base + (fibre * 2 + .04 * (460 - y))[..., None] * rgb(.42, .48, .59)
        c += np.exp(-d / 32)[..., None] * rgb(12, 12, 19)
        c += (k * (1 + .21 * fibre) * np.exp(-d / 6.5))[..., None] * rgb(236, 121, 39)
        c += (np.exp(-d * .57) * k)[..., None] * rgb(218, 157, 80)
        self.layer(sdf, c, length, 2.3)


def lamb():
    p = Painter(624)
    x, y = p.x, p.y
    for offset, depth in [(330, -21), (392, -14), (151, 0), (267, 0)]:
        leg = curve((offset - 21, 410), (offset + 23, 410),
                    (offset + 32, 510, offset + 2, 536, offset + 21, 609 + depth),
                    (offset - 17, 606 + depth),
                    (offset - 11, 520, offset - 31, 512, offset - 21, 410))
        p.dark_fur(p.outline(leg), rgb(37, 28, 37), 3)
    # Haunches and shoulders.
    body = p.outline((224, 369, 160, 137), (316, 329, 120, 147),
                     (152, 429, 69, 86), (275, 429, 70, 92), (384, 405, 51, 72))
    p.wool(body, 4, 159 - .38 * (y - 330) + .079 * (x - 210))
    p.wool(p.outline(curve((116, 374), (124, 320, 166, 323, 175, 372),
                           (189, 431, 109, 446, 116, 374))), 41, 174 - .52 * (y - 359), .54, .12)
    p.wool(p.outline((313, 263, 114, 75)), 9, 173 - .37 * (y - 265), .72, smooth(330, 430, x))

    # The little red fabric strip is the only saturated colour on either animal.
    scarf = curve((205, 181), (281, 225, 351, 196, 403, 180),
                  (430, 200, 435, 231, 427, 249), (365, 283, 245, 298, 194, 237), (205, 181))
    ribbon = curve((211, 215), (137, 172, 109, 281, 7, 227), (21, 251), (6, 262),
                   (98, 324, 127, 224, 205, 262), (215, 225))
    for shape in (scarf, ribbon):
        sdf = p.outline(shape)
        folds = .5 + .39 * np.sin(y / 8.6 + np.sin(x / 31) * 1.6) + .1 * noise(x / 7, y / 1.3)
        c = rgb(116, 19, 22) + folds[..., None] * rgb(92, 22, 11)
        c += np.exp(-np.abs(sdf) * .27)[..., None] * rgb(157, 74, 29)
        p.layer(sdf, c)

    for sign in (-1, 1):
        ear = curve((228, 111), (182, 89, 133, 130, 98, 154),
                    (111, 201, 169, 209, 218, 164), (236, 134))
        if sign == 1:
            ear[:, 0] = 627 - ear[:, 0]
            ear[:, 1] -= 19
        d = p.outline(ear)
        p.dark_fur(d, rgb(76, 40, 37), 5)
    head = p.outline((319, 132, 108, 102), (344, 152, 86, 73), (274, 100, 72, 73))
    p.wool(head, 31, 183 - (y - 114) * .19, .84)

    # Little ridged arcs on each side rather than enormous adult ram horns.
    for cx, cy, side in ((227, 119, 1), (409, 104, -1)):
        xx = (x - cx) * side
        yy = y - cy
        a = (np.arctan2(xx, yy) + np.pi * 2.04) % (2 * np.pi)
        r = np.hypot(xx * 1.13, yy)
        d = np.minimum(23 - 2.8 * a - np.abs(58 - r - 4.4 * a), (a - 1.61) * 24)
        d = np.minimum(d, (6.12 - a) * 29)
        c = rgb(79, 39, 27) + (.47 + .22 * np.sin(27 * a) + d * .021)[..., None] * rgb(116, 80, 45)
        c += np.exp(-np.abs(d) / 4)[..., None] * rgb(97, 72, 30)
        p.layer(d, c)
    save("lamb", p.image, 95)


def cat():
    p = Painter(532)
    x, y = p.x, p.y
    tail = curve((242, 433), (370, 473, 450, 451, 453, 397),
                 (455, 361, 415, 308, 449, 276), (461, 265, 481, 274, 478, 289),
                 (466, 327, 505, 342, 500, 404), (493, 496, 384, 506, 247, 486))
    p.dark_fur(p.outline(tail), rgb(11, 11, 23), 8)
    save("tail", p.image, 95)
    p.image = Image.new("RGBA", p.image.size)
    body = curve((125, 162), (170, 190, 241, 200, 259, 166),
                 (232, 260, 298, 267, 316, 383), (367, 404, 365, 471, 311, 490),
                 (236, 510, 165, 503, 86, 494), (52, 489, 44, 470, 75, 454),
                 (48, 372, 98, 372, 103, 307), (122, 257, 144, 227, 125, 162))
    p.dark_fur(p.outline(body), rgb(13, 13, 25), 10)
    # The head turns slightly towards the lamb.
    head = curve((91, 107), (76, 84, 70, 56, 72, 13), (93, 22, 122, 45, 142, 62),
                 (176, 52, 196, 51, 221, 58), (242, 41, 268, 18, 289, 12),
                 (294, 44, 292, 85, 283, 112), (307, 179, 272, 220, 208, 237),
                 (125, 244, 63, 197, 78, 147), (82, 124, 87, 117, 91, 107))
    d = p.outline(head)
    c = rgb(10, 11, 23) + np.exp(-np.square((y - 54) * .029))[..., None] * rgb(47, 15, 8)
    p.dark_fur(d, c, 7)
    pen = ImageDraw.Draw(p.image)
    for sign in (1, -1):
        for i in range(5):
            coords = curve((180 + sign * 97, 167 + 7 * i), (180 + sign * 112, 166 + 7 * i,
                           180 + sign * 130, 153 + 8 * i, 180 + sign * 164, 154 + i * 14))
            pen.line([tuple(pair) for pair in coords], (255, 209, 140, 152), width=1)
    save("cat", p.image, 95)


def render():
    lamb()
    cat()


if __name__ == "__main__":
    render()
