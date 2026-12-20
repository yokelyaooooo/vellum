/**
 * glassatelier — 6 High-Craft Procedural Canvas Wallpapers
 * Multi-layer atmospheric lighting, sculptural ribbons, optical bokeh,
 * architectural shadows, lake reflections, and organic film grain.
 */

export const WALLPAPERS = Object.freeze([
  Object.freeze({
    id: 'tahoe-dusk',
    name: 'Tahoe Dusk',
    surface: 'dark',
    swatch: 'linear-gradient(180deg, #0b1c3a 0%, #2c4a7c 42%, #e08d61 68%, #10213d 100%)',
  }),
  Object.freeze({
    id: 'cupertino-daylight',
    name: 'Cupertino Daylight',
    surface: 'light',
    swatch: 'linear-gradient(135deg, #f7fafc 0%, #98d3f2 46%, #88d6b3 82%, #f4dfb4 100%)',
  }),
  Object.freeze({
    id: 'coastal-aurora',
    name: 'Coastal Aurora',
    surface: 'dark',
    swatch: 'linear-gradient(160deg, #05111e 0%, #106a6c 44%, #31dfa4 64%, #091826 100%)',
  }),
  Object.freeze({
    id: 'kyoto-maple',
    name: 'Kyoto Maple',
    surface: 'dark',
    swatch: 'linear-gradient(145deg, #2d0d0c 0%, #9c2b1b 40%, #e07628 74%, #f4bf5a 100%)',
  }),
  Object.freeze({
    id: 'gallery-marble',
    name: 'Gallery Marble',
    surface: 'light',
    swatch: 'linear-gradient(135deg, #f6f2ea 0%, #e2d8c7 52%, #b07f52 100%)',
  }),
  Object.freeze({
    id: 'prismatic-studio',
    name: 'Prismatic Studio',
    surface: 'dark',
    swatch: 'linear-gradient(135deg, #0b0d14 0%, #1a6d8c 38%, #e59348 70%, #d44d63 100%)',
  }),
]);

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let grainTile = null;
function getGrainPattern(ctx) {
  if (!grainTile) {
    grainTile = document.createElement('canvas');
    grainTile.width = 160;
    grainTile.height = 160;
    const gctx = grainTile.getContext('2d');
    const img = gctx.createImageData(160, 160);
    const rnd = mulberry32(202606);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.floor(rnd() * 255);
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 22;
    }
    gctx.putImageData(img, 0, 0);
  }
  return ctx.createPattern(grainTile, 'repeat');
}

function drawRadialGlow(ctx, x, y, r, stops) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  for (const [offset, color] of stops) g.addColorStop(offset, color);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function ridgePoints(w, baseY, amp, segments, seed, shapeBias = 0) {
  const rnd = mulberry32(seed);
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const x = t * w;
    const arch = Math.sin(t * Math.PI) * shapeBias;
    const wave =
      Math.sin(t * Math.PI * 2.4 + seed) * 0.38 +
      Math.sin(t * Math.PI * 6.1 + seed * 0.7) * 0.22 +
      (rnd() - 0.5) * 0.48;
    const y = baseY - (wave * 0.5 + 0.5) * amp - arch;
    pts.push([x, y]);
  }
  return pts;
}

function fillRidge(ctx, pts, w, bottomY, fillStyle, rimColor = null) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, bottomY);
  ctx.lineTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const [px, py] = pts[i - 1];
    const [cx, cy] = pts[i];
    ctx.quadraticCurveTo(px, py, (px + cx) / 2, (py + cy) / 2);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last[0], last[1]);
  ctx.lineTo(w, bottomY);
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();

  if (rimColor) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const [px, py] = pts[i - 1];
      const [cx, cy] = pts[i];
      ctx.quadraticCurveTo(px, py, (px + cx) / 2, (py + cy) / 2);
    }
    ctx.lineTo(last[0], last[1]);
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();
}

