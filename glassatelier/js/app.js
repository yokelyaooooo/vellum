/**
 * glassatelier — Interactive App Controller
 * Connects procedural wallpapers, real-time CSS/SVG Liquid Glass physics,
 * 12 interactive iOS 26 / macOS Tahoe components, and 4-target code exporter.
 */

import {
  DEFAULT_PARAMS,
  PRESETS,
  EXPORT_FORMATS,
  clampParams,
  deriveGlassTokens,
  generateCode,
  highlightCode,
} from './codegen.js';
import { WALLPAPERS, renderWallpaper } from './wallpapers.js';
import { COMPONENTS, renderCanvasView } from './components.js';

const STORAGE_KEY = 'glassatelier.v1';

const state = {
  params: { ...DEFAULT_PARAMS },
  wallpaperId: 'tahoe-dusk',
  surfaceMode: 'auto', // 'auto' | 'light' | 'dark'
  activeComponent: 'stage',
  exportFormat: 'css',
  exporterOpen: false,
  inspectorOpen: true,
  // Component micro-states
  isPlaying: true,
  trackIndex: 0,
  mediaTime: 86,
  spotlightQuery: '',
  segmentedIndex: 0,
  dismissedNotifs: 0,
  sentMessages: [],
  following: false,
  demoSlider: 68,
  navTab: 0,
  modalCopied: false,
};

let toastTimer = null;
let playbackTimer = null;

const $ = (sel) => document.querySelector(sel);

function resolveSurface() {
  if (state.surfaceMode === 'light' || state.surfaceMode === 'dark') {
    return state.surfaceMode;
  }
  const wp = WALLPAPERS.find((w) => w.id === state.wallpaperId);
  return wp ? wp.surface : 'dark';
}

function showToast(message) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2100);
}

function persistState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        params: state.params,
        wallpaperId: state.wallpaperId,
        surfaceMode: state.surfaceMode,
        exportFormat: state.exportFormat,
      })
    );
  } catch {
    // Ignore storage quota/privacy restrictions
  }
}

function hydrateState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (saved && typeof saved === 'object') {
      if (saved.params) state.params = clampParams(saved.params);
      if (WALLPAPERS.some((w) => w.id === saved.wallpaperId)) {
        state.wallpaperId = saved.wallpaperId;
      }
      if (['auto', 'light', 'dark'].includes(saved.surfaceMode)) {
        state.surfaceMode = saved.surfaceMode;
      }
      if (EXPORT_FORMATS.some((f) => f.id === saved.exportFormat)) {
        state.exportFormat = saved.exportFormat;
      }
    }
  } catch {
    // Ignore malformed saved state
  }
}

function formatSliderOutput(param, val) {
  if (param === 'blur' || param === 'radius') return `${Math.round(val)}px`;
  if (param === 'saturation') return `${Math.round(val)}%`;
  if (param === 'hue' || param === 'edgeAngle') return `${Math.round(val)}°`;
  if (param === 'opacity' || param === 'specular' || param === 'shadowDepth') {
    return `${Math.round(val * 100)}%`;
  }
  return String(Math.round(val));
}

