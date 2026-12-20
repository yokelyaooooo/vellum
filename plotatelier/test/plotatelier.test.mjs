import test from 'node:test';
import assert from 'node:assert/strict';

import {
  escapeXml,
  parseCSV,
  mean,
  sd,
  sem,
  ci95,
  tCritical95,
  summaryStats,
  welchTTest,
  significanceStars,
  pearsonR,
  olsRegression,
  computeROC,
  correlationMatrix,
  niceTicks,
  monotoneSplinePath
} from '../js/stats.js';

import { renderFigureSVG, getPanelBoxes } from '../js/charts.js';
import { DEMO_PROJECTS, DEFAULT_CSV_BY_TYPE } from '../js/datasets.js';
import { buildLatexSnippet, getPrintDimensionsPx } from '../js/export.js';

test('escapeXml escapes all dangerous XML/HTML characters', () => {
  const raw = `<script attr="x">'&' > 0</script>`;
  assert.equal(
    escapeXml(raw),
    '&lt;script attr=&quot;x&quot;&gt;&#39;&amp;&#39; &gt; 0&lt;/script&gt;'
  );
});

test('parseCSV parses quoted commas, CRLF, and skips blank lines', () => {
  const csv = '\uFEFFgroup,label,val\r\n"A,1",foo,10\r\n\r\nB,"bar ""baz""",20\n';
  const parsed = parseCSV(csv);
  assert.deepEqual(parsed.headers, ['group', 'label', 'val']);
  assert.equal(parsed.rows.length, 2);
  assert.deepEqual(parsed.rows[0], ['A,1', 'foo', '10']);
  assert.deepEqual(parsed.rows[1], ['B', 'bar "baz"', '20']);
  assert.equal(parsed.objects[1].val, '20');
});

test('parseCSV handles empty input safely', () => {
  assert.deepEqual(parseCSV('   \n\r\n  '), { headers: [], rows: [], objects: [] });
});

test('mean, sample SD, SEM, and Student-t 95% CI match textbook values', () => {
  const data = [2, 4, 4, 4, 5, 5, 7, 9];
  assert.equal(mean(data), 5);
  // Sample variance = 32 / 7 ≈ 4.5714286, SD ≈ 2.1380899
  assert.ok(Math.abs(sd(data) - Math.sqrt(32 / 7)) < 1e-10);
  assert.ok(Math.abs(sem(data) - Math.sqrt(32 / 7) / Math.sqrt(8)) < 1e-10);
  assert.ok(Math.abs(tCritical95(7) - 2.3646) < 1e-4);
  assert.ok(Math.abs(ci95(data) - 2.3646 * sem(data)) < 1e-4);
});

test('summaryStats computes accurate quartiles, 1.5xIQR whiskers, and outliers', () => {
  const values = [10, 11, 12, 12, 13, 14, 15, 30];
  const st = summaryStats(values);
  assert.equal(st.n, 8);
  assert.equal(st.median, 12.5);
  assert.ok(st.q1 > 11 && st.q1 < 12);
  assert.ok(st.q3 > 14 && st.q3 < 15);
  assert.ok(Math.abs(st.iqr - (st.q3 - st.q1)) < 1e-12);
  assert.deepEqual(st.outliers, [30]);
  assert.equal(st.whiskerLow, 10);
  assert.equal(st.whiskerHigh, 15);
});

test('welchTTest detects strong significance and ns correctly', () => {
  const a = [0.65, 0.67, 0.66, 0.68, 0.69, 0.67];
  const b = [0.90, 0.91, 0.89, 0.92, 0.93, 0.91];
  const sig = welchTTest(a, b);
  assert.ok(sig.p < 0.001);
  assert.equal(sig.stars, '***');

  const ns = welchTTest([1.0, 1.2, 0.9, 1.1], [1.05, 1.15, 0.95, 1.1]);
  assert.ok(ns.p > 0.05);
  assert.equal(ns.stars, 'ns');
  assert.equal(significanceStars(0.004), '**');
  assert.equal(significanceStars(0.03), '*');
});

test('pearsonR and correlationMatrix compute exact correlations', () => {
  const x = [1, 2, 3, 4, 5];
  const y = [2, 4, 6, 8, 10];
  const z = [5, 4, 3, 2, 1];
  assert.ok(Math.abs(pearsonR(x, y).r - 1) < 1e-12);
  assert.ok(Math.abs(pearsonR(x, z).r + 1) < 1e-12);

  const cm = correlationMatrix(['x', 'y', 'z'], [x, y, z]);
  assert.equal(cm.matrix[0][0], 1);
  assert.ok(Math.abs(cm.matrix[0][1] - 1) < 1e-12);
  assert.ok(Math.abs(cm.matrix[0][2] + 1) < 1e-12);
  assert.equal(cm.matrix[1][2], cm.matrix[2][1]);
});

test('olsRegression yields exact slope, intercept, R2, and ordered 95% CI band', () => {
  const x = [1, 2, 3, 4, 5, 6];
  const y = x.map((v) => 2.5 * v + 1.2);
  const perfect = olsRegression(x, y);
  assert.ok(Math.abs(perfect.slope - 2.5) < 1e-10);
  assert.ok(Math.abs(perfect.intercept - 1.2) < 1e-10);
  assert.ok(Math.abs(perfect.r2 - 1) < 1e-10);

  const noisyY = [3.9, 6.0, 9.1, 10.6, 14.3, 15.8];
  const reg = olsRegression(x, noisyY);
  assert.ok(reg.r2 > 0.95 && reg.r2 < 1);
  assert.ok(reg.p < 0.01);
  const pMid = reg.predict(3.5);
  const pEdge = reg.predict(1.0);
  assert.ok(pMid.ciLow < pMid.yHat && pMid.yHat < pMid.ciHigh);
  assert.ok(pEdge.ciHalf > pMid.ciHalf, 'CI band should widen away from xMean');
});

