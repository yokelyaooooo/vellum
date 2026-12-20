/**
 * plotatelier — Pure SVG multi-panel publication chart engine.
 * Zero DOM dependencies: returns crisp, standalone, editable vector SVG markup.
 */

import {
  escapeXml,
  parseCSV,
  toNumbers,
  mean,
  errorValue,
  summaryStats,
  welchTTest,
  olsRegression,
  computeROC,
  correlationMatrix,
  niceTicks,
  formatTick,
  formatPValue,
  seededJitter,
  monotoneSplinePath
} from './stats.js';

import {
  JOURNAL_PRESETS,
  PALETTES,
  ARTBOARD_FORMATS,
  CVD_FILTERS,
  computeGridBoxes,
  interpolatePalette,
  isDarkColor
} from './themes.js';

export const CHART_TYPES = [
  { id: 'bar', label: 'Grouped Bar', short: 'Bar' },
  { id: 'box', label: 'Box Plot', short: 'Box' },
  { id: 'scatter', label: 'Scatter + OLS', short: 'Scatter' },
  { id: 'heatmap', label: 'Corr. Heatmap', short: 'Heatmap' },
  { id: 'roc', label: 'ROC Curve', short: 'ROC' },
  { id: 'line', label: 'Line + Band', short: 'Line' }
];

const PANEL_LETTERS = 'abcdefghijklmnopqrstuvwxyz';

/**
 * Resolve effective styling from journal preset + user studio overrides.
 */
export function resolveTheme(state) {
  const preset = JOURNAL_PRESETS[state.journal] || JOURNAL_PRESETS.nature;
  const palette = PALETTES[state.palette] || PALETTES.npg;
  const format = ARTBOARD_FORMATS[state.artboard] || ARTBOARD_FORMATS.double;
  const style = state.style || {};

  const fontScale = preset.fontScale * (Number(style.fontScale) || 1);
  const fontFamily = style.fontMode === 'serif'
    ? '"STIXGeneral", "Times New Roman", Georgia, serif'
    : style.fontMode === 'sans'
      ? '"Helvetica Neue", Helvetica, Arial, sans-serif'
      : preset.fontFamily;

  return {
    preset,
    palette,
    format,
    fontFamily,
    fontScale,
    ink: preset.inkColor,
    muted: preset.mutedColor,
    gridColor: preset.gridColor,
    axisStrokeWidth: preset.axisStrokeWidth,
    tickDirection: style.tickDirection || preset.tickDirection,
    tickLength: preset.tickLength,
    boxFrame: style.boxFrame ?? preset.boxFrame,
    gridlines: style.gridlines ?? preset.gridlines,
    legendPosition: style.legendPosition || 'top',
    errorMode: style.errorMode || 'sd',
    showDots: style.showDots ?? true,
    showSignificance: style.showSignificance ?? true,
    showConfidenceBand: style.showConfidenceBand ?? true,
    showHeatmapLabels: style.showHeatmapLabels ?? true
  };
}

/**
 * Compute SVG panel layout boxes for current state (reused by Figma selection ring).
 */
export function getPanelBoxes(state) {
  const format = ARTBOARD_FORMATS[state.artboard] || ARTBOARD_FORMATS.double;
  const pad = state.artboard === 'single' ? 14 : 20;
  const gap = state.artboard === 'single' ? 14 : 20;
  return computeGridBoxes(state.layout, state.panels.length, format.viewW, format.viewH, pad, gap);
}

/**
 * Render the complete multi-panel vector SVG figure.
 */
export function renderFigureSVG(state, options = {}) {
  const theme = resolveTheme(state);
  const { format } = theme;
  const viewW = format.viewW;
  const viewH = format.viewH;
  const boxes = getPanelBoxes(state);
  const applyCvd = Boolean(options.applyCvd && state.cvd && state.cvd !== 'none');
  const cvd = applyCvd ? CVD_FILTERS[state.cvd] : null;
  const includeBackground = options.includeBackground !== false;
  const statsSummary = [];

  const defsParts = [];
  if (cvd && cvd.matrix) {
    defsParts.push(
      `<filter id="pa-cvd-filter" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${cvd.matrix}"/></filter>`
    );
  }

  const panelMarkup = state.panels.map((panel, idx) => {
    const box = boxes[idx];
    const letter = PANEL_LETTERS[idx] || String(idx + 1);
    const tag = theme.preset.panelTagFormat(letter);
    const rendered = renderPanel(panel, box, tag, idx, theme, defsParts);
    if (rendered.stat) statsSummary.push({ id: panel.id, tag, ...rendered.stat });
    return rendered.svg;
  });

  const defsBlock = defsParts.length ? `<defs>${defsParts.join('')}</defs>` : '';
  const bgRect = includeBackground
    ? `<rect x="0" y="0" width="${viewW}" height="${viewH}" fill="#ffffff"/>`
    : '';
  const groupAttr = cvd && cvd.matrix ? ' filter="url(#pa-cvd-filter)"' : '';

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewW} ${viewH}" width="${viewW}" height="${viewH}" role="img" aria-label="${escapeXml(state.title || 'Publication figure')}" font-family="${escapeXml(theme.fontFamily)}">`,
    defsBlock,
    bgRect,
    `<g class="pa-figure-root"${groupAttr}>`,
    panelMarkup.join('\n'),
    `</g>`,
    `</svg>`
  ].filter(Boolean).join('\n');

  return { svg, viewW, viewH, boxes, statsSummary };
}

/**
 * Render an individual figure panel (header + chart body) inside its bounding box.
 */
function renderPanel(panel, box, tag, panelIdx, theme, defsParts) {
  const s = clamp(Math.min(box.width / 390, box.height / 245), 0.72, 1.18) * theme.fontScale;
  const tagSize = 13.5 * s;
  const titleSize = 10.6 * s;
  const headerY = box.y + 13.5 * s;
  const tagX = box.x + 1;
  const titleOffset = tag.length > 2 ? 25 * s : (tag.length === 2 ? 19 * s : 16 * s);

  const headerSvg = [
    `<text x="${f(tagX)}" y="${f(headerY)}" font-size="${f(tagSize)}" font-weight="${theme.preset.panelTagWeight}" fill="${theme.ink}">${escapeXml(tag)}</text>`,
    panel.title
      ? `<text x="${f(tagX + titleOffset)}" y="${f(headerY - 0.5 * s)}" font-size="${f(titleSize)}" font-weight="${theme.preset.titleWeight}" fill="${theme.ink}">${escapeXml(truncateLabel(panel.title, Math.floor((box.width - titleOffset - 8) / (titleSize * 0.54))))}</text>`
      : ''
  ].join('');

  const bodyBox = {
    x: box.x,
    y: box.y + 22 * s,
    width: box.width,
    height: Math.max(40, box.height - 22 * s)
  };

  const parsed = parseCSV(panel.csv);
  const clipId = `pa-clip-${escapeXml(panel.id)}-${panelIdx}`;
  let result;

  if (!parsed.headers.length || !parsed.rows.length) {
    result = { svg: renderEmptyState(bodyBox, 'Paste CSV rows to plot', theme, s), stat: null };
  } else {
    try {
      switch (panel.type) {
        case 'bar':
          result = renderGroupedBar(panel, parsed, bodyBox, theme, s, panelIdx);
          break;
        case 'box':
          result = renderBoxPlot(panel, parsed, bodyBox, theme, s, panelIdx);
          break;
        case 'scatter':
          result = renderScatterOLS(panel, parsed, bodyBox, theme, s, clipId, defsParts);
          break;
        case 'heatmap':
          result = renderHeatmap(panel, parsed, bodyBox, theme, s, clipId, defsParts);
          break;
        case 'roc':
          result = renderROC(panel, parsed, bodyBox, theme, s, clipId, defsParts);
          break;
        case 'line':
          result = renderLineBand(panel, parsed, bodyBox, theme, s, clipId, defsParts);
          break;
        default:
          result = renderEmptyState(bodyBox, `Unknown chart: ${panel.type}`, theme, s);
      }
    } catch (err) {
      result = { svg: renderEmptyState(bodyBox, err?.message || 'Unable to parse dataset', theme, s), stat: null };
    }
  }

  return {
    svg: `<g class="pa-panel" data-panel-id="${escapeXml(panel.id)}">${headerSvg}${result.svg}</g>`,
    stat: result.stat
  };
}