function applyPhysicsToDOM() {
  const surface = resolveSurface();
  state.params = clampParams({ ...state.params, surface });
  const t = deriveGlassTokens(state.params);
  const p = t.params;
  const root = document.documentElement;

  root.setAttribute('data-surface', surface);
  root.style.setProperty('--glass-blur', `${p.blur}px`);
  root.style.setProperty('--glass-sat', `${p.saturation}%`);
  root.style.setProperty('--glass-bright', String(p.brightness));
  root.style.setProperty('--glass-radius', `${p.radius}px`);
  root.style.setProperty('--glass-angle', `${p.edgeAngle}deg`);
  root.style.setProperty('--glass-bg', t.bgRgba);
  root.style.setProperty('--glass-tint', t.tintRgba);
  root.style.setProperty('--glass-spec-fill', `rgba(255, 255, 255, ${(0.08 + p.specular * (t.isLight ? 0.24 : 0.14)).toFixed(3)})`);
  root.style.setProperty('--glass-border', t.borderRgba);
  root.style.setProperty('--glass-rim-top', t.rimTopRgba);
  root.style.setProperty('--glass-rim-side', t.rimSideRgba);
  root.style.setProperty('--glass-chromatic', t.chromaticRgba);
  root.style.setProperty('--glass-complement', t.complementRgba);
  root.style.setProperty('--glass-shadow-ambient', t.ambientShadow);
  root.style.setProperty('--glass-shadow-contact', t.contactShadow);
  root.style.setProperty('--glass-inner-hi', t.innerHighlight);
  root.style.setProperty('--glass-inner-glow', t.innerGlow);
  root.style.setProperty('--glass-inner-depth', t.innerDepth);

  // Real SVG <feDisplacementMap> update
  const mapEl = $('#refract-map');
  if (mapEl) {
    mapEl.setAttribute('scale', String(t.effectiveRefraction));
  }
  const turbEl = $('#refract-turbulence');
  if (turbEl) {
    const freq = (0.005 + (p.refraction / 60) * 0.009).toFixed(4);
    turbEl.setAttribute('baseFrequency', `${freq} ${(Number(freq) * 1.25).toFixed(4)}`);
  }

  const filterExpr = t.effectiveRefraction > 0
    ? `url(#liquid-refraction) ${t.backdropFilter}`
    : t.backdropFilter;
  root.style.setProperty('--glass-backdrop', filterExpr);
  root.style.setProperty('--glass-backdrop-webkit', t.backdropFilter);

  // Sync inspector controls
  document.querySelectorAll('[data-param]').forEach((input) => {
    const key = input.dataset.param;
    const val = p[key];
    if (document.activeElement !== input) {
      input.value = String(val);
    }
    const min = Number(input.min);
    const max = Number(input.max);
    const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
    input.style.setProperty('--pct', `${pct.toFixed(1)}%`);
    const out = document.getElementById(`o-${key}`);
    if (out) out.textContent = formatSliderOutput(key, val);
  });

  const refractBtn = $('#btn-refraction-toggle');
  if (refractBtn) {
    refractBtn.classList.toggle('is-on', p.refractionEnabled);
    refractBtn.setAttribute('aria-checked', String(p.refractionEnabled));
  }

  const presetMeta = PRESETS.find((pr) => pr.id === p.presetId);
  const presetName = presetMeta ? presetMeta.name : 'Custom Material';
  const presetTitleEl = $('#inspector-preset-name');
  if (presetTitleEl) presetTitleEl.textContent = presetName;
  const exportBadge = $('#export-preset-badge');
  if (exportBadge) exportBadge.textContent = presetName;

  const surfacePill = $('#surface-pill');
  if (surfacePill) surfacePill.textContent = surface === 'light' ? 'Light Glass' : 'Dark Glass';

  const surfaceModeLabel = $('#surface-mode-label');
  if (surfaceModeLabel) {
    surfaceModeLabel.textContent =
      state.surfaceMode === 'auto' ? 'Auto' : state.surfaceMode === 'light' ? 'Light' : 'Dark';
  }

  document.querySelectorAll('.preset-chip').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.presetId === p.presetId);
  });

  updateExporterCode();
  persistState();
}

function updateExporterCode() {
  const codeEl = $('#code-output');
  if (!codeEl) return;
  const fmt = EXPORT_FORMATS.find((f) => f.id === state.exportFormat) || EXPORT_FORMATS[0];
  const rawCode = generateCode(fmt.id, state.params, {
    className: 'liquid-glass',
    componentName: 'LiquidGlassCard',
    viewName: 'LiquidGlassCard',
  });
  codeEl.innerHTML = highlightCode(rawCode, fmt.lang);
}

