/**
 * plotatelier — Pure statistical engine & RFC-4180 CSV parser.
 * Zero DOM dependencies so it runs identically in browsers and Node test runners.
 */

const XML_ENTITIES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
};

/**
 * Safely escape arbitrary text for SVG/XML text nodes and attributes.
 */
export function escapeXml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => XML_ENTITIES[ch]);
}

/**
 * Deterministic PRNG (Mulberry32) for reproducible jitter overlays.
 */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Parse a deterministic jitter offset in [-spread/2, spread/2].
 */
export function seededJitter(seed, index, spread) {
  const rng = mulberry32((seed * 2654435761 + index * 1013904223) >>> 0);
  // Blend two draws for a subtle center-weighted strip overlay
  return ((rng() + rng()) / 2 - 0.5) * spread;
}

/**
 * RFC-4180-compatible CSV parser with CRLF/LF handling and blank-line skipping.
 */
export function parseCSV(text) {
  const src = String(text ?? '').replace(/^\uFEFF/, '');
  const records = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"' && field.length === 0) {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r') {
      if (src[i + 1] === '\n') i += 1;
      row.push(field.trim());
      if (row.some((c) => c !== '')) records.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field.trim());
      if (row.some((c) => c !== '')) records.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((c) => c !== '')) records.push(row);

  if (records.length === 0) {
    return { headers: [], rows: [], objects: [] };
  }

  const headers = records[0];
  const rows = records.slice(1);
  const objects = rows.map((r) => {
    const obj = {};
    for (let i = 0; i < headers.length; i += 1) {
      obj[headers[i]] = r[i] ?? '';
    }
    return obj;
  });

  return { headers, rows, objects };
}

/**
 * Filter numeric values from an array.
 */
export function toNumbers(values) {
  const out = [];
  for (const v of values) {
    const n = typeof v === 'number' ? v : Number(String(v).trim());
    if (Number.isFinite(n)) out.push(n);
  }
  return out;
}

export function mean(values) {
  if (!values.length) return NaN;
  let sum = 0;
  for (let i = 0; i < values.length; i += 1) sum += values[i];
  return sum / values.length;
}

export function variance(values, sample = true) {
  const n = values.length;
  if (n < (sample ? 2 : 1)) return n === 1 ? 0 : NaN;
  const m = mean(values);
  let sq = 0;
  for (let i = 0; i < n; i += 1) {
    const d = values[i] - m;
    sq += d * d;
  }
  return sq / (sample ? n - 1 : n);
}

export function sd(values) {
  const v = variance(values, true);
  return Number.isFinite(v) ? Math.sqrt(Math.max(0, v)) : NaN;
}

export function sem(values) {
  if (!values.length) return NaN;
  const s = sd(values);
  return Number.isFinite(s) ? s / Math.sqrt(values.length) : NaN;
}

/**
 * Two-tailed Student's t critical value at alpha = 0.05 (95% CI).
 */
const T_CRIT_95 = [
  0,
  12.7062, 4.3027, 3.1824, 2.7764, 2.5706, 2.4469, 2.3646, 2.3060, 2.2622, 2.2281,
  2.2010, 2.1788, 2.1604, 2.1448, 2.1314, 2.1199, 2.1098, 2.1009, 2.0930, 2.0860,
  2.0796, 2.0739, 2.0687, 2.0639, 2.0595, 2.0555, 2.0518, 2.0484, 2.0452, 2.0423
];

export function tCritical95(df) {
  if (!Number.isFinite(df) || df <= 0) return 1.959964;
  if (df <= 30) {
    const lo = Math.floor(df);
    const hi = Math.min(30, Math.ceil(df));
    if (lo === hi) return T_CRIT_95[Math.max(1, lo)];
    const frac = df - lo;
    return T_CRIT_95[lo] * (1 - frac) + T_CRIT_95[hi] * frac;
  }
  // Asymptotic expansion of t_{0.975, df}
  const z = 1.959963984540054;
  return z + (z ** 3 + z) / (4 * df) + (5 * z ** 5 + 16 * z ** 3 + 3 * z) / (96 * df * df);
}

export function ci95(values) {
  const n = values.length;
  if (n < 2) return 0;
  return tCritical95(n - 1) * sem(values);
}

export function errorValue(values, mode = 'sd') {
  if (values.length < 2) return 0;
  if (mode === 'sem') return sem(values);
  if (mode === 'ci95') return ci95(values);
  return sd(values);
}

/**
 * Linear-interpolation quantile (R/NumPy type 7).
 */
export function quantile(sorted, p) {
  const n = sorted.length;
  if (!n) return NaN;
  if (n === 1) return sorted[0];
  const h = (n - 1) * Math.max(0, Math.min(1, p));
  const lo = Math.floor(h);
  const hi = Math.ceil(h);
  const frac = h - lo;
  return sorted[lo] * (1 - frac) + sorted[hi] * frac;
}

