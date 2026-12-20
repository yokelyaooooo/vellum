/**
 * Pure ES module mathematical engine for mathatelier.
 * Zero DOM dependencies — runs identically in browsers and Node test runner.
 */

export const TAU = Math.PI * 2;

/**
 * Resample a closed 2D polygon/polyline by uniform arc length.
 * @param {Array<{x:number, y:number}>} points
 * @param {number} targetCount
 * @returns {Array<{x:number, y:number}>}
 */
export function resampleClosedCurve(points, targetCount = 160) {
  if (!points || points.length === 0) return [];
  if (points.length === 1) {
    return Array.from({ length: targetCount }, () => ({ x: points[0].x, y: points[0].y }));
  }

  const closed = [...points, points[0]];
  const cumLen = [0];
  let total = 0;

  for (let i = 1; i < closed.length; i++) {
    const dx = closed[i].x - closed[i - 1].x;
    const dy = closed[i].y - closed[i - 1].y;
    total += Math.hypot(dx, dy);
    cumLen.push(total);
  }

  if (total < 1e-9) {
    return Array.from({ length: targetCount }, () => ({ x: points[0].x, y: points[0].y }));
  }

  const result = [];
  let seg = 0;
  for (let i = 0; i < targetCount; i++) {
    const target = (i / targetCount) * total;
    while (seg < cumLen.length - 2 && cumLen[seg + 1] < target) {
      seg++;
    }
    const segLen = cumLen[seg + 1] - cumLen[seg];
    const alpha = segLen > 1e-12 ? (target - cumLen[seg]) / segLen : 0;
    const a = closed[seg];
    const b = closed[seg + 1];
    result.push({
      x: a.x + (b.x - a.x) * alpha,
      y: a.y + (b.y - a.y) * alpha,
    });
  }
  return result;
}

/**
 * Center and normalize a point cloud so it fits comfortably within [-scale, scale].
 * @param {Array<{x:number, y:number}>} points
 * @param {number} scale
 * @returns {Array<{x:number, y:number}>}
 */
export function normalizeCurve(points, scale = 1) {
  if (!points.length) return [];
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const span = Math.max(maxX - minX, maxY - minY, 1e-6);
  const k = (scale * 2) / span;
  return points.map((p) => ({ x: (p.x - cx) * k, y: (p.y - cy) * k }));
}

/**
 * Compute exact complex Discrete Fourier Transform (DFT) using centered signed frequencies.
 * X_k = (1/N) * sum_{n=0}^{N-1} (x_n + i y_n) * exp(-i 2pi k n / N)
 * Returned coefficients are sorted by descending amplitude.
 * @param {Array<{x:number, y:number}>} points
 * @returns {Array<{freq:number, re:number, im:number, amp:number, phase:number}>}
 */
export function computeDFT(points) {
  const N = points.length;
  if (N === 0) return [];

  const minFreq = -Math.floor(N / 2);
  const maxFreq = Math.ceil(N / 2) - 1;
  const coeffs = [];

  for (let k = minFreq; k <= maxFreq; k++) {
    let re = 0;
    let im = 0;
    const baseAngle = (-TAU * k) / N;
    for (let n = 0; n < N; n++) {
      const phi = baseAngle * n;
      const cos = Math.cos(phi);
      const sin = Math.sin(phi);
      const px = points[n].x;
      const py = points[n].y;
      re += px * cos - py * sin;
      im += px * sin + py * cos;
    }
    re /= N;
    im /= N;
    coeffs.push({
      freq: k,
      re,
      im,
      amp: Math.hypot(re, im),
      phase: Math.atan2(im, re),
    });
  }

  coeffs.sort((a, b) => b.amp - a.amp);
  return coeffs;
}

/**
 * Reconstruct position and rotating epicycle vector chain at phase angle t in [0, 2pi).
 * @param {Array<{freq:number, re:number, im:number, amp:number, phase:number}>} coeffs
 * @param {number} t
 * @param {number} maxHarmonics
 * @returns {{x:number, y:number, chain:Array<{cx:number, cy:number, tx:number, ty:number, amp:number, freq:number}>}}
 */