function renderTopControls() {
  const swatchRow = $('#wallpaper-swatches');
  if (swatchRow) {
    swatchRow.innerHTML = WALLPAPERS.map(
      (wp) => `<button type="button" class="wp-swatch ${wp.id === state.wallpaperId ? 'is-active' : ''}" data-wallpaper="${wp.id}" style="background:${wp.swatch}" title="${wp.name}" aria-label="${wp.name} wallpaper"></button>`
    ).join('');
  }
  const wpObj = WALLPAPERS.find((w) => w.id === state.wallpaperId);
  const wpLabel = $('#wallpaper-label');
  if (wpLabel && wpObj) wpLabel.textContent = wpObj.name;

  const compTabs = $('#component-tabs');
  if (compTabs) {
    compTabs.innerHTML = COMPONENTS.map(
      (c) => `<button type="button" class="gallery-tab ${c.id === state.activeComponent ? 'is-active' : ''}" data-comp="${c.id}">${c.label}</button>`
    ).join('');
  }

  const presetGrid = $('#preset-grid');
  if (presetGrid) {
    presetGrid.innerHTML = PRESETS.map(
      (pr) => `<button type="button" class="preset-chip ${pr.id === state.params.presetId ? 'is-active' : ''}" data-preset-id="${pr.id}">
        <span class="preset-dot" style="background:${pr.swatch}"></span>
        <span>${pr.name}</span>
      </button>`
    ).join('');
  }

  const exportTabs = $('#export-tabs');
  if (exportTabs) {
    exportTabs.innerHTML = EXPORT_FORMATS.map(
      (f) => `<button type="button" role="tab" aria-selected="${f.id === state.exportFormat}" class="export-tab ${f.id === state.exportFormat ? 'is-active' : ''}" data-export-format="${f.id}">${f.label}</button>`
    ).join('');
  }
}

function renderStage() {
  const viewport = $('#stage-viewport');
  if (!viewport) return;
  viewport.innerHTML = renderCanvasView(state.activeComponent, state);
  bindDockPhysics();
  bindSpecularFollow();
}

function bindDockPhysics() {
  const track = document.querySelector('.dock-track');
  if (!track) return;
  const items = Array.from(track.querySelectorAll('.dock-item'));

  const reset = () => {
    items.forEach((it) => it.style.setProperty('--dock-scale', '1'));
  };

  track.addEventListener('pointermove', (e) => {
    const px = e.clientX;
    for (const it of items) {
      const rect = it.getBoundingClientRect();
      const center = rect.left + rect.width / 2;
      const dist = Math.abs(px - center);
      const radius = 148;
      if (dist >= radius) {
        it.style.setProperty('--dock-scale', '1');
      } else {
        const ratio = dist / radius;
        const scale = 1 + 0.44 * Math.pow(Math.cos((ratio * Math.PI) / 2), 1.65);
        it.style.setProperty('--dock-scale', scale.toFixed(3));
      }
    }
  });
  track.addEventListener('pointerleave', reset);
}

function bindSpecularFollow() {
  document.querySelectorAll('.specular-follow').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      card.style.setProperty('--sheen-x', `${x.toFixed(1)}%`);
      card.style.setProperty('--sheen-y', `${y.toFixed(1)}%`);
      card.style.setProperty('--sheen-opacity', '1');
    });
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--sheen-opacity', '0');
    });
  });
}

function setWallpaper(id) {
  if (!WALLPAPERS.some((w) => w.id === id)) return;
  state.wallpaperId = id;
  renderWallpaper($('#wallpaper-canvas'), id);
  renderTopControls();
  applyPhysicsToDOM();
}

function setExporterOpen(open) {
  state.exporterOpen = Boolean(open);
  const drawer = $('#exporter-drawer');
  const btn = $('#btn-open-exporter');
  if (drawer) drawer.hidden = !state.exporterOpen;
  if (btn) btn.setAttribute('aria-expanded', String(state.exporterOpen));
  if (state.exporterOpen) updateExporterCode();
}