/**
 * Full five-number + Tukey 1.5*IQR box-plot summary.
 */
export function summaryStats(values) {
  const nums = toNumbers(values);
  const n = nums.length;
  if (!n) {
    return {
      n: 0, mean: NaN, sd: NaN, sem: NaN, ci95: NaN,
      min: NaN, max: NaN, median: NaN, q1: NaN, q3: NaN, iqr: NaN,
      whiskerLow: NaN, whiskerHigh: NaN, outliers: []
    };
  }
  const sorted = [...nums].sort((a, b) => a - b);
  const q1 = quantile(sorted, 0.25);
  const median = quantile(sorted, 0.5);
  const q3 = quantile(sorted, 0.75);
  const iqr = q3 - q1;
  const lowFence = q1 - 1.5 * iqr;
  const highFence = q3 + 1.5 * iqr;
  const inliers = sorted.filter((v) => v >= lowFence && v <= highFence);
  const outliers = sorted.filter((v) => v < lowFence || v > highFence);

  return {
    n,
    mean: mean(nums),
    sd: sd(nums),
    sem: sem(nums),
    ci95: ci95(nums),
    min: sorted[0],
    max: sorted[n - 1],
    median,
    q1,
    q3,
    iqr,
    whiskerLow: inliers.length ? inliers[0] : sorted[0],
    whiskerHigh: inliers.length ? inliers[inliers.length - 1] : sorted[n - 1],
    outliers
  };
}

/**
 * Lanczos approximation of ln(Gamma(x)).
 */
function logGamma(x) {
  const c = [
    76.18009172947146, -86.50532032941677, 24.01409824083091,
    -1.231739572450155, 0.001208650973866179, -0.000005395239384953
  ];
  let y = x;
  let tmp = x + 5.5;
  tmp -= (x + 0.5) * Math.log(tmp);
  let ser = 1.000000000190015;
  for (let j = 0; j < 6; j += 1) {
    y += 1;
    ser += c[j] / y;
  }
  return -tmp + Math.log(2.5066282746310005 * ser / x);
}

/**
 * Continued fraction for regularized incomplete beta function I_x(a, b).
 */
function betacf(a, b, x) {
  const MAX_IT = 150;
  const EPS = 3e-11;
  const FPMIN = 1e-30;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;

  for (let m = 1; m <= MAX_IT; m += 1) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    h *= d * c;

    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return h;
}

function betaRegularized(x, a, b) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x)
  );
  if (x < (a + 1) / (a + b + 2)) {
    return (bt * betacf(a, b, x)) / a;
  }
  return 1 - (bt * betacf(b, a, 1 - x)) / b;
}

/**
 * Exact two-tailed Student's t p-value from t statistic and degrees of freedom.
 */
export function studentTTwoTailedP(tStat, df) {
  if (!Number.isFinite(tStat) || !Number.isFinite(df) || df <= 0) return NaN;
  const x = df / (df + tStat * tStat);
  return Math.max(0, Math.min(1, betaRegularized(x, df / 2, 0.5)));
}

/**
 * Format significance stars matching Nature/Science conventions.
 */
export function significanceStars(p) {
  if (!Number.isFinite(p)) return 'ns';
  if (p < 0.001) return '***';
  if (p < 0.01) return '**';
  if (p < 0.05) return '*';
  return 'ns';
}

export function formatPValue(p) {
  if (!Number.isFinite(p)) return 'p = n/a';
  if (p < 0.001) return 'p < 0.001';
  if (p < 0.01) return `p = ${p.toFixed(3)}`;
  return `p = ${p.toFixed(2)}`;
}

/**
 * Welch's unequal-variance two-sample t-test.
 */
export function welchTTest(a, b) {
  const x = toNumbers(a);
  const y = toNumbers(b);
  if (x.length < 2 || y.length < 2) {
    return { t: NaN, df: NaN, p: NaN, stars: 'ns' };
  }
  const mx = mean(x);
  const my = mean(y);
  const vx = variance(x, true) / x.length;
  const vy = variance(y, true) / y.length;
  const denom = Math.sqrt(vx + vy);
  if (denom === 0) {
    const p = mx === my ? 1 : 0;
    return { t: mx === my ? 0 : Infinity, df: x.length + y.length - 2, p, stars: significanceStars(p) };
  }
  const t = (mx - my) / denom;
  const df =
    ((vx + vy) ** 2) /
    ((vx * vx) / (x.length - 1) + (vy * vy) / (y.length - 1));
  const p = studentTTwoTailedP(t, df);
  return { t, df, p, stars: significanceStars(p) };
}

/**
 * Pearson correlation coefficient r and two-tailed p-value.
 */
