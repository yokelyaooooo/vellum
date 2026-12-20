import {
  TAU,
  computeDFT,
  reconstructAtPhase,
  createPresetCurve,
  resampleClosedCurve,
  normalizeCurve,
} from '../math-core.js';

const SAMPLE_COUNT = 160;
const TRACE_RESOLUTION = 480;

const PRESETS = [
  { id: 'heart', label: 'Heart' },
  { id: 'star', label: 'Star' },
  { id: 'pi', label: 'π' },
  { id: 'clef', label: 'Clef' },
  { id: 'square', label: 'Wave' },
];

export class FourierLab {
  constructor(app) {
    this.app = app;
    this.id = 'fourier';
    this.title = 'Fourier Epicycles';
    this.cue = 'Draw any closed curve on the canvas, or scrub harmonics to watch circles turn into ink.';
    this.formula = {
      tag: 'DISCRETE FOURIER TRANSFORM',
      math: 'Xₖ = (1/N) ∑ zₙ · e⁻ⁱ²ᵖⁱᵏⁿ/ᴺ   →   z(t) = ∑ Xₖ · eⁱᵏᵗ',
      note: 'Any closed loop decomposes into rotating phasors sorted by amplitude. Truncating to the top K harmonics shows how energy concentrates in low frequencies.',
    };

    this.preset = 'heart';
    this.harmonics = 64;
    this.speed = 1.0;
    this.showTrail = true;
    this.showVectors = true;
    this.showSpectrum = true;
    this.playing = true;

    this.points = [];
    this.coeffs = [];
    this.totalEnergy = 1;
    this.fullTrace = [];
    this.t = TAU * 0.72; // Start mid-sweep for instant hero drama

    this.isDrawing = false;
    this.rawStroke = [];
    this.hoverSpecIdx = -1;
    this.spectrumRect = null;

    this._loadPreset('heart', true);
  }

  _loadPreset(name, keepPhase = false) {
    this.preset = name;
    this.points = createPresetCurve(name, SAMPLE_COUNT);
    this._computeCoefficients();
    if (!keepPhase) {
      this.t = TAU * 0.72;
    }
    this.app?.syncControls?.();
  }

  _computeCoefficients() {
    this.coeffs = computeDFT(this.points);
    this.totalEnergy = Math.max(
      1e-9,
      this.coeffs.reduce((acc, c) => acc + c.amp * c.amp, 0)
    );
    this._rebuildTrace();
  }

  _rebuildTrace() {
    const k = Math.min(this.harmonics, this.coeffs.length);
    const trace = new Array(TRACE_RESOLUTION);
    for (let i = 0; i < TRACE_RESOLUTION; i++) {
      const angle = (i / TRACE_RESOLUTION) * TAU;
      const pt = reconstructAtPhase(this.coeffs, angle, k);
      trace[i] = { x: pt.x, y: pt.y };
    }
    this.fullTrace = trace;
  }

  getEnergyPct() {
    const k = Math.min(this.harmonics, this.coeffs.length);
    let e = 0;
    for (let i = 0; i < k; i++) {
      e += this.coeffs[i].amp * this.coeffs[i].amp;
    }
    return Math.min(100, (e / this.totalEnergy) * 100);
  }

  getTelemetry() {
    const pct = this.getEnergyPct();
    const phasePct = Math.round(((this.t % TAU) / TAU) * 100);
    return [
      { label: 'K', value: `${Math.min(this.harmonics, this.coeffs.length)}/${this.coeffs.length}` },
      { label: 'Energy', value: `${pct.toFixed(1)}%` },
      { label: 'Phase', value: `${String(phasePct).padStart(2, '0')}%` },
    ];
  }

  onEnter() {
    this.app.canvas.style.cursor = 'crosshair';
  }

  onLeave() {
    this.isDrawing = false;
    this.rawStroke = [];
    this.app.canvas.style.cursor = 'default';
  }

  togglePlay() {
    this.playing = !this.playing;
    this.app.syncControls();
  }

  reset() {
    this.t = 0;
    if (this.preset === 'custom') {
      this._loadPreset('heart');
    } else {
      this.playing = true;
      this.app.syncControls();
    }
  }

