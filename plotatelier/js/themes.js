/**
 * plotatelier — Journal presets, publication palettes, artboard formats,
 * and SVG feColorMatrix color-vision deficiency (CVD) simulation matrices.
 */

export const JOURNAL_PRESETS = {
  nature: {
    id: 'nature',
    name: 'Nature',
    fontFamily: '"Helvetica Neue", Helvetica, Arial, sans-serif',
    panelTagFormat: (label) => label.toLowerCase(),
    panelTagWeight: 700,
    axisStrokeWidth: 0.9,
    tickDirection: 'out',
    tickLength: 3.2,
    boxFrame: false,
    gridlines: false,
    titleWeight: 600,
    fontScale: 1,
    inkColor: '#181b20',
    mutedColor: '#525b66',
    gridColor: '#e6e9ee',
    defaultPalette: 'npg'
  },
  science: {
    id: 'science',
    name: 'Science',
    fontFamily: '"Helvetica Neue", Helvetica, Arial, sans-serif',
    panelTagFormat: (label) => label.toUpperCase(),
    panelTagWeight: 700,
    axisStrokeWidth: 0.95,
    tickDirection: 'out',
    tickLength: 3.5,
    boxFrame: false,
    gridlines: false,
    titleWeight: 600,
    fontScale: 1.02,
    inkColor: '#14171c',
    mutedColor: '#4a5461',
    gridColor: '#e4e7ed',
    defaultPalette: 'lancet'
  },
  cell: {
    id: 'cell',
    name: 'Cell',
    fontFamily: 'Arial, Helvetica, sans-serif',
    panelTagFormat: (label) => label.toUpperCase(),
    panelTagWeight: 700,
    axisStrokeWidth: 1.0,
    tickDirection: 'in',
    tickLength: 3.0,
    boxFrame: true,
    gridlines: false,
    titleWeight: 700,
    fontScale: 1.0,
    inkColor: '#111418',
    mutedColor: '#4e5662',
    gridColor: '#e5e8ed',
    defaultPalette: 'okabe'
  },
  neurips: {
    id: 'neurips',
    name: 'NeurIPS',
    fontFamily: '"STIXGeneral", "Times New Roman", Georgia, serif',
    panelTagFormat: (label) => `(${label.toLowerCase()})`,
    panelTagWeight: 700,
    axisStrokeWidth: 0.85,
    tickDirection: 'out',
    tickLength: 2.8,
    boxFrame: false,
    gridlines: true,
    titleWeight: 600,
    fontScale: 1.05,
    inkColor: '#1a1d24',
    mutedColor: '#56606d',
    gridColor: '#e3e7ee',
    defaultPalette: 'viridis'
  }
};

export const PALETTES = {
  npg: {
    id: 'npg',
    name: 'NPG',
    badge: 'Journal',
    colors: ['#3C5488', '#00A087', '#E64B35', '#4DBBD5', '#F39B7F', '#8491B4'],
    diverging: ['#3C5488', '#F6F7FA', '#E64B35'],
    sequential: ['#EEF2F8', '#98B4D4', '#3C5488', '#1F2F54']
  },
  okabe: {
    id: 'okabe',
    name: 'Okabe-Ito',
    badge: 'CVD-Safe',
    colors: ['#0072B2', '#E69F00', '#009E73', '#D55E00', '#CC79A7', '#56B4E9'],
    diverging: ['#0072B2', '#F7F8FA', '#D55E00'],
    sequential: ['#E6F2F8', '#56B4E9', '#0072B2', '#003F66']
  },
  viridis: {
    id: 'viridis',
    name: 'Viridis',
    badge: 'CVD-Safe',
    colors: ['#440154', '#31688E', '#35B779', '#B5DE2B', '#21918C', '#FDE725'],
    diverging: ['#440154', '#F4F7F6', '#21918C'],
    sequential: ['#440154', '#3B528B', '#21918C', '#5EC962', '#FDE725']
  },
  lancet: {
    id: 'lancet',
    name: 'Lancet',
    badge: 'Journal',
    colors: ['#00468B', '#ED0000', '#42B540', '#0099B4', '#925E9F', '#FDAF91'],
    diverging: ['#00468B', '#F7F8FA', '#AD002A'],
    sequential: ['#EBF2FA', '#6FA1D6', '#00468B', '#00274D']
  },
  mono: {
    id: 'mono',
    name: 'Monochrome',
    badge: 'Print',
    colors: ['#1E242B', '#5A6572', '#8B96A4', '#B5BEC8', '#3B434D', '#D3D9DF'],
    diverging: ['#232931', '#F7F8FA', '#7A8694'],
    sequential: ['#F2F4F7', '#BCC5CF', '#6B7785', '#1E242B']
  }
};

export const ARTBOARD_FORMATS = {
  single: { id: 'single', label: '89 mm', sub: 'Single col', widthMm: 89, viewW: 480, viewH: 360 },
  double: { id: 'double', label: '183 mm', sub: 'Double col', widthMm: 183, viewW: 860, viewH: 560 },
  slide: { id: 'slide', label: '16:10', sub: 'Keynote slide', widthMm: 240, viewW: 920, viewH: 575 }
};

