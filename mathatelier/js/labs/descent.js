import {
  SURFACES,
  lossLandscape,
  createOptimizerState,
  stepOptimizer,
} from '../math-core.js';

const OPTIMIZERS = [
  { id: 'sgd', label: 'SGD', colorKey: 'coral' },
  { id: 'momentum', label: 'Momentum', colorKey: 'emerald' },
  { id: 'adam', label: 'Adam', colorKey: 'cobalt' },
];

export class DescentLab {
  constructor(app) {
    this.app = app;
    this.id = 'descent';
    this.title = 'Gradient Descent Valley';
    this.cue = 'Click anywhere on the landscape to drop rolling balls and race SGD, Momentum, and Adam.';
    this.formula = {
      tag: 'FIRST-ORDER OPTIMIZATION',
      math: 'θₜ₊₁ = θₜ − η · ∇f(θₜ)   |   Adam: −η · m̂ₜ / (√v̂ₜ + ε)',
      note: 'Curvature changes everything: SGD bounces across steep ravines, Momentum integrates velocity through saddles, and Adam adapts step scale per coordinate.',
    };

    this.surfaceId = 'bowl';
    this.viewMode = 'contour'; // 'contour' | '3d'
    this.lr = SURFACES.bowl.defaultLr;
    this.momentum = 0.88;
    this.enabled = { sgd: true, momentum: true, adam: true };
    this.playing = true;
    this.stepAccum = 0;

    this.dropPoint = { ...SURFACES.bowl.defaultStart };
    this.runners = [];
    this.bgCache = null;
    this.bgKey = '';
    this.plotRect = null;
    this.isoCache = null;

    this._spawn(this.dropPoint.x, this.dropPoint.y, true);
  }

  get surface() {
    return SURFACES[this.surfaceId];
  }

  _spawn(x, y, preRoll = false) {
    this.dropPoint = { x, y };
    this.runners = OPTIMIZERS.map((opt) =>
      createOptimizerState(opt.id, x, y, this.surfaceId)
    );
    this.stepAccum = 0;
    if (preRoll) {
      // Pre-step a graceful opening trace so initial view tells the story instantly
      for (let i = 0; i < 42; i++) {
        this._advanceAll();
      }
    }
  }

  _advanceAll() {
    for (const r of this.runners) {
      if (this.enabled[r.name] && r.step < 240 && !r.diverged) {
        stepOptimizer(r, this.surfaceId, this.lr, this.momentum);
      }
    }
  }

  _selectSurface(id) {
    this.surfaceId = id;
    const s = SURFACES[id];
    this.lr = s.defaultLr;
    this.bgKey = '';
    this._spawn(s.defaultStart.x, s.defaultStart.y, false);
    this.playing = true;
    this.formula = {
      ...this.formula,
      note: `${s.formula} — click any point to drop a new ball race.`,
    };
    this.app.syncControls();
  }

  getTelemetry() {
    const active = this.runners.filter((r) => this.enabled[r.name]);
    const step = active[0]?.step ?? 0;
    const adam = this.runners.find((r) => r.name === 'adam');
    const sgd = this.runners.find((r) => r.name === 'sgd');
    return [
      { label: 'Step', value: String(step) },
      { label: 'Adam', value: adam?.diverged ? 'DIV' : (adam?.loss ?? 0).toFixed(4) },
      { label: 'SGD', value: sgd?.diverged ? 'DIV' : (sgd?.loss ?? 0).toFixed(4) },
    ];
  }

  onEnter() {
    this.app.canvas.style.cursor = 'crosshair';
  }

  onLeave() {
    this.app.canvas.style.cursor = 'default';
  }

  togglePlay() {
    this.playing = !this.playing;
    this.app.syncControls();
  }

  reset() {
    const s = this.surface;
    this._spawn(s.defaultStart.x, s.defaultStart.y, false);
    this.playing = true;
    this.app.syncControls();
  }

