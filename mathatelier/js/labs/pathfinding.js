import { runPathfinder, generateMaze } from '../math-core.js';

const COLS = 25;
const ROWS = 13;

const ALGOS = [
  { id: 'astar', label: 'A*', sub: 'Optimal + Heuristic', colorKey: 'cobalt' },
  { id: 'dijkstra', label: 'Dijkstra', sub: 'Optimal Uniform Cost', colorKey: 'emerald' },
  { id: 'bfs', label: 'BFS', sub: 'Unweighted Wavefront', colorKey: 'iris' },
  { id: 'greedy', label: 'Greedy Best-First', sub: 'Fast, Not Guaranteed', colorKey: 'amber' },
];

export class PathfindingLab {
  constructor(app) {
    this.app = app;
    this.id = 'pathfinding';
    this.title = 'Pathfinding Race';
    this.cue = 'Paint walls on any pane or drag Start / Goal — all four algorithms race the exact same maze.';
    this.formula = {
      tag: 'BEST-FIRST PRIORITY QUEUE',
      math: 'f(n) = g(n) + h(n)   |   A* · Dijkstra (h=0) · Greedy (g=0)',
      note: 'When heuristic h(n) never overestimates true cost (admissible), A* guarantees the exact shortest path while exploring far fewer cells than Dijkstra or BFS.',
    };

    this.heuristic = 'manhattan';
    this.speed = 1.0; // Multiplier on wave cells/sec
    this.seed = 42;
    this.start = { r: 2, c: 2 };
    this.goal = { r: ROWS - 3, c: COLS - 3 };
    this.grid = [];
    this.results = {};
    this.stepCursor = 0;
    this.maxSteps = 1;
    this.playing = true;
    this.paneRects = [];

    this.dragMode = null; // 'start' | 'goal' | 'wall' | 'erase'
    this._generateNewMaze(42);
  }

  _generateNewMaze(seed) {
    this.seed = seed;
    this.grid = generateMaze(COLS, ROWS, seed, 0.24);
    this.start = { r: 1, c: 1 };
    this.goal = { r: ROWS - 2, c: COLS - 2 };
    this.grid[this.start.r][this.start.c] = 0;
    this.grid[this.goal.r][this.goal.c] = 0;
    this._recomputeAll(true);
  }

  _clearWalls() {
    this.grid = Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
    this._recomputeAll(true);
  }

  _recomputeAll(resetAnim = false) {
    let maxV = 1;
    for (const algo of ALGOS) {
      const res = runPathfinder(this.grid, this.start, this.goal, algo.id, this.heuristic);
      this.results[algo.id] = res;
      if (res.visitedCount > maxV) maxV = res.visitedCount;
    }
    this.maxSteps = maxV;
    if (resetAnim) {
      this.stepCursor = 0;
      this.playing = true;
    } else if (this.stepCursor >= maxV) {
      this.stepCursor = maxV;
    }
  }

  getTelemetry() {
    const a = this.results.astar;
    const d = this.results.dijkstra;
    const pct = a && d && d.visitedCount > 0
      ? Math.round((1 - a.visitedCount / d.visitedCount) * 100)
      : 0;
    return [
      { label: 'A* Visited', value: `${a?.visitedCount ?? 0}` },
      { label: 'Shortest', value: a?.found ? `${a.pathLength}` : '—' },
      { label: 'Saved vs Dijk', value: `${Math.max(0, pct)}%` },
    ];
  }

  onEnter() {
    this.app.canvas.style.cursor = 'crosshair';
  }

  onLeave() {
    this.dragMode = null;
    this.app.canvas.style.cursor = 'default';
  }

  togglePlay() {
    if (this.stepCursor >= this.maxSteps) {
      this.stepCursor = 0;
      this.playing = true;
    } else {
      this.playing = !this.playing;
    }
    this.app.syncControls();
  }

  reset() {
    this.stepCursor = 0;
    this.playing = true;
    this.app.syncControls();
  }