function setInspectorOpen(open) {
  state.inspectorOpen = Boolean(open);
  document.body.classList.toggle('inspector-collapsed', !state.inspectorOpen);
  const btn = $('#btn-toggle-inspector');
  if (btn) {
    btn.classList.toggle('is-active', state.inspectorOpen);
    btn.setAttribute('aria-expanded', String(state.inspectorOpen));
  }
}

async function copyText(text, label = 'Copied to clipboard') {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    showToast(label);
  } catch {
    showToast('Copy ready in Code Exporter');
  }
}

function syncMediaPlayback() {
  clearInterval(playbackTimer);
  if (state.isPlaying) {
    playbackTimer = setInterval(() => {
      const durations = [248, 214, 282];
      const max = durations[state.trackIndex % durations.length];
      state.mediaTime = (state.mediaTime + 1) % max;
      const range = document.querySelector('[data-media-scrub]');
      const elapsed = document.querySelector('[data-media-elapsed]');
      if (range) {
        range.value = String(state.mediaTime);
        range.style.setProperty('--scrub', `${Math.round((state.mediaTime / max) * 100)}%`);
      }
      if (elapsed) {
        const m = Math.floor(state.mediaTime / 60);
        const s = String(state.mediaTime % 60).padStart(2, '0');
        elapsed.textContent = `${m}:${s}`;
      }
    }, 1000);
  }
}

