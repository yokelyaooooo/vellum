"""Render ridged height fields back-to-front into two reusable valley mattes."""
import numpy as np
from PIL import Image

from paint import blur, film, grid, mix, noise, ramp, rgb, save, smooth

W, H = 3400, 900
X, Y = grid(W, H, -1, 1, .40, .90)
RIDGES = (
    [(-1, .51), (-.73, .54), (-.42, .6), (-.38, .56), (-.28, .64),
     (-.20, .62), (0, .716), (.19, .643), (.27, .66), (.45, .555), (.55, .59), (.8, .51), (1, .54)],
    [(-1, .556), (-.88, .58), (-.78, .489), (-.728, .56), (-.68, .543), (-.565, .613),
     (-.50, .564), (-.409, .645), (-.33, .613), (-.247, .682), (-.16, .665), (-.09, .711),
     (0, .743), (.16, .68), (.236, .648), (.31, .667), (.389, .593), (.431, .62),
     (.58, .526), (.615, .561), (.674, .475), (.75, .57), (.875, .504), (.94, .552), (1, .47)],
    [(-1, .52), (-.87, .60), (-.78, .6), (-.625, .667), (-.414, .687), (-.24, .751),
     (0, .81), (.206, .72), (.35, .741), (.584, .643), (.7, .664), (.87, .57), (1, .565)],
    [(-1, .61), (-.895, .678), (-.746, .694), (-.657, .73), (-.489, .731), (-.41, .775),
     (-.23, .8), (0, .85), (.26, .789), (.419, .774), (.61, .732), (.69, .708), (.77, .726), (1, .603)],
)


def terrain(index):
    x, z = grid(W, 704, -1, 1, -.051, .382)
    seed = 11 + index * 7
    warp = noise(x * 14, z * 13, 5, .5, seed)
    u = x + .014 * warp + np.sign(x) * z * .32
    t = z + .021 * noise(x * 5, z * 9, 5, .56, seed + 3)
    base = np.interp(u, *np.array(RIDGES[index]).T).astype("f") + np.abs(t) * .94
    folds = np.zeros_like(x)
    for i in range(7):
        k = 19 * 2 ** i
        n = noise(u * k, t * k * .46, seed=i + seed)
        folds += (np.abs(n) - .6) * .0147 * .54 ** i
    elevation = base + folds * (1.1, 1.21, .49, .37)[index]

    # Light grazing across the valley from behind. Check progressively more
    # distant samples towards the sun for serrated shadows on the snow.
    dz, dx = np.gradient(blur(elevation, .8), .433 / 703, 2 / (W - 1))
    slope = np.sqrt(dz * dz + dx * dx + 1)
    diffuse = (-np.sign(x) * dx + .32 - dz * .4) / slope
    shade = np.zeros_like(x)
    for offset in (4, 10, 20, 40, 80, 160):
        behind = np.roll(elevation, offset // 3, 0)
        blocker = np.where(x < 0, np.roll(behind, -offset, 1), np.roll(behind, offset, 1))
        shade = np.maximum(shade, (elevation - blocker) * W / (2 * offset))
    light = smooth(.04, 1.02, diffuse) * smooth(1.2, .25, shade)
    snowline = .63 + .06 * (1 - np.abs(x)) + .006 * warp
    snow = smooth(3.1, 1., slope) * smooth(snowline + .03, snowline - .06, elevation)
    snow *= (1., 1., .11, .02)[index]
    occlusion = smooth(.009, -.012, elevation - blur(elevation, 12))
    stone = mix(rgb(13, 16, 36), rgb(43, 56, 94), occlusion)
    stone = mix(stone, rgb(110, 124, 166), snow * .9)
    sun = mix(rgb(197, 90, 61), rgb(254, 196, 149), snow)
    stone = mix(stone, sun, light * (1, .99, .34, .15)[index])

    # Invert a depth-monotone silhouette to sample only the visible surface.
    profile = np.minimum.accumulate(elevation[::-1], axis=0)[::-1]
    depth = np.stack([np.searchsorted(column, Y[:, 0], "right") for column in profile.T], 1)
    surface = stone[np.maximum(depth - 1, 0), np.arange(W)]
    return surface, smooth(-.00042, .00042, Y - profile[0])


def mist(level, index):
    """Cloud banks with backlit tops. Larger rolls in the foreground."""
    seed = 52 + index * 4
    p = noise(X * 7, Y * 29, 6, .55, seed)
    v = Y + .007 * p
    n = noise(X * 23 + p * .42, v * 123, 6, .57, seed + 1)
    t = Y + .013 * p + .006 * n - level
    crest = smooth(-.032, .052, t) * smooth(.18, .042, t)
    highlight = np.maximum(crest - np.roll(crest, 6 + index * 3, 0), 0)
    return crest, highlight


def render():
    c = np.zeros((H, W, 3), dtype="f")
    alpha = np.zeros((H, W), dtype="f")
    pass_light = np.exp(-np.square(X * 2.15))
    light = np.exp(-np.square(X * 1.56) - np.square((Y - .67) * 10))
    dusk = ramp(Y, [(.46, 67, 72, 123), (.61, 132, 111, 144),
                    (.695, 210, 121, 113), (.80, 88, 62, 102), (.9, 28, 37, 75)])
    haze = mix(dusk, rgb(337, 184, 102), light)
    haze += (pass_light * np.exp(-np.square((Y - .686) * 17)))[..., None] * rgb(132, 83, 54)
    for i in range(len(RIDGES)):
        rock, mask = terrain(i)
        rock *= (1.08, .85, .62, .35)[i]
        density = (.55, .14, .047, .022)[i] + (.44, .71, .44, .13)[i] * light
        rock = mix(rock, haze, density)
        c = mix(c, rock, mask)
        alpha = np.maximum(alpha, mask)
        level = (.639, .679, .73, .789)[i] + (.048 - .009 * i) * pass_light
        clouds, rays = mist(level, i)
        bank = mix(rgb(90, 88, 130), rgb(332, 180, 106), pass_light)
        bank *= (1., .91, .71, .37)[i]
        bank += rays[..., None] * rgb(266, 151, 121)
        bank += (rays * pass_light)[..., None] * rgb(218, 188, 108)
        c = mix(c, bank, clouds * (.68, .82, .86, .78)[i])
        alpha = np.maximum(alpha, clouds * .85)
    veil = smooth(.738, .69, Y) * smooth(.526, .683, Y)
    light_beams = .53 + .09 * noise(8 * X / np.maximum(.03, Y - .52), Y * 9, 3)
    c += (veil * light_beams * pass_light)[..., None] * rgb(35, 19, 9)
    # The sky and foreground share the same screen-height coordinate system.
    opacity = np.uint8(blur(alpha, .62) * 255)
    night = c @ rgb([.10, .27, .34], [.12, .49, .68], [.16, .17, .29])
    night *= rgb(.91, 1., 1.14)
    for name, pixels in (("valley", c), ("valley-night", night)):
        plate = Image.fromarray(film(pixels))
        plate.putalpha(Image.fromarray(opacity))
        save(name, plate, 90)


if __name__ == "__main__":
    render()