function renderEmptyState(box, message, theme, s) {
  return [
    `<rect x="${f(box.x + 8)}" y="${f(box.y + 8)}" width="${f(box.width - 16)}" height="${f(box.height - 16)}" rx="4" fill="#f7f8fa" stroke="#dce1e8" stroke-dasharray="3 3"/>`,
    `<text x="${f(box.x + box.width / 2)}" y="${f(box.y + box.height / 2 + 3)}" text-anchor="middle" font-size="${f(9.5 * s)}" fill="${theme.muted}">${escapeXml(message)}</text>`
  ].join('');
}

/**
 * Shared axis & gridline renderer.
 */
function renderAxes({
  x, y, w, h, xTicks = [], yTicks = [], xMap, yMap,
  xStep = 1, yStep = 1, xLabel = '', yLabel = '',
  categoricalX = null, theme, s, tickRotate = false, padBottom = 28, padLeft = 40
}) {
  const parts = [];
  const tickSize = 8.4 * s;
  const labelSize = 9.2 * s;
  const tl = theme.tickDirection === 'none' ? 0 : theme.tickLength * s;
  const dir = theme.tickDirection === 'in' ? -1 : 1;
  const sw = theme.axisStrokeWidth;

  // Horizontal gridlines behind data
  if (theme.gridlines && yTicks.length) {
    for (const tv of yTicks) {
      const py = yMap(tv);
      if (py >= y - 0.5 && py <= y + h + 0.5) {
        parts.push(`<line x1="${f(x)}" y1="${f(py)}" x2="${f(x + w)}" y2="${f(py)}" stroke="${theme.gridColor}" stroke-width="0.7" shape-rendering="crispEdges"/>`);
      }
    }
  }

  // Spine lines (axis + optional top/right box frame)
  const axes = [];
  axes.push(`<line x1="${f(x)}" y1="${f(y)}" x2="${f(x)}" y2="${f(y + h)}" stroke="${theme.ink}" stroke-width="${f(sw)}" shape-rendering="crispEdges"/>`);
  axes.push(`<line x1="${f(x)}" y1="${f(y + h)}" x2="${f(x + w)}" y2="${f(y + h)}" stroke="${theme.ink}" stroke-width="${f(sw)}" shape-rendering="crispEdges"/>`);
  if (theme.boxFrame) {
    axes.push(`<line x1="${f(x)}" y1="${f(y)}" x2="${f(x + w)}" y2="${f(y)}" stroke="${theme.ink}" stroke-width="${f(sw * 0.9)}" shape-rendering="crispEdges"/>`);
    axes.push(`<line x1="${f(x + w)}" y1="${f(y)}" x2="${f(x + w)}" y2="${f(y + h)}" stroke="${theme.ink}" stroke-width="${f(sw * 0.9)}" shape-rendering="crispEdges"/>`);
  }

  // Y ticks
  for (const tv of yTicks) {
    const py = yMap(tv);
    if (py < y - 1 || py > y + h + 1) continue;
    if (tl > 0) {
      const tx2 = dir === 1 ? x - tl : x + tl;
      axes.push(`<line x1="${f(x)}" y1="${f(py)}" x2="${f(tx2)}" y2="${f(py)}" stroke="${theme.ink}" stroke-width="${f(sw * 0.85)}" shape-rendering="crispEdges"/>`);
    }
    const labelX = theme.tickDirection === 'out' ? x - tl - 4 : x - 5;
    axes.push(`<text x="${f(labelX)}" y="${f(py + tickSize * 0.34)}" text-anchor="end" font-size="${f(tickSize)}" fill="${theme.muted}">${escapeXml(formatTick(tv, yStep))}</text>`);
  }

  // X ticks (numeric or categorical)
  if (categoricalX) {
    for (const item of categoricalX) {
      const px = item.x;
      if (tl > 0) {
        const ty2 = dir === 1 ? y + h + tl : y + h - tl;
        axes.push(`<line x1="${f(px)}" y1="${f(y + h)}" x2="${f(px)}" y2="${f(ty2)}" stroke="${theme.ink}" stroke-width="${f(sw * 0.85)}" shape-rendering="crispEdges"/>`);
      }
      const labelY = theme.tickDirection === 'out' ? y + h + tl + tickSize + 1.5 : y + h + tickSize + 3;
      if (tickRotate) {
        axes.push(`<text x="${f(px)}" y="${f(labelY - 1)}" text-anchor="end" transform="rotate(-24 ${f(px)} ${f(labelY - 1)})" font-size="${f(tickSize * 0.96)}" fill="${theme.ink}">${escapeXml(truncateLabel(item.label, 13))}</text>`);
      } else {
        axes.push(`<text x="${f(px)}" y="${f(labelY)}" text-anchor="middle" font-size="${f(tickSize)}" fill="${theme.ink}">${escapeXml(truncateLabel(item.label, 14))}</text>`);
      }
    }
  } else {
    for (const tv of xTicks) {
      const px = xMap(tv);
      if (px < x - 1 || px > x + w + 1) continue;
      if (tl > 0) {
        const ty2 = dir === 1 ? y + h + tl : y + h - tl;
        axes.push(`<line x1="${f(px)}" y1="${f(y + h)}" x2="${f(px)}" y2="${f(ty2)}" stroke="${theme.ink}" stroke-width="${f(sw * 0.85)}" shape-rendering="crispEdges"/>`);
      }
      const labelY = theme.tickDirection === 'out' ? y + h + tl + tickSize + 1.5 : y + h + tickSize + 3;
      axes.push(`<text x="${f(px)}" y="${f(labelY)}" text-anchor="middle" font-size="${f(tickSize)}" fill="${theme.muted}">${escapeXml(formatTick(tv, xStep))}</text>`);
    }
  }

  // Axis titles
  if (xLabel) {
    axes.push(`<text x="${f(x + w / 2)}" y="${f(y + h + padBottom - 2)}" text-anchor="middle" font-size="${f(labelSize)}" font-weight="500" fill="${theme.ink}">${escapeXml(xLabel)}</text>`);
  }
  if (yLabel) {
    const ly = y + h / 2;
    const lx = x - padLeft + 9 * s;
    axes.push(`<text x="${f(lx)}" y="${f(ly)}" text-anchor="middle" transform="rotate(-90 ${f(lx)} ${f(ly)})" font-size="${f(labelSize)}" font-weight="500" fill="${theme.ink}">${escapeXml(yLabel)}</text>`);
  }

  return { grid: parts.join(''), frame: axes.join('') };
}