function bindEvents() {
  // Wallpapers
  document.addEventListener('click', (e) => {
    const wpBtn = e.target.closest('[data-wallpaper]');
    if (wpBtn) {
      setWallpaper(wpBtn.dataset.wallpaper);
      return;
    }

    const compBtn = e.target.closest('[data-comp]');
    if (compBtn) {
      state.activeComponent = compBtn.dataset.comp;
      renderTopControls();
      renderStage();
      return;
    }

    const presetBtn = e.target.closest('[data-preset-id]');
    if (presetBtn) {
      const preset = PRESETS.find((p) => p.id === presetBtn.dataset.presetId);
      if (preset) {
        state.params = clampParams({
          ...preset.params,
          presetId: preset.id,
          surface: resolveSurface(),
        });
        applyPhysicsToDOM();
        showToast(`Applied ${preset.name}`);
      }
      return;
    }

    const fmtBtn = e.target.closest('[data-export-format]');
    if (fmtBtn) {
      state.exportFormat = fmtBtn.dataset.exportFormat;
      renderTopControls();
      updateExporterCode();
      return;
    }

    // Component interactions
    const mediaAction = e.target.closest('[data-media-action]');
    if (mediaAction) {
      const act = mediaAction.dataset.mediaAction;
      if (act === 'toggle') {
        state.isPlaying = !state.isPlaying;
        syncMediaPlayback();
      } else if (act === 'prev') {
        state.trackIndex = (state.trackIndex + 2) % 3;
        state.mediaTime = 0;
      } else if (act === 'next') {
        state.trackIndex = (state.trackIndex + 1) % 3;
        state.mediaTime = 0;
      }
      renderStage();
      return;
    }

    const segBtn = e.target.closest('[data-seg-index]');
    if (segBtn) {
      state.segmentedIndex = Number(segBtn.dataset.segIndex) || 0;
      const track = segBtn.closest('.segmented-track');
      if (track) track.style.setProperty('--seg-index', String(state.segmentedIndex));
      track?.querySelectorAll('.segmented-btn').forEach((b, i) => {
        b.classList.toggle('is-active', i === state.segmentedIndex);
        b.setAttribute('aria-selected', String(i === state.segmentedIndex));
      });
      return;
    }

    if (e.target.closest('[data-notif-dismiss]')) {
      state.dismissedNotifs = Math.min(3, state.dismissedNotifs + 1);
      renderStage();
      return;
    }
    if (e.target.closest('[data-notif-restore]')) {
      state.dismissedNotifs = 0;
      renderStage();
      return;
    }
    if (e.target.closest('[data-profile-follow]')) {
      state.following = !state.following;
      renderStage();
      return;
    }
    const navTabBtn = e.target.closest('[data-nav-tab]');
    if (navTabBtn) {
      state.navTab = Number(navTabBtn.dataset.navTab) || 0;
      renderStage();
      return;
    }
    const chipBtn = e.target.closest('[data-composer-chip]');
    if (chipBtn) {
      const ta = document.querySelector('[data-composer-input]');
      if (ta) {
        ta.value = `${ta.value ? ta.value + ' ' : ''}${chipBtn.dataset.composerChip}`;
        ta.focus();
      }
      return;
    }
    const dockBtn = e.target.closest('[data-dock-app]');
    if (dockBtn) {
      showToast(`Opened ${dockBtn.dataset.dockApp}`);
      return;
    }
    const spotCmd = e.target.closest('[data-spotlight-cmd]');
    if (spotCmd) {
      const cmd = spotCmd.dataset.spotlightCmd;
      if (cmd.includes('SwiftUI')) {
        state.exportFormat = 'swiftui';
        renderTopControls();
        setExporterOpen(true);
      } else if (cmd.includes('Cupertino')) {
        setWallpaper('cupertino-daylight');
      } else if (cmd.includes('Stage')) {
        state.activeComponent = 'stage';
        renderTopControls();
        renderStage();
      } else if (cmd.includes('Clear Ice')) {
        const p = PRESETS[0];
        state.params = clampParams({ ...p.params, presetId: p.id, surface: resolveSurface() });
        applyPhysicsToDOM();
      } else if (cmd.includes('Copy')) {
        copyText(generateCode('css', state.params), 'Copied Pure CSS tokens');
      } else if (cmd.includes('Refraction')) {
        state.params.refractionEnabled = !state.params.refractionEnabled;
        applyPhysicsToDOM();
      }
      return;
    }
    const menuBtn = e.target.closest('[data-menu-action]');
    if (menuBtn) {
      const act = menuBtn.dataset.menuAction;
      if (act === 'copy') copyText(generateCode('css', state.params), 'Copied Pure CSS tokens');
      else if (act === 'export') {
        state.exportFormat = 'swiftui';
        renderTopControls();
        setExporterOpen(true);
      } else if (act === 'refract') {
        state.params.refractionEnabled = !state.params.refractionEnabled;
        applyPhysicsToDOM();
      } else if (act === 'reset') {
        state.params = { ...DEFAULT_PARAMS, surface: resolveSurface() };
        applyPhysicsToDOM();
      } else {
        showToast('Material duplicated as custom preset');
      }
      return;
    }
    if (e.target.closest('[data-open-export]')) {
      setExporterOpen(true);
      return;
    }
    if (e.target.closest('[data-copy-quick]')) {
      state.modalCopied = true;
      copyText(generateCode('css', state.params), 'Copied CSS tokens');
      renderStage();
      setTimeout(() => {
        state.modalCopied = false;
        if (state.activeComponent === 'modal') renderStage();
      }, 1500);
    }
  });

  // Range sliders & Spotlight input
  document.addEventListener('input', (e) => {
    const param = e.target.dataset?.param;
    if (param) {
      state.params = clampParams({
        ...state.params,
        [param]: Number(e.target.value),
        presetId: 'custom',
        surface: resolveSurface(),
      });
      applyPhysicsToDOM();
      return;
    }
    if (e.target.matches('[data-media-scrub]')) {
      const val = Number(e.target.value);
      const max = Number(e.target.max) || 248;
      state.mediaTime = val;
      e.target.style.setProperty('--scrub', `${Math.round((val / max) * 100)}%`);
      const elapsed = document.querySelector('[data-media-elapsed]');
      if (elapsed) {
        const m = Math.floor(val / 60);
        const s = String(val % 60).padStart(2, '0');
        elapsed.textContent = `${m}:${s}`;
      }
      return;
    }
    if (e.target.matches('[data-spotlight-input]')) {
      state.spotlightQuery = e.target.value;
      const card = e.target.closest('.spotlight-card');
      const pos = e.target.selectionStart;
      if (card) {
        renderStage();
        const nextInput = document.querySelector('[data-spotlight-input]');
        if (nextInput) {
          nextInput.focus();
          nextInput.setSelectionRange(pos, pos);
        }
      }
      return;
    }
    if (e.target.matches('[data-demo-slider]')) {
      state.demoSlider = Number(e.target.value);
      const valEl = document.querySelector('[data-demo-slider-val]');
      const fillEl = document.querySelector('[data-demo-slider-fill]');
      if (valEl) valEl.textContent = `${state.demoSlider}%`;
      if (fillEl) fillEl.style.width = `${state.demoSlider}%`;
    }
  });

  // Composer form submit
  document.addEventListener('submit', (e) => {
    if (!e.target.matches('[data-composer-form]')) return;
    e.preventDefault();
    const ta = e.target.querySelector('[data-composer-input]');
    const text = ta?.value.trim();
    if (!text) return;
    state.sentMessages.push(text);
    renderStage();
    showToast('Prompt added to preview');
  });

  // Static shell buttons
  $('#btn-refraction-toggle')?.addEventListener('click', () => {
    state.params.refractionEnabled = !state.params.refractionEnabled;
    applyPhysicsToDOM();
  });

  $('#surface-toggle')?.addEventListener('click', () => {
    const order = ['auto', 'light', 'dark'];
    state.surfaceMode = order[(order.indexOf(state.surfaceMode) + 1) % order.length];
    applyPhysicsToDOM();
    showToast(`Surface mode: ${state.surfaceMode}`);
  });

  $('#btn-reset')?.addEventListener('click', () => {
    state.params = { ...DEFAULT_PARAMS, surface: resolveSurface() };
    applyPhysicsToDOM();
    showToast('Physics reset to Frosted Tahoe');
  });

  $('#btn-open-exporter')?.addEventListener('click', () => setExporterOpen(!state.exporterOpen));
  $('#btn-inspector-export')?.addEventListener('click', () => setExporterOpen(true));
  $('#btn-close-exporter')?.addEventListener('click', () => setExporterOpen(false));
  $('#btn-toggle-inspector')?.addEventListener('click', () => setInspectorOpen(!state.inspectorOpen));

  $('#btn-copy-css-quick')?.addEventListener('click', () => {
    copyText(generateCode('css', state.params), 'Copied Pure CSS to clipboard');
  });

  $('#btn-copy-code')?.addEventListener('click', () => {
    const fmt = EXPORT_FORMATS.find((f) => f.id === state.exportFormat) || EXPORT_FORMATS[0];
    copyText(generateCode(fmt.id, state.params), `Copied ${fmt.label} code`);
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.key >= '1' && e.key <= '6') {
      const wp = WALLPAPERS[Number(e.key) - 1];
      if (wp) setWallpaper(wp.id);
    } else if (e.key.toLowerCase() === 'e') {
      setExporterOpen(!state.exporterOpen);
    } else if (e.key.toLowerCase() === 'i') {
      setInspectorOpen(!state.inspectorOpen);
    } else if (e.key.toLowerCase() === 's') {
      state.activeComponent = 'stage';
      renderTopControls();
      renderStage();
    } else if (e.key.toLowerCase() === 'r' && !e.metaKey && !e.ctrlKey) {
      state.params.refractionEnabled = !state.params.refractionEnabled;
      applyPhysicsToDOM();
    } else if (e.key === 'Escape' && state.exporterOpen) {
      setExporterOpen(false);
    }
  });

  window.addEventListener('resize', () => {
    renderWallpaper($('#wallpaper-canvas'), state.wallpaperId);
  });
}

function init() {
  hydrateState();
  renderWallpaper($('#wallpaper-canvas'), state.wallpaperId);
  renderTopControls();
  applyPhysicsToDOM();
  renderStage();
  bindEvents();
  syncMediaPlayback();
}

init();