export function reconstructAtPhase(coeffs, t, maxHarmonics = coeffs.length) {
  const count = Math.max(0, Math.min(coeffs.length, Math.floor(maxHarmonics)));
  let x = 0;
  let y = 0;
  const chain = [];

  for (let i = 0; i < count; i++) {
    const c = coeffs[i];
    const cx = x;
    const cy = y;
    const angle = c.freq * t + c.phase;
    x += c.amp * Math.cos(angle);
    y += c.amp * Math.sin(angle);
    chain.push({ cx, cy, tx: x, ty: y, amp: c.amp, freq: c.freq });
  }

  return { x, y, chain };
}

/**
 * Build canonical closed preset curves for the Fourier Epicycles lab.
 * @param {'heart'|'star'|'pi'|'clef'|'square'} name
 * @param {number} count
 * @returns {Array<{x:number, y:number}>}
 */
export function createPresetCurve(name = 'heart', count = 160) {
  let raw = [];

  if (name === 'heart') {
    const samples = 240;
    for (let i = 0; i < samples; i++) {
      const t = (i / samples) * TAU;
      const x = 16 * Math.pow(Math.sin(t), 3);
      const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      raw.push({ x, y });
    }
  } else if (name === 'star') {
    const spikes = 5;
    const totalVerts = spikes * 2;
    const verts = [];
    for (let i = 0; i < totalVerts; i++) {
      const r = i % 2 === 0 ? 1.0 : 0.42;
      const a = (i / totalVerts) * TAU - Math.PI / 2;
      verts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
    raw = verts;
  } else if (name === 'pi') {
    // Stylized continuous silhouette of Greek π
    raw = [
      { x: -0.95, y: -0.45 },
      { x: -0.82, y: -0.68 },
      { x: -0.58, y: -0.74 },
      { x: 0.92, y: -0.74 },
      { x: 0.96, y: -0.50 },
      { x: 0.56, y: -0.50 },
      { x: 0.49, y: 0.42 },
      { x: 0.54, y: 0.62 },
      { x: 0.69, y: 0.65 },
      { x: 0.80, y: 0.54 },
      { x: 0.87, y: 0.72 },
      { x: 0.67, y: 0.86 },
      { x: 0.41, y: 0.84 },
      { x: 0.25, y: 0.65 },
      { x: 0.22, y: 0.36 },
      { x: 0.28, y: -0.50 },
      { x: -0.18, y: -0.50 },
      { x: -0.25, y: 0.32 },
      { x: -0.34, y: 0.68 },
      { x: -0.51, y: 0.85 },
      { x: -0.70, y: 0.81 },
      { x: -0.75, y: 0.64 },
      { x: -0.59, y: 0.52 },
      { x: -0.49, y: 0.24 },
      { x: -0.44, y: -0.50 },
      { x: -0.70, y: -0.50 },
      { x: -0.82, y: -0.34 },
    ];
  } else if (name === 'clef') {
    // Graceful continuous closed stylized treble clef silhouette
    raw = [
      { x: -0.02, y: 0.96 },
      { x: -0.20, y: 0.94 },
      { x: -0.30, y: 0.80 },
      { x: -0.25, y: 0.66 },
      { x: -0.10, y: 0.62 },
      { x: -0.02, y: 0.72 },
      { x: -0.08, y: 0.82 },
      { x: 0.08, y: 0.86 },
      { x: 0.14, y: 0.68 },
      { x: 0.08, y: 0.38 },
      { x: -0.16, y: 0.36 },
      { x: -0.38, y: 0.22 },
      { x: -0.44, y: -0.02 },
      { x: -0.36, y: -0.26 },
      { x: -0.14, y: -0.42 },
      { x: 0.10, y: -0.60 },
      { x: 0.24, y: -0.80 },
      { x: 0.22, y: -0.98 },
      { x: 0.09, y: -1.04 },
      { x: -0.04, y: -0.92 },
      { x: -0.06, y: -0.66 },
      { x: 0.06, y: -0.32 },
      { x: 0.24, y: -0.12 },
      { x: 0.38, y: 0.08 },
      { x: 0.36, y: 0.30 },
      { x: 0.18, y: 0.44 },
      { x: -0.06, y: 0.44 },
      { x: -0.20, y: 0.30 },
      { x: -0.19, y: 0.12 },
      { x: -0.04, y: 0.03 },
      { x: 0.14, y: 0.08 },
      { x: 0.19, y: 0.22 },
      { x: 0.08, y: 0.29 },
      { x: -0.04, y: 0.23 },
      { x: -0.05, y: 0.13 },
      { x: 0.05, y: 0.12 },
      { x: 0.02, y: -0.06 },
      { x: -0.12, y: -0.20 },
      { x: -0.24, y: -0.04 },
      { x: -0.21, y: 0.18 },
      { x: -0.02, y: 0.28 },
      { x: 0.18, y: 0.22 },
      { x: 0.20, y: 0.04 },
      { x: 0.02, y: -0.18 },
      { x: -0.14, y: -0.44 },
      { x: -0.20, y: -0.78 },
      { x: -0.06, y: -1.10 },
      { x: 0.16, y: -1.12 },
      { x: 0.34, y: -0.92 },
      { x: 0.34, y: -0.66 },
      { x: 0.16, y: -0.40 },
      { x: -0.08, y: -0.22 },
      { x: -0.28, y: -0.04 },
      { x: -0.28, y: 0.18 },
      { x: -0.12, y: 0.30 },
      { x: 0.06, y: 0.30 },
      { x: 0.20, y: 0.60 },
      { x: 0.20, y: 0.88 },
    ];
    // Smooth Catmull-Rom-like subdivision on clef for organic ink curves
    raw = smoothClosedPolygon(raw, 3);
  } else if (name === 'square') {
    // Closed periodic square wave loop (makes Gibbs phenomenon visibly pop!)
    const segs = 3;
    const pts = [];
    for (let i = 0; i < segs; i++) {
      const x0 = -1.1 + (2.2 * i) / segs;
      const xMid = x0 + 2.2 / (segs * 2);
      const x1 = x0 + 2.2 / segs;
      pts.push({ x: x0, y: 0.42 });
      pts.push({ x: x0, y: -0.42 });
      pts.push({ x: xMid, y: -0.42 });
      pts.push({ x: xMid, y: 0.42 });
      pts.push({ x: x1, y: 0.42 });
    }
    // Close gracefully underneath with a clean rectangular return bar
    pts.push({ x: 1.1, y: 0.72 });
    pts.push({ x: -1.1, y: 0.72 });
    raw = pts;
  } else {
    // Fallback circle
    for (let i = 0; i < 64; i++) {
      const t = (i / 64) * TAU;
      raw.push({ x: Math.cos(t), y: Math.sin(t) });
    }
  }

  return normalizeCurve(resampleClosedCurve(raw, count), 1);
}

function smoothClosedPolygon(pts, iterations = 2) {
  let curr = pts;
  for (let it = 0; it < iterations; it++) {
    const next = [];
    const n = curr.length;
    for (let i = 0; i < n; i++) {
      const p0 = curr[i];
      const p1 = curr[(i + 1) % n];
      next.push({ x: 0.75 * p0.x + 0.25 * p1.x, y: 0.75 * p0.y + 0.25 * p1.y });
      next.push({ x: 0.25 * p0.x + 0.75 * p1.x, y: 0.25 * p0.y + 0.75 * p1.y });
    }
    curr = next;
  }
  return curr;
}

/* -------------------------------------------------------------------------- */
/*  Transformer Scaled Dot-Product Self-Attention                             */
/* -------------------------------------------------------------------------- */

/**
 * Numerically stable softmax with temperature scaling.
 * @param {number[]} logits
 * @param {number} temperature
 * @returns {number[]}
 */
export function softmax(logits, temperature = 1) {
  if (!logits.length) return [];
  const T = Math.max(temperature, 1e-6);
  let maxVal = -Infinity;
  const scaled = new Array(logits.length);
  for (let i = 0; i < logits.length; i++) {
    const s = logits[i] / T;
    scaled[i] = s;
    if (s > maxVal) maxVal = s;
  }
  let sum = 0;
  const exps = new Array(logits.length);
  for (let i = 0; i < scaled.length; i++) {
    const e = Math.exp(scaled[i] - maxVal);
    exps[i] = e;
    sum += e;
  }
  return exps.map((e) => e / sum);
}

/**
 * Shannon entropy in bits for a probability distribution.
 * @param {number[]} probs
 * @returns {number}
 */
export function entropyBits(probs) {
  let h = 0;
  for (const p of probs) {
    if (p > 1e-12) h -= p * Math.log2(p);
  }
  return h;
}

/**
 * Real scaled dot-product attention: softmax((Q K^T) / (sqrt(d_k) * T)) V
 * @param {number[][]} Q  [n x d_k]
 * @param {number[][]} K  [n x d_k]
 * @param {number[][]} [V] [n x d_v] (optional, defaults to identity rows)
 * @param {number} [temperature=1]
 * @returns {{scores:number[][], weights:number[][], output:number[][], headDim:number}}
 */
export function scaledDotProductAttention(Q, K, V = null, temperature = 1) {
  const n = Q.length;
  if (n === 0) return { scores: [], weights: [], output: [], headDim: 0 };
  const headDim = Q[0].length;
  const invSqrtD = 1 / Math.sqrt(headDim);

  const scores = Array.from({ length: n }, (_, i) => {
    const row = new Array(K.length);
    for (let j = 0; j < K.length; j++) {
      let dot = 0;
      for (let d = 0; d < headDim; d++) {
        dot += Q[i][d] * K[j][d];
      }
      row[j] = dot * invSqrtD;
    }
    return row;
  });

  const weights = scores.map((row) => softmax(row, temperature));

  const values = V || Array.from({ length: K.length }, (_, i) => {
    const v = new Array(K.length).fill(0);
    v[i] = 1;
    return v;
  });
  const dv = values[0]?.length || 0;
  const output = weights.map((row) => {
    const out = new Array(dv).fill(0);
    for (let j = 0; j < row.length; j++) {
      const w = row[j];
      for (let d = 0; d < dv; d++) {
        out[d] += w * values[j][d];
      }
    }
    return out;
  });

  return { scores, weights, output, headDim };
}

/* -------------------------------------------------------------------------- */
/*  Pathfinding Race Engine (Binary Min-Heap, 4 Algorithms, Recursive Maze)   */
/* -------------------------------------------------------------------------- */

class MinHeap {
  constructor(compare) {
    this.data = [];
    this.compare = compare;
  }
  get size() {
    return this.data.length;
  }
  push(item) {
    this.data.push(item);
    this._siftUp(this.data.length - 1);
  }
  pop() {
    const top = this.data[0];
    const last = this.data.pop();
    if (this.data.length > 0) {
      this.data[0] = last;
      this._siftDown(0);
    }
    return top;
  }
  _siftUp(idx) {
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (this.compare(this.data[idx], this.data[parent]) < 0) {
        const tmp = this.data[idx];
        this.data[idx] = this.data[parent];
        this.data[parent] = tmp;
        idx = parent;
      } else {
        break;
      }
    }
  }
  _siftDown(idx) {
    const n = this.data.length;
    while (true) {
      let smallest = idx;
      const left = (idx << 1) + 1;
      const right = left + 1;
      if (left < n && this.compare(this.data[left], this.data[smallest]) < 0) smallest = left;
      if (right < n && this.compare(this.data[right], this.data[smallest]) < 0) smallest = right;
      if (smallest !== idx) {
        const tmp = this.data[idx];
        this.data[idx] = this.data[smallest];
        this.data[smallest] = tmp;
        idx = smallest;
      } else {
        break;
      }
    }
  }
}

