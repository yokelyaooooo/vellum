/**
 * plotatelier — Interactive Studio Controller.
 * Local-first state, undo/redo stack, live vector rendering, Figma selection ring,
 * millimeter rulers, CSV editor, CVD preview, and standalone exports.
 */

import { parseCSV } from './stats.js';
import {
  JOURNAL_PRESETS,
  PALETTES,
  ARTBOARD_FORMATS,
  CVD_FILTERS
} from './themes.js';
import {
  CHART_TYPES,
  renderFigureSVG,
  getPanelBoxes
} from './charts.js';
import {
  DEMO_PROJECTS,
  DEFAULT_CSV_BY_TYPE
} from './datasets.js';
import {
  exportVectorSVG,
  exportPrintPNG,
  buildLatexSnippet,
  getPrintDimensionsPx
} from './export.js';

const STORAGE_KEY = 'plotatelier_state_v1';
const MAX_HISTORY = 30;
const PANEL_LETTERS = 'abcdefghijklmnopqrstuvwxyz';

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function makeDefaultState(projectId = 'benchmark') {
  const proj = DEMO_PROJECTS[projectId] || DEMO_PROJECTS.benchmark;
  return {
    projectId: proj.id,
    title: proj.title,
    caption: proj.caption,
    journal: proj.journal,
    palette: proj.palette,
    artboard: proj.artboard,
    layout: proj.layout,
    cvd: proj.cvd || 'none',
    themeMode: 'light',
    selectedPanelId: proj.panels[0].id,
    panels: clone(proj.panels),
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
}

let state = loadInitialState();
let history = [];
let future = [];
let zoom = 1;
let lastRender = null;
let csvDebounceTimer = null;

function loadInitialState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return makeDefaultState('benchmark');
    const saved = JSON.parse(raw);
    if (!saved || !Array.isArray(saved.panels) || !saved.panels.length) {
      return makeDefaultState('benchmark');
    }
    const base = makeDefaultState('benchmark');
    return {
      ...base,
      ...saved,
      style: { ...base.style, ...(saved.style || {}) }
    };
  } catch {
    return makeDefaultState('benchmark');
  }
}

function persistState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors in private browsing modes
  }
}

function pushHistory() {
  history.push(clone(state));
  if (history.length > MAX_HISTORY) history.shift();
  future = [];
  updateUndoButtons();
}

function undo() {
  if (!history.length) return;
  future.push(clone(state));
  state = history.pop();
  persistState();
  syncAllUI();
}

function redo() {
  if (!future.length) return;
  history.push(clone(state));
  state = future.pop();
  persistState();
  syncAllUI();
}

function updateUndoButtons() {
  const undoBtn = document.getElementById('undo-btn');
  const redoBtn = document.getElementById('redo-btn');
  if (undoBtn) undoBtn.disabled = history.length === 0;
  if (redoBtn) redoBtn.disabled = future.length === 0;
}

function getSelectedPanel() {
  return state.panels.find((p) => p.id === state.selectedPanelId) || state.panels[0];
}

