import { FourierLab } from './labs/fourier.js';
import { AttentionLab } from './labs/attention.js';
import { PathfindingLab } from './labs/pathfinding.js';
import { DescentLab } from './labs/descent.js';

function getPalette(dark) {
  return {
    dark,
    bg: dark ? '#0c0e13' : '#fbfaf7',
    dot: dark ? 'rgba(255,255,255,0.06)' : 'rgba(20,22,26,0.075)',
    ink: dark ? '#f2f4f8' : '#14161a',
    inkSecondary: dark ? '#a1a9ba' : '#535965',
    inkTertiary: dark ? '#6a7387' : '#848b99',
    hairline: dark ? 'rgba(255,255,255,0.085)' : 'rgba(20,22,26,0.085)',
    hairlineStrong: dark ? 'rgba(255,255,255,0.16)' : 'rgba(20,22,26,0.14)',
    cobalt: dark ? '#5b8cff' : '#2563eb',
    coral: dark ? '#ff6f52' : '#f05136',
    emerald: dark ? '#2dd4bf' : '#0d9488',
    iris: dark ? '#a78bfa' : '#6d28d9',
    amber: dark ? '#fbbf24' : '#d97706',
    rgb: {
      cobalt: dark ? [91, 140, 255] : [37, 99, 235],
      coral: dark ? [255, 111, 82] : [240, 81, 54],
      emerald: dark ? [45, 212, 191] : [13, 148, 136],
      iris: dark ? [167, 139, 250] : [109, 40, 217],
      amber: dark ? [251, 191, 36] : [217, 119, 6],
    },
    fontDisplay: "'Fraunces', Georgia, 'Times New Roman', serif",
    fontUI: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    fontMono: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
  };
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on') && typeof v === 'function') {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (v !== null && v !== undefined) {
      node.setAttribute(k, String(v));
    }
  }
  for (const child of children) {
    if (child === null || child === undefined) continue;
    node.append(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

function svgIcon(inner) {
  const wrap = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  wrap.setAttribute('viewBox', '0 0 24 24');
  wrap.setAttribute('width', '15');
  wrap.setAttribute('height', '15');
  wrap.setAttribute('fill', 'currentColor');
  wrap.setAttribute('aria-hidden', 'true');
  wrap.innerHTML = inner;
  return wrap;
}

class MathAtelierApp {
  constructor() {
    this.canvas = document.getElementById('stage');
    this.ctx = this.canvas.getContext('2d');
    this.navTabs = Array.from(document.querySelectorAll('.nav-tab'));
    this.navIndicator = document.querySelector('.nav-indicator');
    this.titleEl = document.getElementById('lab-title');
    this.cueEl = document.getElementById('lab-cue');
    this.telemetryEl = document.getElementById('telemetry');
    this.controlIsland = document.getElementById('control-island');
    this.formulaBtn = document.getElementById('btn-formula');
    this.formulaCard = document.getElementById('formula-card');
    this.formulaTag = document.getElementById('formula-tag');
    this.formulaMath = document.getElementById('formula-math');
    this.formulaNote = document.getElementById('formula-note');
    this.toastEl = document.getElementById('toast');

    this.el = el;
    this.icons = {
      play: () => svgIcon('<path d="M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14z"/>'),
      pause: () => svgIcon('<rect x="6" y="4.5" width="4.2" height="15" rx="1.2"/><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.2"/>'),
      reset: () => svgIcon('<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5"/>'),
    };

    const storedTheme = localStorage.getItem('mathatelier-theme');
    this.dark = storedTheme ? storedTheme === 'dark' : false;
    this._applyTheme();

    this.labs = {
      fourier: new FourierLab(this),
      attention: new AttentionLab(this),
      pathfinding: new PathfindingLab(this),
      descent: new DescentLab(this),
    };

    const hash = location.hash.replace('#', '');
    this.activeId = this.labs[hash] ? hash : 'fourier';
    this.activeLab = this.labs[this.activeId];

    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.lastTime = performance.now();
    this.lastTelemetry = '';
    this.toastTimer = null;

    this._bindEvents();
    this._resize();
    this.switchLab(this.activeId, false);
    this._loop(performance.now());
  }

  _applyTheme() {
    document.documentElement.setAttribute('data-theme', this.dark ? 'dark' : 'light');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', this.dark ? '#0c0e13' : '#fbfaf7');
    try {
      localStorage.setItem('mathatelier-theme', this.dark ? 'dark' : 'light');
    } catch { /* ignore storage errors */ }
  }

  toggleTheme() {
    this.dark = !this.dark;
    this._applyTheme();
  }

  toast(msg) {
    this.toastEl.textContent = msg;
    this.toastEl.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.toastEl.hidden = true;
    }, 1800);
  }

  switchLab(id, updateHash = true) {
    if (!this.labs[id]) return;
    if (this.activeLab?.onLeave) this.activeLab.onLeave();

    this.activeId = id;
    this.activeLab = this.labs[id];
    if (updateHash) history.replaceState(null, '', `#${id}`);

    this.navTabs.forEach((tab) => {
      const isAct = tab.dataset.lab === id;
      tab.classList.toggle('is-active', isAct);
      tab.setAttribute('aria-selected', String(isAct));
    });
    this._positionIndicator();

    this.titleEl.textContent = this.activeLab.title;
    this.cueEl.textContent = this.activeLab.cue;
    this._updateFormulaCard();
    this.syncControls();
    this.activeLab.onEnter?.();
  }

  _positionIndicator() {
    const active = this.navTabs.find((t) => t.dataset.lab === this.activeId);
    if (!active || !this.navIndicator) return;
    const navRect = active.parentElement.getBoundingClientRect();
    const tabRect = active.getBoundingClientRect();
    this.navIndicator.style.width = `${tabRect.width}px`;
    this.navIndicator.style.transform = `translateX(${tabRect.left - navRect.left - 4}px)`;
  }

  _updateFormulaCard() {
    const f = this.activeLab.formula;
    if (!f) return;
    this.formulaTag.textContent = f.tag;
    this.formulaMath.textContent = f.math;
    this.formulaNote.textContent = f.note;
  }

  syncControls() {
    this.activeLab.buildControls(this.controlIsland);
    this._updateFormulaCard();
    this._renderTelemetry(true);
  }

  _renderTelemetry(force = false) {
    const items = this.activeLab.getTelemetry?.() || [];
    const sig = items.map((i) => `${i.label}:${i.value}`).join('|');
    if (!force && sig === this.lastTelemetry) return;
    this.lastTelemetry = sig;
    this.telemetryEl.innerHTML = '';
    items.forEach((item, idx) => {
      if (idx > 0) this.telemetryEl.append(el('span', { class: 'telemetry-sep' }));
      this.telemetryEl.append(
        el('span', { class: 'telemetry-item' }, [
          el('span', { class: 'telemetry-label' }, [item.label]),
          el('span', { class: 'telemetry-val' }, [item.value]),
        ])
      );
    });
  }

  _resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this._positionIndicator();
  }

  _bindEvents() {
    window.addEventListener('resize', () => this._resize());
    window.addEventListener('hashchange', () => {
      const hash = location.hash.replace('#', '');
      if (this.labs[hash] && hash !== this.activeId) this.switchLab(hash, false);
    });

    this.navTabs.forEach((tab) => {
      tab.addEventListener('click', () => this.switchLab(tab.dataset.lab));
    });

    document.getElementById('btn-theme').addEventListener('click', () => this.toggleTheme());

    const setFormulaOpen = (open) => {
      this.formulaCard.hidden = !open;
      this.formulaBtn.setAttribute('aria-expanded', String(open));
    };
    this.formulaBtn.addEventListener('click', () => setFormulaOpen(this.formulaCard.hidden));
    document.getElementById('formula-close').addEventListener('click', () => setFormulaOpen(false));

    // Pointer events directly on full-bleed canvas
    const pt = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };
    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      this.canvas.setPointerCapture?.(e.pointerId);
      const { x, y } = pt(e);
      this.activeLab.onPointerDown?.(x, y, e);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      const { x, y } = pt(e);
      this.activeLab.onPointerMove?.(x, y, e);
    });
    const end = (e) => {
      const { x, y } = pt(e);
      this.activeLab.onPointerUp?.(x, y, e);
    };
    this.canvas.addEventListener('pointerup', end);
    this.canvas.addEventListener('pointercancel', end);

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        this.activeLab.togglePlay?.();
      } else if (e.key === 'r' || e.key === 'R') {
        this.activeLab.reset?.();
      } else if (e.key === 'd' || e.key === 'D') {
        this.toggleTheme();
      } else if (e.key === 'f' || e.key === 'F') {
        setFormulaOpen(this.formulaCard.hidden);
      } else if (e.key === '1') {
        this.switchLab('fourier');
      } else if (e.key === '2') {
        this.switchLab('attention');
      } else if (e.key === '3') {
        this.switchLab('pathfinding');
      } else if (e.key === '4') {
        this.switchLab('descent');
      }
    });

    // Reposition indicator once web fonts finish loading
    document.fonts?.ready?.then(() => this._positionIndicator());
  }

  _drawStudioBackdrop(ctx, w, h, p) {
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, w, h);

    // Whisper-soft ambient radial wash for studio depth
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.46, 0, w * 0.5, h * 0.46, Math.max(w, h) * 0.65);
    if (p.dark) {
      grad.addColorStop(0, 'rgba(37, 56, 98, 0.16)');
      grad.addColorStop(0.6, 'rgba(18, 22, 34, 0.05)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    } else {
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.65)');
      grad.addColorStop(1, 'rgba(235, 232, 223, 0.25)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Apple Freeform style architectural dot grid
    const spacing = 28;
    ctx.fillStyle = p.dot;
    for (let y = spacing * 0.5; y < h; y += spacing) {
      for (let x = spacing * 0.5; x < w; x += spacing) {
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }
  }

  _loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;

    this.activeLab.update?.(dt);

    const p = getPalette(this.dark);
    this.ctx.save();
    this.ctx.scale(this.dpr, this.dpr);
    this._drawStudioBackdrop(this.ctx, this.width, this.height, p);
    this.activeLab.render?.(this.ctx, this.width, this.height, p);
    this.ctx.restore();

    this._renderTelemetry(false);
    requestAnimationFrame((t) => this._loop(t));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__mathatelier = new MathAtelierApp();
});
