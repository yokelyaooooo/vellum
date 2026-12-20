import { scaledDotProductAttention, entropyBits } from '../math-core.js';

const HEADS = [
  { id: 'coref', label: 'Coreference', colorKey: 'cobalt' },
  { id: 'syntax', label: 'Syntactic', colorKey: 'iris' },
  { id: 'positional', label: 'Positional', colorKey: 'amber' },
];

// Carefully structured semantic sentences where final adjective shifts pronoun query Q("it")
const SENTENCES = [
  {
    id: 'tired',
    label: '…too tired',
    tokens: ['The', 'animal', "didn't", 'cross', 'the', 'street', 'because', 'it', 'was', 'too', 'tired'],
    roles:  ['det', 'anim',   'neg',    'verb',  'det', 'inan',   'conj',    'pron', 'cop', 'adv', 'adj_anim'],
    defaultQuery: 7, // "it"
  },
  {
    id: 'wide',
    label: '…too wide',
    tokens: ['The', 'animal', "didn't", 'cross', 'the', 'street', 'because', 'it', 'was', 'too', 'wide'],
    roles:  ['det', 'anim',   'neg',    'verb',  'det', 'inan',   'conj',    'pron', 'cop', 'adv', 'adj_inan'],
    defaultQuery: 7, // "it"
  },
  {
    id: 'big',
    label: '…too big',
    tokens: ['The', 'trophy', "didn't", 'fit', 'the', 'suitcase', 'because', 'it', 'was', 'too', 'big'],
    roles:  ['det', 'anim',   'neg',    'verb', 'det', 'inan',     'conj',    'pron', 'cop', 'adv', 'adj_anim'],
    defaultQuery: 7,
  },
  {
    id: 'small',
    label: '…too small',
    tokens: ['The', 'trophy', "didn't", 'fit', 'the', 'suitcase', 'because', 'it', 'was', 'too', 'small'],
    roles:  ['det', 'anim',   'neg',    'verb', 'det', 'inan',     'conj',    'pron', 'cop', 'adv', 'adj_inan'],
    defaultQuery: 7,
  },
];

/**
 * Construct genuine 8-dimensional Q/K matrices from linguistic & positional basis features.
 * Scaled dot-product attention softmax(QK^T / (sqrt(d_k) * T)) produces authentic weights.
 */