/* ---------- DOM Elements ---------- */
const els = {
  demoSelect: document.getElementById('demo-select'),
  journalPicker: document.getElementById('journal-picker'),
  paletteTrigger: document.getElementById('palette-trigger'),
  paletteTriggerDots: document.getElementById('palette-trigger-dots'),
  paletteTriggerLabel: document.getElementById('palette-trigger-label'),
  paletteMenu: document.getElementById('palette-menu'),
  paletteSwatchesPanel: document.getElementById('palette-swatches-panel'),
  paletteBadgeMeta: document.getElementById('palette-badge-meta'),
  layoutPicker: document.getElementById('layout-picker'),
  addPanelBtn: document.getElementById('add-panel-btn'),
  cvdQuickBtn: document.getElementById('cvd-quick-btn'),
  themeToggleBtn: document.getElementById('theme-toggle-btn'),
  exportOpenBtn: document.getElementById('export-open-btn'),
  artboardPicker: document.getElementById('artboard-picker'),
  panelCountLabel: document.getElementById('panel-count-label'),
  panelList: document.getElementById('panel-list'),
  selectedPanelHeading: document.getElementById('selected-panel-heading'),
  csvStatusBadge: document.getElementById('csv-status-badge'),
  panelTypeSelect: document.getElementById('panel-type-select'),
  panelTitleInput: document.getElementById('panel-title-input'),
  panelXLabelInput: document.getElementById('panel-xlabel-input'),
  panelYLabelInput: document.getElementById('panel-ylabel-input'),
  panelCsvInput: document.getElementById('panel-csv-input'),
  csvFileInput: document.getElementById('csv-file-input'),
  csvSampleBtn: document.getElementById('csv-sample-btn'),
  canvasStage: document.getElementById('canvas-stage'),
  artboardAssembly: document.getElementById('artboard-assembly'),
  artboardMetaTitle: document.getElementById('artboard-meta-title'),
  artboardMetaDims: document.getElementById('artboard-meta-dims'),
  artboardCvdPill: document.getElementById('artboard-cvd-pill'),
  rulerTop: document.getElementById('ruler-top'),
  rulerLeft: document.getElementById('ruler-left'),
  artboardFrame: document.getElementById('artboard-frame'),
  figureHost: document.getElementById('figure-host'),
  selectionRing: document.getElementById('selection-ring'),
  selectionTag: document.getElementById('selection-tag'),
  hudStats: document.getElementById('hud-stats'),
  undoBtn: document.getElementById('undo-btn'),
  redoBtn: document.getElementById('redo-btn'),
  zoomOutBtn: document.getElementById('zoom-out-btn'),
  zoomFitBtn: document.getElementById('zoom-fit-btn'),
  zoomInBtn: document.getElementById('zoom-in-btn'),
  fontModePicker: document.getElementById('font-mode-picker'),
  fontScaleRange: document.getElementById('font-scale-range'),
  fontScaleVal: document.getElementById('font-scale-val'),
  tickDirPicker: document.getElementById('tick-dir-picker'),
  legendPosSelect: document.getElementById('legend-pos-select'),
  toggleGridlines: document.getElementById('toggle-gridlines'),
  toggleBoxFrame: document.getElementById('toggle-boxframe'),
  errorModePicker: document.getElementById('error-mode-picker'),
  toggleDots: document.getElementById('toggle-dots'),
  toggleSig: document.getElementById('toggle-sig'),
  toggleBand: document.getElementById('toggle-band'),
  cvdPicker: document.getElementById('cvd-picker'),
  cvdMeta: document.getElementById('cvd-meta'),
  exportModal: document.getElementById('export-modal'),
  exportCloseBtn: document.getElementById('export-close-btn'),
  exportPreviewStrip: document.getElementById('export-preview-strip'),
  exportMetaSummary: document.getElementById('export-meta-summary'),
  pngDimsLabel: document.getElementById('png-dims-label'),
  exportIncludeCvd: document.getElementById('export-include-cvd'),
  btnExportSvg: document.getElementById('btn-export-svg'),
  btnExportPng: document.getElementById('btn-export-png'),
  btnCopyLatex: document.getElementById('btn-copy-latex'),
  latexOutput: document.getElementById('latex-output'),
  exportToast: document.getElementById('export-toast')
};

/* ---------- Initialization ---------- */
function populateStaticControls() {
  els.panelTypeSelect.innerHTML = CHART_TYPES
    .map((t) => `<option value="${t.id}">${t.label}</option>`)
    .join('');

  els.paletteMenu.innerHTML = Object.values(PALETTES)
    .map((p) => {
      const dots = p.colors.slice(0, 4).map((c) => `<span class="swatch-dot" style="background:${c}"></span>`).join('');
      const badge = p.badge === 'CVD-Safe' ? '<span class="cvd-tag">CVD</span>' : '';
      return `<button type="button" class="popover-item" role="menuitem" data-palette="${p.id}">
        <span class="palette-card-left"><span class="swatch-row">${dots}</span><span>${p.name}</span></span>
        ${badge}
      </button>`;
    }).join('');

  els.paletteSwatchesPanel.innerHTML = Object.values(PALETTES)
    .map((p) => {
      const bars = p.colors.slice(0, 5).map((c) => `<i style="background:${c}"></i>`).join('');
      const badge = p.badge === 'CVD-Safe' ? '<span class="cvd-tag">CVD</span>' : '';
      return `<button type="button" class="palette-card" data-palette="${p.id}">
        <span class="palette-card-left"><span>${p.name}</span>${badge}</span>
        <span class="palette-bars">${bars}</span>
      </button>`;
    }).join('');
}