  buildControls(container) {
    const el = this.app.el;
    container.innerHTML = '';

    const playBtn = el('button', {
      class: 'ctrl-btn is-primary',
      title: 'Play / Replay (Space)',
      'aria-label': this.playing ? 'Pause race' : 'Start race',
      onclick: () => this.togglePlay(),
    }, [this.playing ? this.app.icons.pause() : this.app.icons.play()]);

    const resetBtn = el('button', {
      class: 'ctrl-btn is-icon',
      title: 'Replay race (R)',
      'aria-label': 'Replay',
      onclick: () => this.reset(),
    }, [this.app.icons.reset()]);

    container.append(playBtn, resetBtn, el('span', { class: 'ctrl-divider' }));

    // Maze actions
    container.append(
      el('button', {
        class: 'ctrl-btn',
        onclick: () => {
          this._generateNewMaze(this.seed + 17);
          this.app.syncControls();
        },
      }, ['New Maze']),
      el('button', {
        class: 'ctrl-btn',
        onclick: () => {
          this._clearWalls();
          this.app.syncControls();
        },
      }, ['Clear']),
      el('span', { class: 'ctrl-divider' })
    );

    // Heuristic toggle
    const hGroup = el('div', { class: 'ctrl-group', role: 'group', 'aria-label': 'Heuristic' });
    for (const h of [
      { id: 'manhattan', label: 'Manhattan' },
      { id: 'euclidean', label: 'Euclidean' },
    ]) {
      hGroup.append(el('button', {
        class: `seg-btn ${this.heuristic === h.id ? 'is-active' : ''}`,
        onclick: () => {
          this.heuristic = h.id;
          this._recomputeAll(true);
          this.app.syncControls();
        },
      }, [h.label]));
    }
    container.append(hGroup, el('span', { class: 'ctrl-divider' }));

    // Speed slider
    const sVal = el('span', { class: 'ctrl-slider-val' }, [`${this.speed.toFixed(1)}×`]);
    const sRange = el('input', {
      type: 'range',
      class: 'studio-range',
      min: 0.4,
      max: 3.0,
      step: 0.2,
      value: this.speed,
      style: '--accent: var(--accent-emerald)',
      'aria-label': 'Race speed',
      oninput: (e) => {
        this.speed = Number(e.target.value);
        sVal.textContent = `${this.speed.toFixed(1)}×`;
      },
    });
    container.append(el('label', { class: 'ctrl-slider' }, [
      el('span', { class: 'ctrl-slider-label' }, ['Speed']),
      sRange,
      sVal,
    ]));
  }

  _hitCell(x, y) {
    for (const pr of this.paneRects) {
      if (x >= pr.gx && x < pr.gx + pr.gw && y >= pr.gy && y < pr.gy + pr.gh) {
        const c = Math.floor((x - pr.gx) / pr.cell);
        const r = Math.floor((y - pr.gy) / pr.cell);
        if (r >= 0 && r < ROWS && c >= 0 && c < COLS) return { r, c };
      }
    }
    return null;
  }

  onPointerDown(x, y) {
    const cell = this._hitCell(x, y);
    if (!cell) return;
    if (cell.r === this.start.r && cell.c === this.start.c) {
      this.dragMode = 'start';
    } else if (cell.r === this.goal.r && cell.c === this.goal.c) {
      this.dragMode = 'goal';
    } else {
      this.dragMode = this.grid[cell.r][cell.c] === 1 ? 'erase' : 'wall';
      this.grid[cell.r][cell.c] = this.dragMode === 'wall' ? 1 : 0;
      this._recomputeAll(false);
      this.stepCursor = this.maxSteps; // Show immediate responsive feedback when sculpting walls
      this.playing = false;
      this.app.syncControls();
    }
  }