const DIRS = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
];

function heuristicDist(r, c, gr, gc, kind) {
  const dr = Math.abs(r - gr);
  const dc = Math.abs(c - gc);
  return kind === 'euclidean' ? Math.hypot(dr, dc) : dr + dc;
}

/**
 * Run deterministic shortest-path / search algorithm on a 4-connected grid.
 * @param {number[][]} grid  0 = open, 1 = wall
 * @param {{r:number, c:number}} start
 * @param {{r:number, c:number}} goal
 * @param {'astar'|'dijkstra'|'bfs'|'greedy'} algo
 * @param {'manhattan'|'euclidean'} heuristic
 */
export function runPathfinder(grid, start, goal, algo = 'astar', heuristic = 'manhattan') {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const rows = grid.length;
  const cols = grid[0]?.length || 0;
  const total = rows * cols;
  const key = (r, c) => r * cols + c;

  const startKey = key(start.r, start.c);
  const goalKey = key(goal.r, goal.c);

  const visited = new Uint8Array(total);
  const parent = new Int32Array(total).fill(-1);
  const gScore = new Float64Array(total).fill(Infinity);
  const visitedOrder = [];

  let found = false;

  if (algo === 'bfs') {
    const queue = [startKey];
    let head = 0;
    visited[startKey] = 1;
    gScore[startKey] = 0;
    while (head < queue.length) {
      const curr = queue[head++];
      const r = (curr / cols) | 0;
      const c = curr % cols;
      visitedOrder.push({ r, c });
      if (curr === goalKey) {
        found = true;
        break;
      }
      for (let d = 0; d < 4; d++) {
        const nr = r + DIRS[d][0];
        const nc = c + DIRS[d][1];
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
        if (grid[nr][nc] === 1) continue;
        const nk = key(nr, nc);
        if (visited[nk]) continue;
        visited[nk] = 1;
        parent[nk] = curr;
        gScore[nk] = gScore[curr] + 1;
        queue.push(nk);
      }
    }
  } else {
    const heap = new MinHeap((a, b) => a.p - b.p || a.h - b.h || a.seq - b.seq);
    let seq = 0;
    const h0 = heuristicDist(start.r, start.c, goal.r, goal.c, heuristic);
    gScore[startKey] = 0;
    heap.push({
      k: startKey,
      g: 0,
      h: h0,
      p: algo === 'dijkstra' ? 0 : algo === 'greedy' ? h0 : h0,
      seq: seq++,
    });

    while (heap.size > 0) {
      const node = heap.pop();
      const curr = node.k;
      if (visited[curr]) continue;
      visited[curr] = 1;
      const r = (curr / cols) | 0;
      const c = curr % cols;
      visitedOrder.push({ r, c });
      if (curr === goalKey) {
        found = true;
        break;
      }
      for (let d = 0; d < 4; d++) {
        const nr = r + DIRS[d][0];
        const nc = c + DIRS[d][1];
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
        if (grid[nr][nc] === 1) continue;
        const nk = key(nr, nc);
        if (visited[nk]) continue;
        const tentativeG = gScore[curr] + 1;
        if (algo === 'greedy') {
          if (parent[nk] === -1 && nk !== startKey) {
            parent[nk] = curr;
            gScore[nk] = tentativeG;
            const h = heuristicDist(nr, nc, goal.r, goal.c, heuristic);
            heap.push({ k: nk, g: tentativeG, h, p: h, seq: seq++ });
          }
        } else if (tentativeG < gScore[nk]) {
          parent[nk] = curr;
          gScore[nk] = tentativeG;
          const h = heuristicDist(nr, nc, goal.r, goal.c, heuristic);
          const p = algo === 'dijkstra' ? tentativeG : tentativeG + h;
          heap.push({ k: nk, g: tentativeG, h, p, seq: seq++ });
        }
      }
    }
  }

  const path = [];
  if (found) {
    let curr = goalKey;
    while (curr !== -1) {
      path.push({ r: (curr / cols) | 0, c: curr % cols });
      curr = parent[curr];
    }
    path.reverse();
  }

  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    algorithm: algo,
    visitedOrder,
    path,
    pathLength: path.length > 0 ? path.length - 1 : 0,
    visitedCount: visitedOrder.length,
    found,
    computeMs: Math.max(0.01, t1 - t0),
  };
}