/* ---------- Rendering ---------- */
function computeDisplaySize() {
  const format = ARTBOARD_FORMATS[state.artboard] || ARTBOARD_FORMATS.double;
  const stageRect = els.canvasStage.getBoundingClientRect();
  const availW = Math.max(320, stageRect.width - 72);
  const availH = Math.max(240, stageRect.height - 110);
  const aspect = format.viewW / format.viewH;

  let w = availW;
  let h = w / aspect;
  if (h > availH) {
    h = availH;
    w = h * aspect;
  }
  w = Math.round(Math.min(w, 920));
  h = Math.round(w / aspect);
  return { w, h, format };
}

function renderRulers(dispW, dispH, format) {
  const widthMm = format.widthMm;
  const heightMm = Math.round(widthMm * (format.viewH / format.viewW));

  els.rulerTop.style.width = `${dispW}px`;
  els.rulerTop.style.height = '18px';
  els.rulerLeft.style.width = '18px';
  els.rulerLeft.style.height = `${dispH}px`;

  const stepMinor = widthMm <= 100 ? 5 : 10;
  const stepMajor = widthMm <= 100 ? 20 : 40;

  let topHtml = '';
  for (let mm = 0; mm <= widthMm; mm += stepMinor) {
    const left = (mm / widthMm) * dispW;
    const isMajor = mm % stepMajor === 0;
    const h = isMajor ? 9 : 4;
    topHtml += `<div class="r-tick-h" style="left:${left.toFixed(1)}px;height:${h}px">${isMajor && mm < widthMm - 8 ? `<span>${mm}</span>` : ''}</div>`;
  }
  els.rulerTop.innerHTML = topHtml;

  let leftHtml = '';
  for (let mm = 0; mm <= heightMm; mm += stepMinor) {
    const top = (mm / heightMm) * dispH;
    const isMajor = mm % stepMajor === 0;
    const w = isMajor ? 9 : 4;
    leftHtml += `<div class="r-tick-v" style="top:${top.toFixed(1)}px;width:${w}px">${isMajor && mm > 0 && mm < heightMm - 10 ? `<span>${mm}</span>` : ''}</div>`;
  }
  els.rulerLeft.innerHTML = leftHtml;
}

function renderArtboard() {
  const { w, h, format } = computeDisplaySize();
  els.artboardFrame.style.width = `${w}px`;
  els.artboardFrame.style.height = `${h}px`;
  els.artboardAssembly.style.transform = `scale(${zoom})`;
  renderRulers(w, h, format);

  lastRender = renderFigureSVG(state, { applyCvd: true, includeBackground: true });
  els.figureHost.innerHTML = lastRender.svg;

  // Bind click-to-select on rendered SVG panels
  els.figureHost.querySelectorAll('.pa-panel').forEach((node) => {
    node.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const pid = node.getAttribute('data-panel-id');
      if (pid && pid !== state.selectedPanelId) {
        state.selectedPanelId = pid;
        persistState();
        syncPanelList();
        syncInspectorFields();
        updateSelectionOverlay();
      }
    });
  });

  // Update metadata labels
  const journal = JOURNAL_PRESETS[state.journal] || JOURNAL_PRESETS.nature;
  const heightMm = Math.round(format.widthMm * (format.viewH / format.viewW));
  els.artboardMetaTitle.textContent = state.title;
  els.artboardMetaDims.textContent = `${format.widthMm} × ${heightMm} mm · ${journal.name}`;

  const cvdInfo = CVD_FILTERS[state.cvd] || CVD_FILTERS.none;
  if (state.cvd !== 'none') {
    els.artboardCvdPill.hidden = false;
    els.artboardCvdPill.textContent = `${cvdInfo.label.split(' ')[0]} preview`;
  } else {
    els.artboardCvdPill.hidden = true;
  }

  // Update HUD summary stats dynamically from live engine output
  const parts = [];
  for (const s of lastRender.statsSummary) {
    if (s.type === 'scatter' && Number.isFinite(s.r2)) parts.push(`R² = ${s.r2.toFixed(2)}`);
    else if (s.type === 'roc' && Number.isFinite(s.topAuc)) parts.push(`AUC ${s.topAuc.toFixed(2)}`);
    else if (s.type === 'heatmap') parts.push(s.label);
  }
  els.hudStats.textContent = parts.slice(0, 3).join(' · ') || `${state.panels.length} panels`;

  updateSelectionOverlay();
}

