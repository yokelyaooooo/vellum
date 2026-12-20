import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TAU,
  computeDFT,
  reconstructAtPhase,
  createPresetCurve,
  resampleClosedCurve,
  softmax,
  scaledDotProductAttention,
  runPathfinder,
  generateMaze,
  lossLandscape,
  createOptimizerState,
  stepOptimizer,
} from '../js/math-core.js';

test('DFT round-trip accurately reconstructs original curve samples', () => {
  const curve = createPresetCurve('heart', 64);
  const coeffs = computeDFT(curve);

  assert.equal(coeffs.length, 64);
  // Sorted by descending amplitude
  for (let i = 1; i < coeffs.length; i++) {
    assert.ok(coeffs[i - 1].amp >= coeffs[i].amp - 1e-12);
  }

  let maxErr = 0;
  for (let n = 0; n < curve.length; n++) {
    const t = (TAU * n) / curve.length;
    const { x, y } = reconstructAtPhase(coeffs, t, coeffs.length);
    const err = Math.hypot(x - curve[n].x, y - curve[n].y);
    if (err > maxErr) maxErr = err;
  }
  assert.ok(maxErr < 1e-9, `Expected DFT round-trip maxErr < 1e-9, got ${maxErr}`);
});

test('DFT truncation reduces error monotonically as harmonics increase', () => {
  const star = resampleClosedCurve(createPresetCurve('star', 80), 80);
  const coeffs = computeDFT(star);

  const mse = (harmonics) => {
    let sum = 0;
    for (let n = 0; n < star.length; n++) {
      const t = (TAU * n) / star.length;
      const { x, y } = reconstructAtPhase(coeffs, t, harmonics);
      sum += (x - star[n].x) ** 2 + (y - star[n].y) ** 2;
    }
    return sum / star.length;
  };

  assert.ok(mse(10) < mse(3), '10 harmonics should be closer than 3');
  assert.ok(mse(40) < mse(10), '40 harmonics should be closer than 10');
  assert.ok(mse(80) < 1e-18, 'Full harmonics should recover exact samples');
});

test('softmax sums to 1 and sharpens as temperature decreases', () => {
  const logits = [2.4, 0.8, -0.5, 1.1];
  const cold = softmax(logits, 0.25);
  const unit = softmax(logits, 1.0);
  const hot = softmax(logits, 3.0);

  for (const dist of [cold, unit, hot]) {
    const sum = dist.reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(sum - 1) < 1e-12, `Softmax sum should be 1, got ${sum}`);
    assert.ok(dist.every((p) => p >= 0 && p <= 1));
  }

  assert.ok(cold[0] > unit[0], 'Lower temperature should sharpen peak probability');
  assert.ok(unit[0] > hot[0], 'Higher temperature should flatten peak probability');

  // Numerical stability check for large logits and tiny temperature
  const extreme = softmax([1000, 1002, 999], 0.05);
  assert.ok(extreme.every(Number.isFinite));
  assert.ok(Math.abs(extreme.reduce((a, b) => a + b, 0) - 1) < 1e-12);
});

test('scaledDotProductAttention produces valid normalized weights and weighted outputs', () => {
  const Q = [
    [1, 0, 1, 0],
    [0, 1, 0, 1],
    [1, 1, 0, 0],
  ];
  const K = [
    [1, 0, 1, 0],
    [0, 1, 0, 1],
    [0.5, 0.5, 0, 0],
  ];
  const V = [
    [10, 0],
    [0, 20],
    [5, 5],
  ];
  const res = scaledDotProductAttention(Q, K, V, 1.0);

  assert.equal(res.headDim, 4);
  assert.equal(res.weights.length, 3);
  for (let i = 0; i < 3; i++) {
    const s = res.weights[i].reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(s - 1) < 1e-12);
  }
  // Token 0 aligns identically with key 0 -> highest attention weight on index 0
  assert.ok(res.weights[0][0] > res.weights[0][1]);
  assert.ok(res.weights[0][0] > res.weights[0][2]);
  // Output row 0 should be close to weighted combination of V
  const expected0 = res.weights[0][0] * 10 + res.weights[0][2] * 5;
  assert.ok(Math.abs(res.output[0][0] - expected0) < 1e-12);
});

