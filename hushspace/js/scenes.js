/**
 * Living animated canvas atmosphere renderer for hushspace.
 * 5 DPR-aware procedural scenes with smooth crossfade and reduced-motion support.
 */

function rand(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function createGrainPattern(ctx) {
  const tile = document.createElement('canvas');
  tile.width = 128;
  tile.height = 128;
  const gctx = tile.getContext('2d');
  const img = gctx.createImageData(128, 128);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = 128 + (Math.random() - 0.5) * 42;
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
    d[i + 3] = 9;
  }
  gctx.putImageData(img, 0, 0);
  return ctx.createPattern(tile, 'repeat');
}

function initAuroraData() {
  const stars = Array.from({ length: 130 }, (_, i) => ({
    x: rand(i + 1),
    y: rand(i + 101) * 0.62,
    r: 0.55 + rand(i + 211) * 1.45,
    twinkleSpeed: 0.55 + rand(i + 307) * 1.7,
    phase: rand(i + 409) * Math.PI * 2,
    tint: rand(i + 503) > 0.72 ? 'rgba(176, 255, 240,' : 'rgba(232, 244, 255,',
  }));

  const ribbons = [
    { yBase: 0.25, amp: 0.055, freq: 2.1, speed: 0.14, phase: 0.4, height: 0.25, colorA: [56, 245, 206], colorB: [36, 152, 214], alpha: 0.46 },
    { yBase: 0.31, amp: 0.068, freq: 1.65, speed: -0.1, phase: 1.9, height: 0.28, colorA: [120, 255, 224], colorB: [108, 92, 232], alpha: 0.34 },
    { yBase: 0.21, amp: 0.048, freq: 2.7, speed: 0.18, phase: 3.1, height: 0.2, colorA: [88, 232, 242], colorB: [152, 118, 245], alpha: 0.26 },
    { yBase: 0.38, amp: 0.04, freq: 1.9, speed: 0.09, phase: 4.4, height: 0.22, colorA: [42, 220, 190], colorB: [18, 128, 146], alpha: 0.28 },
  ];

  return { stars, ribbons };
}

function initRainData() {
  const bokeh = [
    { x: 0.12, y: 0.38, r: 0.075, color: [255, 168, 76], alpha: 0.36, drift: 0.008, speed: 0.16, phase: 0.3 },
    { x: 0.22, y: 0.56, r: 0.095, color: [255, 102, 122], alpha: 0.31, drift: 0.006, speed: 0.12, phase: 1.4 },
    { x: 0.08, y: 0.64, r: 0.065, color: [255, 214, 134], alpha: 0.28, drift: 0.009, speed: 0.19, phase: 2.2 },
    { x: 0.31, y: 0.33, r: 0.055, color: [96, 204, 255], alpha: 0.24, drift: 0.007, speed: 0.14, phase: 0.9 },
    { x: 0.39, y: 0.68, r: 0.088, color: [255, 146, 78], alpha: 0.27, drift: 0.006, speed: 0.15, phase: 2.9 },
    { x: 0.51, y: 0.44, r: 0.058, color: [255, 120, 146], alpha: 0.22, drift: 0.008, speed: 0.11, phase: 4.1 },
    { x: 0.63, y: 0.28, r: 0.048, color: [255, 204, 122], alpha: 0.22, drift: 0.005, speed: 0.17, phase: 1.1 },
    { x: 0.72, y: 0.59, r: 0.105, color: [255, 136, 72], alpha: 0.34, drift: 0.007, speed: 0.13, phase: 3.3 },
    { x: 0.84, y: 0.39, r: 0.072, color: [255, 92, 128], alpha: 0.32, drift: 0.009, speed: 0.18, phase: 0.7 },
    { x: 0.91, y: 0.65, r: 0.082, color: [94, 198, 255], alpha: 0.23, drift: 0.006, speed: 0.15, phase: 2.6 },
    { x: 0.78, y: 0.26, r: 0.054, color: [255, 218, 142], alpha: 0.26, drift: 0.005, speed: 0.1, phase: 5.0 },
    { x: 0.26, y: 0.78, r: 0.068, color: [255, 182, 92], alpha: 0.24, drift: 0.006, speed: 0.16, phase: 1.8 },
    { x: 0.59, y: 0.76, r: 0.076, color: [255, 110, 118], alpha: 0.25, drift: 0.008, speed: 0.14, phase: 3.9 },
    { x: 0.15, y: 0.21, r: 0.044, color: [255, 128, 152], alpha: 0.22, drift: 0.004, speed: 0.2, phase: 4.7 },
    { x: 0.44, y: 0.22, r: 0.036, color: [255, 224, 160], alpha: 0.18, drift: 0.004, speed: 0.11, phase: 0.2 },
    { x: 0.88, y: 0.19, r: 0.042, color: [255, 178, 92], alpha: 0.24, drift: 0.005, speed: 0.15, phase: 2.1 },
  ];

  // Static glistening mist beads
  const beads = Array.from({ length: 145 }, (_, i) => ({
    x: rand(i + 17),
    y: rand(i + 193),
    r: 1.2 + Math.pow(rand(i + 313), 2.4) * 5.2,
    alpha: 0.25 + rand(i + 419) * 0.48,
    warmth: rand(i + 521),
  }));

  // Hero sliding raindrops with trails
  const drops = Array.from({ length: 24 }, (_, i) => ({
    x: 0.03 + rand(i + 61) * 0.94,
    y: rand(i + 263),
    r: 3.8 + rand(i + 467) * 5.0,
    speed: 0.018 + rand(i + 673) * 0.044,
    trailLen: 0.12 + rand(i + 773) * 0.24,
    wobbleFreq: 12 + rand(i + 877) * 14,
    wobbleAmp: 0.002 + rand(i + 977) * 0.004,
    phase: rand(i + 1091) * Math.PI * 2,
    stutterPhase: rand(i + 1213) * Math.PI * 2,
  }));

  // Distant rain-softened Tokyo skyline blocks
  const buildings = Array.from({ length: 19 }, (_, i) => ({
    x: i / 18 - 0.02,
    w: 0.04 + rand(i + 73) * 0.055,
    h: 0.16 + rand(i + 157) * 0.34,
    lights: Array.from({ length: 8 }, (_, j) => ({
      rx: 0.18 + rand(i * 31 + j + 11) * 0.64,
      ry: 0.12 + rand(i * 37 + j + 23) * 0.72,
      color: rand(i * 19 + j) > 0.35 ? '255, 198, 122' : (rand(i * 23 + j) > 0.4 ? '255, 118, 134' : '116, 208, 255'),
      a: 0.14 + rand(i * 29 + j) * 0.26,
    })),
  }));

  return { bokeh, beads, drops, buildings };
}