function updateSelectionOverlay() {
  if (!lastRender) return;
  const idx = state.panels.findIndex((p) => p.id === state.selectedPanelId);
  if (idx < 0 || !lastRender.boxes[idx]) {
    els.selectionRing.style.opacity = '0';
    return;
  }
  const box = lastRender.boxes[idx];
  const rect = els.artboardFrame.getBoundingClientRect();
  const dispW = rect.width / zoom;
  const dispH = rect.height / zoom;
  const sx = dispW / lastRender.viewW;
  const sy = dispH / lastRender.viewH;
  const panel = state.panels[idx];
  const preset = JOURNAL_PRESETS[state.journal] || JOURNAL_PRESETS.nature;
  const tag = preset.panelTagFormat(PANEL_LETTERS[idx] || String(idx + 1));
  const chartMeta = CHART_TYPES.find((t) => t.id === panel.type);

  els.selectionRing.style.opacity = '1';
  els.selectionRing.style.left = `${(box.x * sx - 4).toFixed(1)}px`;
  els.selectionRing.style.top = `${(box.y * sy - 4).toFixed(1)}px`;
  els.selectionRing.style.width = `${(box.width * sx + 8).toFixed(1)}px`;
  els.selectionRing.style.height = `${(box.height * sy + 8).toFixed(1)}px`;
  els.selectionTag.textContent = `Panel ${tag} · ${chartMeta ? chartMeta.short : panel.type}`;
}

function syncPanelList() {
  const preset = JOURNAL_PRESETS[state.journal] || JOURNAL_PRESETS.nature;
  els.panelCountLabel.textContent = `${state.panels.length} panel${state.panels.length === 1 ? '' : 's'}`;
  els.panelList.innerHTML = state.panels.map((p, idx) => {
    const tag = preset.panelTagFormat(PANEL_LETTERS[idx] || String(idx + 1));
    const chartMeta = CHART_TYPES.find((c) => c.id === p.type);
    const parsed = parseCSV(p.csv);
    const selected = p.id === state.selectedPanelId;
    return `<div class="panel-item${selected ? ' is-selected' : ''}" role="option" aria-selected="${selected}" data-panel-id="${p.id}">
      <span class="panel-tag-chip">${tag.replace(/[()]/g, '')}</span>
      <div class="panel-item-body">
        <span class="panel-item-title">${escapeHtml(p.title || 'Untitled panel')}</span>
        <span class="panel-item-sub">${chartMeta ? chartMeta.short : p.type} · ${parsed.rows.length} rows</span>
      </div>
      <div class="panel-item-actions">
        ${idx > 0 ? `<button type="button" class="tiny-icon-btn" data-act="up" data-id="${p.id}" title="Move up" aria-label="Move panel up">↑</button>` : ''}
        ${idx < state.panels.length - 1 ? `<button type="button" class="tiny-icon-btn" data-act="down" data-id="${p.id}" title="Move down" aria-label="Move panel down">↓</button>` : ''}
        ${state.panels.length > 1 ? `<button type="button" class="tiny-icon-btn" data-act="del" data-id="${p.id}" title="Remove panel" aria-label="Remove panel">×</button>` : ''}
      </div>
    </div>`;
  }).join('');

  els.panelList.querySelectorAll('.panel-item').forEach((el) => {
    el.addEventListener('click', () => {
      state.selectedPanelId = el.getAttribute('data-panel-id');
      persistState();
      syncPanelList();
      syncInspectorFields();
      updateSelectionOverlay();
    });
  });

  els.panelList.querySelectorAll('[data-act]').forEach((btn) => {
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const act = btn.getAttribute('data-act');
      const id = btn.getAttribute('data-id');
      const idx = state.panels.findIndex((p) => p.id === id);
      if (idx < 0) return;
      pushHistory();
      if (act === 'del' && state.panels.length > 1) {
        state.panels.splice(idx, 1);
        if (state.selectedPanelId === id) state.selectedPanelId = state.panels[Math.max(0, idx - 1)].id;
      } else if (act === 'up' && idx > 0) {
        [state.panels[idx - 1], state.panels[idx]] = [state.panels[idx], state.panels[idx - 1]];
      } else if (act === 'down' && idx < state.panels.length - 1) {
        [state.panels[idx], state.panels[idx + 1]] = [state.panels[idx + 1], state.panels[idx]];
      }
      persistState();
      syncAllUI();
    });
  });
}