/**
 * Shared horizontal inline legend helper.
 */
function renderInlineLegend(items, x, y, maxW, theme, s, align = 'left') {
  if (!items.length || theme.legendPosition === 'hidden') return '';
  const fontSize = 7.9 * s;
  const swatch = 7.5 * s;
  const gap = 10 * s;
  const widths = items.map((it) => swatch + 3.5 * s + it.label.length * fontSize * 0.54);
  const totalW = widths.reduce((a, b) => a + b, 0) + gap * Math.max(0, items.length - 1);

  let curX = x;
  if (align === 'right') curX = Math.max(x, x + maxW - totalW);
  else if (align === 'center') curX = Math.max(x, x + (maxW - totalW) / 2);

  const parts = [];
  for (let i = 0; i < items.length; i += 1) {
    const it = items[i];
    if (curX + widths[i] > x + maxW + 12 && i > 0) break;
    if (it.kind === 'line') {
      parts.push(`<line x1="${f(curX)}" y1="${f(y - swatch * 0.35)}" x2="${f(curX + swatch + 2)}" y2="${f(y - swatch * 0.35)}" stroke="${escapeXml(it.color)}" stroke-width="${f(1.8 * s)}" stroke-linecap="round"/>`);
      curX += swatch + 5 * s;
    } else if (it.kind === 'dot') {
      parts.push(`<circle cx="${f(curX + swatch * 0.45)}" cy="${f(y - swatch * 0.35)}" r="${f(swatch * 0.38)}" fill="${escapeXml(it.color)}" stroke="#ffffff" stroke-width="0.6"/>`);
      curX += swatch + 2.5 * s;
    } else {
      parts.push(`<rect x="${f(curX)}" y="${f(y - swatch * 0.85)}" width="${f(swatch)}" height="${f(swatch * 0.85)}" rx="1.2" fill="${escapeXml(it.color)}"/>`);
      curX += swatch + 3.5 * s;
    }
    parts.push(`<text x="${f(curX)}" y="${f(y - swatch * 0.06)}" font-size="${f(fontSize)}" fill="${theme.muted}">${escapeXml(it.label)}</text>`);
    curX += it.label.length * fontSize * 0.54 + gap;
  }
  return parts.join('');
}

/* ============================================================================
 * 1. GROUPED BAR + ERROR BARS + JITTERED DOTS + SIGNIFICANCE BRACKETS
 * ========================================================================== */