  buildControls(container) {
    const el = this.app.el;
    container.innerHTML = '';

    const playBtn = el('button', {
      class: 'ctrl-btn is-primary',
      title: 'Play / Pause (Space)',
      'aria-label': this.playing ? 'Pause' : 'Play',
      onclick: () => this.togglePlay(),
    }, [this.playing ? this.app.icons.pause() : this.app.icons.play()]);

    const resetBtn = el('button', {
      class: 'ctrl-btn is-icon',
      title: 'Reset balls (R)',
      'aria-label': 'Reset',
      onclick: () => this.reset(),
    }, [this.app.icons.reset()]);

    container.append(playBtn, resetBtn, el('span', { class: 'ctrl-divider' }));

    // Surface selector
    const surfGroup = el('div', { class: 'ctrl-group', role: 'group', 'aria-label': 'Loss landscape' });
    for (const key of ['bowl', 'saddle', 'rosenbrock', 'waves']) {
      surfGroup.append(el('button', {
        class: `seg-btn ${this.surfaceId === key ? 'is-active' : ''}`,
        onclick: () => this._selectSurface(key),
      }, [SURFACES[key].label.split(' ')[0]]));
    }
    container.append(surfGroup, el('span', { class: 'ctrl-divider' }));

    // View mode toggle
    const viewGroup = el('div', { class: 'ctrl-group', role: 'group', 'aria-label': 'Projection mode' });
    for (const v of [
      { id: 'contour', label: '2D' },
      { id: '3d', label: '3D' },
    ]) {
      viewGroup.append(el('button', {
        class: `seg-btn ${this.viewMode === v.id ? 'is-active' : ''}`,
        onclick: () => {
          this.viewMode = v.id;
          this.app.syncControls();
        },
      }, [v.label]));
    }
    container.append(viewGroup, el('span', { class: 'ctrl-divider' }));

    // LR slider
    const lrVal = el('span', { class: 'ctrl-slider-val' }, [this.lr.toFixed(3)]);
    const lrRange = el('input', {
      type: 'range',
      class: 'studio-range',
      min: 0.005,
      max: 0.42,
      step: 0.005,
      value: this.lr,
      style: '--accent: var(--accent-coral)',
      'aria-label': 'Learning rate',
      oninput: (e) => {
        this.lr = Number(e.target.value);
        lrVal.textContent = this.lr.toFixed(3);
      },
    });
    container.append(el('label', { class: 'ctrl-slider' }, [
      el('span', { class: 'ctrl-slider-label' }, ['LR']),
      lrRange,
      lrVal,
    ]));

    // Momentum slider
    const mVal = el('span', { class: 'ctrl-slider-val' }, [this.momentum.toFixed(2)]);
    const mRange = el('input', {
      type: 'range',
      class: 'studio-range',
      min: 0.0,
      max: 0.96,
      step: 0.02,
      value: this.momentum,
      style: '--accent: var(--accent-emerald)',
      'aria-label': 'Momentum',
      oninput: (e) => {
        this.momentum = Number(e.target.value);
        mVal.textContent = this.momentum.toFixed(2);
      },
    });
    container.append(
      el('label', { class: 'ctrl-slider' }, [
        el('span', { class: 'ctrl-slider-label' }, ['Mom']),
        mRange,
        mVal,
      ]),
      el('span', { class: 'ctrl-divider' })
    );

    // Optimizer toggle chips
    for (const opt of OPTIMIZERS) {
      container.append(el('button', {
        class: `toggle-chip ${this.enabled[opt.id] ? 'is-active' : ''}`,
        style: `--chip-color: var(--accent-${opt.colorKey})`,
        onclick: () => {
          this.enabled[opt.id] = !this.enabled[opt.id];
          this.app.syncControls();
        },
      }, [el('span', { class: 'chip-led' }), opt.label]));
    }
  }