function syncInspectorFields() {
  const panel = getSelectedPanel();
  if (!panel) return;
  const idx = state.panels.indexOf(panel);
  const preset = JOURNAL_PRESETS[state.journal] || JOURNAL_PRESETS.nature;
  const tag = preset.panelTagFormat(PANEL_LETTERS[idx] || String(idx + 1));

  els.selectedPanelHeading.textContent = `Panel ${tag}`;
  els.panelTypeSelect.value = panel.type;
  els.panelTitleInput.value = panel.title || '';
  els.panelXLabelInput.value = panel.xLabel || '';
  els.panelYLabelInput.value = panel.yLabel || '';
  if (document.activeElement !== els.panelCsvInput) {
    els.panelCsvInput.value = panel.csv || '';
  }
  updateCsvStatus(panel.csv);
}

function updateCsvStatus(csvText) {
  const parsed = parseCSV(csvText);
  if (!parsed.headers.length || !parsed.rows.length) {
    els.csvStatusBadge.textContent = 'Need rows';
    els.csvStatusBadge.classList.add('is-error');
  } else {
    els.csvStatusBadge.textContent = `${parsed.rows.length} rows · ${parsed.headers.length} cols`;
    els.csvStatusBadge.classList.remove('is-error');
  }
}

function syncToolbarAndProps() {
  document.documentElement.setAttribute('data-theme', state.themeMode || 'light');
  els.demoSelect.value = state.projectId || 'benchmark';

  setActiveButton(els.journalPicker, 'data-journal', state.journal);
  setActiveButton(els.layoutPicker, 'data-layout', state.layout);
  setActiveButton(els.artboardPicker, 'data-artboard', state.artboard);
  setActiveButton(els.fontModePicker, 'data-font', state.style.fontMode);
  setActiveButton(els.tickDirPicker, 'data-tick', state.style.tickDirection);
  setActiveButton(els.errorModePicker, 'data-err', state.style.errorMode);
  setActiveButton(els.cvdPicker, 'data-cvd', state.cvd);

  const pal = PALETTES[state.palette] || PALETTES.npg;
  els.paletteTriggerLabel.textContent = pal.name;
  els.paletteBadgeMeta.textContent = pal.badge;
  els.paletteTriggerDots.innerHTML = pal.colors.slice(0, 3)
    .map((c) => `<span class="swatch-dot" style="background:${c}"></span>`).join('');
  els.paletteMenu.querySelectorAll('[data-palette]').forEach((el) => {
    el.classList.toggle('is-active', el.getAttribute('data-palette') === state.palette);
  });
  els.paletteSwatchesPanel.querySelectorAll('[data-palette]').forEach((el) => {
    el.classList.toggle('is-active', el.getAttribute('data-palette') === state.palette);
  });

  els.fontScaleRange.value = String(state.style.fontScale || 1);
  els.fontScaleVal.textContent = `${Math.round((state.style.fontScale || 1) * 100)}%`;
  els.legendPosSelect.value = state.style.legendPosition || 'top';
  els.toggleGridlines.checked = Boolean(state.style.gridlines);
  els.toggleBoxFrame.checked = Boolean(state.style.boxFrame);
  els.toggleDots.checked = Boolean(state.style.showDots);
  els.toggleSig.checked = Boolean(state.style.showSignificance);
  els.toggleBand.checked = Boolean(state.style.showConfidenceBand);

  const cvdInfo = CVD_FILTERS[state.cvd] || CVD_FILTERS.none;
  els.cvdMeta.textContent = cvdInfo.shortLabel;
  els.cvdQuickBtn.setAttribute('aria-pressed', String(state.cvd !== 'none'));
  els.zoomFitBtn.textContent = `${Math.round(zoom * 100)}%`;
  updateUndoButtons();
}