export const LAYOUTS = {
  '2x2': { id: '2x2', label: '2×2' },
  '1x3': { id: '1x3', label: '1×3' },
  '2x1': { id: '2x1', label: '2×1' },
  '1+2': { id: '1+2', label: '1+2' }
};

/**
 * Machado-Oliveira-Fernandes (2009) inspired RGB color-matrix approximations
 * for real-time SVG <feColorMatrix> accessibility preview.
 */
export const CVD_FILTERS = {
  none: {
    id: 'none',
    label: 'Normal vision',
    shortLabel: 'Off',
    matrix: null
  },
  deuteranopia: {
    id: 'deuteranopia',
    label: 'Deuteranopia (red-green)',
    shortLabel: 'Deut.',
    matrix: '0.625 0.375 0 0 0  0.700 0.300 0 0 0  0 0.300 0.700 0 0  0 0 0 1 0'
  },
  protanopia: {
    id: 'protanopia',
    label: 'Protanopia (red-blind)',
    shortLabel: 'Prot.',
    matrix: '0.567 0.433 0 0 0  0.558 0.442 0 0 0  0 0.242 0.758 0 0  0 0 0 1 0'
  },
  tritanopia: {
    id: 'tritanopia',
    label: 'Tritanopia (blue-yellow)',
    shortLabel: 'Trit.',
    matrix: '0.950 0.050 0 0 0  0 0.433 0.567 0 0  0 0.475 0.525 0 0  0 0 0 1 0'
  }
};

/**
 * Parse a #RRGGBB hex string into [r, g, b].
 */
export function hexToRgb(hex) {
  const clean = String(hex).replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/**
 * Interpolate a color along a multi-stop hex palette for t in [0, 1].
 */
export function interpolatePalette(stops, t) {
  const clamped = Math.max(0, Math.min(1, t));
  if (stops.length === 1) return stops[0];
  const scaled = clamped * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(scaled));
  const frac = scaled - idx;
  const c0 = hexToRgb(stops[idx]);
  const c1 = hexToRgb(stops[idx + 1]);
  const r = Math.round(c0[0] + (c1[0] - c0[0]) * frac);
  const g = Math.round(c0[1] + (c1[1] - c0[1]) * frac);
  const b = Math.round(c0[2] + (c1[2] - c0[2]) * frac);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

/**
 * Compute relative luminance to decide dark vs white foreground text.
 */
export function isDarkColor(hex) {
  const [r, g, b] = hexToRgb(hex);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum < 0.54;
}

/**
 * Return panel bounding boxes { x, y, width, height } inside the artboard SVG.
 */
export function computeGridBoxes(layoutId, count, viewW, viewH, pad = 18, gap = 18) {
  const n = Math.max(1, count);
  const innerW = viewW - pad * 2;
  const innerH = viewH - pad * 2;
  const boxes = [];

  if (n === 1) {
    return [{ x: pad, y: pad, width: innerW, height: innerH }];
  }

  if (layoutId === '1+2' && n >= 3) {
    const leftW = (innerW - gap) * 0.54;
    const rightW = innerW - gap - leftW;
    boxes.push({ x: pad, y: pad, width: leftW, height: innerH });
    const rightCount = n - 1;
    const cellH = (innerH - gap * (rightCount - 1)) / rightCount;
    for (let i = 0; i < rightCount; i += 1) {
      boxes.push({
        x: pad + leftW + gap,
        y: pad + i * (cellH + gap),
        width: rightW,
        height: cellH
      });
    }
    return boxes;
  }

  if (layoutId === '1x3') {
    const cols = Math.min(3, n);
    const rows = Math.ceil(n / cols);
    const cellW = (innerW - gap * (cols - 1)) / cols;
    const cellH = (innerH - gap * (rows - 1)) / rows;
    for (let i = 0; i < n; i += 1) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      boxes.push({
        x: pad + c * (cellW + gap),
        y: pad + r * (cellH + gap),
        width: cellW,
        height: cellH
      });
    }
    return boxes;
  }

  if (layoutId === '2x1') {
    const rows = n;
    const cellH = (innerH - gap * (rows - 1)) / rows;
    for (let i = 0; i < n; i += 1) {
      boxes.push({
        x: pad,
        y: pad + i * (cellH + gap),
        width: innerW,
        height: cellH
      });
    }
    return boxes;
  }

  // Default 2x2 (or dynamic grid for 5+ panels)
  const cols = n <= 2 ? n : 2;
  const rows = Math.ceil(n / cols);
  const cellW = (innerW - gap * (cols - 1)) / cols;
  const cellH = (innerH - gap * (rows - 1)) / rows;
  for (let i = 0; i < n; i += 1) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const isLastOdd = n % 2 === 1 && i === n - 1 && cols === 2;
    boxes.push({
      x: pad + c * (cellW + gap),
      y: pad + r * (cellH + gap),
      width: isLastOdd ? innerW : cellW,
      height: cellH
    });
  }
  return boxes;
}