/**
 * Deterministic seeded PRNG (Mulberry32).
 */
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generate a connected Recursive Division maze with optional braiding passages
 * so different pathfinding algorithms visibly diverge and race.
 */
export function generateMaze(cols, rows, seed = 42, braidRatio = 0.2) {
  const rand = mulberry32(seed);
  const grid = Array.from({ length: rows }, () => new Array(cols).fill(0));

  // Border walls optional? Keep border open for visual airiness, divide interior.
  function divide(x, y, w, h) {
    if (w < 4 || h < 4) return;
    const horizontal = w < h ? true : h < w ? false : rand() < 0.5;
    if (horizontal) {
      const candidates = [];
      for (let r = y + 1; r < y + h - 1; r++) {
        if ((r - y) % 2 === 1) candidates.push(r);
      }
      if (!candidates.length) return;
      const wy = candidates[Math.floor(rand() * candidates.length)];
      const passage = x + Math.floor(rand() * (w / 2)) * 2;
      const px = Math.min(x + w - 1, Math.max(x, passage));
      for (let c = x; c < x + w; c++) {
        if (c !== px) grid[wy][c] = 1;
      }
      divide(x, y, w, wy - y);
      divide(x, wy + 1, w, y + h - wy - 1);
    } else {
      const candidates = [];
      for (let c = x + 1; c < x + w - 1; c++) {
        if ((c - x) % 2 === 1) candidates.push(c);
      }
      if (!candidates.length) return;
      const wx = candidates[Math.floor(rand() * candidates.length)];
      const passage = y + Math.floor(rand() * (h / 2)) * 2;
      const py = Math.min(y + h - 1, Math.max(y, passage));
      for (let r = y; r < y + h; r++) {
        if (r !== py) grid[r][wx] = 1;
      }
      divide(x, y, wx - x, h);
      divide(wx + 1, y, x + w - wx - 1, h);
    }
  }

  divide(0, 0, cols, rows);

  // Subtle braiding opens extra loops so A* vs Greedy vs Dijkstra reveal dramatic trade-offs
  if (braidRatio > 0) {
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1; c < cols - 1; c++) {
        if (grid[r][c] === 1 && rand() < braidRatio) {
          const horiz = grid[r][c - 1] === 0 && grid[r][c + 1] === 0;
          const vert = grid[r - 1][c] === 0 && grid[r + 1][c] === 0;
          if (horiz || vert) grid[r][c] = 0;
        }
      }
    }
  }

  return grid;
}