function initForestData() {
  const pollen = Array.from({ length: 68 }, (_, i) => ({
    x: rand(i + 33),
    y: rand(i + 166),
    r: 1.4 + rand(i + 299) * 3.8,
    speedX: 0.004 + rand(i + 377) * 0.009,
    speedY: -0.002 - rand(i + 488) * 0.006,
    phase: rand(i + 599) * Math.PI * 2,
    alpha: 0.22 + rand(i + 688) * 0.48,
  }));

  const beams = [
    { x: 0.12, width: 0.15, tilt: 0.28, alpha: 0.26, speed: 0.18, phase: 0.2 },
    { x: 0.27, width: 0.12, tilt: 0.31, alpha: 0.2, speed: 0.14, phase: 1.6 },
    { x: 0.44, width: 0.18, tilt: 0.27, alpha: 0.22, speed: 0.11, phase: 2.9 },
    { x: 0.64, width: 0.14, tilt: 0.25, alpha: 0.16, speed: 0.16, phase: 4.1 },
    { x: 0.81, width: 0.11, tilt: 0.23, alpha: 0.12, speed: 0.13, phase: 5.0 },
  ];

  const foliage = Array.from({ length: 34 }, (_, i) => {
    const side = i < 18 ? rand(i + 11) * 0.36 : 0.64 + rand(i + 71) * 0.36;
    return {
      x: side,
      y: rand(i + 149) * 0.34 - 0.04,
      r: 0.055 + rand(i + 251) * 0.095,
      color: i % 3 === 0 ? 'rgba(66, 108, 72,' : (i % 3 === 1 ? 'rgba(104, 146, 101,' : 'rgba(176, 206, 146,'),
      alpha: 0.14 + rand(i + 353) * 0.2,
      swayPhase: rand(i + 449) * Math.PI * 2,
    };
  });

  return { pollen, beams, foliage };
}

function initHearthData() {
  const sparks = Array.from({ length: 62 }, (_, i) => ({
    x: 0.18 + rand(i + 29) * 0.64,
    y: rand(i + 137),
    r: 1.2 + rand(i + 241) * 3.1,
    speedY: 0.018 + rand(i + 349) * 0.042,
    swayAmp: 0.012 + rand(i + 461) * 0.028,
    swayFreq: 0.7 + rand(i + 569) * 1.4,
    phase: rand(i + 677) * Math.PI * 2,
    hue: rand(i + 787),
  }));

  const glows = [
    { x: 0.5, y: 0.96, rx: 0.52, ry: 0.44, speed: 1.4, phase: 0.0 },
    { x: 0.42, y: 0.92, rx: 0.34, ry: 0.34, speed: 2.1, phase: 1.7 },
    { x: 0.6, y: 0.94, rx: 0.36, ry: 0.32, speed: 1.75, phase: 3.2 },
  ];

  return { sparks, glows };
}