function buildQKV(sentence, headId) {
  const n = sentence.tokens.length;
  const roles = sentence.roles;
  const lastRole = roles[n - 1];
  const isAnimContext = lastRole === 'adj_anim';

  const Q = [];
  const K = [];
  const V = [];

  for (let i = 0; i < n; i++) {
    const r = roles[i];
    const p = i / Math.max(1, n - 1);

    if (headId === 'coref') {
      // 8D basis: [anim_ent, inan_ent, verb, conj, adj_state, self, det_mod, local]
      let q = [0, 0, 0, 0, 0, 0.9, 0, 0];
      let k = [0, 0, 0, 0, 0, 0.9, 0, 0];

      if (r === 'anim')     { q = [1.4, 0.1, 2.2, 0, 1.3, 0.6, 0.8, 0]; k = [4.0, 0.2, 0.5, 0, 1.0, 0.4, 1.0, 0]; }
      if (r === 'inan')     { q = [0.1, 1.4, 2.1, 0, 1.0, 0.5, 0.7, 0]; k = [0.2, 4.0, 0.5, 0, 1.0, 0.4, 1.0, 0]; }
      if (r === 'verb')     { q = [2.6, 2.1, 0.4, 0, 0.2, 0.7, 0.0, 0]; k = [0.4, 0.4, 3.0, 0.8, 0.6, 0.4, 0, 0]; }
      if (r === 'neg')      { q = [0.5, 0.2, 3.6, 0, 0.2, 0.6, 0, 0];   k = [0.0, 0.0, 1.4, 0.3, 0.2, 0.5, 0, 0]; }
      if (r === 'det')      { q = [2.0, 2.0, 0.1, 0, 0.0, 0.4, 0.6, 0]; k = [0.2, 0.2, 0.1, 0.0, 0.0, 0.5, 2.2, 0]; }
      if (r === 'conj')     { q = [1.0, 1.0, 2.8, 0.4, 1.6, 0.8, 0, 0]; k = [0.0, 0.0, 0.4, 2.4, 0.5, 0.6, 0, 0]; }
      if (r === 'pron') {
        // Contextualized pronoun query shifts between animate vs inanimate antecedent
        q = isAnimContext
          ? [4.6, 1.0, 0.7, 0.5, 2.5, 0.3, 0, 0]
          : [1.0, 4.6, 0.7, 0.5, 2.5, 0.3, 0, 0];
        k = [0.8, 0.8, 0.4, 0.4, 0.6, 1.6, 0, 0];
      }
      if (r === 'cop')      { q = [1.4, 1.4, 0.4, 0.2, 2.8, 0.5, 0, 0]; k = [0.0, 0.0, 0.4, 0.2, 1.4, 0.8, 0, 0]; }
      if (r === 'adv')      { q = [0.0, 0.0, 0.0, 0.0, 3.8, 0.5, 0, 0]; k = [0.0, 0.0, 0.0, 0.0, 1.2, 0.7, 0, 0]; }
      if (r === 'adj_anim') { q = [3.9, 0.4, 0.3, 0.1, 0.5, 0.8, 0, 0]; k = [1.8, 0.1, 0.2, 0.1, 2.8, 0.6, 0, 0]; }
      if (r === 'adj_inan') { q = [0.4, 3.9, 0.3, 0.1, 0.5, 0.8, 0, 0]; k = [0.1, 1.8, 0.2, 0.1, 2.8, 0.6, 0, 0]; }

      // Add mild positional tie-breaker for determiner -> nearest noun
      if (r === 'det') {
        q[7] = (i < 3 ? -2.2 : 2.2);
      }
      if (r === 'anim') k[7] = -2.2;
      if (r === 'inan') k[7] = 2.2;

      Q.push(q);
      K.push(k);
    } else if (headId === 'syntax') {
      // 8D syntactic dependency basis: [noun_slot, verb_slot, adj_slot, det_slot, clause_l, clause_r, neg_slot, cop_slot]
      const leftClause = i < 6 ? 1 : 0;
      const rightClause = i >= 6 ? 1 : 0;
      let q = [0, 0, 0, 0, leftClause * 1.2, rightClause * 1.2, 0, 0];
      let k = [0, 0, 0, 0, leftClause * 1.2, rightClause * 1.2, 0, 0];

      if (r === 'det')      { q[0] = 3.8; q[3] = 0.2; k[3] = 2.5; }
      if (r === 'anim' || r === 'inan') {
        q[1] = 2.9; q[3] = 2.2;
        k[0] = 3.4; k[4] = leftClause * 1.5;
      }
      if (r === 'neg')      { q[1] = 3.9; k[6] = 3.0; }
      if (r === 'verb')     { q[0] = 2.6; q[6] = 3.2; k[1] = 3.6; }
      if (r === 'conj')     { q[1] = 2.5; q[7] = 2.4; k[5] = 2.5; }
      if (r === 'pron')     { q[7] = 3.6; q[2] = 2.4; k[0] = 2.4; }
      if (r === 'cop')      { q[0] = 2.4; q[2] = 3.5; k[7] = 3.4; }
      if (r === 'adv')      { q[2] = 4.0; k[2] = 1.4; }
      if (r === 'adj_anim' || r === 'adj_inan') {
        q[7] = 2.6; q[0] = 1.8;
        k[2] = 3.8;
      }
      Q.push(q);
      K.push(k);
    } else {
      // Genuine Rotary-inspired sinusoidal positional encoding (8D)
      const q = [];
      const k = [];
      const freqs = [1.0, 2.2, 3.8, 6.0];
      const shift = 0.14; // Attend slightly to neighbor / preceding token
      for (let f = 0; f < freqs.length; f++) {
        const w = freqs[f] * Math.PI * 0.42;
        const amp = f === 0 ? 2.6 : f === 1 ? 1.8 : 1.1;
        q.push(amp * Math.cos(w * (p - shift * 0.4)), amp * Math.sin(w * (p - shift * 0.4)));
        k.push(amp * Math.cos(w * p), amp * Math.sin(w * p));
      }
      Q.push(q);
      K.push(k);
    }

    const v = new Array(n).fill(0);
    v[i] = 1;
    V.push(v);
  }

  return { Q, K, V };
}