  onPointerMove(x, y) {
    if (!this.dragMode) return;
    const cell = this._hitCell(x, y);
    if (!cell) return;
    const isEndpoint =
      (cell.r === this.start.r && cell.c === this.start.c) ||
      (cell.r === this.goal.r && cell.c === this.goal.c);

    if (this.dragMode === 'start' && !isEndpoint && this.grid[cell.r][cell.c] === 0) {
      this.start = cell;
      this._recomputeAll(false);
      this.stepCursor = this.maxSteps;
    } else if (this.dragMode === 'goal' && !isEndpoint && this.grid[cell.r][cell.c] === 0) {
      this.goal = cell;
      this._recomputeAll(false);
      this.stepCursor = this.maxSteps;
    } else if ((this.dragMode === 'wall' || this.dragMode === 'erase') && !isEndpoint) {
      const target = this.dragMode === 'wall' ? 1 : 0;
      if (this.grid[cell.r][cell.c] !== target) {
        this.grid[cell.r][cell.c] = target;
        this._recomputeAll(false);
        this.stepCursor = this.maxSteps;
      }
    }
  }

  onPointerUp() {
    this.dragMode = null;
  }

  update(dt) {
    if (!this.playing) return;
    const cellsPerSec = 68 * this.speed;
    this.stepCursor += cellsPerSec * dt;
    if (this.stepCursor >= this.maxSteps) {
      this.stepCursor = this.maxSteps;
      this.playing = false;
      this.app.syncControls();
    }
  }

  render(ctx, w, h, p) {
    const safeTop = 148;
    const safeBottom = 96;
    const sidePad = Math.max(20, Math.min(44, w * 0.03));
    const paneGap = Math.max(14, Math.min(24, w * 0.018));

    const availW = w - sidePad * 2 - paneGap;
    const availH = h - safeTop - safeBottom - paneGap;
    const paneW = availW * 0.5;
    const paneH = availH * 0.5;

    const headerH = 44;
    const cell = Math.floor(Math.min((paneW - 28) / COLS, (paneH - headerH - 18) / ROWS));
    const gw = cell * COLS;
    const gh = cell * ROWS;

    // Center the 2x2 grid nicely inside the safe area
    const totalW = paneW * 2 + paneGap;
    const totalH = paneH * 2 + paneGap;
    const ox = (w - totalW) * 0.5;
    const oy = safeTop + (h - safeTop - safeBottom - totalH) * 0.5;

    this.paneRects = [];

    ALGOS.forEach((algo, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const px = ox + col * (paneW + paneGap);
      const py = oy + row * (paneH + paneGap);
      const gx = px + (paneW - gw) * 0.5;
      const gy = py + headerH + (paneH - headerH - gh - 8) * 0.5;

      this.paneRects.push({ px, py, pw: paneW, ph: paneH, gx, gy, gw, gh, cell });
      this._renderPane(ctx, px, py, paneW, paneH, gx, gy, gw, gh, cell, algo, p);
    });
  }