test('computeROC produces exact trapezoidal AUC with tie handling', () => {
  assert.equal(computeROC([0.9, 0.8, 0.2, 0.1], [1, 1, 0, 0]).auc, 1);
  assert.equal(computeROC([0.1, 0.2, 0.8, 0.9], [1, 1, 0, 0]).auc, 0);
  assert.equal(computeROC([0.5, 0.5, 0.5, 0.5], [1, 0, 1, 0]).auc, 0.5);
  // One swap among 2 pos, 2 neg -> AUC = 0.75
  assert.ok(Math.abs(computeROC([0.9, 0.5, 0.7, 0.2], [1, 1, 0, 0]).auc - 0.75) < 1e-12);
});

test('niceTicks and monotoneSplinePath return clean finite outputs', () => {
  const tk = niceTicks(0.12, 0.94, 5);
  assert.ok(tk.ticks.length >= 4 && tk.min <= 0.12 && tk.max >= 0.94);
  const d = monotoneSplinePath([{ x: 0, y: 10 }, { x: 10, y: 40 }, { x: 20, y: 35 }]);
  assert.ok(d.startsWith('M 0.00 10.00 C '));
  assert.ok(!d.includes('NaN'));
});

test('renderFigureSVG renders all 6 chart types cleanly without NaN', () => {
  const types = ['bar', 'box', 'scatter', 'heatmap', 'roc', 'line'];
  const state = {
    title: 'All charts check',
    journal: 'nature',
    palette: 'okabe',
    artboard: 'double',
    layout: '2x2',
    cvd: 'none',
    panels: types.map((type, i) => ({
      id: `p-${i}`,
      type,
      title: `Chart ${type}`,
      xLabel: 'X',
      yLabel: 'Y',
      csv: DEFAULT_CSV_BY_TYPE[type]
    })),
    style: {
      fontMode: 'auto',
      fontScale: 1,
      tickDirection: 'out',
      legendPosition: 'top',
      gridlines: false,
      boxFrame: false,
      errorMode: 'sd',
      showDots: true,
      showSignificance: true,
      showConfidenceBand: true,
      showHeatmapLabels: true
    }
  };

  const { svg, statsSummary } = renderFigureSVG(state);
  assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(svg.endsWith('</svg>'));
  assert.ok(!/\bNaN\b/.test(svg), 'SVG must never contain NaN coordinates');
  assert.ok(!/\bundefined\b/.test(svg), 'SVG must never contain undefined');
  assert.equal(statsSummary.length, 6);
  // Check significance brackets appear in grouped bar
  assert.ok(svg.includes('***') || svg.includes('**') || svg.includes('*'));
});

test('renderFigureSVG supports all journals, layouts, and optional CVD filter', () => {
  const base = DEMO_PROJECTS.benchmark;
  for (const journal of ['nature', 'science', 'cell', 'neurips']) {
    for (const layout of ['2x2', '1x3', '2x1', '1+2']) {
      const state = { ...base, journal, layout, cvd: 'deuteranopia', style: {} };
      const boxes = getPanelBoxes(state);
      assert.equal(boxes.length, 4);
      const clean = renderFigureSVG(state, { applyCvd: false });
      assert.ok(!clean.svg.includes('feColorMatrix'));
      const sim = renderFigureSVG(state, { applyCvd: true });
      assert.ok(sim.svg.includes('<feColorMatrix'));
      assert.ok(sim.svg.includes('filter="url(#pa-cvd-filter)"'));
    }
  }
});

test('renderFigureSVG escapes malicious XSS payloads in titles, labels, and CSV cells', () => {
  const state = {
    title: '<img src=x onerror=alert(1)>',
    journal: 'nature',
    palette: 'npg',
    artboard: 'double',
    layout: '2x2',
    cvd: 'none',
    panels: [
      {
        id: 'x1" onclick="alert(1)',
        type: 'bar',
        title: '<script>alert("t")</script>',
        xLabel: '<svg/onload=alert(2)>',
        yLabel: '"quoted" & <tag>',
        csv: 'group,series,value\n<script>bad</script>,A,1\n<script>bad</script>,A,2\n<script>bad</script>,B,3\n<script>bad</script>,B,4'
      }
    ],
    style: {}
  };

  const { svg } = renderFigureSVG(state);
  assert.ok(!svg.includes('<script>'));
  assert.ok(!svg.includes('onerror=alert'));
  assert.ok(!svg.includes('onload=alert'));
  assert.ok(!svg.includes('" onclick="'));
  assert.ok(svg.includes('&lt;script&gt;'));
});

test('export helpers compute true 300-DPI dimensions and valid LaTeX snippet', () => {
  const dimsDouble = getPrintDimensionsPx('double', 860, 560, 300);
  assert.equal(dimsDouble.widthMm, 183);
  assert.equal(dimsDouble.widthPx, Math.round((183 / 25.4) * 300)); // 2161 px

  const dimsSingle = getPrintDimensionsPx('single', 480, 360, 300);
  assert.equal(dimsSingle.widthMm, 89);
  assert.equal(dimsSingle.widthPx, Math.round((89 / 25.4) * 300));

  const tex = buildLatexSnippet(DEMO_PROJECTS.benchmark);
  assert.ok(tex.includes('\\begin{figure*}[t]'));
  assert.ok(tex.includes('width=183mm'));
  assert.ok(tex.includes('\\includegraphics'));
  assert.ok(tex.includes('\\end{figure*}'));
});