export class AttentionLab {
  constructor(app) {
    this.app = app;
    this.id = 'attention';
    this.title = 'Transformer Self-Attention';
    this.cue = 'Hover or click any token to trace softmax(QKᵀ / √dₖ) arcs — swap “tired” and “wide” to flip “it”.';
    this.formula = {
      tag: 'SCALED DOT-PRODUCT ATTENTION',
      math: 'Attn(Q, K, V) = softmax( (QKᵀ) / (√dₖ · T) ) · V',
      note: 'Each token projects into Query and Key vectors (here dₖ = 8). Temperature T sharpens (T → 0) or flattens (T → ∞) the probability simplex.',
    };

    this.sentenceIdx = 0;
    this.headId = 'coref';
    this.temperature = 0.85;
    this.selectedQuery = SENTENCES[0].defaultQuery;
    this.hoveredQuery = -1;
    this.hoveredCell = null; // { r, c }
    this.autoSweep = false;
    this.sweepTimer = 0;

    this.tokenBoxes = [];
    this.matrixRect = null;
    this.cellSize = 26;
    this.attnData = null;
    this._recompute();
  }

  get sentence() {
    return SENTENCES[this.sentenceIdx];
  }

  get activeQuery() {
    return this.hoveredQuery >= 0 ? this.hoveredQuery : this.selectedQuery;
  }

  _recompute() {
    const { Q, K, V } = buildQKV(this.sentence, this.headId);
    this.attnData = scaledDotProductAttention(Q, K, V, this.temperature);
  }

  getTelemetry() {
    const q = this.activeQuery;
    const row = this.attnData.weights[q] || [];
    const h = entropyBits(row);
    let topIdx = 0;
    for (let j = 1; j < row.length; j++) {
      if (row[j] > row[topIdx]) topIdx = j;
    }
    const tok = this.sentence.tokens[topIdx] || '';
    const pct = Math.round((row[topIdx] || 0) * 100);
    return [
      { label: 'Focus', value: `"${this.sentence.tokens[q]}"` },
      { label: 'Peak', value: `${tok} ${pct}%` },
      { label: 'H', value: `${h.toFixed(2)} bits` },
    ];
  }

  onEnter() {
    this.app.canvas.style.cursor = 'default';
  }

  onLeave() {
    this.hoveredQuery = -1;
    this.hoveredCell = null;
  }

  togglePlay() {
    this.autoSweep = !this.autoSweep;
    this.sweepTimer = 0;
    this.app.syncControls();
  }

  reset() {
    this.sentenceIdx = 0;
    this.headId = 'coref';
    this.temperature = 0.85;
    this.selectedQuery = this.sentence.defaultQuery;
    this.hoveredQuery = -1;
    this.autoSweep = false;
    this._recompute();
    this.app.syncControls();
  }