function initAlpineData() {
  const stars = Array.from({ length: 75 }, (_, i) => ({
    x: rand(i + 41),
    y: rand(i + 173) * 0.42,
    r: 0.5 + rand(i + 277) * 1.25,
    speed: 0.5 + rand(i + 389) * 1.2,
    phase: rand(i + 491) * Math.PI * 2,
  }));

  const clouds = Array.from({ length: 7 }, (_, i) => ({
    x: rand(i + 53),
    y: 0.24 + rand(i + 127) * 0.28,
    w: 0.28 + rand(i + 233) * 0.28,
    h: 0.024 + rand(i + 337) * 0.032,
    speed: 0.002 + rand(i + 443) * 0.003,
    alpha: 0.14 + rand(i + 547) * 0.16,
  }));

  return { stars, clouds };
}

function drawAurora(ctx, w, h, t, data) {
  // Deep fjord twilight sky
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0.0, '#030c18');
  sky.addColorStop(0.32, '#061d31');
  sky.addColorStop(0.62, '#0b3246');
  sky.addColorStop(0.75, '#0e3c4c');
  sky.addColorStop(0.76, '#082030');
  sky.addColorStop(1.0, '#040e19');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Subtle moonlight halo
  const moonGlow = ctx.createRadialGradient(w * 0.78, h * 0.17, 0, w * 0.78, h * 0.17, w * 0.34);
  moonGlow.addColorStop(0, 'rgba(205, 244, 255, 0.22)');
  moonGlow.addColorStop(0.28, 'rgba(108, 206, 224, 0.09)');
  moonGlow.addColorStop(1, 'rgba(8, 24, 42, 0)');
  ctx.fillStyle = moonGlow;
  ctx.fillRect(0, 0, w, h);

  // Crisp subtle stars
  for (const s of data.stars) {
    const twinkle = 0.45 + 0.55 * Math.sin(t * s.twinkleSpeed + s.phase);
    ctx.beginPath();
    ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
    ctx.fillStyle = `${s.tint}${(twinkle * 0.85).toFixed(3)})`;
    ctx.fill();
  }

  // Flowing aurora curtains
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const horizonY = h * 0.75;
  const cols = 64;
  const stepX = w / (cols - 1);

  for (const r of data.ribbons) {
    const bandH = h * r.height;
    for (let i = 0; i < cols; i += 1) {
      const u = i / (cols - 1);
      const x = i * stepX;
      const wave =
        Math.sin(u * Math.PI * r.freq + t * r.speed + r.phase) * r.amp +
        Math.sin(u * Math.PI * (r.freq * 1.9) - t * r.speed * 0.7 + r.phase * 1.5) * (r.amp * 0.38);
      const baseY = (r.yBase + wave) * h;
      const edgeFade = Math.sin(u * Math.PI);
      const rayPulse = 0.55 + 0.45 * Math.sin(u * 19 + t * 0.55 + r.phase);
      const alpha = r.alpha * edgeFade * rayPulse;
      if (alpha < 0.01) continue;

      const grad = ctx.createLinearGradient(x, baseY - bandH * 0.9, x, baseY + bandH * 0.38);
      grad.addColorStop(0.0, `rgba(${r.colorB[0]}, ${r.colorB[1]}, ${r.colorB[2]}, 0)`);
      grad.addColorStop(0.32, `rgba(${r.colorB[0]}, ${r.colorB[1]}, ${r.colorB[2]}, ${(alpha * 0.45).toFixed(3)})`);
      grad.addColorStop(0.72, `rgba(${r.colorA[0]}, ${r.colorA[1]}, ${r.colorA[2]}, ${alpha.toFixed(3)})`);
      grad.addColorStop(1.0, `rgba(${r.colorA[0]}, ${r.colorA[1]}, ${r.colorA[2]}, 0)`);

      ctx.fillStyle = grad;
      ctx.fillRect(x - stepX * 0.8, baseY - bandH * 0.9, stepX * 2.1, bandH * 1.28);
    }
  }
  ctx.restore();

  // Ambient center luminosity behind glass
  const mist = ctx.createRadialGradient(w * 0.48, h * 0.52, 0, w * 0.48, h * 0.52, Math.max(w, h) * 0.52);
  mist.addColorStop(0, 'rgba(64, 224, 198, 0.14)');
  mist.addColorStop(0.55, 'rgba(20, 82, 108, 0.06)');
  mist.addColorStop(1, 'rgba(4, 16, 28, 0)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, 0, w, h);

  // Far coastal fjord silhouettes
  ctx.fillStyle = '#041220';
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.bezierCurveTo(w * 0.08, horizonY - h * 0.11, w * 0.18, horizonY - h * 0.09, w * 0.28, horizonY - h * 0.03);
  ctx.bezierCurveTo(w * 0.36, horizonY - h * 0.015, w * 0.44, horizonY - h * 0.008, w * 0.55, horizonY - h * 0.012);
  ctx.bezierCurveTo(w * 0.68, horizonY - h * 0.025, w * 0.78, horizonY - h * 0.1, w * 0.9, horizonY - h * 0.135);
  ctx.lineTo(w, horizonY - h * 0.09);
  ctx.lineTo(w, horizonY + 2);
  ctx.lineTo(0, horizonY + 2);
  ctx.closePath();
  ctx.fill();

  // Reflective shimmering water
  const water = ctx.createLinearGradient(0, horizonY, 0, h);
  water.addColorStop(0, 'rgba(18, 86, 98, 0.62)');
  water.addColorStop(0.42, 'rgba(8, 36, 52, 0.86)');
  water.addColorStop(1, 'rgba(3, 12, 22, 0.96)');
  ctx.fillStyle = water;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Shimmer streaks mirroring aurora
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 34; i += 1) {
    const ry = horizonY + 4 + ((i / 34) * (h - horizonY));
    const spread = 0.24 + (i / 34) * 0.58;
    const cx = w * (0.45 + Math.sin(t * 0.35 + i * 0.7) * 0.09);
    const rw = w * spread * (0.35 + 0.65 * Math.sin(i * 1.9 + t * 0.45) ** 2);
    const a = (1 - i / 38) * 0.14;
    const rg = ctx.createLinearGradient(cx - rw * 0.5, ry, cx + rw * 0.5, ry);
    rg.addColorStop(0, 'rgba(66, 232, 206, 0)');
    rg.addColorStop(0.5, `rgba(92, 240, 214, ${a.toFixed(3)})`);
    rg.addColorStop(1, 'rgba(66, 232, 206, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(cx - rw * 0.5, ry, rw, 1.8 + (i / 34) * 2.2);
  }
  ctx.restore();
}