  buildControls(container) {
    const el = this.app.el;
    container.innerHTML = '';

    // Play / Pause
    const playBtn = el('button', {
      class: 'ctrl-btn is-primary',
      title: 'Play / Pause (Space)',
      'aria-label': this.playing ? 'Pause' : 'Play',
      onclick: () => this.togglePlay(),
    }, [this.playing ? this.app.icons.pause() : this.app.icons.play()]);

    // Reset
    const resetBtn = el('button', {
      class: 'ctrl-btn is-icon',
      title: 'Restart trace (R)',
      'aria-label': 'Restart trace',
      onclick: () => { this.t = 0; this.playing = true; this.app.syncControls(); },
    }, [this.app.icons.reset()]);

    container.append(playBtn, resetBtn, el('span', { class: 'ctrl-divider' }));

    // Presets
    const presetGroup = el('div', { class: 'ctrl-group', role: 'group', 'aria-label': 'Shape presets' });
    for (const p of PRESETS) {
      presetGroup.append(el('button', {
        class: `seg-btn ${this.preset === p.id ? 'is-active' : ''}`,
        onclick: () => { this._loadPreset(p.id, false); this.playing = true; this.app.syncControls(); },
      }, [p.label]));
    }
    container.append(presetGroup, el('span', { class: 'ctrl-divider' }));

    // Harmonics slider
    const hVal = el('span', { class: 'ctrl-slider-val' }, [String(this.harmonics)]);
    const hRange = el('input', {
      type: 'range',
      class: 'studio-range is-wide',
      min: 1,
      max: 120,
      step: 1,
      value: this.harmonics,
      style: '--accent: var(--accent-coral)',
      'aria-label': 'Number of harmonics',
      oninput: (e) => {
        this.harmonics = Number(e.target.value);
        hVal.textContent = String(this.harmonics);
        this._rebuildTrace();
      },
    });
    container.append(
      el('label', { class: 'ctrl-slider' }, [
        el('span', { class: 'ctrl-slider-label' }, ['Harmonics']),
        hRange,
        hVal,
      ]),
      el('span', { class: 'ctrl-divider' })
    );

    // Speed slider
    const sVal = el('span', { class: 'ctrl-slider-val' }, [`${this.speed.toFixed(1)}×`]);
    const sRange = el('input', {
      type: 'range',
      class: 'studio-range',
      min: 0.2,
      max: 2.5,
      step: 0.1,
      value: this.speed,
      style: '--accent: var(--accent-cobalt)',
      'aria-label': 'Rotation speed',
      oninput: (e) => {
        this.speed = Number(e.target.value);
        sVal.textContent = `${this.speed.toFixed(1)}×`;
      },
    });
    container.append(
      el('label', { class: 'ctrl-slider' }, [
        el('span', { class: 'ctrl-slider-label' }, ['Speed']),
        sRange,
        sVal,
      ]),
      el('span', { class: 'ctrl-divider' })
    );

    // Toggles
    const mkToggle = (label, active, color, onclick) =>
      el('button', {
        class: `toggle-chip ${active ? 'is-active' : ''}`,
        style: `--chip-color: ${color}`,
        onclick: () => { onclick(); this.app.syncControls(); },
      }, [el('span', { class: 'chip-led' }), label]);

    container.append(
      mkToggle('Trail', this.showTrail, 'var(--accent-coral)', () => { this.showTrail = !this.showTrail; }),
      mkToggle('Vectors', this.showVectors, 'var(--accent-cobalt)', () => { this.showVectors = !this.showVectors; }),
      mkToggle('Spectrum', this.showSpectrum, 'var(--accent-iris)', () => { this.showSpectrum = !this.showSpectrum; })
    );
  }

  onPointerDown(x, y) {
    if (this._insideSpectrum(x, y)) return;
    this.isDrawing = true;
    this.rawStroke = [{ x, y }];
    this.playing = false;
  }

  onPointerMove(x, y) {
    if (this.isDrawing) {
      const prev = this.rawStroke[this.rawStroke.length - 1];
      if (!prev || Math.hypot(x - prev.x, y - prev.y) > 4.5) {
        this.rawStroke.push({ x, y });
      }
      return;
    }

    if (this.spectrumRect && this._insideSpectrum(x, y)) {
      const r = this.spectrumRect;
      const barCount = Math.min(48, this.coeffs.length);
      const innerX = x - (r.x + 14);
      const innerW = r.w - 28;
      if (innerX >= 0 && innerX <= innerW) {
        this.hoverSpecIdx = Math.min(barCount - 1, Math.max(0, Math.floor((innerX / innerW) * barCount)));
      } else {
        this.hoverSpecIdx = -1;
      }
    } else {
      this.hoverSpecIdx = -1;
    }
  }