  onPointerDown(x, y) {
    if (this.viewMode === 'contour' && this.plotRect) {
      const r = this.plotRect;
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        const d = this.surface.domain;
        const wx = d.minX + ((x - r.x) / r.w) * (d.maxX - d.minX);
        const wy = d.maxY - ((y - r.y) / r.h) * (d.maxY - d.minY);
        this._spawn(wx, wy, false);
        this.playing = true;
        this.app.syncControls();
      }
    } else if (this.viewMode === '3d' && this.isoCache) {
      // Pick nearest projected grid point
      let best = null;
      let bestD = Infinity;
      for (const pt of this.isoCache.samples) {
        const dist = Math.hypot(x - pt.sx, y - pt.sy);
        if (dist < bestD) {
          bestD = dist;
          best = pt;
        }
      }
      if (best && bestD < 64) {
        this._spawn(best.wx, best.wy, false);
        this.playing = true;
        this.app.syncControls();
      }
    }
  }

  update(dt) {
    if (!this.playing) return;
    const stepsPerSec = 18;
    this.stepAccum += stepsPerSec * dt;
    while (this.stepAccum >= 1) {
      this.stepAccum -= 1;
      this._advanceAll();
    }
  }

  render(ctx, w, h, p) {
    const showSpark = w >= 920;
    const sparkW = showSpark ? 286 : 0;
    const safeTop = 148;
    const safeBottom = 94;
    const availW = w - (showSpark ? sparkW + 76 : 56);
    const availH = h - safeTop - safeBottom;

    const plotSize = Math.max(260, Math.min(availW, availH));
    const plotX = showSpark ? 28 + (availW - plotSize) * 0.5 : (w - plotSize) * 0.5;
    const plotY = safeTop + (availH - plotSize) * 0.5;

    if (this.viewMode === 'contour') {
      this._renderContour(ctx, plotX, plotY, plotSize, plotSize, p);
    } else {
      this._render3D(ctx, plotX, plotY, plotSize, plotSize, p);
    }

    if (showSpark) {
      const sx = w - sparkW - 26;
      const sy = plotY + (plotSize - 252) * 0.5;
      this._renderSparkline(ctx, sx, sy, sparkW, 252, p);
    }
  }

  _ensureContourCache(pw, ph, p) {
    const res = 220;
    const key = `${this.surfaceId}:${p.dark ? 'd' : 'l'}:${res}`;
    if (this.bgCache && this.bgKey === key) return this.bgCache;

    const off = document.createElement('canvas');
    off.width = res;
    off.height = res;
    const octx = off.getContext('2d');
    const img = octx.createImageData(res, res);
    const data = img.data;
    const s = this.surface;
    const d = s.domain;

    const vals = new Float32Array(res * res);
    let maxVal = 0.001;
    for (let py = 0; py < res; py++) {
      const wy = d.maxY - (py / (res - 1)) * (d.maxY - d.minY);
      for (let px = 0; px < res; px++) {
        const wx = d.minX + (px / (res - 1)) * (d.maxX - d.minX);
        const l = Math.min(s.maxDisplayLoss, Math.max(0, lossLandscape(this.surfaceId, wx, wy).loss));
        const mapped = Math.log1p(l * 1.15);
        vals[py * res + px] = mapped;
        if (mapped > maxVal) maxVal = mapped;
      }
    }

    const levels = 15;
    for (let py = 0; py < res; py++) {
      for (let px = 0; px < res; px++) {
        const idx = py * res + px;
        const u = Math.min(1, vals[idx] / maxVal);

        // Smooth refined topographic ramp
        let r, g, b;
        if (p.dark) {
          // Deep abyssal indigo -> electric slate -> warm violet crest
          r = 12 + 38 * Math.pow(u, 1.35) + 18 * Math.pow(u, 3);
          g = 18 + 32 * Math.sin(u * Math.PI * 0.85) + 10 * u;
          b = 34 + 78 * Math.pow(u, 0.9);
        } else {
          // Airy pearl valley -> mist sapphire -> warm drafting linen crest
          r = 216 + 35 * u;
          g = 232 + 18 * u - 14 * Math.pow(u, 2.2);
          b = 249 - 14 * u;
        }

        // Crisp marching isolines via fractional band distance
        const scaled = u * levels;
        const frac = scaled - Math.floor(scaled);
        const distLine = Math.min(frac, 1 - frac);
        if (distLine < 0.055) {
          const lineFade = 1 - distLine / 0.055;
          if (p.dark) {
            r += 48 * lineFade;
            g += 72 * lineFade;
            b += 118 * lineFade;
          } else {
            r -= 46 * lineFade;
            g -= 36 * lineFade;
            b -= 18 * lineFade;
          }
        }

        const p4 = idx * 4;
        data[p4] = Math.max(0, Math.min(255, r));
        data[p4 + 1] = Math.max(0, Math.min(255, g));
        data[p4 + 2] = Math.max(0, Math.min(255, b));
        data[p4 + 3] = 255;
      }
    }

    octx.putImageData(img, 0, 0);
    this.bgCache = off;
    this.bgKey = key;
    return off;
  }

  _renderContour(ctx, x, y, w, h, p) {
    this.plotRect = { x, y, w, h };
    const s = this.surface;
    const d = s.domain;
    const toSX = (wx) => x + ((wx - d.minX) / (d.maxX - d.minX)) * w;
    const toSY = (wy) => y + ((d.maxY - wy) / (d.maxY - d.minY)) * h;

    ctx.save();
    roundRect(ctx, x, y, w, h, 22);
    ctx.clip();

    const cache = this._ensureContourCache(w, h, p);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(cache, x, y, w, h);

    // Subtle negative gradient vector field (-∇f)
    const step = 12;
    ctx.strokeStyle = p.dark ? 'rgba(220,234,255,0.22)' : 'rgba(20,38,76,0.19)';
    ctx.lineWidth = 1;
    for (let gy = 1; gy < step; gy++) {
      for (let gx = 1; gx < step; gx++) {
        const wx = d.minX + (gx / step) * (d.maxX - d.minX);
        const wy = d.minY + (gy / step) * (d.maxY - d.minY);
        const grad = lossLandscape(this.surfaceId, wx, wy);
        const mag = Math.hypot(grad.gx, grad.gy);
        if (mag < 0.08) continue;
        const len = Math.min(13, 4 + Math.log1p(mag) * 4.5);
        const sx = toSX(wx);
        const sy = toSY(wy);
        const dx = (-grad.gx / mag) * len;
        const dy = (grad.gy / mag) * len;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + dx, sy + dy);
        ctx.stroke();
      }
    }

    // Mark true global/local minima stars
    for (const m of s.minima) {
      const mx = toSX(m.x);
      const my = toSY(m.y);
      ctx.strokeStyle = p.dark ? 'rgba(255,255,255,0.8)' : 'rgba(20,22,26,0.72)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(mx - 6, my);
      ctx.lineTo(mx + 6, my);
      ctx.moveTo(mx, my - 6);
      ctx.lineTo(mx, my + 6);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(mx, my, 9, 0, Math.PI * 2);
      ctx.strokeStyle = p.amber;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Start drop marker
    const dx0 = toSX(this.dropPoint.x);
    const dy0 = toSY(this.dropPoint.y);
    ctx.strokeStyle = p.dark ? 'rgba(255,255,255,0.55)' : 'rgba(20,22,26,0.45)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(dx0, dy0, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw Optimizer Trajectories + Rolling Spheres
    for (const opt of OPTIMIZERS) {
      if (!this.enabled[opt.id]) continue;
      const runner = this.runners.find((r) => r.name === opt.id);
      if (!runner || runner.history.length === 0) continue;
      const color = p[opt.colorKey];

      if (runner.history.length > 1) {
        if (p.dark) {
          ctx.strokeStyle = color;
          ctx.globalAlpha = 0.28;
          ctx.lineWidth = 7;
          ctx.shadowColor = color;
          ctx.shadowBlur = 14;
          ctx.beginPath();
          runner.history.forEach((pt, idx) => {
            const sx = toSX(pt.x);
            const sy = toSY(pt.y);
            if (idx === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          });
          ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.globalAlpha = 1;
        }

        ctx.strokeStyle = color;
        ctx.lineWidth = 2.6;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();
        runner.history.forEach((pt, idx) => {
          const sx = toSX(pt.x);
          const sy = toSY(pt.y);
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.stroke();
      }

      // Glossy ball head
      const bx = toSX(runner.x);
      const by = toSY(runner.y);
      ctx.fillStyle = color;
      if (p.dark) {
        ctx.shadowColor = color;
        ctx.shadowBlur = 16;
      }
      ctx.beginPath();
      ctx.arc(bx, by, 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    ctx.restore();

    // Outer frame border + formula pill
    ctx.save();
    roundRect(ctx, x, y, w, h, 22);
    ctx.strokeStyle = p.hairlineStrong;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.font = `500 10.5px ${p.fontMono}`;
    const pill = s.formula;
    const tw = ctx.measureText(pill).width + 20;
    roundRect(ctx, x + 14, y + 14, tw, 24, 12);
    ctx.fillStyle = p.dark ? 'rgba(12, 14, 19, 0.72)' : 'rgba(255, 255, 252, 0.85)';
    ctx.fill();
    ctx.strokeStyle = p.hairline;
    ctx.stroke();
    ctx.fillStyle = p.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(pill, x + 24, y + 26.5);
    ctx.restore();
  }

  _render3D(ctx, x, y, w, h, p) {
    const s = this.surface;
    const d = s.domain;
    const gridN = 28;
    const cx = x + w * 0.5;
    const cy = y + h * 0.57;
    const scaleXY = Math.min(w, h) * 0.145;
    const zHeight = Math.min(w, h) * 0.34;

    const project = (wx, wy, lossVal) => {
      const nx = (wx - (d.minX + d.maxX) * 0.5) / ((d.maxX - d.minX) * 0.5) * 2.55;
      const ny = (wy - (d.minY + d.maxY) * 0.5) / ((d.maxY - d.minY) * 0.5) * 2.55;
      const clamped = Math.min(s.maxDisplayLoss, Math.max(-1.2, lossVal));
      const nz = Math.log1p(Math.max(0, clamped + 1.0)) / Math.log1p(s.maxDisplayLoss + 1.0);
      const sx = cx + (nx - ny) * scaleXY * 0.86;
      const sy = cy + (nx + ny) * scaleXY * 0.44 - nz * zHeight;
      return { sx, sy, depth: nx + ny, nz };
    };

    const grid = [];
    const samples = [];
    for (let j = 0; j <= gridN; j++) {
      const row = [];
      const wy = d.minY + (j / gridN) * (d.maxY - d.minY);
      for (let i = 0; i <= gridN; i++) {
        const wx = d.minX + (i / gridN) * (d.maxX - d.minX);
        const l = lossLandscape(this.surfaceId, wx, wy).loss;
        const pt = project(wx, wy, l);
        row.push({ wx, wy, l, ...pt });
        if (i % 2 === 0 && j % 2 === 0) samples.push({ wx, wy, sx: pt.sx, sy: pt.sy });
      }
      grid.push(row);
    }
    this.isoCache = { samples };

    ctx.save();
    roundRect(ctx, x, y, w, h, 22);
    ctx.fillStyle = p.dark ? 'rgba(14, 17, 25, 0.72)' : 'rgba(255, 255, 252, 0.72)';
    ctx.fill();
    ctx.strokeStyle = p.hairlineStrong;
    ctx.stroke();
    ctx.clip();

    // Painter's algorithm back-to-front quads
    const quads = [];
    for (let j = 0; j < gridN; j++) {
      for (let i = 0; i < gridN; i++) {
        const a = grid[j][i];
        const b = grid[j][i + 1];
        const c = grid[j + 1][i + 1];
        const e = grid[j + 1][i];
        quads.push({
          a, b, c, e,
          depth: (a.depth + b.depth + c.depth + e.depth) * 0.25,
          nz: (a.nz + b.nz + c.nz + e.nz) * 0.25,
        });
      }
    }
    quads.sort((q1, q2) => q1.depth - q2.depth);

    for (const q of quads) {
      const u = q.nz;
      ctx.beginPath();
      ctx.moveTo(q.a.sx, q.a.sy);
      ctx.lineTo(q.b.sx, q.b.sy);
      ctx.lineTo(q.c.sx, q.c.sy);
      ctx.lineTo(q.e.sx, q.e.sy);
      ctx.closePath();

      if (p.dark) {
        const r = Math.round(16 + 44 * u + 28 * u * u);
        const g = Math.round(24 + 48 * Math.sin(u * Math.PI * 0.85));
        const bl = Math.round(48 + 92 * u);
        ctx.fillStyle = `rgba(${r},${g},${bl},0.88)`;
        ctx.strokeStyle = `rgba(148,182,255,${(0.10 + 0.14 * u).toFixed(3)})`;
      } else {
        const r = Math.round(212 + 36 * u);
        const g = Math.round(229 + 18 * u - 14 * u * u);
        const bl = Math.round(250 - 18 * u);
        ctx.fillStyle = `rgba(${r},${g},${bl},0.92)`;
        ctx.strokeStyle = `rgba(37,99,235,${(0.09 + 0.11 * u).toFixed(3)})`;
      }
      ctx.fill();
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }

    // Floating 3D optimizer ribbons + balls
    for (const opt of OPTIMIZERS) {
      if (!this.enabled[opt.id]) continue;
      const runner = this.runners.find((r) => r.name === opt.id);
      if (!runner || runner.history.length === 0) continue;
      const color = p[opt.colorKey];

      if (runner.history.length > 1) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.8;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        if (p.dark) {
          ctx.shadowColor = color;
          ctx.shadowBlur = 14;
        }
        ctx.beginPath();
        runner.history.forEach((pt, idx) => {
          const pr = project(pt.x, pt.y, pt.loss);
          if (idx === 0) ctx.moveTo(pr.sx, pr.sy - 3);
          else ctx.lineTo(pr.sx, pr.sy - 3);
        });
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      const head = project(runner.x, runner.y, runner.loss);
      // Drop shadow on surface
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(head.sx, head.sy + 1, 7, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(head.sx, head.sy - 5, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    ctx.restore();

    ctx.save();
    ctx.font = `500 10.5px ${p.fontMono}`;
    ctx.fillStyle = p.inkSecondary;
    ctx.textAlign = 'left';
    ctx.fillText(s.formula, x + 16, y + 24);
    ctx.restore();
  }

  _renderSparkline(ctx, x, y, w, h, p) {
    ctx.save();
    roundRect(ctx, x, y, w, h, 18);
    ctx.fillStyle = p.dark ? 'rgba(18, 22, 31, 0.74)' : 'rgba(255, 255, 252, 0.82)';
    ctx.fill();
    ctx.strokeStyle = p.hairlineStrong;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = `600 9.5px ${p.fontMono}`;
    ctx.fillStyle = p.inkTertiary;
    ctx.textAlign = 'left';
    ctx.fillText('LOSS VS STEP (LOG)', x + 16, y + 22);

    const plotX = x + 18;
    const plotY = y + 38;
    const plotW = w - 36;
    const plotH = h - 102;

    // Collect log scale bounds
    let maxStep = 20;
    let maxLog = 0.5;
    for (const opt of OPTIMIZERS) {
      const r = this.runners.find((rn) => rn.name === opt.id);
      if (!r || !this.enabled[opt.id]) continue;
      for (const pt of r.history) {
        if (pt.step > maxStep) maxStep = pt.step;
        const lv = Math.log10(Math.max(1e-4, pt.loss) + 1e-4);
        if (lv + 4 > maxLog) maxLog = lv + 4;
      }
    }

    // Horizontal guide lines
    ctx.strokeStyle = p.hairline;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 3; i++) {
      const gy = plotY + (i / 3) * plotH;
      ctx.beginPath();
      ctx.moveTo(plotX, gy);
      ctx.lineTo(plotX + plotW, gy);
      ctx.stroke();
    }

    // Curves
    for (const opt of OPTIMIZERS) {
      if (!this.enabled[opt.id]) continue;
      const r = this.runners.find((rn) => rn.name === opt.id);
      if (!r || r.history.length < 2) continue;
      ctx.strokeStyle = p[opt.colorKey];
      ctx.lineWidth = 2.2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      r.history.forEach((pt, idx) => {
        const px = plotX + (pt.step / maxStep) * plotW;
        const lv = Math.max(0, Math.log10(Math.max(1e-4, pt.loss) + 1e-4) + 4);
        const py = plotY + plotH - Math.min(1, lv / maxLog) * plotH;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }

    // Legend rows at bottom
    let ly = y + h - 46;
    ctx.strokeStyle = p.hairline;
    ctx.beginPath();
    ctx.moveTo(x + 16, ly - 10);
    ctx.lineTo(x + w - 16, ly - 10);
    ctx.stroke();

    const colW = (w - 32) / 3;
    OPTIMIZERS.forEach((opt, i) => {
      const r = this.runners.find((rn) => rn.name === opt.id);
      const lx = x + 16 + i * colW;
      ctx.globalAlpha = this.enabled[opt.id] ? 1 : 0.35;
      ctx.fillStyle = p[opt.colorKey];
      ctx.beginPath();
      ctx.arc(lx + 4, ly + 4, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = `600 10.5px ${p.fontUI}`;
      ctx.fillStyle = p.ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(opt.label, lx + 13, ly + 4.5);

      ctx.font = `500 10.5px ${p.fontMono}`;
      ctx.fillStyle = p.inkSecondary;
      const val = r?.diverged ? 'DIV' : r ? r.loss.toFixed(3) : '—';
      ctx.fillText(val, lx + 13, ly + 22);
      ctx.globalAlpha = 1;
    });

    ctx.restore();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}