export function pearsonR(xArr, yArr) {
  const n = Math.min(xArr.length, yArr.length);
  if (n < 2) return { r: NaN, p: NaN, n };
  const xs = xArr.slice(0, n);
  const ys = yArr.slice(0, n);
  const mx = mean(xs);
  const my = mean(ys);
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = xs[i] - mx;
    const dy = ys[i] - my;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
  }
  if (sxx === 0 || syy === 0) return { r: 0, p: 1, n };
  const r = Math.max(-1, Math.min(1, sxy / Math.sqrt(sxx * syy)));
  if (n < 3) return { r, p: NaN, n };
  if (Math.abs(r) >= 1 - 1e-15) return { r, p: 0, n };
  const t = r * Math.sqrt((n - 2) / (1 - r * r));
  const p = studentTTwoTailedP(t, n - 2);
  return { r, p, n };
}

/**
 * Ordinary Least Squares linear regression with exact 95% mean confidence band.
 */
export function olsRegression(xArr, yArr) {
  const n = Math.min(xArr.length, yArr.length);
  if (n < 2) {
    return {
      n, slope: NaN, intercept: NaN, r: NaN, r2: NaN, p: NaN,
      predict: () => ({ yHat: NaN, ciHalf: NaN, ciLow: NaN, ciHigh: NaN })
    };
  }
  const xs = xArr.slice(0, n);
  const ys = yArr.slice(0, n);
  const xMean = mean(xs);
  const yMean = mean(ys);
  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = xs[i] - xMean;
    const dy = ys[i] - yMean;
    sxx += dx * dx;
    sxy += dx * dy;
    syy += dy * dy;
  }
  const slope = sxx === 0 ? 0 : sxy / sxx;
  const intercept = yMean - slope * xMean;

  let sse = 0;
  for (let i = 0; i < n; i += 1) {
    const resid = ys[i] - (intercept + slope * xs[i]);
    sse += resid * resid;
  }
  const r2 = syy === 0 ? 1 : Math.max(0, Math.min(1, 1 - sse / syy));
  const { r, p } = pearsonR(xs, ys);
  const df = n - 2;
  const sResid = df > 0 ? Math.sqrt(sse / df) : 0;
  const tCrit = tCritical95(df);

  return {
    n,
    slope,
    intercept,
    r,
    r2,
    p,
    sResid,
    xMean,
    sxx,
    predict(x0) {
      const yHat = intercept + slope * x0;
      const seMean = sxx > 0 && df > 0
        ? sResid * Math.sqrt(1 / n + ((x0 - xMean) ** 2) / sxx)
        : 0;
      const ciHalf = tCrit * seMean;
      return { yHat, ciHalf, ciLow: yHat - ciHalf, ciHigh: yHat + ciHalf };
    }
  };
}

/**
 * Exact empirical ROC curve with proper tie handling and trapezoidal AUC.
 */
export function computeROC(scores, labels) {
  const pairs = [];
  const n = Math.min(scores.length, labels.length);
  for (let i = 0; i < n; i += 1) {
    const s = Number(scores[i]);
    const y = Number(labels[i]) > 0 ? 1 : 0;
    if (Number.isFinite(s)) pairs.push({ score: s, label: y });
  }
  const positives = pairs.reduce((acc, p) => acc + p.label, 0);
  const negatives = pairs.length - positives;
  if (positives === 0 || negatives === 0) {
    return {
      points: [{ fpr: 0, tpr: 0, threshold: Infinity }, { fpr: 1, tpr: 1, threshold: -Infinity }],
      auc: 0.5,
      positives,
      negatives
    };
  }

  pairs.sort((a, b) => b.score - a.score);
  const points = [{ fpr: 0, tpr: 0, threshold: Infinity }];
  let tp = 0;
  let fp = 0;
  let i = 0;
  while (i < pairs.length) {
    const thresh = pairs[i].score;
    while (i < pairs.length && pairs[i].score === thresh) {
      if (pairs[i].label === 1) tp += 1;
      else fp += 1;
      i += 1;
    }
    points.push({ fpr: fp / negatives, tpr: tp / positives, threshold: thresh });
  }

  let auc = 0;
  for (let k = 1; k < points.length; k += 1) {
    const p0 = points[k - 1];
    const p1 = points[k];
    auc += (p1.fpr - p0.fpr) * (p0.tpr + p1.tpr) * 0.5;
  }

  return { points, auc, positives, negatives };
}

/**
 * Pairwise Pearson correlation matrix from numeric columns.
 */