/* -------------------------------------------------------------------------- */
/*  Gradient Descent Loss Landscapes & Optimizers                             */
/* -------------------------------------------------------------------------- */

export const SURFACES = {
  bowl: {
    id: 'bowl',
    label: 'Ravine Bowl',
    domain: { minX: -3.2, maxX: 3.2, minY: -2.6, maxY: 2.6 },
    defaultStart: { x: -2.6, y: 1.85 },
    defaultLr: 0.18,
    minima: [{ x: 0, y: 0 }],
    formula: 'f(x, y) = 0.25x² + 2.2y²',
    maxDisplayLoss: 14,
  },
  saddle: {
    id: 'saddle',
    label: 'Saddle Point',
    domain: { minX: -3.2, maxX: 3.2, minY: -3.2, maxY: 3.2 },
    defaultStart: { x: -1.75, y: 0.16 },
    defaultLr: 0.12,
    minima: [
      { x: 0, y: Math.sqrt(5.5) },
      { x: 0, y: -Math.sqrt(5.5) },
    ],
    formula: 'f(x, y) = 0.55(x² − y²) + 0.05(x⁴ + y⁴)',
    maxDisplayLoss: 8,
  },
  rosenbrock: {
    id: 'rosenbrock',
    label: 'Rosenbrock',
    domain: { minX: -2.0, maxX: 2.0, minY: -1.2, maxY: 3.0 },
    defaultStart: { x: -1.45, y: 1.9 },
    defaultLr: 0.025,
    minima: [{ x: 1, y: 1 }],
    formula: 'f(x, y) = (1 − x)² + 8(y − x²)²',
    maxDisplayLoss: 35,
  },
  waves: {
    id: 'waves',
    label: 'Multi-Minima',
    domain: { minX: -3.0, maxX: 3.0, minY: -3.0, maxY: 3.0 },
    defaultStart: { x: -2.25, y: 2.1 },
    defaultLr: 0.09,
    minima: [{ x: 0, y: 0 }],
    formula: 'f(x, y) = 0.22(x² + y²) − 1.1cos(2x)cos(2y) + 1.1',
    maxDisplayLoss: 5.5,
  },
};