function setActiveButton(container, attr, value) {
  if (!container) return;
  container.querySelectorAll(`[${attr}]`).forEach((btn) => {
    btn.classList.toggle('is-active', btn.getAttribute(attr) === value);
  });
}

function syncAllUI() {
  syncToolbarAndProps();
  syncPanelList();
  syncInspectorFields();
  renderArtboard();
  if (!els.exportModal.hidden) updateExportModalPreview();
}

/* ---------- Export Modal ---------- */
function openExportModal() {
  els.exportToast.textContent = '';
  els.exportIncludeCvd.checked = false;
  els.exportModal.hidden = false;
  updateExportModalPreview();
}

function closeExportModal() {
  els.exportModal.hidden = true;
}

function updateExportModalPreview() {
  const applyCvd = els.exportIncludeCvd.checked;
  const rendered = renderFigureSVG(state, { applyCvd, includeBackground: true });
  els.exportPreviewStrip.innerHTML = rendered.svg;
  const dims = getPrintDimensionsPx(state.artboard, rendered.viewW, rendered.viewH, 300);
  els.pngDimsLabel.textContent = `${dims.widthPx} × ${dims.heightPx} px (${dims.widthMm} × ${dims.heightMm} mm)`;
  els.exportMetaSummary.textContent = `${JOURNAL_PRESETS[state.journal].name} preset · ${PALETTES[state.palette].name} palette · ${dims.widthMm} mm wide`;
  els.latexOutput.textContent = buildLatexSnippet(state);
}