test('A* and Dijkstra return optimal shortest paths on obstacle grids', () => {
  const grid = [
    [0, 0, 0, 0, 0, 0, 0],
    [0, 1, 1, 1, 1, 0, 0],
    [0, 0, 0, 0, 1, 0, 0],
    [0, 1, 1, 0, 1, 0, 0],
    [0, 0, 0, 0, 0, 0, 0],
  ];
  const start = { r: 0, c: 0 };
  const goal = { r: 2, c: 6 };

  const astarMan = runPathfinder(grid, start, goal, 'astar', 'manhattan');
  const astarEuc = runPathfinder(grid, start, goal, 'astar', 'euclidean');
  const dijkstra = runPathfinder(grid, start, goal, 'dijkstra');
  const bfs = runPathfinder(grid, start, goal, 'bfs');
  const greedy = runPathfinder(grid, start, goal, 'greedy', 'manhattan');

  assert.equal(astarMan.found, true);
  assert.equal(astarEuc.found, true);
  assert.equal(dijkstra.found, true);
  assert.equal(bfs.found, true);
  assert.equal(greedy.found, true);

  // All optimal algorithms agree exactly on shortest path length
  assert.equal(astarMan.pathLength, dijkstra.pathLength);
  assert.equal(astarEuc.pathLength, dijkstra.pathLength);
  assert.equal(bfs.pathLength, dijkstra.pathLength);
  assert.equal(astarMan.pathLength, 8);
  assert.ok(greedy.pathLength >= dijkstra.pathLength);

  // Validate connectivity & obstacle avoidance
  for (const res of [astarMan, dijkstra, bfs]) {
    assert.deepEqual(res.path[0], start);
    assert.deepEqual(res.path[res.path.length - 1], goal);
    for (let i = 0; i < res.path.length; i++) {
      const { r, c } = res.path[i];
      assert.equal(grid[r][c], 0, 'Path must not enter wall cell');
      if (i > 0) {
        const prev = res.path[i - 1];
        assert.equal(Math.abs(r - prev.r) + Math.abs(c - prev.c), 1, 'Steps must be 4-connected');
      }
    }
  }
});

test('Recursive division maze stays solvable with optimal A* <= Greedy', () => {
  const cols = 21;
  const rows = 13;
  const grid = generateMaze(cols, rows, 1337, 0.22);
  const start = { r: 0, c: 0 };
  const goal = { r: rows - 1, c: cols - 1 };
  grid[start.r][start.c] = 0;
  grid[goal.r][goal.c] = 0;

  const astar = runPathfinder(grid, start, goal, 'astar', 'manhattan');
  const dijkstra = runPathfinder(grid, start, goal, 'dijkstra');
  assert.equal(astar.found, true);
  assert.equal(astar.pathLength, dijkstra.pathLength);
  assert.ok(astar.visitedCount <= dijkstra.visitedCount);
});

test('Analytical gradients match finite differences across all landscapes', () => {
  const eps = 1e-6;
  for (const name of ['bowl', 'saddle', 'rosenbrock', 'waves']) {
    const x = 0.65;
    const y = -0.45;
    const { gx, gy } = lossLandscape(name, x, y);
    const numGx = (lossLandscape(name, x + eps, y).loss - lossLandscape(name, x - eps, y).loss) / (2 * eps);
    const numGy = (lossLandscape(name, x, y + eps).loss - lossLandscape(name, x, y - eps).loss) / (2 * eps);
    assert.ok(Math.abs(gx - numGx) < 1e-5, `${name} gx mismatch: ${gx} vs ${numGx}`);
    assert.ok(Math.abs(gy - numGy) < 1e-5, `${name} gy mismatch: ${gy} vs ${numGy}`);
  }
});

test('SGD, Momentum, and Adam converge near global minimum on convex bowl', () => {
  const sgd = createOptimizerState('sgd', -2.4, 1.9, 'bowl');
  const mom = createOptimizerState('momentum', -2.4, 1.9, 'bowl');
  const adam = createOptimizerState('adam', -2.4, 1.9, 'bowl');

  for (let i = 0; i < 160; i++) {
    stepOptimizer(sgd, 'bowl', 0.16, 0.85);
    stepOptimizer(mom, 'bowl', 0.16, 0.85);
    stepOptimizer(adam, 'bowl', 0.16, 0.9);
  }

  assert.equal(sgd.diverged, false);
  assert.equal(mom.diverged, false);
  assert.equal(adam.diverged, false);
  assert.ok(sgd.loss < 1e-3, `SGD should converge on bowl, got loss=${sgd.loss}`);
  assert.ok(mom.loss < 1e-4, `Momentum should converge on bowl, got loss=${mom.loss}`);
  assert.ok(adam.loss < 1e-3, `Adam should converge on bowl, got loss=${adam.loss}`);
});

test('Large learning rate causes visible SGD overshoot / divergence on convex bowl', () => {
  const sgd = createOptimizerState('sgd', -1.5, 1.5, 'bowl');
  for (let i = 0; i < 30; i++) {
    stepOptimizer(sgd, 'bowl', 0.8, 0.0);
  }
  assert.equal(sgd.diverged, true);
});
