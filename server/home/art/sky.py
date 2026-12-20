"""Celestial plates. All coordinates are in frame heights from the top centre."""
import cv2
import numpy as np

from paint import blur, film, grid, mix, noise, ramp, rgb, save, smooth


def stars(c, x, y, visibility, seed):
    rng = np.random.default_rng(seed)
    h, w = x.shape
    count = int(w / h * 8200)
    i, j = rng.integers(0, h, count), rng.integers(0, w, count)
    strength = rng.power(.28, count) * visibility[i, j]
    color = rng.uniform(.6, 1, (count, 3)) * strength[:, None]
    points = np.zeros_like(c)
    points[i, j] = color * (h / 900) ** 1.5 * 145
    c += blur(points, max(.36, h / 2600)) + .52 * blur(points, h / 750)
    for idx in np.argsort(-strength)[:max(4, int(21 * w / h))]:
        px, py = j[idx], i[idx]
        size = int(rng.uniform(.003, .012) * h)
        sl = np.s_[max(0, py - size):py + size + 1, max(0, px - size):px + size + 1]
        a, b = np.abs(x[sl] - x[py, px]), np.abs(y[sl] - y[py, px])
        rays = np.exp(-40000 * a * b * h / size - np.hypot(a, b) * h / size * 4)
        c[sl] += rays[..., None] * color[idx] * 270


def flare(c, x, y, px, py, size=1., tint=rgb(255, 155, 77)):
    dx, dy = (x - px) / size, (y - py) / size
    r = np.hypot(dx, dy)
    glow = 1.5 * np.exp(-r * 65) + .52 * np.exp(-r * 15)
    glow += 2.5 * np.exp(-r * 185)
    glow += .8 * np.exp(-np.abs(dy) * 1540 - np.abs(dx) * 15)
    glow += .13 * np.exp(-np.abs(dy) * 245 - np.abs(dx) * 6)
    glow += .17 * np.exp(-np.abs(dx - dy * .23) * 1300 - r * 30)
    c += glow[..., None] * tint


def moon(c, x, y, cx, cy, radius, tone):
    u, v = (x - cx) / radius, (y - cy) / radius
    r = np.hypot(u, v)
    z = np.sqrt(np.maximum(0, 1 - r ** 2))
    phase = smooth(-.025, .36, u * .5 + v * .36 - z)
    albedo = .91 + .14 * noise(u * 5, v * 5, 4)
    light = phase * albedo + .2 * np.exp(-np.abs(r - 1.) * 28)
    material = c * .42 + light[..., None] * tone
    c[:] = mix(c, material, smooth(1.024, .985, r))
    c += np.exp(-np.abs(r - 1) * 2.8)[..., None] * .058 * tone


def cirrus(c, x, y, sunlight, horizon, seed):
    # Windswept high-altitude vapour, with light caught on its lower edge.
    v = y + x * .03 + .013 * noise(3 * x, 7 * y, 5, seed=seed)
    n = noise(x * 6, v * 55, 6, .55, seed + 8)
    amount = smooth(.31, .66, y) * smooth(.78, .61, y)
    cloud = smooth(.3, 2., n) * amount * (.14 + .69 * smooth(.1, .71, np.abs(x)))
    shadow = c * rgb(.37, .4, .57)
    c[:] = mix(c, shadow, cloud)
    lit = np.maximum(cloud - np.roll(cloud, -4, 0), 0)
    c += (lit * .81 + .2 * cloud)[..., None] * sunlight
    c += np.exp(-(((y - .671) * 13) ** 2 + (x * 3.3) ** 2))[..., None] * horizon