  buildControls(container) {
    const el = this.app.el;
    container.innerHTML = '';

    // Play/pause auto-sweep across tokens
    const playBtn = el('button', {
      class: 'ctrl-btn is-primary',
      title: 'Auto-step query token (Space)',
      'aria-label': this.autoSweep ? 'Pause sweep' : 'Play sweep',
      onclick: () => this.togglePlay(),
    }, [this.autoSweep ? this.app.icons.pause() : this.app.icons.play()]);

    const resetBtn = el('button', {
      class: 'ctrl-btn is-icon',
      title: 'Reset defaults (R)',
      'aria-label': 'Reset',
      onclick: () => this.reset(),
    }, [this.app.icons.reset()]);

    container.append(playBtn, resetBtn, el('span', { class: 'ctrl-divider' }));

    // Sentence switcher
    const sentGroup = el('div', { class: 'ctrl-group', role: 'group', 'aria-label': 'Sentence preset' });
    SENTENCES.forEach((s, idx) => {
      sentGroup.append(el('button', {
        class: `seg-btn ${this.sentenceIdx === idx ? 'is-active' : ''}`,
        onclick: () => {
          this.sentenceIdx = idx;
          this.selectedQuery = s.defaultQuery;
          this.hoveredQuery = -1;
          this._recompute();
          this.app.syncControls();
        },
      }, [s.label]));
    });
    container.append(sentGroup, el('span', { class: 'ctrl-divider' }));

    // Head selector
    const headGroup = el('div', { class: 'ctrl-group', role: 'group', 'aria-label': 'Attention head' });
    for (const h of HEADS) {
      headGroup.append(el('button', {
        class: `seg-btn ${this.headId === h.id ? 'is-active' : ''}`,
        onclick: () => {
          this.headId = h.id;
          this._recompute();
          this.app.syncControls();
        },
      }, [
        el('span', { class: 'seg-dot', style: `background: var(--accent-${h.colorKey})` }),
        h.label,
      ]));
    }
    container.append(headGroup, el('span', { class: 'ctrl-divider' }));

    // Temperature slider
    const tVal = el('span', { class: 'ctrl-slider-val' }, [this.temperature.toFixed(2)]);
    const tRange = el('input', {
      type: 'range',
      class: 'studio-range is-wide',
      min: 0.2,
      max: 3.0,
      step: 0.05,
      value: this.temperature,
      style: '--accent: var(--accent-cobalt)',
      'aria-label': 'Softmax temperature',
      oninput: (e) => {
        this.temperature = Number(e.target.value);
        tVal.textContent = this.temperature.toFixed(2);
        this._recompute();
      },
    });
    container.append(el('label', { class: 'ctrl-slider' }, [
      el('span', { class: 'ctrl-slider-label' }, ['Temp']),
      tRange,
      tVal,
    ]));
  }

  onPointerDown(x, y) {
    // Check token pills
    for (let i = 0; i < this.tokenBoxes.length; i++) {
      const b = this.tokenBoxes[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        this.selectedQuery = i;
        this.autoSweep = false;
        this.app.syncControls();
        return;
      }
    }
    // Check heatmap rows
    if (this.hoveredCell) {
      this.selectedQuery = this.hoveredCell.r;
      this.autoSweep = false;
      this.app.syncControls();
    }
  }

  onPointerMove(x, y) {
    let hitToken = -1;
    for (let i = 0; i < this.tokenBoxes.length; i++) {
      const b = this.tokenBoxes[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        hitToken = i;
        break;
      }
    }
    this.hoveredQuery = hitToken;

    let hitCell = null;
    if (this.matrixRect) {
      const m = this.matrixRect;
      if (x >= m.x && x < m.x + m.size && y >= m.y && y < m.y + m.size) {
        const c = Math.floor((x - m.x) / this.cellSize);
        const r = Math.floor((y - m.y) / this.cellSize);
        const n = this.sentence.tokens.length;
        if (r >= 0 && r < n && c >= 0 && c < n) {
          hitCell = { r, c };
          if (hitToken === -1) this.hoveredQuery = r;
        }
      }
    }
    this.hoveredCell = hitCell;

    this.app.canvas.style.cursor = hitToken >= 0 || hitCell ? 'pointer' : 'default';
  }

  update(dt) {
    if (this.autoSweep) {
      this.sweepTimer += dt;
      if (this.sweepTimer > 1.35) {
        this.sweepTimer = 0;
        this.selectedQuery = (this.selectedQuery + 1) % this.sentence.tokens.length;
      }
    }
  }