function renderTahoeDusk(ctx, w, h) {
  const horizon = h * 0.59;
  const rnd = mulberry32(4207);

  // Twilight sky
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#071329');
  sky.addColorStop(0.28, '#10274c');
  sky.addColorStop(0.56, '#2b4978');
  sky.addColorStop(0.79, '#7a6382');
  sky.addColorStop(0.92, '#cf7d5c');
  sky.addColorStop(1, '#f4ba78');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon + 4);

  // Dusk atmospheric blooms
  drawRadialGlow(ctx, w * 0.54, horizon * 0.99, Math.max(w, h) * 0.44, [
    [0, 'rgba(255, 210, 146, 0.88)'],
    [0.24, 'rgba(244, 146, 94, 0.58)'],
    [0.58, 'rgba(138, 86, 118, 0.22)'],
    [1, 'rgba(10, 22, 48, 0)'],
  ]);
  drawRadialGlow(ctx, w * 0.16, h * 0.22, Math.max(w, h) * 0.34, [
    [0, 'rgba(72, 134, 214, 0.24)'],
    [1, 'rgba(12, 24, 52, 0)'],
  ]);
  drawRadialGlow(ctx, w * 0.86, h * 0.32, Math.max(w, h) * 0.32, [
    [0, 'rgba(218, 128, 92, 0.2)'],
    [1, 'rgba(12, 24, 52, 0)'],
  ]);

  // Crisp twilight stars
  for (let i = 0; i < 120; i++) {
    const sx = rnd() * w;
    const sy = rnd() * horizon * 0.62;
    const sr = 0.4 + rnd() * 1.15;
    const sa = (0.2 + rnd() * 0.65) * (1 - sy / (horizon * 0.66));
    ctx.fillStyle = `rgba(235, 244, 255, ${sa.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Wispy sunlit cirrus clouds
  ctx.save();
  for (let i = 0; i < 7; i++) {
    const cy = horizon * (0.48 + i * 0.068);
    const cx = w * (0.1 + rnd() * 0.8);
    const cw = w * (0.18 + rnd() * 0.26);
    const ch = h * (0.012 + rnd() * 0.014);
    const cg = ctx.createLinearGradient(cx - cw, cy, cx + cw, cy);
    cg.addColorStop(0, 'rgba(255, 196, 152, 0)');
    cg.addColorStop(0.45, `rgba(255, 194, 148, ${(0.12 + rnd() * 0.14).toFixed(3)})`);
    cg.addColorStop(0.7, `rgba(244, 138, 108, ${(0.09 + rnd() * 0.08).toFixed(3)})`);
    cg.addColorStop(1, 'rgba(255, 196, 152, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw, ch, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Layered Sierra mountain ridges
  const farRidge = ridgePoints(w, horizon - h * 0.018, h * 0.15, 22, 101, h * 0.045);
  const farGrad = ctx.createLinearGradient(0, horizon - h * 0.2, 0, horizon);
  farGrad.addColorStop(0, '#5a5f83');
  farGrad.addColorStop(0.65, '#3b4a70');
  farGrad.addColorStop(1, '#293c62');
  fillRidge(ctx, farRidge, w, horizon + 2, farGrad, 'rgba(255, 200, 148, 0.32)');

  const midRidge = ridgePoints(w, horizon + h * 0.008, h * 0.12, 26, 204, h * 0.02);
  const midGrad = ctx.createLinearGradient(0, horizon - h * 0.13, 0, horizon + 2);
  midGrad.addColorStop(0, '#2a3a5e');
  midGrad.addColorStop(1, '#142646');
  fillRidge(ctx, midRidge, w, horizon + 2, midGrad, 'rgba(242, 174, 128, 0.2)');

  // Left & right foreground pine headlands
  const nearPts = [];
  for (let i = 0; i <= 34; i++) {
    const t = i / 34;
    const x = t * w;
    const edgeLift = Math.pow(Math.abs(t - 0.52) * 2, 2.3) * h * 0.125;
    const jitter = (rnd() - 0.5) * h * 0.014;
    nearPts.push([x, horizon + h * 0.022 - edgeLift + jitter]);
  }
  fillRidge(ctx, nearPts, w, horizon + 4, '#0c182c');

  // Lake Tahoe mirror surface
  const water = ctx.createLinearGradient(0, horizon, 0, h);
  water.addColorStop(0, '#72566e');
  water.addColorStop(0.14, '#3c4d72');
  water.addColorStop(0.42, '#173259');
  water.addColorStop(0.76, '#0c203e');
  water.addColorStop(1, '#061124');
  ctx.fillStyle = water;
  ctx.fillRect(0, horizon, w, h - horizon);

  // Soft inverted dusk reflection bloom on the lake
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, horizon, w, h - horizon);
  ctx.clip();
  drawRadialGlow(ctx, w * 0.54, horizon + h * 0.04, Math.max(w, h) * 0.34, [
    [0, 'rgba(252, 186, 124, 0.58)'],
    [0.32, 'rgba(216, 122, 92, 0.32)'],
    [0.72, 'rgba(54, 88, 146, 0.12)'],
    [1, 'rgba(8, 22, 46, 0)'],
  ]);
  drawRadialGlow(ctx, w * 0.28, horizon + h * 0.18, Math.max(w, h) * 0.28, [
    [0, 'rgba(62, 128, 204, 0.22)'],
    [1, 'rgba(8, 22, 46, 0)'],
  ]);

  // Mirrored silhouette echo
  ctx.globalAlpha = 0.26;
  ctx.translate(0, horizon * 2);
  ctx.scale(1, -0.52);
  fillRidge(ctx, farRidge, w, horizon + 4, '#0c1c38');
  ctx.restore();

  // Horizontal shimmering ripples catching warm horizon glow
  for (let i = 0; i < 62; i++) {
    const t = Math.pow(rnd(), 1.3);
    const ry = horizon + 4 + t * (h - horizon - 8);
    const distFromSun = Math.abs(rnd() - 0.5);
    const rx = w * (0.54 + (rnd() - 0.5) * (0.28 + t * 0.56));
    const rw = (24 + rnd() * 140) * (0.6 + t * 0.9);
    const warm = distFromSun < 0.26;
    const alpha = warm ? (0.16 + rnd() * 0.24) * (1 - t * 0.65) : (0.05 + rnd() * 0.09);
    ctx.fillStyle = warm
      ? `rgba(255, 204, 152, ${alpha.toFixed(3)})`
      : `rgba(148, 192, 242, ${alpha.toFixed(3)})`;
    ctx.fillRect(rx - rw / 2, ry, rw, 1 + t * 1.4);
  }
}

function renderCupertinoDaylight(ctx, w, h) {
  // Luminous sunlit alabaster base
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#f9fbfd');
  bg.addColorStop(0.45, '#e8f3f9');
  bg.addColorStop(1, '#e6f0ea');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Soft daylight washes
  drawRadialGlow(ctx, w * 0.14, h * 0.18, Math.max(w, h) * 0.48, [
    [0, 'rgba(130, 204, 248, 0.52)'],
    [0.5, 'rgba(164, 222, 248, 0.18)'],
    [1, 'rgba(248, 251, 253, 0)'],
  ]);
  drawRadialGlow(ctx, w * 0.84, h * 0.22, Math.max(w, h) * 0.42, [
    [0, 'rgba(246, 212, 146, 0.56)'],
    [0.52, 'rgba(248, 228, 186, 0.2)'],
    [1, 'rgba(248, 251, 253, 0)'],
  ]);
  drawRadialGlow(ctx, w * 0.62, h * 0.86, Math.max(w, h) * 0.48, [
    [0, 'rgba(104, 206, 168, 0.44)'],
    [0.55, 'rgba(142, 218, 198, 0.16)'],
    [1, 'rgba(240, 248, 244, 0)'],
  ]);

  // Sculpted flowing glass ribbons for light-mode refraction contrast
  const ribbons = [
    {
      pts: [
        [-w * 0.08, h * 0.72],
        [w * 0.22, h * 0.34],
        [w * 0.58, h * 0.58],
        [w * 1.08, h * 0.16],
        [w * 1.08, h * 0.44],
        [w * 0.62, h * 0.82],
        [w * 0.24, h * 0.58],
        [-w * 0.08, h * 0.96],
      ],
      colors: ['rgba(38, 148, 232, 0.62)', 'rgba(84, 196, 222, 0.42)', 'rgba(102, 204, 168, 0.55)'],
    },
    {
      pts: [
        [-w * 0.06, h * 0.24],
        [w * 0.32, h * 0.04],
        [w * 0.74, h * 0.36],
        [w * 1.06, h * 0.62],
        [w * 1.06, h * 0.86],
        [w * 0.66, h * 0.56],
        [w * 0.28, h * 0.28],
        [-w * 0.06, h * 0.52],
      ],
      colors: ['rgba(232, 168, 92, 0.48)', 'rgba(244, 212, 146, 0.38)', 'rgba(104, 196, 232, 0.46)'],
    },
  ];

  for (const r of ribbons) {
    ctx.save();
    ctx.beginPath();
    const p = r.pts;
    ctx.moveTo(p[0][0], p[0][1]);
    ctx.bezierCurveTo(p[1][0], p[1][1], p[2][0], p[2][1], p[3][0], p[3][1]);
    ctx.lineTo(p[4][0], p[4][1]);
    ctx.bezierCurveTo(p[5][0], p[5][1], p[6][0], p[6][1], p[7][0], p[7][1]);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, h * 0.1, w, h * 0.9);
    grad.addColorStop(0, r.colors[0]);
    grad.addColorStop(0.5, r.colors[1]);
    grad.addColorStop(1, r.colors[2]);
    ctx.fillStyle = grad;
    ctx.fill();

    // Specular caustic white ribbon rim
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
  }

  // Sculptural frosted orbs for high-frequency edge test in light mode
  const orbs = [
    { x: w * 0.22, y: h * 0.36, r: Math.min(w, h) * 0.14, c1: '#4aa8f0', c2: '#94e2ea' },
    { x: w * 0.77, y: h * 0.68, r: Math.min(w, h) * 0.17, c1: '#4ec19a', c2: '#d5f0ba' },
    { x: w * 0.56, y: h * 0.24, r: Math.min(w, h) * 0.085, c1: '#f0b86c', c2: '#fde9bf' },
  ];
  for (const o of orbs) {
    const og = ctx.createRadialGradient(o.x - o.r * 0.32, o.y - o.r * 0.34, o.r * 0.08, o.x, o.y, o.r);
    og.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    og.addColorStop(0.38, o.c2);
    og.addColorStop(0.92, o.c1);
    og.addColorStop(1, 'rgba(255, 255, 255, 0.45)');
    ctx.save();
    ctx.globalAlpha = 0.62;
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function renderCoastalAurora(ctx, w, h) {
  const horizon = h * 0.64;
  const rnd = mulberry32(9903);

  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#030a14');
  sky.addColorStop(0.42, '#071b28');
  sky.addColorStop(0.78, '#0c303a');
  sky.addColorStop(1, '#123e44');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon + 2);

  // Starfield
  for (let i = 0; i < 160; i++) {
    const sx = rnd() * w;
    const sy = rnd() * horizon * 0.78;
    const sr = 0.35 + rnd() * 1.15;
    ctx.fillStyle = `rgba(222, 248, 252, ${(0.18 + rnd() * 0.65).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sweeping aurora curtains with vertical rays
  const bands = [
    { y: h * 0.25, amp: h * 0.11, hue: '42, 232, 168', alpha: 0.42 },
    { y: h * 0.34, amp: h * 0.09, hue: '32, 206, 218', alpha: 0.36 },
    { y: h * 0.44, amp: h * 0.075, hue: '132, 246, 198', alpha: 0.26 },
  ];
  for (let b = 0; b < bands.length; b++) {
    const band = bands[b];
    ctx.save();
    for (let x = 0; x < w; x += 4) {
      const t = x / w;
      const waveY = band.y + Math.sin(t * Math.PI * 2.5 + b * 1.4) * band.amp + Math.cos(t * Math.PI * 5.2 - b) * (band.amp * 0.28);
      const rayH = h * (0.16 + 0.16 * Math.abs(Math.sin(t * Math.PI * 11 + b * 2.2)));
      const strength = band.alpha * (0.35 + 0.65 * Math.sin(t * Math.PI)) * (0.45 + 0.55 * rnd());
      const rg = ctx.createLinearGradient(0, waveY - rayH, 0, waveY + rayH * 0.35);
      rg.addColorStop(0, `rgba(${band.hue}, 0)`);
      rg.addColorStop(0.55, `rgba(${band.hue}, ${(strength * 0.55).toFixed(3)})`);
      rg.addColorStop(0.84, `rgba(${band.hue}, ${strength.toFixed(3)})`);
      rg.addColorStop(1, `rgba(${band.hue}, 0)`);
      ctx.fillStyle = rg;
      ctx.fillRect(x, waveY - rayH, 5, rayH * 1.35);
    }
    ctx.restore();
  }

  // Broad atmospheric aqua glow
  drawRadialGlow(ctx, w * 0.52, h * 0.38, Math.max(w, h) * 0.46, [
    [0, 'rgba(64, 242, 192, 0.22)'],
    [0.5, 'rgba(20, 148, 174, 0.14)'],
    [1, 'rgba(5, 18, 30, 0)'],
  ]);

  // Nordic fjord cliffs
  const leftPeak = ridgePoints(w, horizon + 4, h * 0.18, 28, 701, h * 0.03);
  fillRidge(ctx, leftPeak, w, horizon + 4, '#071420', 'rgba(72, 232, 184, 0.28)');

  // Dark fjord water + aurora mirror shimmer
  const water = ctx.createLinearGradient(0, horizon, 0, h);
  water.addColorStop(0, '#0f363c');
  water.addColorStop(0.35, '#07222e');
  water.addColorStop(1, '#030d18');
  ctx.fillStyle = water;
  ctx.fillRect(0, horizon, w, h - horizon);

  drawRadialGlow(ctx, w * 0.5, horizon + h * 0.14, Math.max(w, h) * 0.36, [
    [0, 'rgba(56, 224, 178, 0.36)'],
    [0.45, 'rgba(24, 152, 176, 0.18)'],
    [1, 'rgba(4, 16, 28, 0)'],
  ]);

  for (let i = 0; i < 48; i++) {
    const t = rnd();
    const ry = horizon + 6 + t * (h - horizon - 10);
    const rx = w * (0.2 + rnd() * 0.6);
    const rw = 26 + rnd() * 140;
    ctx.fillStyle = `rgba(92, 242, 196, ${((0.06 + rnd() * 0.14) * (1 - t * 0.6)).toFixed(3)})`;
    ctx.fillRect(rx - rw / 2, ry, rw, 1 + t * 1.4);
  }
}

function renderKyotoMaple(ctx, w, h) {
  const rnd = mulberry32(1337);
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#2a0b0b');
  bg.addColorStop(0.38, '#6a1f16');
  bg.addColorStop(0.72, '#a9411b');
  bg.addColorStop(1, '#4c1812');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Diagonal golden afternoon sunbeams
  ctx.save();
  for (let i = 0; i < 4; i++) {
    const startX = w * (0.12 + i * 0.19);
    const beam = ctx.createLinearGradient(startX, 0, startX + w * 0.32, h);
    beam.addColorStop(0, 'rgba(255, 220, 146, 0.22)');
    beam.addColorStop(0.6, 'rgba(252, 164, 82, 0.08)');
    beam.addColorStop(1, 'rgba(255, 200, 120, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(startX, 0);
    ctx.lineTo(startX + w * 0.12, 0);
    ctx.lineTo(startX + w * 0.44, h);
    ctx.lineTo(startX + w * 0.26, h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Warm sunlight bloom
  drawRadialGlow(ctx, w * 0.72, h * 0.28, Math.max(w, h) * 0.46, [
    [0, 'rgba(255, 212, 122, 0.56)'],
    [0.35, 'rgba(232, 118, 48, 0.32)'],
    [1, 'rgba(92, 22, 16, 0)'],
  ]);

  // Rich autumn foliage bokeh
  const palette = [
    [224, 62, 36],
    [186, 42, 32],
    [232, 116, 42],
    [244, 178, 68],
    [142, 28, 28],
    [252, 208, 108],
  ];
  for (let i = 0; i < 95; i++) {
    const cx = rnd() * w;
    const cy = rnd() * h;
    const r = (18 + rnd() * 98) * (Math.min(w, h) / 900);
    const [cr, cg, cb] = palette[Math.floor(rnd() * palette.length)];
    const alpha = 0.08 + rnd() * 0.24;
    drawRadialGlow(ctx, cx, cy, r, [
      [0, `rgba(${cr}, ${cg}, ${cb}, ${alpha.toFixed(3)})`],
      [0.7, `rgba(${cr}, ${cg}, ${cb}, ${(alpha * 0.48).toFixed(3)})`],
      [1, `rgba(${cr}, ${cg}, ${cb}, 0)`],
    ]);
  }

  // Stylized dark foreground maple clusters & sweeping temple eaves silhouette
  ctx.save();
  ctx.fillStyle = 'rgba(28, 8, 8, 0.78)';
  ctx.beginPath();
  ctx.moveTo(w * 0.58, h * 0.94);
  ctx.quadraticCurveTo(w * 0.78, h * 0.88, w, h * 0.74);
  ctx.lineTo(w, h);
  ctx.lineTo(w * 0.52, h);
  ctx.closePath();
  ctx.fill();

  // Warm lantern glow
  drawRadialGlow(ctx, w * 0.79, h * 0.81, 44, [
    [0, 'rgba(255, 218, 128, 0.85)'],
    [0.32, 'rgba(244, 138, 52, 0.45)'],
    [1, 'rgba(244, 138, 52, 0)'],
  ]);
  ctx.restore();
}

function renderGalleryMarble(ctx, w, h) {
  const rnd = mulberry32(8088);
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#f7f3eb');
  bg.addColorStop(0.5, '#ede6d8');
  bg.addColorStop(1, '#e1d6c5');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Delicate architectural marble veining
  ctx.save();
  ctx.lineCap = 'round';
  for (let v = 0; v < 14; v++) {
    ctx.beginPath();
    let x = rnd() * w * 0.4 - w * 0.1;
    let y = rnd() * h;
    ctx.moveTo(x, y);
    for (let s = 0; s < 10; s++) {
      x += w * (0.06 + rnd() * 0.08);
      y += (rnd() - 0.5) * h * 0.12;
      ctx.quadraticCurveTo(x - w * 0.03, y + (rnd() - 0.5) * 40, x, y);
    }
    ctx.strokeStyle = v % 3 === 0 ? 'rgba(154, 124, 92, 0.12)' : 'rgba(128, 114, 98, 0.08)';
    ctx.lineWidth = 0.8 + rnd() * 2.2;
    ctx.stroke();
  }
  ctx.restore();

  // Architectural louver shadow bands
  ctx.save();
  ctx.translate(w * 0.5, h * 0.5);
  ctx.rotate(-0.42);
  for (let x = -w; x < w; x += 108) {
    const sg = ctx.createLinearGradient(x, 0, x + 56, 0);
    sg.addColorStop(0, 'rgba(98, 82, 66, 0)');
    sg.addColorStop(0.45, 'rgba(98, 82, 66, 0.085)');
    sg.addColorStop(0.65, 'rgba(98, 82, 66, 0.085)');
    sg.addColorStop(1, 'rgba(98, 82, 66, 0)');
    ctx.fillStyle = sg;
    ctx.fillRect(x, -h * 1.4, 58, h * 2.8);
  }
  ctx.restore();

  // Soft warm sunlit plaster highlight
  drawRadialGlow(ctx, w * 0.25, h * 0.24, Math.max(w, h) * 0.48, [
    [0, 'rgba(255, 252, 244, 0.82)'],
    [1, 'rgba(255, 252, 244, 0)'],
  ]);

  // Contact shadow + sculptural brushed bronze sphere
  const ox = w * 0.68;
  const oy = h * 0.48;
  const or = Math.min(w, h) * 0.22;

  ctx.save();
  ctx.fillStyle = 'rgba(72, 54, 38, 0.22)';
  ctx.beginPath();
  ctx.ellipse(ox + or * 0.26, oy + or * 1.06, or * 1.05, or * 0.18, 0.04, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const bronze = ctx.createRadialGradient(ox - or * 0.34, oy - or * 0.38, or * 0.08, ox, oy, or);
  bronze.addColorStop(0, '#f4dec1');
  bronze.addColorStop(0.28, '#c89b6e');
  bronze.addColorStop(0.66, '#7e5a3b');
  bronze.addColorStop(0.92, '#4a3524');
  bronze.addColorStop(1, '#9c7856');
  ctx.fillStyle = bronze;
  ctx.beginPath();
  ctx.arc(ox, oy, or, 0, Math.PI * 2);
  ctx.fill();

  // Secondary sage-slate travertine arch behind left side
  ctx.save();
  const archX = w * 0.22;
  const archY = h * 0.56;
  const archR = Math.min(w, h) * 0.15;
  const stone = ctx.createRadialGradient(archX - archR * 0.3, archY - archR * 0.3, archR * 0.06, archX, archY, archR);
  stone.addColorStop(0, '#f1f3ef');
  stone.addColorStop(0.55, '#9cb0a8');
  stone.addColorStop(1, '#5d736e');
  ctx.globalAlpha = 0.72;
  ctx.fillStyle = stone;
  ctx.beginPath();
  ctx.arc(archX, archY, archR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function renderPrismaticStudio(ctx, w, h) {
  // Deep velvet studio cyclorama
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
  bg.addColorStop(0, '#161c28');
  bg.addColorStop(0.55, '#0d111a');
  bg.addColorStop(1, '#06080d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Bold sculptural spectrum ribbons for blur & SVG refraction stress-test
  const ribbons = [
    { start: [0, h * 0.78], c1: [w * 0.28, h * 0.14], c2: [w * 0.66, h * 0.92], end: [w, h * 0.22], lw: 66, col: ['rgba(32, 186, 224, 0.78)', 'rgba(66, 232, 178, 0.72)', 'rgba(246, 194, 78, 0.76)'] },
    { start: [0, h * 0.3], c1: [w * 0.36, h * 0.84], c2: [w * 0.68, h * 0.1], end: [w, h * 0.68], lw: 52, col: ['rgba(232, 86, 108, 0.72)', 'rgba(244, 146, 72, 0.68)', 'rgba(54, 142, 232, 0.72)'] },
  ];
  for (const r of ribbons) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(r.start[0], r.start[1]);
    ctx.bezierCurveTo(r.c1[0], r.c1[1], r.c2[0], r.c2[1], r.end[0], r.end[1]);
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, r.col[0]);
    g.addColorStop(0.5, r.col[1]);
    g.addColorStop(1, r.col[2]);
    ctx.strokeStyle = g;
    ctx.lineWidth = r.lw;
    ctx.lineCap = 'round';
    ctx.filter = 'blur(8px)';
    ctx.stroke();

    // Crisp inner caustic filament
    ctx.filter = 'none';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  // Sculptural optical orbs
  const orbs = [
    { x: w * 0.24, y: h * 0.42, r: Math.min(w, h) * 0.15, hue: '42, 206, 232' },
    { x: w * 0.74, y: h * 0.34, r: Math.min(w, h) * 0.13, hue: '242, 138, 72' },
    { x: w * 0.54, y: h * 0.72, r: Math.min(w, h) * 0.16, hue: '226, 78, 114' },
    { x: w * 0.84, y: h * 0.74, r: Math.min(w, h) * 0.085, hue: '64, 232, 178' },
  ];
  for (const o of orbs) {
    drawRadialGlow(ctx, o.x, o.y, o.r * 1.45, [
      [0, `rgba(${o.hue}, 0.34)`],
      [1, 'rgba(0,0,0,0)'],
    ]);
    const og = ctx.createRadialGradient(o.x - o.r * 0.35, o.y - o.r * 0.38, o.r * 0.04, o.x, o.y, o.r);
    og.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    og.addColorStop(0.28, `rgba(${o.hue}, 0.88)`);
    og.addColorStop(0.76, `rgba(${o.hue}, 0.24)`);
    og.addColorStop(1, 'rgba(10, 14, 22, 0.82)');
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}

const RENDERERS = {
  'tahoe-dusk': renderTahoeDusk,
  'cupertino-daylight': renderCupertinoDaylight,
  'coastal-aurora': renderCoastalAurora,
  'kyoto-maple': renderKyotoMaple,
  'gallery-marble': renderGalleryMarble,
  'prismatic-studio': renderPrismaticStudio,
};

/**
 * Render the requested wallpaper to a target <canvas> at device pixel ratio.
 */
export function renderWallpaper(canvas, wallpaperId) {
  if (!canvas) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(320, Math.floor(window.innerWidth));
  const h = Math.max(240, Math.floor(window.innerHeight));
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;

  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const fn = RENDERERS[wallpaperId] || renderTahoeDusk;
  fn(ctx, w, h);

  // Subtle analog film grain for authentic optical texture
  const pattern = getGrainPattern(ctx);
  if (pattern) {
    ctx.save();
    ctx.globalAlpha = wallpaperId === 'cupertino-daylight' || wallpaperId === 'gallery-marble' ? 0.32 : 0.48;
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}