/**
 * Evaluate exact loss value and analytical gradient for named surface.
 * @param {'bowl'|'saddle'|'rosenbrock'|'waves'} name
 * @param {number} x
 * @param {number} y
 * @returns {{loss:number, gx:number, gy:number}}
 */
export function lossLandscape(name, x, y) {
  switch (name) {
    case 'saddle':
      return {
        loss: 0.55 * (x * x - y * y) + 0.05 * (x ** 4 + y ** 4),
        gx: 1.1 * x + 0.2 * x ** 3,
        gy: -1.1 * y + 0.2 * y ** 3,
      };
    case 'rosenbrock': {
      const t = y - x * x;
      return {
        loss: (1 - x) ** 2 + 8 * t * t,
        gx: -2 * (1 - x) - 32 * x * t,
        gy: 16 * t,
      };
    }
    case 'waves': {
      const cx = Math.cos(2 * x);
      const sx = Math.sin(2 * x);
      const cy = Math.cos(2 * y);
      const sy = Math.sin(2 * y);
      return {
        loss: 0.22 * (x * x + y * y) - 1.1 * cx * cy + 1.1,
        gx: 0.44 * x + 2.2 * sx * cy,
        gy: 0.44 * y + 2.2 * cx * sy,
      };
    }
    case 'bowl':
    default:
      return {
        loss: 0.25 * x * x + 2.2 * y * y,
        gx: 0.5 * x,
        gy: 4.4 * y,
      };
  }
}