  onPointerUp() {
    if (!this.isDrawing) return;
    this.isDrawing = false;
    if (this.rawStroke.length >= 10) {
      this.preset = 'custom';
      const resampled = resampleClosedCurve(this.rawStroke, SAMPLE_COUNT);
      this.points = normalizeCurve(resampled, 1);
      this._computeCoefficients();
      this.t = 0;
      this.playing = true;
      this.app.toast('Custom curve transformed via DFT');
      this.app.syncControls();
    } else {
      this.playing = true;
    }
    this.rawStroke = [];
  }

  _insideSpectrum(x, y) {
    if (!this.showSpectrum || !this.spectrumRect) return false;
    const r = this.spectrumRect;
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  update(dt) {
    if (this.playing && !this.isDrawing) {
      const baseOmega = TAU / 11.5; // Elegant ~11.5s loop at 1x speed
      this.t = (this.t + baseOmega * this.speed * dt) % TAU;
    }
  }

  render(ctx, w, h, p) {
    const showSpec = this.showSpectrum && w >= 900;
    const specW = showSpec ? 248 : 0;
    const safeTop = 148;
    const safeBottom = 94;
    const availH = Math.max(240, h - safeTop - safeBottom);
    const availW = Math.max(260, w - (showSpec ? specW + 64 : 60));

    const cx = showSpec ? (w - specW - 36) * 0.5 : w * 0.5;
    const cy = safeTop + availH * 0.5;
    const scale = Math.min(availW, availH) * 0.37;

    // Subtle concentric drafting crosshair around origin
    ctx.save();
    ctx.strokeStyle = p.hairline;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(cx - scale * 1.45, cy);
    ctx.lineTo(cx + scale * 1.45, cy);
    ctx.moveTo(cx, cy - scale * 1.35);
    ctx.lineTo(cx, cy + scale * 1.35);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Freehand drawing preview
    if (this.isDrawing && this.rawStroke.length > 1) {
      ctx.save();
      ctx.strokeStyle = p.coral;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (p.dark) {
        ctx.shadowColor = p.coral;
        ctx.shadowBlur = 14;
      }
      ctx.beginPath();
      ctx.moveTo(this.rawStroke[0].x, this.rawStroke[0].y);
      for (let i = 1; i < this.rawStroke.length; i++) {
        ctx.lineTo(this.rawStroke[i].x, this.rawStroke[i].y);
      }
      ctx.stroke();
      // Dashed closing line hint
      ctx.setLineDash([5, 6]);
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(this.rawStroke[this.rawStroke.length - 1].x, this.rawStroke[this.rawStroke.length - 1].y);
      ctx.lineTo(this.rawStroke[0].x, this.rawStroke[0].y);
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Ghost target shape contour
    if (this.points.length > 1) {
      ctx.save();
      ctx.strokeStyle = p.dark ? 'rgba(255,255,255,0.08)' : 'rgba(20,22,26,0.085)';
      ctx.lineWidth = 1.25;
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      for (let i = 0; i < this.points.length; i++) {
        const sx = cx + this.points[i].x * scale;
        const sy = cy + this.points[i].y * scale;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    const activeK = Math.min(this.harmonics, this.coeffs.length);
    const { x: penX, y: penY, chain } = reconstructAtPhase(this.coeffs, this.t, activeK);
    const px = cx + penX * scale;
    const py = cy + penY * scale;

    // Traced closed path + luminous comet trail
    if (this.showTrail && this.fullTrace.length > 2) {
      // Faint full preview of truncated K-harmonic contour
      ctx.save();
      ctx.strokeStyle = p.dark ? 'rgba(91,140,255,0.16)' : 'rgba(37,99,235,0.14)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < this.fullTrace.length; i++) {
        const sx = cx + this.fullTrace[i].x * scale;
        const sy = cy + this.fullTrace[i].y * scale;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      // Drawn ink from t=0 up to current phase with glowing gradient ramp
      const headIdx = Math.floor((this.t / TAU) * TRACE_RESOLUTION) % TRACE_RESOLUTION;
      const tailSpan = Math.max(8, headIdx);

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (p.dark) {
        // Outer luminous 3B1B halo pass
        ctx.strokeStyle = 'rgba(255, 111, 82, 0.28)';
        ctx.lineWidth = 9;
        ctx.shadowColor = p.coral;
        ctx.shadowBlur = 22;
        ctx.beginPath();
        for (let i = 0; i <= tailSpan; i++) {
          const pt = this.fullTrace[i % TRACE_RESOLUTION];
          const sx = cx + pt.x * scale;
          const sy = cy + pt.y * scale;
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.lineTo(px, py);
        ctx.stroke();
      }

      // Segmented comet gradient trail (fades smoothly from cool iris/cobalt to fiery coral tip)
      const chunks = 26;
      const step = Math.max(1, Math.floor(tailSpan / chunks));
      for (let i = 0; i < tailSpan; i += step) {
        const end = Math.min(tailSpan, i + step);
        const u = i / Math.max(1, tailSpan);
        ctx.strokeStyle = p.dark
          ? lerpRGBA([91, 140, 255], [255, 111, 82], u, 0.26 + 0.74 * u)
          : lerpRGBA([37, 99, 235], [240, 81, 54], u, 0.24 + 0.76 * u);
        ctx.lineWidth = 1.9 + 1.8 * u;
        ctx.shadowBlur = 0;
        ctx.beginPath();
        for (let j = i; j <= end; j++) {
          const pt = this.fullTrace[j % TRACE_RESOLUTION];
          const sx = cx + pt.x * scale;
          const sy = cy + pt.y * scale;
          if (j === i) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        if (end === tailSpan) ctx.lineTo(px, py);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Rotating epicycle circles and phasor vectors
    if (this.showVectors && chain.length > 0) {
      ctx.save();
      // Pass 1: Epicycle rings
      for (let i = 0; i < chain.length; i++) {
        const ep = chain[i];
        const r = ep.amp * scale;
        if (r < 1.2) continue;
        const ecX = cx + ep.cx * scale;
        const ecY = cy + ep.cy * scale;
        const isBig = i < 6;
        const alpha = p.dark
          ? isBig ? 0.26 : Math.max(0.06, 0.16 - i * 0.002)
          : isBig ? 0.20 : Math.max(0.05, 0.12 - i * 0.0015);
        ctx.strokeStyle = i === 0
          ? (p.dark ? 'rgba(91,140,255,0.34)' : 'rgba(37,99,235,0.24)')
          : (p.dark ? `rgba(180,202,255,${alpha})` : `rgba(37,99,235,${alpha})`);
        ctx.lineWidth = isBig ? 1.15 : 0.85;
        ctx.beginPath();
        ctx.arc(ecX, ecY, r, 0, TAU);
        ctx.stroke();
      }

      // Pass 2: Phasor arrows & pivot dots
      for (let i = 0; i < chain.length; i++) {
        const ep = chain[i];
        const r = ep.amp * scale;
        if (r < 0.7) continue;
        const x0 = cx + ep.cx * scale;
        const y0 = cy + ep.cy * scale;
        const x1 = cx + ep.tx * scale;
        const y1 = cy + ep.ty * scale;
        const tColor = i === 0 ? p.cobalt : i < 4 ? p.iris : p.inkSecondary;

        ctx.strokeStyle = tColor;
        ctx.globalAlpha = i < 8 ? 0.82 : 0.5;
        ctx.lineWidth = i < 3 ? 1.85 : i < 10 ? 1.25 : 0.9;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();

        // Crisp pivot node on major circles
        if (r > 5) {
          ctx.fillStyle = p.dark ? '#dce6ff' : p.ink;
          ctx.globalAlpha = i < 6 ? 0.78 : 0.4;
          ctx.beginPath();
          ctx.arc(x0, y0, i === 0 ? 3.2 : 1.9, 0, TAU);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Glowing pen nib
    ctx.save();
    if (p.dark) {
      const grad = ctx.createRadialGradient(px, py, 0, px, py, 24);
      grad.addColorStop(0, 'rgba(255, 111, 82, 0.85)');
      grad.addColorStop(0.4, 'rgba(255, 180, 90, 0.25)');
      grad.addColorStop(1, 'rgba(255, 111, 82, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, 24, 0, TAU);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(240, 81, 54, 0.16)';
      ctx.beginPath();
      ctx.arc(px, py, 13, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = p.coral;
    ctx.beginPath();
    ctx.arc(px, py, 5.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px, py, 2.0, 0, TAU);
    ctx.fill();
    ctx.restore();

    // Frequency Spectrum Strip (right side)
    if (showSpec) {
      this._renderSpectrum(ctx, w - specW - 26, cy - 128, specW, 256, activeK, p);
    } else {
      this.spectrumRect = null;
    }

    // Subtle origin coordinate caption
    ctx.save();
    ctx.font = `500 10px ${p.fontMono}`;
    ctx.fillStyle = p.inkTertiary;
    ctx.textAlign = 'center';
    ctx.fillText('0 + 0i', cx, cy + scale * 1.44 + 14);
    ctx.restore();
  }

  _renderSpectrum(ctx, x, y, w, h, activeK, p) {
    this.spectrumRect = { x, y, w, h };

    // Subtle frosted card surface drawn on canvas
    ctx.save();
    roundRect(ctx, x, y, w, h, 18);
    ctx.fillStyle = p.dark ? 'rgba(18, 22, 31, 0.70)' : 'rgba(255, 255, 252, 0.78)';
    ctx.fill();
    ctx.strokeStyle = p.hairlineStrong;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Header
    ctx.font = `600 10px ${p.fontMono}`;
    ctx.fillStyle = p.inkTertiary;
    ctx.textAlign = 'left';
    ctx.fillText('AMPLITUDE SPECTRUM', x + 15, y + 23);

    ctx.textAlign = 'right';
    ctx.fillStyle = p.cobalt;
    ctx.fillText(`|Xₖ|`, x + w - 15, y + 23);

    // Bars (top 48 sorted harmonics by amplitude)
    const barCount = Math.min(48, this.coeffs.length);
    const plotX = x + 14;
    const plotY = y + 40;
    const plotW = w - 28;
    const plotH = h - 88;
    const maxAmp = Math.max(1e-6, this.coeffs[0]?.amp || 1);
    const step = plotW / barCount;
    const barW = Math.max(2, step - 1.5);

    // Baseline
    ctx.strokeStyle = p.hairline;
    ctx.beginPath();
    ctx.moveTo(plotX, plotY + plotH);
    ctx.lineTo(plotX + plotW, plotY + plotH);
    ctx.stroke();

    for (let i = 0; i < barCount; i++) {
      const c = this.coeffs[i];
      // Log-like perceptual compression so mid/high harmonics stay readable
      const norm = Math.pow(c.amp / maxAmp, 0.48);
      const bh = Math.max(2, norm * plotH);
      const bx = plotX + i * step;
      const by = plotY + plotH - bh;
      const included = i < activeK;
      const hovered = i === this.hoverSpecIdx;

      if (hovered) {
        ctx.fillStyle = p.amber;
      } else if (included) {
        const u = i / Math.max(1, barCount);
        ctx.fillStyle = p.dark
          ? lerpRGBA([91, 140, 255], [167, 139, 250], u, 0.92)
          : lerpRGBA([37, 99, 235], [109, 40, 217], u, 0.85);
      } else {
        ctx.fillStyle = p.dark ? 'rgba(255,255,255,0.12)' : 'rgba(20,22,26,0.12)';
      }

      roundRect(ctx, bx, by, barW, bh, 1.5);
      ctx.fill();
    }

    // Cutoff vertical marker line when K < barCount
    if (activeK < barCount) {
      const cutX = plotX + activeK * step - 0.5;
      ctx.strokeStyle = p.coral;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(cutX, plotY - 2);
      ctx.lineTo(cutX, plotY + plotH + 4);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Footer readout (hovered harmonic or dominant harmonic)
    const idx = this.hoverSpecIdx >= 0 ? this.hoverSpecIdx : 0;
    const item = this.coeffs[idx];
    const footY = y + h - 22;
    ctx.strokeStyle = p.hairline;
    ctx.beginPath();
    ctx.moveTo(x + 14, footY - 16);
    ctx.lineTo(x + w - 14, footY - 16);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = `500 10.5px ${p.fontMono}`;
    ctx.fillStyle = p.inkSecondary;
    if (item) {
      const label = this.hoverSpecIdx >= 0 ? `k = ${item.freq >= 0 ? '+' : ''}${item.freq}` : `dom k = ${item.freq >= 0 ? '+' : ''}${item.freq}`;
      ctx.fillText(label, x + 15, footY);
      ctx.textAlign = 'right';
      ctx.fillStyle = p.ink;
      ctx.fillText(`r=${item.amp.toFixed(2)}  φ=${((item.phase * 180) / Math.PI).toFixed(0)}°`, x + w - 15, footY);
    }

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

function lerpRGBA(a, b, t, alpha) {
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  return `rgba(${r},${g},${bl},${alpha.toFixed(3)})`;
}