  _renderPane(ctx, px, py, pw, ph, gx, gy, gw, gh, cell, algo, p) {
    const res = this.results[algo.id];
    const rgb = p.rgb[algo.colorKey];
    const accent = p[algo.colorKey];
    const shownCount = Math.min(res.visitedCount, Math.floor(this.stepCursor));
    const finished = shownCount >= res.visitedCount;

    ctx.save();
    // Soft glass frame
    roundRect(ctx, px, py, pw, ph, 18);
    ctx.fillStyle = p.dark ? 'rgba(18, 22, 31, 0.72)' : 'rgba(255, 255, 252, 0.80)';
    ctx.fill();
    ctx.strokeStyle = finished && res.found ? `rgba(${rgb.join(',')},0.42)` : p.hairlineStrong;
    ctx.lineWidth = finished && res.found ? 1.3 : 1;
    ctx.stroke();

    // Header badge + stats
    const hy = py + 24;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(px + 18, hy, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = `650 13.5px ${p.fontUI}`;
    ctx.fillStyle = p.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const titleLabel = (algo.id === 'astar' || algo.id === 'greedy')
      ? `${algo.label} (${this.heuristic === 'manhattan' ? 'L₁' : 'L₂'})`
      : algo.label;
    ctx.fillText(titleLabel, px + 30, hy);

    // Inline right stats (tabular monospace)
    const stats = `visited ${shownCount}   len ${finished && res.found ? res.pathLength : '—'}   ${res.computeMs.toFixed(2)}ms`;
    ctx.font = `500 10.5px ${p.fontMono}`;
    ctx.fillStyle = p.inkSecondary;
    ctx.textAlign = 'right';
    ctx.fillText(stats, px + pw - 16, hy);

    // Grid backdrop
    roundRect(ctx, gx - 2, gy - 2, gw + 4, gh + 4, 8);
    ctx.fillStyle = p.dark ? 'rgba(9, 11, 16, 0.72)' : 'rgba(241, 239, 233, 0.65)';
    ctx.fill();

    // Faint cell gridlines + walls
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cx = gx + c * cell;
        const cy = gy + r * cell;
        if (this.grid[r][c] === 1) {
          roundRect(ctx, cx + 1, cy + 1, cell - 2, cell - 2, Math.max(2, cell * 0.22));
          ctx.fillStyle = p.dark ? '#2b3242' : '#2a2f3a';
          ctx.fill();
        } else {
          ctx.fillStyle = p.dark ? 'rgba(255,255,255,0.025)' : 'rgba(255,255,255,0.68)';
          ctx.fillRect(cx + 0.5, cy + 0.5, cell - 1, cell - 1);
        }
      }
    }

    // Visited wave ripples
    for (let i = 0; i < shownCount; i++) {
      const node = res.visitedOrder[i];
      const age = shownCount - i;
      const isFrontier = age <= 8 && !finished;
      const ratio = i / Math.max(1, res.visitedCount);
      const alpha = isFrontier
        ? 0.85
        : p.dark
          ? 0.16 + ratio * 0.28
          : 0.13 + ratio * 0.24;

      const x = gx + node.c * cell + 1;
      const y = gy + node.r * cell + 1;
      roundRect(ctx, x, y, cell - 2, cell - 2, Math.max(2, cell * 0.2));
      ctx.fillStyle = isFrontier
        ? `rgba(${rgb.join(',')},0.78)`
        : `rgba(${rgb.join(',')},${alpha.toFixed(3)})`;
      ctx.fill();
    }

    // Optimal / final path glowing filament
    if (finished && res.found && res.path.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (p.dark) {
        ctx.strokeStyle = `rgba(${rgb.join(',')},0.45)`;
        ctx.lineWidth = Math.max(7, cell * 0.42);
        ctx.shadowColor = accent;
        ctx.shadowBlur = 16;
        ctx.beginPath();
        res.path.forEach((pt, idx) => {
          const x = gx + pt.c * cell + cell * 0.5;
          const y = gy + pt.r * cell + cell * 0.5;
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      ctx.strokeStyle = p.dark ? '#f8fafc' : accent;
      ctx.lineWidth = Math.max(2.6, cell * 0.22);
      ctx.beginPath();
      res.path.forEach((pt, idx) => {
        const x = gx + pt.c * cell + cell * 0.5;
        const y = gy + pt.r * cell + cell * 0.5;
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();
    }

    // Start (Emerald) and Goal (Coral) markers
    const drawPin = (pos, color, isGoal) => {
      const cx = gx + pos.c * cell + cell * 0.5;
      const cy = gy + pos.r * cell + cell * 0.5;
      const r = Math.max(5, cell * 0.36);
      ctx.fillStyle = color;
      if (p.dark) {
        ctx.shadowColor = color;
        ctx.shadowBlur = 12;
      }
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, cy, isGoal ? r * 0.42 : r * 0.34, 0, Math.PI * 2);
      ctx.fill();
    };
    drawPin(this.start, p.emerald, false);
    drawPin(this.goal, p.coral, true);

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