export function correlationMatrix(labels, columns) {
  const m = labels.length;
  const matrix = Array.from({ length: m }, () => Array(m).fill(1));
  for (let i = 0; i < m; i += 1) {
    for (let j = i; j < m; j += 1) {
      if (i === j) {
        matrix[i][j] = 1;
      } else {
        const pairedX = [];
        const pairedY = [];
        const len = Math.min(columns[i].length, columns[j].length);
        for (let k = 0; k < len; k += 1) {
          const a = columns[i][k];
          const b = columns[j][k];
          if (Number.isFinite(a) && Number.isFinite(b)) {
            pairedX.push(a);
            pairedY.push(b);
          }
        }
        const { r } = pearsonR(pairedX, pairedY);
        const val = Number.isFinite(r) ? r : 0;
        matrix[i][j] = val;
        matrix[j][i] = val;
      }
    }
  }
  return { labels, matrix };
}

/**
 * Clean human-readable axis ticks (Heckbert-inspired nice numbers).
 */
export function niceTicks(rawMin, rawMax, targetCount = 5) {
  let min = Number.isFinite(rawMin) ? rawMin : 0;
  let max = Number.isFinite(rawMax) ? rawMax : 1;
  if (min === max) {
    const pad = min === 0 ? 1 : Math.abs(min) * 0.25;
    min -= pad;
    max += pad;
  }
  if (min > max) [min, max] = [max, min];

  const count = Math.max(2, targetCount);
  const range = niceNum(max - min, false);
  const step = niceNum(range / (count - 1), true);
  const niceMin = Math.floor(min / step) * step;
  const niceMax = Math.ceil(max / step) * step;

  const ticks = [];
  const precision = Math.max(0, -Math.floor(Math.log10(step)) + 1);
  for (let v = niceMin; v <= niceMax + step * 0.5; v += step) {
    const rounded = Number(v.toFixed(Math.min(8, precision)));
    ticks.push(Object.is(rounded, -0) ? 0 : rounded);
  }
  return { min: ticks[0], max: ticks[ticks.length - 1], step, ticks };
}

function niceNum(range, round) {
  if (range <= 0) return 1;
  const exponent = Math.floor(Math.log10(range));
  const fraction = range / 10 ** exponent;
  let niceFraction;
  if (round) {
    if (fraction < 1.5) niceFraction = 1;
    else if (fraction < 3) niceFraction = 2;
    else if (fraction < 7) niceFraction = 5;
    else niceFraction = 10;
  } else {
    if (fraction <= 1) niceFraction = 1;
    else if (fraction <= 2) niceFraction = 2;
    else if (fraction <= 5) niceFraction = 5;
    else niceFraction = 10;
  }
  return niceFraction * 10 ** exponent;
}

/**
 * Format tick labels compactly with consistent decimals per axis step.
 */
export function formatTick(value, step = 1) {
  if (!Number.isFinite(value)) return '';
  if (Math.abs(value) < 1e-10) return '0';
  const absStep = Math.abs(step);
  if (absStep >= 1) return Math.round(value).toString();
  const decimals = Math.min(3, Math.max(1, Math.ceil(-Math.log10(absStep))));
  return value.toFixed(decimals);
}

/**
 * Fritsch-Carlson monotone cubic Hermite spline SVG path (never overshoots!).
 */
export function monotoneSplinePath(points) {
  const n = points.length;
  if (n === 0) return '';
  if (n === 1) return `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  if (n === 2) {
    return `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)} L ${points[1].x.toFixed(2)} ${points[1].y.toFixed(2)}`;
  }

  const dx = [];
  const dy = [];
  const m = [];
  for (let i = 0; i < n - 1; i += 1) {
    dx.push(points[i + 1].x - points[i].x);
    dy.push(points[i + 1].y - points[i].y);
    m.push(dx[i] !== 0 ? dy[i] / dx[i] : 0);
  }

  const t = new Array(n).fill(0);
  t[0] = m[0];
  t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i += 1) {
    if (m[i - 1] * m[i] <= 0) t[i] = 0;
    else t[i] = (m[i - 1] + m[i]) / 2;
  }

  for (let i = 0; i < n - 1; i += 1) {
    if (m[i] === 0) {
      t[i] = 0;
      t[i + 1] = 0;
    } else {
      const a = t[i] / m[i];
      const b = t[i + 1] / m[i];
      const s = a * a + b * b;
      if (s > 9) {
        const tau = 3 / Math.sqrt(s);
        t[i] = tau * a * m[i];
        t[i + 1] = tau * b * m[i];
      }
    }
  }

  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < n - 1; i += 1) {
    const h = dx[i];
    const cp1x = points[i].x + h / 3;
    const cp1y = points[i].y + (t[i] * h) / 3;
    const cp2x = points[i + 1].x - h / 3;
    const cp2y = points[i + 1].y - (t[i + 1] * h) / 3;
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${points[i + 1].x.toFixed(2)} ${points[i + 1].y.toFixed(2)}`;
  }
  return d;
}