function renderGroupedBar(panel, parsed, box, theme, s, panelIdx) {
  const { headers, rows } = parsed;
  const isLong = headers.length >= 3 && Number.isFinite(Number(rows[0][2])) && !Number.isFinite(Number(rows[0][1]));

  const groupOrder = [];
  const seriesOrder = [];
  const buckets = new Map();

  const pushVal = (g, ser, val) => {
    if (!Number.isFinite(val)) return;
    if (!groupOrder.includes(g)) groupOrder.push(g);
    if (!seriesOrder.includes(ser)) seriesOrder.push(ser);
    const key = `${g}\u0000${ser}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(val);
  };

  if (isLong) {
    for (const r of rows) {
      if (r.length < 3) continue;
      pushVal(r[0], r[1], Number(r[2]));
    }
  } else {
    // Wide fallback: category, series1, series2, ...
    for (let c = 1; c < headers.length; c += 1) {
      for (const r of rows) {
        if (r[c] !== undefined && r[c] !== '') pushVal(r[0], headers[c], Number(r[c]));
      }
    }
  }

  if (!groupOrder.length || !seriesOrder.length) {
    return { svg: renderEmptyState(box, 'Need group,series,value CSV', theme, s), stat: null };
  }

  const showTopLegend = theme.legendPosition === 'top' || theme.legendPosition === 'inside';
  const showBottomLegend = theme.legendPosition === 'bottom';
  const padTop = showTopLegend ? 20 * s : 10 * s;
  const padRight = 10 * s;
  const padLeft = 42 * s;
  const padBottom = (panel.xLabel ? 30 : 21) * s + (showBottomLegend ? 13 * s : 0);
  const px = box.x + padLeft;
  const py = box.y + padTop;
  const pw = Math.max(40, box.width - padLeft - padRight);
  const ph = Math.max(36, box.height - padTop - padBottom);

  // Compute data max including error bars & dots for proper bracket headroom
  let rawMax = 0;
  let totalN = 0;
  const barStats = new Map();
  for (const g of groupOrder) {
    for (const ser of seriesOrder) {
      const vals = buckets.get(`${g}\u0000${ser}`) || [];
      totalN += vals.length;
      const m = vals.length ? mean(vals) : 0;
      const err = errorValue(vals, theme.errorMode);
      const maxPt = vals.length ? Math.max(...vals) : 0;
      rawMax = Math.max(rawMax, m + err, theme.showDots ? maxPt : 0);
      barStats.set(`${g}\u0000${ser}`, { vals, m, err });
    }
  }

  const hasBrackets = theme.showSignificance && seriesOrder.length >= 2 && isLong;
  const maxForScale = hasBrackets ? rawMax * 1.24 : rawMax * 1.08;
  const yTickInfo = niceTicks(0, Math.max(0.1, maxForScale), 5);
  const yMin = 0;
  const yMax = yTickInfo.max;
  const yMap = (v) => py + ph - ((v - yMin) / (yMax - yMin)) * ph;

  const groupSlot = pw / groupOrder.length;
  const groupInnerW = groupSlot * 0.72;
  const barGap = seriesOrder.length > 1 ? Math.min(3 * s, groupInnerW * 0.06) : 0;
  const barW = (groupInnerW - barGap * (seriesOrder.length - 1)) / seriesOrder.length;
  const categoricalX = groupOrder.map((g, gi) => ({
    label: g,
    x: px + gi * groupSlot + groupSlot / 2
  }));

  const axis = renderAxes({
    x: px, y: py, w: pw, h: ph, yTicks: yTickInfo.ticks, yMap, yStep: yTickInfo.step,
    xLabel: panel.xLabel, yLabel: panel.yLabel, categoricalX, theme, s,
    padLeft, padBottom: (panel.xLabel ? 30 : 21) * s
  });

  const bars = [];
  const bracketSummary = [];
  const colors = theme.palette.colors;

  for (let gi = 0; gi < groupOrder.length; gi += 1) {
    const g = groupOrder[gi];
    const startX = px + gi * groupSlot + (groupSlot - groupInnerW) / 2;
    let groupTopY = py + ph;
    let firstCx = 0;
    let lastCx = 0;

    for (let si = 0; si < seriesOrder.length; si += 1) {
      const ser = seriesOrder[si];
      const { vals, m, err } = barStats.get(`${g}\u0000${ser}`);
      const color = colors[si % colors.length];
      const bx = startX + si * (barW + barGap);
      const cx = bx + barW / 2;
      if (si === 0) firstCx = cx;
      if (si === seriesOrder.length - 1) lastCx = cx;

      const by = yMap(m);
      const bh = Math.max(0, yMap(0) - by);
      bars.push(`<rect x="${f(bx)}" y="${f(by)}" width="${f(barW)}" height="${f(bh)}" fill="${escapeXml(color)}" fill-opacity="0.88" stroke="${escapeXml(color)}" stroke-width="0.6"/>`);

      let localTop = by;
      if (vals.length >= 2 && err > 0) {
        const eyTop = yMap(m + err);
        const eyBot = yMap(Math.max(0, m - err));
        const capW = Math.min(barW * 0.42, 6 * s);
        bars.push(`<line x1="${f(cx)}" y1="${f(eyTop)}" x2="${f(cx)}" y2="${f(eyBot)}" stroke="${theme.ink}" stroke-width="${f(0.95 * s)}"/>`);
        bars.push(`<line x1="${f(cx - capW / 2)}" y1="${f(eyTop)}" x2="${f(cx + capW / 2)}" y2="${f(eyTop)}" stroke="${theme.ink}" stroke-width="${f(0.95 * s)}"/>`);
        bars.push(`<line x1="${f(cx - capW / 2)}" y1="${f(eyBot)}" x2="${f(cx + capW / 2)}" y2="${f(eyBot)}" stroke="${theme.ink}" stroke-width="${f(0.95 * s)}"/>`);
        localTop = Math.min(localTop, eyTop);
      }

      if (theme.showDots && vals.length) {
        const dotR = clamp(barW * 0.14, 1.8 * s, 2.7 * s);
        const spread = Math.max(0, barW * 0.56);
        for (let di = 0; di < vals.length; di += 1) {
          const dx = cx + seededJitter(panelIdx * 97 + gi * 31 + si * 7, di, spread);
          const dy = yMap(vals[di]);
          bars.push(`<circle cx="${f(dx)}" cy="${f(dy)}" r="${f(dotR)}" fill="#ffffff" fill-opacity="0.85" stroke="${theme.ink}" stroke-width="0.72"/>`);
          localTop = Math.min(localTop, dy - dotR);
        }
      }
      groupTopY = Math.min(groupTopY, localTop);
    }

    // Welch's t-test bracket comparing baseline (first series) vs last series
    if (hasBrackets) {
      const aVals = barStats.get(`${g}\u0000${seriesOrder[0]}`).vals;
      const bVals = barStats.get(`${g}\u0000${seriesOrder[seriesOrder.length - 1]}`).vals;
      const test = welchTTest(aVals, bVals);
      bracketSummary.push({ group: g, p: test.p, stars: test.stars });
      const by = Math.max(py + 10 * s, groupTopY - 8 * s);
      const tickH = 4 * s;
      bars.push(`<path d="M ${f(firstCx)} ${f(by + tickH)} L ${f(firstCx)} ${f(by)} L ${f(lastCx)} ${f(by)} L ${f(lastCx)} ${f(by + tickH)}" fill="none" stroke="${theme.ink}" stroke-width="${f(0.8 * s)}"/>`);
      const starY = by - (test.stars === 'ns' ? 2.5 * s : 1.5 * s);
      bars.push(`<text x="${f((firstCx + lastCx) / 2)}" y="${f(starY)}" text-anchor="middle" font-size="${f((test.stars === 'ns' ? 7.6 : 9.4) * s)}" font-weight="600" fill="${theme.ink}">${escapeXml(test.stars)}</text>`);
    }
  }

  const legendItems = seriesOrder.map((ser, i) => ({
    label: ser,
    color: colors[i % colors.length],
    kind: 'rect'
  }));
  const legendSvg = showTopLegend
    ? renderInlineLegend(legendItems, px, box.y + 11 * s, pw, theme, s, 'center')
    : (showBottomLegend ? renderInlineLegend(legendItems, px, box.y + box.height - 2 * s, pw, theme, s, 'center') : '');

  const noteSvg = isLong
    ? `<text x="${f(px + pw)}" y="${f(py + 7 * s)}" text-anchor="end" font-size="${f(7.2 * s)}" fill="${theme.muted}">${escapeXml(errorLabel(theme.errorMode))}</text>`
    : '';

  return {
    svg: `${legendSvg}${axis.grid}${bars.join('')}${axis.frame}${noteSvg}`,
    stat: { type: 'bar', label: `${seriesOrder.length}×${groupOrder.length}`, n: totalN, brackets: bracketSummary }
  };
}

/* ============================================================================
 * 2. BOX PLOT (MEDIAN, Q1/Q3, 1.5×IQR WHISKERS, OUTLIERS, OPTIONAL DOTS)
 * ========================================================================== */
function renderBoxPlot(panel, parsed, box, theme, s, panelIdx) {
  const { headers, rows } = parsed;
  const groups = [];
  const data = new Map();

  // Support group,value or wide numeric columns
  const isLong = headers.length >= 2 && rows.some((r) => !Number.isFinite(Number(r[0])) && Number.isFinite(Number(r[1])));
  if (isLong) {
    for (const r of rows) {
      const g = r[0];
      const v = Number(r[r.length - 1]);
      if (!g || !Number.isFinite(v)) continue;
      if (!groups.includes(g)) {
        groups.push(g);
        data.set(g, []);
      }
      data.get(g).push(v);
    }
  } else {
    for (let c = 0; c < headers.length; c += 1) {
      const colVals = toNumbers(rows.map((r) => r[c]));
      if (colVals.length) {
        groups.push(headers[c]);
        data.set(headers[c], colVals);
      }
    }
  }

  if (!groups.length) {
    return { svg: renderEmptyState(box, 'Need group,value CSV', theme, s), stat: null };
  }

  const padTop = 12 * s;
  const padRight = 10 * s;
  const padLeft = 42 * s;
  const padBottom = (panel.xLabel ? 30 : 21) * s;
  const px = box.x + padLeft;
  const py = box.y + padTop;
  const pw = Math.max(40, box.width - padLeft - padRight);
  const ph = Math.max(36, box.height - padTop - padBottom);

  let rawMin = Infinity;
  let rawMax = -Infinity;
  let totalN = 0;
  const statsMap = new Map();
  for (const g of groups) {
    const vals = data.get(g);
    totalN += vals.length;
    const st = summaryStats(vals);
    statsMap.set(g, { vals, st });
    rawMin = Math.min(rawMin, st.min);
    rawMax = Math.max(rawMax, st.max);
  }
  const span = Math.max(1e-6, rawMax - rawMin);
  const yTickInfo = niceTicks(Math.max(0, rawMin - span * 0.08), rawMax + span * 0.1, 5);
  const yMap = (v) => py + ph - ((v - yTickInfo.min) / (yTickInfo.max - yTickInfo.min)) * ph;

  const slot = pw / groups.length;
  const boxW = Math.min(slot * 0.56, 46 * s);
  const categoricalX = groups.map((g, i) => ({ label: g, x: px + i * slot + slot / 2 }));
  const axis = renderAxes({
    x: px, y: py, w: pw, h: ph, yTicks: yTickInfo.ticks, yMap, yStep: yTickInfo.step,
    xLabel: panel.xLabel, yLabel: panel.yLabel, categoricalX, theme, s, padLeft, padBottom
  });

  const parts = [];
  const colors = theme.palette.colors;
  for (let i = 0; i < groups.length; i += 1) {
    const g = groups[i];
    const { vals, st } = statsMap.get(g);
    const color = colors[i % colors.length];
    const cx = px + i * slot + slot / 2;
    const yQ1 = yMap(st.q1);
    const yQ3 = yMap(st.q3);
    const yMed = yMap(st.median);
    const yWLo = yMap(st.whiskerLow);
    const yWHi = yMap(st.whiskerHigh);
    const capW = boxW * 0.44;

    // Whiskers
    parts.push(`<line x1="${f(cx)}" y1="${f(yQ3)}" x2="${f(cx)}" y2="${f(yWHi)}" stroke="${theme.ink}" stroke-width="${f(0.95 * s)}"/>`);
    parts.push(`<line x1="${f(cx)}" y1="${f(yQ1)}" x2="${f(cx)}" y2="${f(yWLo)}" stroke="${theme.ink}" stroke-width="${f(0.95 * s)}"/>`);
    parts.push(`<line x1="${f(cx - capW / 2)}" y1="${f(yWHi)}" x2="${f(cx + capW / 2)}" y2="${f(yWHi)}" stroke="${theme.ink}" stroke-width="${f(0.95 * s)}"/>`);
    parts.push(`<line x1="${f(cx - capW / 2)}" y1="${f(yWLo)}" x2="${f(cx + capW / 2)}" y2="${f(yWLo)}" stroke="${theme.ink}" stroke-width="${f(0.95 * s)}"/>`);

    // IQR Box
    parts.push(`<rect x="${f(cx - boxW / 2)}" y="${f(yQ3)}" width="${f(boxW)}" height="${f(Math.max(1, yQ1 - yQ3))}" rx="1.2" fill="${escapeXml(color)}" fill-opacity="0.28" stroke="${escapeXml(color)}" stroke-width="${f(1.2 * s)}"/>`);

    // Bold Median line
    parts.push(`<line x1="${f(cx - boxW / 2)}" y1="${f(yMed)}" x2="${f(cx + boxW / 2)}" y2="${f(yMed)}" stroke="${theme.ink}" stroke-width="${f(1.9 * s)}"/>`);

    // Optional overlaid individual points (or just outliers when dots hidden)
    const dotR = clamp(2.1 * s, 1.8, 2.7);
    if (theme.showDots) {
      for (let di = 0; di < vals.length; di += 1) {
        const isOut = st.outliers.includes(vals[di]);
        const dx = cx + seededJitter(panelIdx * 131 + i * 19, di, boxW * 0.56);
        const dy = yMap(vals[di]);
        parts.push(`<circle cx="${f(dx)}" cy="${f(dy)}" r="${f(dotR)}" fill="${isOut ? '#ffffff' : escapeXml(color)}" fill-opacity="${isOut ? 1 : 0.65}" stroke="${isOut ? escapeXml(color) : '#ffffff'}" stroke-width="${isOut ? 1.1 : 0.55}"/>`);
      }
    } else {
      for (const out of st.outliers) {
        parts.push(`<circle cx="${f(cx)}" cy="${f(yMap(out))}" r="${f(dotR * 1.1)}" fill="#ffffff" stroke="${escapeXml(color)}" stroke-width="1.15"/>`);
      }
    }
  }

  return {
    svg: `${axis.grid}${parts.join('')}${axis.frame}`,
    stat: { type: 'box', label: `${groups.length} groups`, n: totalN }
  };
}

/* ============================================================================
 * 3. SCATTER + OLS LINEAR REGRESSION + SHADED 95% CI BAND
 * ========================================================================== */
function renderScatterOLS(panel, parsed, box, theme, s, clipId, defsParts) {
  const { headers, rows } = parsed;
  if (headers.length < 2) {
    return { svg: renderEmptyState(box, 'Need x,y[,group] CSV', theme, s), stat: null };
  }

  const pts = [];
  const groupOrder = [];
  for (const r of rows) {
    const xv = Number(r[0]);
    const yv = Number(r[1]);
    if (!Number.isFinite(xv) || !Number.isFinite(yv)) continue;
    const g = r[2] || 'Series 1';
    if (!groupOrder.includes(g)) groupOrder.push(g);
    pts.push({ x: xv, y: yv, g });
  }
  if (pts.length < 2) {
    return { svg: renderEmptyState(box, 'Need at least 2 numeric rows', theme, s), stat: null };
  }

  const showLegend = groupOrder.length > 1 && (theme.legendPosition === 'top' || theme.legendPosition === 'inside');
  const padTop = showLegend ? 19 * s : 10 * s;
  const padRight = 12 * s;
  const padLeft = 42 * s;
  const padBottom = (panel.xLabel ? 30 : 21) * s;
  const px = box.x + padLeft;
  const py = box.y + padTop;
  const pw = Math.max(40, box.width - padLeft - padRight);
  const ph = Math.max(36, box.height - padTop - padBottom);

  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const xMinRaw = Math.min(...xs);
  const xMaxRaw = Math.max(...xs);
  const yMinRaw = Math.min(...ys);
  const yMaxRaw = Math.max(...ys);
  const xSpan = Math.max(1e-6, xMaxRaw - xMinRaw);
  const ySpan = Math.max(1e-6, yMaxRaw - yMinRaw);

  const xTickInfo = niceTicks(xMinRaw - xSpan * 0.05, xMaxRaw + xSpan * 0.05, 5);
  const yTickInfo = niceTicks(yMinRaw - ySpan * 0.08, yMaxRaw + ySpan * 0.08, 5);
  const xMap = (v) => px + ((v - xTickInfo.min) / (xTickInfo.max - xTickInfo.min)) * pw;
  const yMap = (v) => py + ph - ((v - yTickInfo.min) / (yTickInfo.max - yTickInfo.min)) * ph;

  defsParts.push(`<clipPath id="${clipId}"><rect x="${f(px)}" y="${f(py)}" width="${f(pw)}" height="${f(ph)}"/></clipPath>`);

  const axis = renderAxes({
    x: px, y: py, w: pw, h: ph,
    xTicks: xTickInfo.ticks, yTicks: yTickInfo.ticks, xMap, yMap,
    xStep: xTickInfo.step, yStep: yTickInfo.step,
    xLabel: panel.xLabel || headers[0], yLabel: panel.yLabel || headers[1],
    theme, s, padLeft, padBottom
  });

  const reg = olsRegression(xs, ys);
  const colors = theme.palette.colors;
  const lineColor = theme.ink;

  // Shaded 95% confidence band along regression line
  const bandPtsUpper = [];
  const bandPtsLower = [];
  const steps = 40;
  for (let i = 0; i <= steps; i += 1) {
    const xv = xMinRaw + (xSpan * i) / steps;
    const pred = reg.predict(xv);
    bandPtsUpper.push(`${f(xMap(xv))},${f(yMap(pred.ciHigh))}`);
    bandPtsLower.unshift(`${f(xMap(xv))},${f(yMap(pred.ciLow))}`);
  }
  const bandSvg = theme.showConfidenceBand
    ? `<polygon points="${bandPtsUpper.join(' ')} ${bandPtsLower.join(' ')}" fill="${colors[0]}" fill-opacity="0.14"/>`
    : '';

  // Regression line spanning data range with slight extension
  const lx1 = xMinRaw - xSpan * 0.02;
  const lx2 = xMaxRaw + xSpan * 0.02;
  const lineSvg = `<line x1="${f(xMap(lx1))}" y1="${f(yMap(reg.intercept + reg.slope * lx1))}" x2="${f(xMap(lx2))}" y2="${f(yMap(reg.intercept + reg.slope * lx2))}" stroke="${lineColor}" stroke-width="${f(1.4 * s)}" stroke-dasharray="none"/>`;

  // Individual data points with crisp white halo
  const dots = pts.map((pt) => {
    const gi = groupOrder.indexOf(pt.g);
    const c = colors[gi % colors.length];
    return `<circle cx="${f(xMap(pt.x))}" cy="${f(yMap(pt.y))}" r="${f(3.0 * s)}" fill="${escapeXml(c)}" fill-opacity="0.88" stroke="#ffffff" stroke-width="0.75"/>`;
  }).join('');

  // Auto-place annotation in less-crowded corner
  const annotRight = reg.slope < 0;
  const ax = annotRight ? px + pw - 8 * s : px + 8 * s;
  const ay = py + 11 * s;
  const anchor = annotRight ? 'end' : 'start';
  const sign = reg.intercept >= 0 ? '+' : '−';
  const annotSvg = [
    `<g>`,
    `<text x="${f(ax)}" y="${f(ay)}" text-anchor="${anchor}" font-size="${f(8.6 * s)}" font-weight="600" fill="${theme.ink}">R² = ${reg.r2.toFixed(2)}, ${escapeXml(formatPValue(reg.p))}</text>`,
    `<text x="${f(ax)}" y="${f(ay + 10.5 * s)}" text-anchor="${anchor}" font-size="${f(7.8 * s)}" fill="${theme.muted}">y = ${reg.slope.toFixed(2)}x ${sign} ${Math.abs(reg.intercept).toFixed(2)}  (n = ${reg.n})</text>`,
    `</g>`
  ].join('');

  const legendSvg = showLegend
    ? renderInlineLegend(
        groupOrder.map((g, i) => ({ label: g, color: colors[i % colors.length], kind: 'dot' })),
        px, box.y + 11 * s, pw, theme, s, 'right'
      )
    : '';

  return {
    svg: `${legendSvg}${axis.grid}<g clip-path="url(#${clipId})">${bandSvg}${lineSvg}${dots}</g>${axis.frame}${annotSvg}`,
    stat: { type: 'scatter', r2: reg.r2, p: reg.p, slope: reg.slope, n: reg.n }
  };
}

/* ============================================================================
 * 4. CORRELATION MATRIX HEATMAP
 * ========================================================================== */
function renderHeatmap(panel, parsed, box, theme, s, clipId, defsParts) {
  const { headers, rows } = parsed;
  if (headers.length < 2) {
    return { svg: renderEmptyState(box, 'Need ≥2 numeric columns', theme, s), stat: null };
  }

  // Extract strictly numeric feature columns
  const labels = [];
  const columns = [];
  for (let c = 0; c < headers.length; c += 1) {
    const colVals = rows.map((r) => Number(r[c]));
    const finiteCount = colVals.filter(Number.isFinite).length;
    if (finiteCount >= 3) {
      labels.push(headers[c]);
      columns.push(colVals);
    }
  }
  if (labels.length < 2) {
    return { svg: renderEmptyState(box, 'Need ≥2 numeric columns (≥3 rows)', theme, s), stat: null };
  }

  const { matrix } = correlationMatrix(labels, columns);
  const m = labels.length;

  const padTop = 10 * s;
  const padLeft = 60 * s;
  const colorbarW = 11 * s;
  const padRight = 38 * s;
  const padBottom = 36 * s;
  const availW = Math.max(40, box.width - padLeft - padRight);
  const availH = Math.max(40, box.height - padTop - padBottom);
  const side = Math.min(availW, availH);
  const ox = box.x + padLeft + (availW - side) / 2;
  const oy = box.y + padTop + (availH - side) / 2;
  const cell = side / m;

  const gradId = `${clipId}-grad`;
  const stops = theme.palette.id === 'viridis'
    ? theme.palette.sequential
    : theme.palette.diverging;

  defsParts.push(
    `<linearGradient id="${gradId}" x1="0" y1="1" x2="0" y2="0">${stops.map((c, idx) => `<stop offset="${((idx / (stops.length - 1)) * 100).toFixed(1)}%" stop-color="${c}"/>`).join('')}</linearGradient>`
  );

  const cells = [];
  const labelFont = clamp(cell * 0.28, 6.8 * s, 9.2 * s);
  for (let r = 0; r < m; r += 1) {
    for (let c = 0; c < m; c += 1) {
      const val = matrix[r][c];
      const t = (val + 1) / 2;
      const fill = interpolatePalette(stops, t);
      const cx = ox + c * cell;
      const cy = oy + r * cell;
      cells.push(`<rect x="${f(cx + 0.5)}" y="${f(cy + 0.5)}" width="${f(Math.max(1, cell - 1))}" height="${f(Math.max(1, cell - 1))}" fill="${fill}"/>`);
      if (theme.showHeatmapLabels && cell >= 18) {
        const txtFill = isDarkColor(fill) ? '#ffffff' : theme.ink;
        cells.push(`<text x="${f(cx + cell / 2)}" y="${f(cy + cell / 2 + labelFont * 0.34)}" text-anchor="middle" font-size="${f(labelFont)}" font-weight="500" fill="${txtFill}">${val.toFixed(2)}</text>`);
      }
    }
  }

  // Axis labels
  const tickFont = clamp(8.2 * s, 6.8, 9.5);
  const axisLabels = [];
  for (let i = 0; i < m; i += 1) {
    axisLabels.push(`<text x="${f(ox - 5)}" y="${f(oy + i * cell + cell / 2 + tickFont * 0.34)}" text-anchor="end" font-size="${f(tickFont)}" fill="${theme.ink}">${escapeXml(truncateLabel(labels[i], 10))}</text>`);
    const lx = ox + i * cell + cell / 2;
    const ly = oy + side + 7 * s;
    axisLabels.push(`<text x="${f(lx)}" y="${f(ly)}" text-anchor="end" transform="rotate(-32 ${f(lx)} ${f(ly)})" font-size="${f(tickFont)}" fill="${theme.ink}">${escapeXml(truncateLabel(labels[i], 10))}</text>`);
  }

  // Crisp vertical colorbar
  const cbx = ox + side + 10 * s;
  const cbH = side * 0.78;
  const cby = oy + (side - cbH) / 2;
  const cbar = [
    `<rect x="${f(cbx)}" y="${f(cby)}" width="${f(colorbarW)}" height="${f(cbH)}" fill="url(#${gradId})" stroke="${theme.ink}" stroke-width="0.45"/>`,
    `<text x="${f(cbx + colorbarW + 4)}" y="${f(cby + 5)}" font-size="${f(7.5 * s)}" fill="${theme.muted}">+1.0</text>`,
    `<text x="${f(cbx + colorbarW + 4)}" y="${f(cby + cbH / 2 + 2.5)}" font-size="${f(7.5 * s)}" fill="${theme.muted}">0.0</text>`,
    `<text x="${f(cbx + colorbarW + 4)}" y="${f(cby + cbH + 1)}" font-size="${f(7.5 * s)}" fill="${theme.muted}">−1.0</text>`,
    `<text x="${f(cbx + colorbarW / 2)}" y="${f(cby - 5)}" text-anchor="middle" font-size="${f(7.5 * s)}" font-weight="600" fill="${theme.ink}">r</text>`
  ].join('');

  return {
    svg: `${cells.join('')}<rect x="${f(ox)}" y="${f(oy)}" width="${f(side)}" height="${f(side)}" fill="none" stroke="${theme.ink}" stroke-width="0.7"/>${axisLabels.join('')}${cbar}`,
    stat: { type: 'heatmap', label: `${m}×${m} Pearson`, n: rows.length }
  };
}

/* ============================================================================
 * 5. MULTI-MODEL ROC CURVE (TRAPEZOIDAL AUC)
 * ========================================================================== */
function renderROC(panel, parsed, box, theme, s, clipId, defsParts) {
  const { headers, rows } = parsed;
  if (headers.length < 3) {
    return { svg: renderEmptyState(box, 'Need model,label,score CSV', theme, s), stat: null };
  }

  const modelOrder = [];
  const grouped = new Map();
  for (const r of rows) {
    const model = r[0];
    const label = Number(r[1]);
    const score = Number(r[2]);
    if (!model || !Number.isFinite(label) || !Number.isFinite(score)) continue;
    if (!modelOrder.includes(model)) {
      modelOrder.push(model);
      grouped.set(model, { labels: [], scores: [] });
    }
    grouped.get(model).labels.push(label);
    grouped.get(model).scores.push(score);
  }
  if (!modelOrder.length) {
    return { svg: renderEmptyState(box, 'No valid ROC rows', theme, s), stat: null };
  }

  const padTop = 10 * s;
  const padRight = 12 * s;
  const padLeft = 42 * s;
  const padBottom = (panel.xLabel ? 30 : 21) * s;
  const px = box.x + padLeft;
  const py = box.y + padTop;
  const pw = Math.max(40, box.width - padLeft - padRight);
  const ph = Math.max(36, box.height - padTop - padBottom);

  const ticks = [0, 0.2, 0.4, 0.6, 0.8, 1.0];
  const xMap = (v) => px + v * pw;
  const yMap = (v) => py + ph - v * ph;
  defsParts.push(`<clipPath id="${clipId}"><rect x="${f(px)}" y="${f(py)}" width="${f(pw)}" height="${f(ph)}"/></clipPath>`);

  const axis = renderAxes({
    x: px, y: py, w: pw, h: ph, xTicks: ticks, yTicks: ticks, xMap, yMap,
    xStep: 0.2, yStep: 0.2,
    xLabel: panel.xLabel || 'False positive rate',
    yLabel: panel.yLabel || 'True positive rate',
    theme, s, padLeft, padBottom
  });

  // Diagonal random chance line
  const diag = `<line x1="${f(xMap(0))}" y1="${f(yMap(0))}" x2="${f(xMap(1))}" y2="${f(yMap(1))}" stroke="#9aa3b2" stroke-width="${f(0.9 * s)}" stroke-dasharray="3.5 3"/>`;

  const colors = theme.palette.colors;
  const results = modelOrder.map((name, i) => {
    const g = grouped.get(name);
    const roc = computeROC(g.scores, g.labels);
    return { name, color: colors[i % colors.length], roc };
  }).sort((a, b) => b.roc.auc - a.roc.auc);

  const curves = results.map((item, idx) => {
    const pts = item.roc.points.map((p) => `${f(xMap(p.fpr))},${f(yMap(p.tpr))}`);
    const areaFill = idx === 0
      ? `<polygon points="${pts.join(' ')} ${f(xMap(1))},${f(yMap(0))} ${f(xMap(0))},${f(yMap(0))}" fill="${escapeXml(item.color)}" fill-opacity="0.08"/>`
      : '';
    return `${areaFill}<polyline points="${pts.join(' ')}" fill="none" stroke="${escapeXml(item.color)}" stroke-width="${f((idx === 0 ? 2.1 : 1.55) * s)}" stroke-linejoin="round" stroke-linecap="round"/>`;
  }).join('');

  // Crisp legend box inside lower-right quadrant
  const legSvg = [];
  if (theme.legendPosition !== 'hidden') {
    const rowH = 11.5 * s;
    const legW = Math.min(pw * 0.56, 134 * s);
    const legH = results.length * rowH + 8 * s;
    const lx = px + pw - legW - 6 * s;
    const ly = py + ph - legH - 6 * s;
    legSvg.push(`<rect x="${f(lx)}" y="${f(ly)}" width="${f(legW)}" height="${f(legH)}" rx="3" fill="#ffffff" fill-opacity="0.9" stroke="#e2e6ec" stroke-width="0.7"/>`);
    results.forEach((it, idx) => {
      const ry = ly + 10.5 * s + idx * rowH;
      legSvg.push(`<line x1="${f(lx + 7 * s)}" y1="${f(ry - 2.6 * s)}" x2="${f(lx + 18 * s)}" y2="${f(ry - 2.6 * s)}" stroke="${escapeXml(it.color)}" stroke-width="${f(2.0 * s)}" stroke-linecap="round"/>`);
      legSvg.push(`<text x="${f(lx + 22 * s)}" y="${f(ry)}" font-size="${f(7.7 * s)}" fill="${theme.ink}">${escapeXml(truncateLabel(it.name, 11))}</text>`);
      legSvg.push(`<text x="${f(lx + legW - 7 * s)}" y="${f(ry)}" text-anchor="end" font-size="${f(7.7 * s)}" font-weight="600" fill="${escapeXml(it.color)}">${it.roc.auc.toFixed(2)}</text>`);
    });
  }

  return {
    svg: `${axis.grid}<g clip-path="url(#${clipId})">${diag}${curves}</g>${axis.frame}${legSvg.join('')}`,
    stat: {
      type: 'roc',
      topAuc: results[0].roc.auc,
      aucs: results.map((r) => ({ name: r.name, auc: r.roc.auc }))
    }
  };
}

/* ============================================================================
 * 6. TRAINING / DOSE-RESPONSE LINE PLOT + SHADED SD/SEM/95% CI RIBBON
 * ========================================================================== */
function renderLineBand(panel, parsed, box, theme, s, clipId, defsParts) {
  const { headers, rows } = parsed;
  if (headers.length < 3) {
    return { svg: renderEmptyState(box, 'Need x,series,y CSV', theme, s), stat: null };
  }

  const seriesOrder = [];
  const buckets = new Map(); // series -> Map(x -> number[])
  let allX = [];
  for (const r of rows) {
    const xv = Number(r[0]);
    const ser = r[1];
    const yv = Number(r[2]);
    if (!Number.isFinite(xv) || !ser || !Number.isFinite(yv)) continue;
    allX.push(xv);
    if (!seriesOrder.includes(ser)) {
      seriesOrder.push(ser);
      buckets.set(ser, new Map());
    }
    const xm = buckets.get(ser);
    if (!xm.has(xv)) xm.set(xv, []);
    xm.get(xv).push(yv);
  }
  if (!seriesOrder.length) {
    return { svg: renderEmptyState(box, 'No valid line rows', theme, s), stat: null };
  }

  const showTopLegend = theme.legendPosition === 'top' || theme.legendPosition === 'inside';
  const showBottomLegend = theme.legendPosition === 'bottom';
  const padTop = showTopLegend ? 19 * s : 10 * s;
  const padRight = 12 * s;
  const padLeft = 42 * s;
  const padBottom = (panel.xLabel ? 30 : 21) * s + (showBottomLegend ? 13 * s : 0);
  const px = box.x + padLeft;
  const py = box.y + padTop;
  const pw = Math.max(40, box.width - padLeft - padRight);
  const ph = Math.max(36, box.height - padTop - padBottom);

  let yMinRaw = Infinity;
  let yMaxRaw = -Infinity;
  const compiled = seriesOrder.map((ser) => {
    const xm = buckets.get(ser);
    const pts = [...xm.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([xv, vals]) => {
        const m = mean(vals);
        const err = errorValue(vals, theme.errorMode);
        yMinRaw = Math.min(yMinRaw, m - err);
        yMaxRaw = Math.max(yMaxRaw, m + err);
        return { x: xv, m, err, n: vals.length };
      });
    return { ser, pts };
  });

  const xTickInfo = niceTicks(Math.min(...allX), Math.max(...allX), 5);
  const ySpan = Math.max(1e-6, yMaxRaw - yMinRaw);
  const yTickInfo = niceTicks(yMinRaw - ySpan * 0.08, yMaxRaw + ySpan * 0.08, 5);
  const xMap = (v) => px + ((v - xTickInfo.min) / (xTickInfo.max - xTickInfo.min)) * pw;
  const yMap = (v) => py + ph - ((v - yTickInfo.min) / (yTickInfo.max - yTickInfo.min)) * ph;

  defsParts.push(`<clipPath id="${clipId}"><rect x="${f(px)}" y="${f(py)}" width="${f(pw)}" height="${f(ph)}"/></clipPath>`);

  const axis = renderAxes({
    x: px, y: py, w: pw, h: ph,
    xTicks: xTickInfo.ticks, yTicks: yTickInfo.ticks, xMap, yMap,
    xStep: xTickInfo.step, yStep: yTickInfo.step,
    xLabel: panel.xLabel || headers[0], yLabel: panel.yLabel || headers[2],
    theme, s, padLeft, padBottom: (panel.xLabel ? 30 : 21) * s
  });

  const colors = theme.palette.colors;
  const layers = [];
  compiled.forEach((item, idx) => {
    const color = colors[idx % colors.length];
    if (theme.showConfidenceBand && item.pts.some((p) => p.err > 0)) {
      const upper = item.pts.map((p) => `${f(xMap(p.x))},${f(yMap(p.m + p.err))}`);
      const lower = [...item.pts].reverse().map((p) => `${f(xMap(p.x))},${f(yMap(p.m - p.err))}`);
      layers.push(`<polygon points="${upper.join(' ')} ${lower.join(' ')}" fill="${escapeXml(color)}" fill-opacity="0.16"/>`);
    }
    const screenPts = item.pts.map((p) => ({ x: xMap(p.x), y: yMap(p.m) }));
    layers.push(`<path d="${monotoneSplinePath(screenPts)}" fill="none" stroke="${escapeXml(color)}" stroke-width="${f(1.9 * s)}" stroke-linecap="round"/>`);
    if (theme.showDots && item.pts.length <= 16) {
      for (const p of screenPts) {
        layers.push(`<circle cx="${f(p.x)}" cy="${f(p.y)}" r="${f(2.4 * s)}" fill="#ffffff" stroke="${escapeXml(color)}" stroke-width="${f(1.25 * s)}"/>`);
      }
    }
  });

  const legendItems = seriesOrder.map((ser, i) => ({
    label: ser,
    color: colors[i % colors.length],
    kind: 'line'
  }));
  const legendSvg = showTopLegend
    ? renderInlineLegend(legendItems, px, box.y + 11 * s, pw, theme, s, 'center')
    : (showBottomLegend ? renderInlineLegend(legendItems, px, box.y + box.height - 2 * s, pw, theme, s, 'center') : '');

  return {
    svg: `${legendSvg}${axis.grid}<g clip-path="url(#${clipId})">${layers.join('')}</g>${axis.frame}`,
    stat: { type: 'line', label: `${seriesOrder.length} curves`, n: rows.length }
  };
}

function errorLabel(mode) {
  if (mode === 'sem') return 'Mean ± SEM';
  if (mode === 'ci95') return 'Mean ± 95% CI';
  return 'Mean ± SD';
}

function truncateLabel(str, maxChars) {
  const s = String(str ?? '');
  if (!maxChars || maxChars < 4 || s.length <= maxChars) return s;
  return `${s.slice(0, maxChars - 1)}…`;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function f(num) {
  return Number(num).toFixed(2).replace(/\.00$/, '');
}