/**
 * Initialize mutable optimizer trajectory state.
 * @param {'sgd'|'momentum'|'adam'} name
 * @param {number} x
 * @param {number} y
 * @param {string} [surface='bowl']
 */
export function createOptimizerState(name, x, y, surface = 'bowl') {
  const { loss } = lossLandscape(surface, x, y);
  return {
    name,
    x,
    y,
    vx: 0,
    vy: 0,
    mx: 0,
    my: 0,
    ax: 0,
    ay: 0,
    step: 0,
    loss,
    diverged: false,
    history: [{ x, y, loss, step: 0 }],
  };
}

/**
 * Advance an optimizer state by one step using exact analytical gradients.
 * @param {object} state
 * @param {'bowl'|'saddle'|'rosenbrock'|'waves'} surface
 * @param {number} lr
 * @param {number} momentum  Classical momentum γ (also Adam β₁ when adamBeta1 omitted)
 * @param {number} [beta2=0.999]
 * @param {number} [eps=1e-8]
 * @param {number|null} [adamBeta1=null]
 */
export function stepOptimizer(
  state,
  surface,
  lr,
  momentum = 0.85,
  beta2 = 0.999,
  eps = 1e-8,
  adamBeta1 = null
) {
  if (state.diverged) return state;

  const { gx, gy } = lossLandscape(surface, state.x, state.y);
  if (!Number.isFinite(gx) || !Number.isFinite(gy)) {
    state.diverged = true;
    return state;
  }

  let nx = state.x;
  let ny = state.y;
  state.step += 1;

  if (state.name === 'sgd') {
    nx = state.x - lr * gx;
    ny = state.y - lr * gy;
  } else if (state.name === 'momentum') {
    state.vx = momentum * state.vx - lr * gx;
    state.vy = momentum * state.vy - lr * gy;
    nx = state.x + state.vx;
    ny = state.y + state.vy;
  } else if (state.name === 'adam') {
    const b1 = adamBeta1 !== null ? adamBeta1 : Math.max(0, Math.min(0.99, momentum));
    state.mx = b1 * state.mx + (1 - b1) * gx;
    state.my = b1 * state.my + (1 - b1) * gy;
    state.ax = beta2 * state.ax + (1 - beta2) * gx * gx;
    state.ay = beta2 * state.ay + (1 - beta2) * gy * gy;
    const mxHat = state.mx / (1 - Math.pow(b1, state.step));
    const myHat = state.my / (1 - Math.pow(b1, state.step));
    const axHat = state.ax / (1 - Math.pow(beta2, state.step));
    const ayHat = state.ay / (1 - Math.pow(beta2, state.step));
    // Slight step-size multiplier makes Adam track visually at comparable lr scale
    nx = state.x - lr * (mxHat / (Math.sqrt(axHat) + eps));
    ny = state.y - lr * (myHat / (Math.sqrt(ayHat) + eps));
  }

  const bound = 9.0;
  if (!Number.isFinite(nx) || !Number.isFinite(ny) || Math.abs(nx) > bound || Math.abs(ny) > bound) {
    state.diverged = true;
    state.x = Math.max(-bound, Math.min(bound, Number.isFinite(nx) ? nx : state.x));
    state.y = Math.max(-bound, Math.min(bound, Number.isFinite(ny) ? ny : state.y));
    state.loss = lossLandscape(surface, state.x, state.y).loss;
    state.history.push({ x: state.x, y: state.y, loss: state.loss, step: state.step });
    return state;
  }

  state.x = nx;
  state.y = ny;
  state.loss = lossLandscape(surface, nx, ny).loss;
  state.history.push({ x: nx, y: ny, loss: state.loss, step: state.step });
  if (state.history.length > 360) state.history.shift();
  return state;
}