  render(ctx, w, h, p) {
    const tokens = this.sentence.tokens;
    const n = tokens.length;
    const qIdx = this.activeQuery;
    const weights = this.attnData.weights;
    const scores = this.attnData.scores;
    const row = weights[qIdx] || [];
    const headInfo = HEADS.find((hd) => hd.id === this.headId) || HEADS[0];
    const accent = p[headInfo.colorKey] || p.cobalt;
    const accentRGB = p.rgb[headInfo.colorKey] || p.rgb.cobalt;

    // 1. Measure & layout Token Strip horizontally
    const stripY = Math.min(342, Math.max(278, h * 0.375));
    const maxStripW = Math.min(1180, w - 72);
    const fontSize = Math.min(18, Math.max(12.5, maxStripW / 58));
    ctx.font = `560 ${fontSize}px ${p.fontUI}`;

    const padX = Math.max(10, Math.min(18, maxStripW / 72));
    const gap = Math.max(6, Math.min(13, maxStripW / 95));
    const widths = tokens.map((tok) => ctx.measureText(tok).width + padX * 2);
    let totalW = widths.reduce((a, b) => a + b, 0) + gap * (n - 1);

    // If narrow screen, tighten proportionally
    let shrink = 1;
    if (totalW > maxStripW) {
      shrink = maxStripW / totalW;
      totalW = maxStripW;
    }

    let curX = (w - totalW) * 0.5;
    const boxH = Math.round(fontSize * 2.25);
    this.tokenBoxes = tokens.map((tok, i) => {
      const bw = widths[i] * shrink;
      const box = { x: curX, y: stripY - boxH * 0.5, w: bw, h: boxH, cx: curX + bw * 0.5, top: stripY - boxH * 0.5, bottom: stripY + boxH * 0.5, tok };
      curX += bw + gap * shrink;
      return box;
    });

    // 2. Draw Luminous Quadratic Bezier Attention Arcs ABOVE tokens
    const src = this.tokenBoxes[qIdx];
    const ranked = row
      .map((wt, j) => ({ j, w: wt }))
      .filter((item) => item.w > 0.018)
      .sort((a, b) => b.w - a.w);

    const maxArcH = Math.max(92, stripY - boxH * 0.5 - 152);
    const labelTargets = new Set(ranked.filter((d) => d.j !== qIdx).slice(0, 3).map((d) => d.j));

    ctx.save();
    for (let k = ranked.length - 1; k >= 0; k--) {
      const { j, w: wt } = ranked[k];
      const dst = this.tokenBoxes[j];
      const normAlpha = Math.pow(wt, 0.72);
      const thickness = 1.2 + wt * 8.5;

      if (j === qIdx) {
        // Self-attention soft vertical loop above token
        const lr = 16 + wt * 22;
        ctx.strokeStyle = `rgba(${accentRGB.join(',')},${(0.18 + normAlpha * 0.72).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.5, thickness * 0.65);
        ctx.beginPath();
        ctx.arc(src.cx, src.top - lr * 0.62, lr * 0.62, Math.PI * 0.72, Math.PI * 2.28);
        ctx.stroke();
        continue;
      }

      const dist = Math.abs(dst.cx - src.cx);
      const archH = Math.min(maxArcH, 28 + Math.pow(dist / maxStripW, 0.72) * maxArcH * 1.15);
      const midX = (src.cx + dst.cx) * 0.5;
      const ctrlY = src.top - archH;

      // Soft glow pass in dark mode
      if (p.dark && wt > 0.08) {
        ctx.strokeStyle = `rgba(${accentRGB.join(',')},${(wt * 0.34).toFixed(3)})`;
        ctx.lineWidth = thickness + 7;
        ctx.shadowColor = accent;
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.moveTo(src.cx, src.top - 2);
        ctx.quadraticCurveTo(midX, ctrlY, dst.cx, dst.top - 2);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      // Main crisp gradient arc
      const grad = ctx.createLinearGradient(src.cx, src.top, dst.cx, dst.top);
      grad.addColorStop(0, `rgba(${accentRGB.join(',')},${Math.min(0.95, 0.25 + normAlpha * 0.85).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${p.rgb.coral.join(',')},${Math.min(0.95, 0.18 + normAlpha * 0.88).toFixed(3)})`);

      ctx.strokeStyle = grad;
      ctx.lineWidth = thickness;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(src.cx, src.top - 2);
      ctx.quadraticCurveTo(midX, ctrlY, dst.cx, dst.top - 2);
      ctx.stroke();

      // Target anchor dot
      ctx.fillStyle = wt > 0.2 ? p.coral : accent;
      ctx.globalAlpha = Math.min(1, 0.35 + normAlpha * 0.8);
      ctx.beginPath();
      ctx.arc(dst.cx, dst.top - 3, 2.5 + wt * 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Peak percentage badge for top 3 targets
      if (labelTargets.has(j) && wt >= 0.07) {
        const px = 0.25 * src.cx + 0.5 * midX + 0.25 * dst.cx;
        const py = 0.25 * (src.top - 2) + 0.5 * ctrlY + 0.25 * (dst.top - 2);
        const label = `${Math.round(wt * 100)}%`;
        ctx.font = `600 10.5px ${p.fontMono}`;
        const tw = ctx.measureText(label).width + 12;
        roundRect(ctx, px - tw * 0.5, py - 10, tw, 19, 9.5);
        ctx.fillStyle = p.dark ? 'rgba(18, 22, 31, 0.92)' : 'rgba(255, 255, 252, 0.94)';
        ctx.fill();
        ctx.strokeStyle = `rgba(${accentRGB.join(',')},0.55)`;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = p.ink;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, px, py - 0.2);
      }
    }
    ctx.restore();

    // 3. Draw Interactive Token Pills
    for (let i = 0; i < n; i++) {
      const b = this.tokenBoxes[i];
      const isQuery = i === qIdx;
      const wt = row[i] || 0;
      const isKey = !isQuery && wt > 0.04;

      ctx.save();
      roundRect(ctx, b.x, b.y, b.w, b.h, 12);
      if (isQuery) {
        ctx.fillStyle = accent;
        if (p.dark) {
          ctx.shadowColor = accent;
          ctx.shadowBlur = 20;
        }
        ctx.fill();
        ctx.shadowBlur = 0;
      } else {
        const tint = Math.min(0.32, wt * 0.65);
        ctx.fillStyle = p.dark
          ? isKey ? `rgba(${p.rgb.coral.join(',')},${(0.10 + tint).toFixed(3)})` : 'rgba(255,255,255,0.055)'
          : isKey ? `rgba(${p.rgb.coral.join(',')},${(0.05 + tint * 0.7).toFixed(3)})` : 'rgba(255,255,255,0.82)';
        ctx.fill();
        ctx.strokeStyle = isKey
          ? `rgba(${p.rgb.coral.join(',')},${Math.min(0.7, 0.2 + wt).toFixed(3)})`
          : p.hairlineStrong;
        ctx.lineWidth = isKey ? 1.3 : 1;
        ctx.stroke();
      }

      ctx.font = `${isQuery ? '650' : '540'} ${Math.round(fontSize * Math.min(1, shrink * 1.08))}px ${p.fontUI}`;
      ctx.fillStyle = isQuery ? '#ffffff' : p.ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.tok, b.cx, b.y + b.h * 0.5 + 0.5);

      // Subtle weight bar underneath each key token
      if (!isQuery && wt > 0.01) {
        const barW = Math.max(4, (b.w - 14) * Math.min(1, wt * 1.25));
        ctx.fillStyle = p.coral;
        ctx.globalAlpha = Math.min(0.95, 0.25 + wt);
        roundRect(ctx, b.cx - barW * 0.5, b.bottom + 6, barW, 3, 1.5);
        ctx.fill();
      } else if (isQuery) {
        ctx.font = `600 9px ${p.fontMono}`;
        ctx.fillStyle = accent;
        ctx.fillText('QUERY', b.cx, b.bottom + 13);
      }
      ctx.restore();
    }

    // 4. Lower Companion Panels: Live Q×K Heatmap Matrix + Top-Key Distribution Bars
    const panelTop = stripY + boxH * 0.5 + 38;
    const availH = Math.max(180, h - panelTop - 94);
    const cell = Math.max(14, Math.min(28, Math.floor((availH - 58) / n)));
    this.cellSize = cell;
    const matPx = cell * n;
    const labelMarginL = 68;
    const labelMarginT = 54;
    const cardMatW = matPx + labelMarginL + 22;
    const cardMatH = matPx + labelMarginT + 20;

    const showBars = w >= 920;
    const cardBarW = showBars ? 330 : 0;
    const cardGap = showBars ? 26 : 0;
    const totalPairW = cardMatW + cardGap + cardBarW;
    const startX = (w - totalPairW) * 0.5;
    const matCardY = panelTop + Math.max(0, (availH - cardMatH) * 0.42);

    this._renderHeatmap(ctx, startX, matCardY, cardMatW, cardMatH, labelMarginL, labelMarginT, matPx, cell, weights, scores, qIdx, p, accentRGB);

    if (showBars) {
      this._renderDistribution(
        ctx,
        startX + cardMatW + cardGap,
        matCardY,
        cardBarW,
        cardMatH,
        tokens,
        row,
        scores[qIdx] || [],
        qIdx,
        headInfo.label,
        accent,
        p
      );
    }
  }

  _renderHeatmap(ctx, cx, cy, cw, ch, mLeft, mTop, matPx, cell, weights, scores, qIdx, p, rgb) {
    const tokens = this.sentence.tokens;
    const n = tokens.length;
    const gx = cx + mLeft;
    const gy = cy + mTop;
    this.matrixRect = { x: gx, y: gy, size: matPx };

    ctx.save();
    roundRect(ctx, cx, cy, cw, ch, 18);
    ctx.fillStyle = p.dark ? 'rgba(18, 22, 31, 0.72)' : 'rgba(255, 255, 252, 0.80)';
    ctx.fill();
    ctx.strokeStyle = p.hairlineStrong;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Card title
    ctx.font = `600 9.5px ${p.fontMono}`;
    ctx.fillStyle = p.inkTertiary;
    ctx.textAlign = 'left';
    ctx.fillText('Q × K ATTENTION MATRIX', cx + 16, cy + 20);

    // Draw cells
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const wt = weights[r][c];
        const x = gx + c * cell;
        const y = gy + r * cell;
        const isHov = this.hoveredCell && this.hoveredCell.r === r && this.hoveredCell.c === c;
        const alpha = p.dark
          ? Math.min(0.96, 0.05 + Math.pow(wt, 0.65) * 0.94)
          : Math.min(0.95, 0.04 + Math.pow(wt, 0.68) * 0.92);

        roundRect(ctx, x + 1, y + 1, cell - 2, cell - 2, Math.max(2, cell * 0.18));
        ctx.fillStyle = p.dark
          ? `rgba(${rgb.join(',')},${alpha.toFixed(3)})`
          : `rgba(${rgb.join(',')},${alpha.toFixed(3)})`;
        ctx.fill();

        if (isHov) {
          ctx.strokeStyle = p.coral;
          ctx.lineWidth = 1.8;
          ctx.stroke();
        }
      }
    }

    // Highlight active query row
    const activeY = gy + qIdx * cell;
    roundRect(ctx, gx - 1, activeY, matPx + 2, cell, 4);
    ctx.strokeStyle = p.coral;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Row token labels (Queries)
    ctx.font = `500 ${Math.min(10.5, cell * 0.48)}px ${p.fontMono}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let r = 0; r < n; r++) {
      ctx.fillStyle = r === qIdx ? p.ink : p.inkSecondary;
      ctx.fillText(tokens[r].slice(0, 7), gx - 8, gy + r * cell + cell * 0.5);
    }

    // Column rotated labels (Keys)
    ctx.textAlign = 'left';
    for (let c = 0; c < n; c++) {
      ctx.save();
      ctx.translate(gx + c * cell + cell * 0.5, gy - 6);
      ctx.rotate(-Math.PI / 4);
      ctx.fillStyle = p.inkTertiary;
      ctx.fillText(tokens[c].slice(0, 6), 0, 0);
      ctx.restore();
    }

    // Tooltip pill on cell hover
    if (this.hoveredCell) {
      const { r, c } = this.hoveredCell;
      const wt = weights[r][c];
      const sc = scores[r][c];
      const tip = `${tokens[r]} → ${tokens[c]} : ${(wt * 100).toFixed(1)}% (z=${sc.toFixed(2)})`;
      ctx.font = `550 10.5px ${p.fontMono}`;
      const tw = ctx.measureText(tip).width + 18;
      const tx = Math.min(cx + cw - tw - 8, Math.max(cx + 8, gx + c * cell - tw * 0.4));
      const ty = gy + r * cell + cell + 6;
      roundRect(ctx, tx, ty, tw, 24, 8);
      ctx.fillStyle = p.dark ? '#f2f4f8' : '#14161a';
      ctx.fill();
      ctx.fillStyle = p.dark ? '#0c0e13' : '#fbfaf7';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tip, tx + tw * 0.5, ty + 12.5);
    }

    ctx.restore();
  }

  _renderDistribution(ctx, x, y, w, h, tokens, row, scoreRow, qIdx, headLabel, accent, p) {
    ctx.save();
    roundRect(ctx, x, y, w, h, 18);
    ctx.fillStyle = p.dark ? 'rgba(18, 22, 31, 0.72)' : 'rgba(255, 255, 252, 0.80)';
    ctx.fill();
    ctx.strokeStyle = p.hairlineStrong;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = `600 9.5px ${p.fontMono}`;
    ctx.fillStyle = p.inkTertiary;
    ctx.textAlign = 'left';
    ctx.fillText(`HEAD · ${headLabel.toUpperCase()}`, x + 18, y + 22);

    ctx.textAlign = 'right';
    ctx.fillStyle = accent;
    ctx.fillText(`T = ${this.temperature.toFixed(2)}`, x + w - 18, y + 22);

    ctx.font = `560 14px ${p.fontDisplay}`;
    ctx.fillStyle = p.ink;
    ctx.textAlign = 'left';
    ctx.fillText(`“${tokens[qIdx]}” attends to…`, x + 18, y + 46);

    const ranked = row
      .map((wt, idx) => ({ tok: tokens[idx], wt, z: scoreRow[idx] || 0 }))
      .sort((a, b) => b.wt - a.wt)
      .slice(0, 6);

    const listTop = y + 68;
    const availListH = h - 108;
    const rowStep = Math.min(34, availListH / Math.max(1, ranked.length));

    ranked.forEach((item, idx) => {
      const ry = listTop + idx * rowStep;
      const barX = x + 86;
      const barMaxW = w - 148;
      const bw = Math.max(2, item.wt * barMaxW);

      ctx.font = `540 12px ${p.fontUI}`;
      ctx.fillStyle = idx === 0 ? p.ink : p.inkSecondary;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.tok, x + 18, ry + 10);

      // Track
      roundRect(ctx, barX, ry + 6, barMaxW, 8, 4);
      ctx.fillStyle = p.dark ? 'rgba(255,255,255,0.08)' : 'rgba(20,22,26,0.07)';
      ctx.fill();

      // Fill
      roundRect(ctx, barX, ry + 6, bw, 8, 4);
      ctx.fillStyle = idx === 0 ? p.coral : accent;
      ctx.globalAlpha = idx === 0 ? 0.95 : 0.72 - idx * 0.08;
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.font = `600 11px ${p.fontMono}`;
      ctx.fillStyle = idx === 0 ? p.ink : p.inkSecondary;
      ctx.textAlign = 'right';
      ctx.fillText(`${(item.wt * 100).toFixed(1)}%`, x + w - 18, ry + 10);
    });

    // Entropy meter footer
    const hBits = entropyBits(row);
    const maxH = Math.log2(tokens.length);
    const fy = y + h - 22;
    ctx.strokeStyle = p.hairline;
    ctx.beginPath();
    ctx.moveTo(x + 18, fy - 14);
    ctx.lineTo(x + w - 18, fy - 14);
    ctx.stroke();

    ctx.font = `500 10px ${p.fontMono}`;
    ctx.fillStyle = p.inkTertiary;
    ctx.textAlign = 'left';
    ctx.fillText(`SHANNON ENTROPY  H = ${hBits.toFixed(2)} / ${maxH.toFixed(2)} bits`, x + 18, fy + 2);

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