def eclipse(x, y, portrait):
    h = y.shape[0]
    radius = .368 if portrait else .464
    center = radius + (.165 if portrait else .124)
    theta = np.arctan2(x, center - y)
    d = np.hypot(x, y - center) - radius
    offset = .37 if portrait else .60
    diamond = np.exp(-np.square((theta - offset) * 4.2))
    warm = smooth(-.55, .43, theta)
    outside = smooth(-.6 / h, .6 / h, d)
    az = theta * radius
    # Coronal streamers: finer and more concentrated close to the limb.
    warp = noise(az * 5, d * 9, 5, .54, 2)
    lines = noise(az * 71 + warp * .8, d * 16, 5, .59, 9)
    gas = noise(x * 4.3, y * 5.3, 7, .62, 4)
    fine = noise(x * 21 + gas, y * 19, 6, .54, 14)
    ripples = noise(az * 23 + warp * 1.2, d * 77 + lines * .62, 5, .59, 11)
    sky = ramp(y, [(0, 3, 6, 18), (.24, 9, 18, 39), (.48, 35, 52, 89),
                   (.63, 115, 104, 136), (.72, 253, 142, 92), (1, 35, 41, 62)])
    mist = np.exp(-np.abs(d + .041 * gas + .018 * fine - .13) * 5.4)
    nebula = (np.exp(.53 * (gas + .48 * fine)) * mist * .73)
    sky += nebula[..., None] * mix(rgb(12, 28, 60), rgb(41, 25, 35), warm)
    sky += (smooth(1., 2.5, fine) * mist)[..., None] * rgb(12, 18, 29)
    stars(sky, x, y, smooth(.65, .09, y) * (.77 + .41 * nebula), 83)
    tint = mix(rgb(76, 158, 245), rgb(255, 98, 41), warm)
    luminance = .64 + .31 * warm + .64 * diamond
    width = np.maximum(0, d)
    streams = np.maximum(.05, 1 + warp * .27 + lines * .21 + ripples * .135)
    high = np.exp(-width * 7) * (.063 + .03 * gas + .014 * fine)
    ring = np.exp(-width * 24 / streams) * (.32 + .10 * ripples)
    fire = np.exp(-width * 167 / streams) * (.68 + .21 * ripples)
    sky += ((high + ring + fire) * luminance)[..., None] * tint

    surface = ramp(y, [(0, 3, 6, 17), (.28, 6, 10, 26), (.44, 13, 19, 40),
                       (.53, 33, 37, 63), (.61, 93, 78, 107), (.69, 159, 91, 72),
                       (.8, 222, 132, 77)])
    # The dark face is smoky, not a perfectly flat circle.
    surface += ((gas + fine * .39) * (.55 + 3.8 * np.exp(-np.abs(d) * 9)))[..., None] * rgb(1, 1.16, 1.47)
    surface += (np.exp(-np.abs(d) * 21) * (.078 + .02 * warp))[..., None] * tint
    surface += (np.exp(-np.abs(d) * 117) * .24)[..., None] * tint
    c = mix(surface, sky, outside)

    rim = np.abs(d - .00054 * ripples * outside)
    filament = np.exp(-rim * 684 / (.77 + 1.05 * diamond)) * 2
    filament += np.exp(-np.abs(d) * 1100) * 2.3
    c += (filament * luminance)[..., None] * mix(rgb(145, 205, 255), rgb(255, 207, 142), warm)
    c += (diamond * np.exp(-np.abs(d) * 35) * 1.11)[..., None] * rgb(255, 144, 72)
    flare(c, x, y, np.sin(offset) * radius, center - np.cos(offset) * radius, 1.32)

    # The rim dissolves in a layer of gold dust above the mountain pass.
    fog = smooth(.452, .704, y + .007 * gas + .004 * fine)
    horizon = ramp(y, [(.48, 60, 66, 102), (.55, 121, 106, 138), (.625, 251, 140, 98),
                       (.67, 324, 201, 111), (.72, 260, 157, 86), (.87, 98, 56, 65)])
    shade = smooth(.03, .93, np.abs(x))
    horizon = mix(horizon, rgb(45, 55, 102), shade * .73)
    c = mix(c, horizon, fog)
    c += np.exp(-((y - .666) * 25) ** 2)[..., None] * rgb(67, 41, 12)
    cirrus(c, x, y, rgb(187, 84, 54), rgb(238, 155, 94), 7)
    moon(c, x, y, -.19 if portrait else -.624, .119 if portrait else .307,
         .0125 if portrait else .023, rgb(184, 211, 255))
    return c


def aurora(x, y, portrait):
    c = ramp(y, [(0, 3, 6, 20), (.33, 3, 20, 42), (.53, 15, 46, 76),
                 (.65, 51, 115, 149), (.74, 124, 164, 180), (.86, 12, 41, 81)])
    n = noise(4 * x, 5 * y, 7, .54, 13)
    mist = np.exp(-np.abs(x - y * .54 + .42 + n * .045) * 7.3)
    c += ((.32 * n + 1.) * mist)[..., None] * rgb(8, 24, 37)
    stars(c, x, y, smooth(.7, .24, y) * (1.16 + mist), 177)
    u = x / (.64 if portrait else 1.)
    for i in range(3):
        # Each curtain fans upwards towards a common magnetic vanishing point.
        z = (u + .07) / (y + 1.04) * 1.52 - .07
        seam = .23 + .112 * i + .16 * np.sin(3.9 * z + i * 1.89 + .07)
        seam += .037 * np.sin(12 * z - i * 1.17) + .018 * noise(z * 18, z * 3, 4)
        t = seam - y
        density = (1.05 + .48 * noise(z * 21, z * 2, 5, .69, i + 37))
        density += .106 * noise(z * 362, z, 3)
        density = np.maximum(.07, density) ** 1.22
        density *= .19 + .78 * smooth(.04, .49, np.abs(u)) + .3 * (i == 0)
        strength = np.exp(-np.abs(t) * 11) * smooth(-.045, .023, t)
        wave = np.exp(-np.abs(t) * 73) * .4
        color = mix(rgb(32, 248, 175), rgb(106, 52, 194), smooth(.008, .234, t))
        c += (strength * density * .83 + wave * .38)[..., None] * color
        c += blur(strength * density, 18)[..., None] * rgb(4, 39, 28)
    cirrus(c, x, y, rgb(64, 160, 160), rgb(115, 185, 193), 22)
    moon(c, x, y, .123 if portrait else .34, .227, .042, rgb(218, 250, 244))
    return c


