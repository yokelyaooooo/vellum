/**
 * plotatelier — Standalone SVG export, true 300-DPI PNG rasterizer, and LaTeX snippet builder.
 */

import { ARTBOARD_FORMATS, JOURNAL_PRESETS } from './themes.js';
import { renderFigureSVG } from './charts.js';

/**
 * Trigger a browser download for a Blob.
 */
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Sanitize a figure title into a clean filename slug.
 */
export function slugifyFilename(title) {
  return String(title || 'plotatelier-figure')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'plotatelier-figure';
}

/**
 * Download standalone vector SVG (ready for Illustrator, Inkscape, and Overleaf).
 */
export function exportVectorSVG(state, options = {}) {
  const { svg } = renderFigureSVG(state, {
    applyCvd: Boolean(options.applyCvd),
    includeBackground: true
  });
  const filename = `${slugifyFilename(state.title)}.svg`;
  const blob = new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${svg}`], {
    type: 'image/svg+xml;charset=utf-8'
  });
  downloadBlob(blob, filename);
  return { filename, bytes: blob.size };
}

/**
 * Compute exact pixel dimensions for true 300-DPI print output from artboard width in mm.
 */
export function getPrintDimensionsPx(artboardId, viewW, viewH, dpi = 300) {
  const format = ARTBOARD_FORMATS[artboardId] || ARTBOARD_FORMATS.double;
  const inchesW = format.widthMm / 25.4;
  const targetW = Math.round(inchesW * dpi);
  const targetH = Math.round(targetW * (viewH / viewW));
  return { widthPx: targetW, heightPx: targetH, widthMm: format.widthMm, heightMm: Math.round(format.widthMm * (viewH / viewW)) };
}

/**
 * Rasterize the pure SVG figure onto an offscreen canvas at true 300 DPI and download PNG.
 */
export async function exportPrintPNG(state, options = {}) {
  const dpi = options.dpi || 300;
  const { svg, viewW, viewH } = renderFigureSVG(state, {
    applyCvd: Boolean(options.applyCvd),
    includeBackground: true
  });
  const { widthPx, heightPx } = getPrintDimensionsPx(state.artboard, viewW, viewH, dpi);

  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to rasterize SVG image'));
      el.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = widthPx;
    canvas.height = heightPx;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, widthPx, heightPx);
    ctx.drawImage(img, 0, 0, widthPx, heightPx);

    const pngBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    const filename = `${slugifyFilename(state.title)}-${dpi}dpi.png`;
    downloadBlob(pngBlob, filename);
    return { filename, widthPx, heightPx, bytes: pngBlob.size };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Generate a ready-to-paste LaTeX \begin{figure} snippet matching artboard mm width.
 */
export function buildLatexSnippet(state) {
  const format = ARTBOARD_FORMATS[state.artboard] || ARTBOARD_FORMATS.double;
  const journal = JOURNAL_PRESETS[state.journal] || JOURNAL_PRESETS.nature;
  const slug = slugifyFilename(state.title);
  const env = format.id === 'single' ? 'figure' : 'figure*';
  const widthSpec = format.id === 'single'
    ? '89mm'
    : (format.id === 'double' ? '183mm' : '\\textwidth');
  const caption = (state.caption || `${state.title}. Formatted with ${journal.name} specifications.`)
    .replace(/([%&#_$])/g, '\\$1');

  return [
    `\\begin{${env}}[t]`,
    `  \\centering`,
    `  \\includegraphics[width=${widthSpec}]{figures/${slug}.svg}`,
    `  % Use ${slug}-300dpi.png if compiling with pdfLaTeX without svg package`,
    `  \\caption{${caption}}`,
    `  \\label{fig:${slug.replace(/-/g, '_')}}`,
    `\\end{${env}}`
  ].join('\n');
}