function drawRain(ctx, w, h, t, data) {
  // Rain-soaked Tokyo twilight glass pane
  const bg = ctx.createLinearGradient(0, 0, w * 0.3, h);
  bg.addColorStop(0.0, '#0a0f22');
  bg.addColorStop(0.4, '#16142c');
  bg.addColorStop(0.76, '#23172b');
  bg.addColorStop(1.0, '#120e1b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Soft out-of-focus city silhouette behind glass
  for (const b of data.buildings) {
    const bx = b.x * w;
    const bw = b.w * w;
    const bh = b.h * h;
    const by = h - bh;
    const bGrad = ctx.createLinearGradient(bx, by, bx, h);
    bGrad.addColorStop(0, 'rgba(10, 12, 24, 0.48)');
    bGrad.addColorStop(1, 'rgba(10, 10, 20, 0.72)');
    ctx.fillStyle = bGrad;
    ctx.fillRect(bx, by, bw, bh);

    for (const l of b.lights) {
      const lx = bx + l.rx * bw;
      const ly = by + l.ry * bh;
      const lr = Math.max(4, bw * 0.09);
      const lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr * 1.9);
      lg.addColorStop(0, `rgba(${l.color}, ${l.a.toFixed(3)})`);
      lg.addColorStop(1, `rgba(${l.color}, 0)`);
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(lx, ly, lr * 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Lush layered amber/rose/cyan Tokyo bokeh
  const minDim = Math.min(w, h);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const b of data.bokeh) {
    const bx = (b.x + Math.sin(t * b.speed + b.phase) * b.drift) * w;
    const by = (b.y + Math.cos(t * b.speed * 0.8 + b.phase) * b.drift * 0.6) * h;
    const r = b.r * minDim;
    const pulse = 0.88 + 0.12 * Math.sin(t * 0.7 + b.phase);
    const a = b.alpha * pulse;

    const grad = ctx.createRadialGradient(bx, by, r * 0.08, bx, by, r);
    grad.addColorStop(0.0, `rgba(${b.color[0]}, ${b.color[1]}, ${b.color[2]}, ${(a * 0.55).toFixed(3)})`);
    grad.addColorStop(0.68, `rgba(${b.color[0]}, ${b.color[1]}, ${b.color[2]}, ${(a * 0.78).toFixed(3)})`);
    grad.addColorStop(0.92, `rgba(${b.color[0]}, ${b.color[1]}, ${b.color[2]}, ${(a * 0.42).toFixed(3)})`);
    grad.addColorStop(1.0, `rgba(${b.color[0]}, ${b.color[1]}, ${b.color[2]}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();

    // Subtle aperture edge highlight
    ctx.strokeStyle = `rgba(${b.color[0]}, ${b.color[1]}, ${b.color[2]}, ${(a * 0.25).toFixed(3)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(bx, by, r * 0.86, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Warm ambient glass condensation wash
  const mist = ctx.createLinearGradient(0, 0, 0, h);
  mist.addColorStop(0, 'rgba(18, 22, 42, 0.26)');
  mist.addColorStop(0.5, 'rgba(30, 24, 44, 0.12)');
  mist.addColorStop(1, 'rgba(14, 10, 22, 0.34)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, 0, w, h);

  // Delicate clinging window beads
  for (const d of data.beads) {
    const dx = d.x * w;
    const dy = d.y * h;
    ctx.beginPath();
    ctx.arc(dx, dy, d.r, 0, Math.PI * 2);
    ctx.fillStyle = d.warmth > 0.55
      ? `rgba(255, 224, 188, ${(d.alpha * 0.22).toFixed(3)})`
      : `rgba(195, 222, 255, ${(d.alpha * 0.18).toFixed(3)})`;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(dx - d.r * 0.28, dy - d.r * 0.28, Math.max(0.6, d.r * 0.3), 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 250, 245, ${(d.alpha * 0.65).toFixed(3)})`;
    ctx.fill();
  }

  // Hero trailing raindrops sliding slowly down the glass
  for (const d of data.drops) {
    // Organic stick-slip motion
    const cycle = (t * d.speed + d.phase) % 1.25;
    const slip = Math.sin(t * 2.2 + d.stutterPhase) * 0.008;
    const yNorm = cycle - 0.1 + slip;
    if (yNorm < -0.15 || yNorm > 1.15) continue;

    const headX = (d.x + Math.sin(yNorm * d.wobbleFreq + d.phase) * d.wobbleAmp) * w;
    const headY = yNorm * h;
    const tailY = (yNorm - d.trailLen) * h;

    // Fading wet trail behind droplet
    const trailGrad = ctx.createLinearGradient(headX, tailY, headX, headY);
    trailGrad.addColorStop(0, 'rgba(255, 238, 220, 0)');
    trailGrad.addColorStop(0.6, 'rgba(255, 238, 220, 0.12)');
    trailGrad.addColorStop(1, 'rgba(255, 244, 232, 0.34)');
    ctx.strokeStyle = trailGrad;
    ctx.lineWidth = Math.max(1.2, d.r * 0.42);
    ctx.lineCap = 'round';
    ctx.beginPath();
    const steps = 10;
    for (let s = 0; s <= steps; s += 1) {
      const f = s / steps;
      const yn = yNorm - d.trailLen * (1 - f);
      const px = (d.x + Math.sin(yn * d.wobbleFreq + d.phase) * d.wobbleAmp) * w;
      const py = yn * h;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Dark refractive shadow under droplet meniscus
    ctx.beginPath();
    ctx.ellipse(headX, headY + 1.5, d.r * 0.88, d.r * 1.18, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(6, 6, 14, 0.42)';
    ctx.fill();

    // Translucent glass droplet body
    const dropGrad = ctx.createRadialGradient(
      headX - d.r * 0.28,
      headY - d.r * 0.35,
      d.r * 0.08,
      headX,
      headY,
      d.r * 1.2
    );
    dropGrad.addColorStop(0, 'rgba(255, 248, 236, 0.72)');
    dropGrad.addColorStop(0.45, 'rgba(255, 198, 152, 0.26)');
    dropGrad.addColorStop(0.85, 'rgba(130, 175, 225, 0.28)');
    dropGrad.addColorStop(1, 'rgba(255, 255, 255, 0.42)');
    ctx.beginPath();
    ctx.ellipse(headX, headY, d.r * 0.84, d.r * 1.15, 0, 0, Math.PI * 2);
    ctx.fillStyle = dropGrad;
    ctx.fill();

    // Crisp specular pinpoint highlight
    ctx.beginPath();
    ctx.arc(headX - d.r * 0.28, headY - d.r * 0.42, Math.max(0.9, d.r * 0.25), 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.fill();
  }
}

function drawForest(ctx, w, h, t, data) {
  // Bright serene sunlit morning atmosphere (crafted for Light Liquid Glass!)
  const bg = ctx.createLinearGradient(0, 0, w * 0.55, h);
  bg.addColorStop(0.0, '#f4f7e4');
  bg.addColorStop(0.24, '#ddebd2');
  bg.addColorStop(0.56, '#b0cca9');
  bg.addColorStop(0.84, '#799f7d');
  bg.addColorStop(1.0, '#4d7356');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Golden morning sun orb glow upper-left
  const sun = ctx.createRadialGradient(w * 0.16, h * 0.08, 0, w * 0.16, h * 0.08, Math.max(w, h) * 0.68);
  sun.addColorStop(0.0, 'rgba(255, 252, 228, 0.92)');
  sun.addColorStop(0.22, 'rgba(255, 240, 186, 0.54)');
  sun.addColorStop(0.58, 'rgba(220, 236, 190, 0.18)');
  sun.addColorStop(1.0, 'rgba(130, 175, 130, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, w, h);

  // Layered misty morning hills
  const hills = [
    { y: 0.62, amp: 0.045, freq: 1.4, color: 'rgba(134, 169, 132, 0.42)' },
    { y: 0.72, amp: 0.055, freq: 1.9, color: 'rgba(96, 138, 100, 0.48)' },
    { y: 0.83, amp: 0.042, freq: 2.3, color: 'rgba(66, 106, 73, 0.62)' },
  ];
  for (let idx = 0; idx < hills.length; idx += 1) {
    const hl = hills[idx];
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += w / 28) {
      const u = x / w;
      const y = (hl.y + Math.sin(u * Math.PI * hl.freq + idx * 1.4) * hl.amp) * h;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = hl.color;
    ctx.fill();
  }

  // Diagonal volumetric sunbeams
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const b of data.beams) {
    const sway = Math.sin(t * b.speed + b.phase) * 0.024;
    const pulse = 0.78 + 0.22 * Math.sin(t * b.speed * 1.6 + b.phase);
    const xTop = (b.x + sway) * w;
    const bw = b.width * w;
    const shiftX = b.tilt * h;
    const grad = ctx.createLinearGradient(xTop, 0, xTop + shiftX * 0.6, h * 0.92);
    grad.addColorStop(0.0, `rgba(255, 248, 210, ${(b.alpha * pulse).toFixed(3)})`);
    grad.addColorStop(0.45, `rgba(255, 242, 186, ${(b.alpha * pulse * 0.56).toFixed(3)})`);
    grad.addColorStop(1.0, 'rgba(255, 242, 186, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(xTop - bw * 0.35, -20);
    ctx.lineTo(xTop + bw * 0.65, -20);
    ctx.lineTo(xTop + shiftX + bw * 1.05, h + 20);
    ctx.lineTo(xTop + shiftX - bw * 0.55, h + 20);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Dappled upper foliage bokeh clusters (keeps center airy!)
  for (const f of data.foliage) {
    const fx = (f.x + Math.sin(t * 0.28 + f.swayPhase) * 0.008) * w;
    const fy = (f.y + Math.cos(t * 0.22 + f.swayPhase) * 0.006) * h;
    const fr = f.r * Math.min(w, h);
    const g = ctx.createRadialGradient(fx, fy, fr * 0.1, fx, fy, fr);
    g.addColorStop(0, `${f.color}${f.alpha.toFixed(3)})`);
    g.addColorStop(0.7, `${f.color}${(f.alpha * 0.55).toFixed(3)})`);
    g.addColorStop(1, `${f.color}0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(fx, fy, fr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle sunlit warm mist veil near bottom horizon
  const valleyMist = ctx.createLinearGradient(0, h * 0.58, 0, h);
  valleyMist.addColorStop(0, 'rgba(255, 250, 224, 0)');
  valleyMist.addColorStop(0.55, 'rgba(232, 244, 214, 0.24)');
  valleyMist.addColorStop(1, 'rgba(92, 134, 96, 0.18)');
  ctx.fillStyle = valleyMist;
  ctx.fillRect(0, h * 0.58, w, h * 0.42);

  // Drifting golden pollen motes
  for (const p of data.pollen) {
    const px = ((p.x + t * p.speedX) % 1.08 - 0.04) * w;
    const py = ((p.y + t * p.speedY + 10) % 1.08 - 0.04) * h;
    const twinkle = 0.5 + 0.5 * Math.sin(t * 1.15 + p.phase);
    const alpha = p.alpha * (0.45 + twinkle * 0.55);
    const grad = ctx.createRadialGradient(px, py, 0, px, py, p.r * 2.1);
    grad.addColorStop(0, `rgba(255, 253, 226, ${alpha.toFixed(3)})`);
    grad.addColorStop(0.5, `rgba(255, 236, 168, ${(alpha * 0.45).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(255, 236, 168, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, p.r * 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHearth(ctx, w, h, t, data) {
  // Deep espresso-indigo evening ambiance
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0.0, '#0b080d');
  bg.addColorStop(0.38, '#170d11');
  bg.addColorStop(0.72, '#2a130e');
  bg.addColorStop(1.0, '#3e190b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Breathing warm hearth ember blooms
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const g of data.glows) {
    const flicker = 0.86 + 0.14 * Math.sin(t * g.speed + g.phase) + 0.05 * Math.sin(t * g.speed * 2.3);
    const cx = g.x * w + Math.sin(t * 0.45 + g.phase) * w * 0.018;
    const cy = g.y * h;
    const rad = Math.max(w * g.rx, h * g.ry) * flicker;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    grad.addColorStop(0.0, 'rgba(255, 206, 118, 0.56)');
    grad.addColorStop(0.28, 'rgba(255, 118, 42, 0.36)');
    grad.addColorStop(0.62, 'rgba(184, 52, 18, 0.18)');
    grad.addColorStop(1.0, 'rgba(30, 10, 8, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();

  // Gentle hearth shadow vignette for intimate depth
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.62, Math.min(w, h) * 0.18, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(7, 4, 8, 0.58)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // Slowly rising warm glowing spark motes
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const s of data.sparks) {
    const yNorm = 1.08 - ((t * s.speedY + s.y) % 1.18);
    const sway = Math.sin(t * s.swayFreq + s.phase) * s.swayAmp;
    const x = (s.x + sway) * w;
    const y = yNorm * h;
    const fade = Math.max(0, Math.min(1, yNorm * 1.6)) * (1 - Math.max(0, (0.14 - yNorm) * 4));
    const flicker = 0.62 + 0.38 * Math.sin(t * 4.5 + s.phase);
    const a = fade * flicker * 0.85;
    if (a <= 0.02) continue;

    const glow = ctx.createRadialGradient(x, y, 0, x, y, s.r * 4.2);
    if (s.hue > 0.45) {
      glow.addColorStop(0, `rgba(255, 232, 162, ${a.toFixed(3)})`);
      glow.addColorStop(0.35, `rgba(255, 146, 54, ${(a * 0.58).toFixed(3)})`);
      glow.addColorStop(1, 'rgba(255, 92, 24, 0)');
    } else {
      glow.addColorStop(0, `rgba(255, 188, 102, ${a.toFixed(3)})`);
      glow.addColorStop(0.4, `rgba(232, 88, 34, ${(a * 0.52).toFixed(3)})`);
      glow.addColorStop(1, 'rgba(180, 40, 12, 0)');
    }
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, s.r * 4.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawAlpine(ctx, w, h, t, data) {
  // macOS Sequoia / Tahoe pastel dusk horizon gradient
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0.0, '#1c264a');
  sky.addColorStop(0.24, '#474378');
  sky.addColorStop(0.46, '#986c97');
  sky.addColorStop(0.64, '#e39a93');
  sky.addColorStop(0.78, '#f7c19c');
  sky.addColorStop(1.0, '#ffe3be');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizon afterglow
  const glow = ctx.createRadialGradient(w * 0.52, h * 0.66, 0, w * 0.52, h * 0.66, w * 0.56);
  glow.addColorStop(0, 'rgba(255, 242, 210, 0.45)');
  glow.addColorStop(0.45, 'rgba(252, 188, 152, 0.22)');
  glow.addColorStop(1, 'rgba(180, 120, 150, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Delicate twilight stars
  for (const s of data.stars) {
    const twinkle = 0.45 + 0.55 * Math.sin(t * s.speed + s.phase);
    const heightFade = 1 - s.y / 0.44;
    ctx.beginPath();
    ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 244, 248, ${(twinkle * heightFade * 0.72).toFixed(3)})`;
    ctx.fill();
  }

  // Soft pastel dusk clouds
  for (const c of data.clouds) {
    const cx = ((c.x + t * c.speed) % 1.38 - 0.19) * w;
    const cy = c.y * h;
    const cw = c.w * w;
    const ch = c.h * h;
    const cg = ctx.createRadialGradient(cx, cy, ch * 0.2, cx, cy, cw * 0.5);
    cg.addColorStop(0, `rgba(255, 224, 206, ${c.alpha.toFixed(3)})`);
    cg.addColorStop(0.55, `rgba(232, 168, 180, ${(c.alpha * 0.52).toFixed(3)})`);
    cg.addColorStop(1, 'rgba(180, 130, 175, 0)');
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ch / (cw * 0.5));
    ctx.translate(-cx, -cy);
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, cy, cw * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 5 layered silky alpine ridges with atmospheric aerial perspective
  const ridges = [
    { base: 0.64, peaks: [0.06, 0.22, 0.42, 0.61, 0.82, 0.96], heights: [0.12, 0.08, 0.14, 0.09, 0.15, 0.08], top: '#8c6e98', bot: '#a87d9c' },
    { base: 0.71, peaks: [0.11, 0.31, 0.52, 0.74, 0.93], heights: [0.11, 0.13, 0.08, 0.14, 0.10], top: '#6d5486', bot: '#8c668d' },
    { base: 0.78, peaks: [0.05, 0.24, 0.47, 0.67, 0.88], heights: [0.10, 0.09, 0.13, 0.09, 0.12], top: '#4f3f72', bot: '#694e7c' },
    { base: 0.85, peaks: [0.14, 0.37, 0.60, 0.83], heights: [0.085, 0.11, 0.095, 0.10], top: '#352c58', bot: '#463765' },
    { base: 0.92, peaks: [0.08, 0.46, 0.76, 0.95], heights: [0.075, 0.06, 0.08, 0.06], top: '#201b3d', bot: '#171430' },
  ];

  for (const r of ridges) {
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, (r.base - r.heights[0] * 0.45) * h);
    for (let i = 0; i < r.peaks.length; i += 1) {
      const px = r.peaks[i] * w;
      const py = (r.base - r.heights[i]) * h;
      const nextX = i + 1 < r.peaks.length ? ((r.peaks[i] + r.peaks[i + 1]) * 0.5) * w : w;
      const nextY = i + 1 < r.peaks.length
        ? (r.base - (r.heights[i] + r.heights[i + 1]) * 0.22) * h
        : (r.base - r.heights[i] * 0.3) * h;
      ctx.quadraticCurveTo(px, py, nextX, nextY);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    const rg = ctx.createLinearGradient(0, (r.base - 0.14) * h, 0, h);
    rg.addColorStop(0, r.top);
    rg.addColorStop(1, r.bot);
    ctx.fillStyle = rg;
    ctx.fill();
  }
}

export class SceneRenderer {
  constructor(canvas, initialScene = 'aurora') {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.currentScene = initialScene;
    this.prevScene = null;
    this.transitionStart = 0;
    this.transitionDuration = 520;
    this.width = 1440;
    this.height = 900;
    this.dpr = 1;
    this.rafId = null;
    this.startTime = performance.now();
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.grainPattern = createGrainPattern(this.ctx);

    this.sceneData = {
      aurora: initAuroraData(),
      rain: initRainData(),
      forest: initForestData(),
      hearth: initHearthData(),
      alpine: initAlpineData(),
    };

    this.drawers = {
      aurora: drawAurora,
      rain: drawRain,
      forest: drawForest,
      hearth: drawHearth,
      alpine: drawAlpine,
    };

    this._onResize = this.resize.bind(this);
    this._tick = this.tick.bind(this);
    this._onMotionChange = (e) => {
      this.reducedMotion = e.matches;
      if (this.reducedMotion) {
        this.stop();
        this.renderFrame(this.currentScene, 4.2);
      } else {
        this.start();
      }
    };

    this.motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.motionQuery.addEventListener?.('change', this._onMotionChange);
    window.addEventListener('resize', this._onResize, { passive: true });
    this.resize();
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.max(1, Math.floor(this.width * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(this.height * this.dpr));
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    if (this.reducedMotion) {
      this.renderFrame(this.currentScene, 4.2);
    }
  }

  setScene(sceneId) {
    if (!this.drawers[sceneId] || sceneId === this.currentScene) return;
    if (this.reducedMotion) {
      this.currentScene = sceneId;
      this.prevScene = null;
      this.renderFrame(sceneId, 4.2);
      return;
    }
    this.prevScene = this.currentScene;
    this.currentScene = sceneId;
    this.transitionStart = performance.now();
  }

  renderFrame(sceneId, elapsedSeconds, alpha = 1) {
    const drawer = this.drawers[sceneId] || drawAurora;
    this.ctx.save();
    this.ctx.globalAlpha = alpha;
    drawer(this.ctx, this.width, this.height, elapsedSeconds, this.sceneData[sceneId]);
    this.ctx.restore();
  }

  tick(now) {
    const t = (now - this.startTime) / 1000 + 3.6;

    if (this.prevScene) {
      const p = Math.min(1, (now - this.transitionStart) / this.transitionDuration);
      const eased = 0.5 - 0.5 * Math.cos(p * Math.PI);
      this.renderFrame(this.prevScene, t, 1);
      this.renderFrame(this.currentScene, t, eased);
      if (p >= 1) this.prevScene = null;
    } else {
      this.renderFrame(this.currentScene, t, 1);
    }

    // Ultra-subtle film grain prevents gradient banding
    if (this.grainPattern) {
      this.ctx.fillStyle = this.grainPattern;
      this.ctx.fillRect(0, 0, this.width, this.height);
    }

    this.rafId = window.requestAnimationFrame(this._tick);
  }

  start() {
    if (this.reducedMotion) {
      this.renderFrame(this.currentScene, 4.2, 1);
      if (this.grainPattern) {
        this.ctx.fillStyle = this.grainPattern;
        this.ctx.fillRect(0, 0, this.width, this.height);
      }
      return;
    }
    if (this.rafId !== null) return;
    this.rafId = window.requestAnimationFrame(this._tick);
  }

  stop() {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  dispose() {
    this.stop();
    window.removeEventListener('resize', this._onResize);
    this.motionQuery.removeEventListener?.('change', this._onMotionChange);
  }
}