def orbit(x, y, portrait):
    c = ramp(y, [(0, 7, 11, 34), (.22, 29, 40, 87), (.43, 94, 74, 136),
                 (.583, 190, 107, 116), (.695, 319, 155, 81), (.84, 90, 71, 120)])
    gas = noise(x * 6, y * 8, 7, .57, 32)
    c += ((gas * .39 + .58) * np.exp(-np.abs(y + x * .56 - .32 + gas * .06) * 9))[..., None] * rgb(60, 24, 75)
    stars(c, x, y, smooth(.66, .1, y), 29)
    u, v = x + (.037 if portrait else .072), y - .394
    radius = .247 if portrait else .313
    d = np.hypot(u, v) - radius
    z = np.sqrt(np.maximum(0, radius ** 2 - u ** 2 - v ** 2))
    lat = v * .856 + u * .517 + z * .122
    bands = noise(u * 1.6, lat * 62, 5, .54, 18)
    light = (u + 1.4 * v - z * 2.1) / radius
    planet = ramp(light, [(-2.1, 11, 14, 43), (-.42, 28, 26, 68), (.46, 86, 48, 92),
                          (.83, 180, 85, 100), (1.2, 252, 170, 136), (1.68, 410, 267, 128)])
    planet *= (1 + .095 * bands * smooth(-1., 1., light))[..., None]
    planet += np.exp(-np.abs(d) * 106)[..., None] * rgb(42, 60, 93)
    c = mix(c, planet, smooth(.0006, -.0006, d))
    c += np.exp(-np.abs(d) * 483)[..., None] * rgb(98, 143, 206)
    # Elliptical rings occupy different depth planes in front of and behind the gas giant.
    a, b = u * .856 - v * .517, u * .517 + v * .856
    r = np.hypot(a, b * 7.4) / radius
    dust = smooth(1.23, 1.58, r) * smooth(2.73, 2.5, r) * (.85 + .18 * noise(r * 65, r, 3))
    dust *= 1 - .93 * smooth(.037, .028, np.abs(r - 2.18))
    dust *= .9 - .32 * np.cos(r * 17)
    dust += .57 * np.exp(-np.abs(r - 2.89) * 111) + .13 * np.exp(-np.abs(r - 3.2) * 37)
    dust *= np.where(b < 0, smooth(-.001, .001, d), 1.)
    dust *= .31 + .85 * smooth(-.31, .37, a)
    c += dust[..., None] * mix(rgb(170, 131, 210), rgb(225, 153, 108), smooth(-.1, .32, x))
    c = mix(c, rgb(246, 145, 106), .75 * smooth(.48, .70, y + gas * .006))
    cirrus(c, x, y, rgb(255, 158, 111), rgb(189, 135, 74), 13)
    flare(c, x, y, .132, .626, 2.35, rgb(250, 175, 85))
    moon(c, x, y, .155 if portrait else .514, .42, .045, rgb(252, 190, 139))
    return c


def render(kind, portrait=False, scale=1.):
    h = int(1440 * scale)
    half = .54 if portrait else 1.2
    x, y = grid(round(half * h * 2), h, -half, half, 0, 1)
    c = {"eclipse": eclipse, "aurora": aurora, "orbit": orbit}[kind](x, y, portrait)
    # Top and edge falloff for the navigation; a monochrome grain breaks up banding.
    edge = 1 - .32 * smooth(.18, 0., y) - .4 * smooth(.52, 1.19, np.abs(x))
    save(kind + ("-tall" if portrait else ""), film(c * edge[..., None]), 93)


if __name__ == "__main__":
    import sys
    render(sys.argv[1], "tall" in sys.argv)