/* ---------- Event Wiring ---------- */
function bindEvents() {
  // Demo project switcher
  els.demoSelect.addEventListener('change', () => {
    pushHistory();
    const keepTheme = state.themeMode;
    state = makeDefaultState(els.demoSelect.value);
    state.themeMode = keepTheme;
    persistState();
    syncAllUI();
  });

  // Journal presets apply coordinated typographic defaults
  els.journalPicker.querySelectorAll('[data-journal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-journal');
      const preset = JOURNAL_PRESETS[id];
      if (!preset) return;
      pushHistory();
      state.journal = id;
      state.style.tickDirection = preset.tickDirection;
      state.style.boxFrame = preset.boxFrame;
      state.style.gridlines = preset.gridlines;
      state.style.fontMode = 'auto';
      persistState();
      syncAllUI();
    });
  });

  // Palette menu dropdown toggle
  els.paletteTrigger.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const open = els.paletteMenu.hidden;
    els.paletteMenu.hidden = !open;
    els.paletteTrigger.setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('click', () => {
    els.paletteMenu.hidden = true;
    els.paletteTrigger.setAttribute('aria-expanded', 'false');
  });

  const handlePaletteSelect = (id) => {
    if (!PALETTES[id]) return;
    pushHistory();
    state.palette = id;
    els.paletteMenu.hidden = true;
    els.paletteTrigger.setAttribute('aria-expanded', 'false');
    persistState();
    syncAllUI();
  };
  els.paletteMenu.querySelectorAll('[data-palette]').forEach((btn) => {
    btn.addEventListener('click', () => handlePaletteSelect(btn.getAttribute('data-palette')));
  });
  els.paletteSwatchesPanel.querySelectorAll('[data-palette]').forEach((btn) => {
    btn.addEventListener('click', () => handlePaletteSelect(btn.getAttribute('data-palette')));
  });

  // Layout picker
  els.layoutPicker.querySelectorAll('[data-layout]').forEach((btn) => {
    btn.addEventListener('click', () => {
      pushHistory();
      state.layout = btn.getAttribute('data-layout');
      persistState();
      syncAllUI();
    });
  });

  // Artboard size picker
  els.artboardPicker.querySelectorAll('[data-artboard]').forEach((btn) => {
    btn.addEventListener('click', () => {
      pushHistory();
      state.artboard = btn.getAttribute('data-artboard');
      persistState();
      syncAllUI();
    });
  });

  // Add panel
  els.addPanelBtn.addEventListener('click', () => {
    if (state.panels.length >= 6) return;
    pushHistory();
    const nextType = CHART_TYPES[state.panels.length % CHART_TYPES.length];
    const id = `p-${Date.now().toString(36)}`;
    state.panels.push({
      id,
      type: nextType.id,
      title: `New ${nextType.short.toLowerCase()} panel`,
      xLabel: '',
      yLabel: '',
      csv: DEFAULT_CSV_BY_TYPE[nextType.id]
    });
    state.selectedPanelId = id;
    persistState();
    syncAllUI();
  });

  // Panel properties
  els.panelTypeSelect.addEventListener('change', () => {
    const panel = getSelectedPanel();
    if (!panel) return;
    pushHistory();
    const newType = els.panelTypeSelect.value;
    panel.type = newType;
    panel.csv = DEFAULT_CSV_BY_TYPE[newType];
    if (newType === 'roc') {
      panel.xLabel = 'False positive rate';
      panel.yLabel = 'True positive rate';
    } else if (newType === 'heatmap') {
      panel.xLabel = '';
      panel.yLabel = '';
    }
    els.panelCsvInput.value = panel.csv;
    persistState();
    syncAllUI();
  });

  els.panelTitleInput.addEventListener('input', () => {
    const panel = getSelectedPanel();
    if (!panel) return;
    panel.title = els.panelTitleInput.value;
    persistState();
    syncPanelList();
    renderArtboard();
  });

  els.panelXLabelInput.addEventListener('input', () => {
    const panel = getSelectedPanel();
    if (!panel) return;
    panel.xLabel = els.panelXLabelInput.value;
    persistState();
    renderArtboard();
  });

  els.panelYLabelInput.addEventListener('input', () => {
    const panel = getSelectedPanel();
    if (!panel) return;
    panel.yLabel = els.panelYLabelInput.value;
    persistState();
    renderArtboard();
  });

  // Live CSV editor with subtle debounce for 60fps typing
  els.panelCsvInput.addEventListener('input', () => {
    const panel = getSelectedPanel();
    if (!panel) return;
    const text = els.panelCsvInput.value;
    panel.csv = text;
    updateCsvStatus(text);
    clearTimeout(csvDebounceTimer);
    csvDebounceTimer = setTimeout(() => {
      persistState();
      syncPanelList();
      renderArtboard();
    }, 60);
  });

  // Sample CSV & local file import
  els.csvSampleBtn.addEventListener('click', () => {
    const panel = getSelectedPanel();
    if (!panel) return;
    pushHistory();
    panel.csv = DEFAULT_CSV_BY_TYPE[panel.type] || DEFAULT_CSV_BY_TYPE.bar;
    els.panelCsvInput.value = panel.csv;
    persistState();
    syncAllUI();
  });

  els.csvFileInput.addEventListener('change', async () => {
    const file = els.csvFileInput.files?.[0];
    if (!file) return;
    const text = await file.text();
    const panel = getSelectedPanel();
    if (!panel) return;
    pushHistory();
    panel.csv = text;
    els.panelCsvInput.value = text;
    els.csvFileInput.value = '';
    persistState();
    syncAllUI();
  });

  // Right properties
  els.fontModePicker.querySelectorAll('[data-font]').forEach((btn) => {
    btn.addEventListener('click', () => {
      pushHistory();
      state.style.fontMode = btn.getAttribute('data-font');
      persistState();
      syncAllUI();
    });
  });

  els.fontScaleRange.addEventListener('input', () => {
    state.style.fontScale = Number(els.fontScaleRange.value);
    els.fontScaleVal.textContent = `${Math.round(state.style.fontScale * 100)}%`;
    persistState();
    renderArtboard();
  });

  els.tickDirPicker.querySelectorAll('[data-tick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      pushHistory();
      state.style.tickDirection = btn.getAttribute('data-tick');
      persistState();
      syncAllUI();
    });
  });

  els.legendPosSelect.addEventListener('change', () => {
    pushHistory();
    state.style.legendPosition = els.legendPosSelect.value;
    persistState();
    syncAllUI();
  });

  els.toggleGridlines.addEventListener('change', () => {
    pushHistory();
    state.style.gridlines = els.toggleGridlines.checked;
    persistState();
    syncAllUI();
  });

  els.toggleBoxFrame.addEventListener('change', () => {
    pushHistory();
    state.style.boxFrame = els.toggleBoxFrame.checked;
    persistState();
    syncAllUI();
  });

  els.errorModePicker.querySelectorAll('[data-err]').forEach((btn) => {
    btn.addEventListener('click', () => {
      pushHistory();
      state.style.errorMode = btn.getAttribute('data-err');
      persistState();
      syncAllUI();
    });
  });

  els.toggleDots.addEventListener('change', () => {
    pushHistory();
    state.style.showDots = els.toggleDots.checked;
    persistState();
    syncAllUI();
  });

  els.toggleSig.addEventListener('change', () => {
    pushHistory();
    state.style.showSignificance = els.toggleSig.checked;
    persistState();
    syncAllUI();
  });

  els.toggleBand.addEventListener('change', () => {
    pushHistory();
    state.style.showConfidenceBand = els.toggleBand.checked;
    persistState();
    syncAllUI();
  });

  // Colorblind preview simulation
  els.cvdPicker.querySelectorAll('[data-cvd]').forEach((btn) => {
    btn.addEventListener('click', () => {
      pushHistory();
      state.cvd = btn.getAttribute('data-cvd');
      persistState();
      syncAllUI();
    });
  });

  els.cvdQuickBtn.addEventListener('click', () => {
    pushHistory();
    state.cvd = state.cvd === 'none' ? 'deuteranopia' : 'none';
    persistState();
    syncAllUI();
  });

  // Theme studio toggle
  els.themeToggleBtn.addEventListener('click', () => {
    state.themeMode = state.themeMode === 'dark' ? 'light' : 'dark';
    persistState();
    syncToolbarAndProps();
  });

  // Zoom & Undo/Redo
  els.undoBtn.addEventListener('click', undo);
  els.redoBtn.addEventListener('click', redo);
  els.zoomOutBtn.addEventListener('click', () => {
    zoom = Math.max(0.7, Number((zoom - 0.1).toFixed(2)));
    syncToolbarAndProps();
    els.artboardAssembly.style.transform = `scale(${zoom})`;
  });
  els.zoomInBtn.addEventListener('click', () => {
    zoom = Math.min(1.4, Number((zoom + 0.1).toFixed(2)));
    syncToolbarAndProps();
    els.artboardAssembly.style.transform = `scale(${zoom})`;
  });
  els.zoomFitBtn.addEventListener('click', () => {
    zoom = 1;
    syncToolbarAndProps();
    els.artboardAssembly.style.transform = 'scale(1)';
  });

  // Export modal
  els.exportOpenBtn.addEventListener('click', openExportModal);
  els.exportCloseBtn.addEventListener('click', closeExportModal);
  els.exportModal.addEventListener('click', (ev) => {
    if (ev.target === els.exportModal) closeExportModal();
  });
  els.exportIncludeCvd.addEventListener('change', updateExportModalPreview);

  els.btnExportSvg.addEventListener('click', () => {
    const res = exportVectorSVG(state, { applyCvd: els.exportIncludeCvd.checked });
    els.exportToast.textContent = `Downloaded ${res.filename} (${(res.bytes / 1024).toFixed(1)} KB vector SVG)`;
  });

  els.btnExportPng.addEventListener('click', async () => {
    try {
      const res = await exportPrintPNG(state, { dpi: 300, applyCvd: els.exportIncludeCvd.checked });
      els.exportToast.textContent = `Downloaded ${res.filename} (${res.widthPx}×${res.heightPx} px, 300 DPI)`;
    } catch (err) {
      els.exportToast.textContent = `Export failed: ${err.message}`;
    }
  });

  els.btnCopyLatex.addEventListener('click', async () => {
    const snippet = buildLatexSnippet(state);
    try {
      await navigator.clipboard.writeText(snippet);
      els.exportToast.textContent = 'Copied LaTeX figure snippet to clipboard.';
    } catch {
      els.exportToast.textContent = 'Select snippet above to copy.';
    }
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (ev) => {
    const tag = ev.target?.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if (ev.key === 'Escape' && !els.exportModal.hidden) {
      closeExportModal();
      return;
    }
    if (!typing && (ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'z') {
      ev.preventDefault();
      if (ev.shiftKey) redo();
      else undo();
    } else if (!typing && ev.key.toLowerCase() === 'e' && !ev.metaKey && !ev.ctrlKey) {
      openExportModal();
    }
  });

  window.addEventListener('resize', () => {
    renderArtboard();
  });
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Boot
populateStaticControls();
bindEvents();
syncAllUI();
