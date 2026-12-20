/**
 * hushspace state model, presets, timer math, breathing cycle,
 * and safe URL hash serialization/deserialization.
 * Zero DOM dependencies so it runs identically in browsers and Node.js tests.
 */

export const SCENES = Object.freeze([
  Object.freeze({
    id: 'aurora',
    label: 'Coastal Aurora',
    shortLabel: 'Aurora',
    defaultGlass: 'dark',
    accent: '#5cebd2',
    accentSoft: 'rgba(92, 235, 210, 0.24)',
    glow: 'rgba(84, 240, 214, 0.42)',
    swatch: 'linear-gradient(135deg, #0b2438 0%, #1d6f79 52%, #68efd5 100%)',
  }),
  Object.freeze({
    id: 'rain',
    label: 'Rainy Tokyo Window',
    shortLabel: 'Tokyo Rain',
    defaultGlass: 'dark',
    accent: '#ffae66',
    accentSoft: 'rgba(255, 174, 102, 0.24)',
    glow: 'rgba(255, 152, 98, 0.42)',
    swatch: 'linear-gradient(135deg, #10152a 0%, #442848 54%, #ff9d62 100%)',
  }),
  Object.freeze({
    id: 'forest',
    label: 'Sunlit Morning Forest',
    shortLabel: 'Morning Forest',
    defaultGlass: 'light',
    accent: '#2f7a53',
    accentSoft: 'rgba(56, 134, 88, 0.18)',
    glow: 'rgba(130, 198, 128, 0.36)',
    swatch: 'linear-gradient(135deg, #4b7d5c 0%, #9fc398 54%, #f7ebbd 100%)',
  }),
  Object.freeze({
    id: 'hearth',
    label: 'Midnight Hearth',
    shortLabel: 'Hearth',
    defaultGlass: 'dark',
    accent: '#ff9552',
    accentSoft: 'rgba(255, 149, 82, 0.25)',
    glow: 'rgba(255, 126, 52, 0.44)',
    swatch: 'linear-gradient(135deg, #160c0e 0%, #6d2614 56%, #ffac5c 100%)',
  }),
  Object.freeze({
    id: 'alpine',
    label: 'Alpine Dusk',
    shortLabel: 'Alpine Dusk',
    defaultGlass: 'dark',
    accent: '#f7b89c',
    accentSoft: 'rgba(247, 184, 156, 0.24)',
    glow: 'rgba(244, 171, 148, 0.4)',
    swatch: 'linear-gradient(135deg, #27325a 0%, #866396 50%, #f5b695 100%)',
  }),
]);

export const CHANNELS = Object.freeze([
  Object.freeze({ id: 'rain', label: 'Soft Rain', description: 'Filtered mist & droplets' }),
  Object.freeze({ id: 'thunder', label: 'Distant Thunder', description: 'Low rolling swells' }),
  Object.freeze({ id: 'cafe', label: 'Café Murmur', description: 'Warm room ambience' }),
  Object.freeze({ id: 'hearth', label: 'Fireplace Crackle', description: 'Ember pop & glow' }),
  Object.freeze({ id: 'ocean', label: 'Ocean Surf', description: 'Slow coastal tide' }),
  Object.freeze({ id: 'wind', label: 'Forest Wind', description: 'Sweeping canopy breeze' }),
  Object.freeze({ id: 'vinyl', label: 'Vinyl Crackle', description: 'Soft analog dust' }),
  Object.freeze({ id: 'binaural', label: 'Binaural Focus', description: 'Dual-tone calm drone' }),
]);

export const MODES = Object.freeze([
  Object.freeze({ id: 'focus', label: 'Focus', meta: '25:00', durationSeconds: 25 * 60 }),
  Object.freeze({ id: 'flow', label: 'Flow', meta: '50:00', durationSeconds: 50 * 60 }),
  Object.freeze({ id: 'breathe', label: 'Breathe', meta: '4-7-8', durationSeconds: 0 }),
  Object.freeze({ id: 'clock', label: 'Clock', meta: 'Live', durationSeconds: 0 }),
]);

export const BREATHE_PATTERN = Object.freeze([
  Object.freeze({ phase: 'inhale', label: 'Inhale', duration: 4, hint: 'Breathe in softly through the nose' }),
  Object.freeze({ phase: 'hold', label: 'Hold', duration: 7, hint: 'Rest in stillness' }),
  Object.freeze({ phase: 'exhale', label: 'Exhale', duration: 8, hint: 'Release slowly and evenly' }),
]);

export const BREATHE_CYCLE_SECONDS = BREATHE_PATTERN.reduce((sum, step) => sum + step.duration, 0);

export const GLASS_PREFERENCES = Object.freeze(['auto', 'dark', 'light']);
export const BINAURAL_BANDS = Object.freeze(['alpha', 'theta']);

export const PRESETS = Object.freeze([
  Object.freeze({
    id: 'deep-work',
    label: 'Deep Work',
    scene: 'aurora',
    mode: 'focus',
    binauralBand: 'alpha',
    mix: Object.freeze({
      rain: 38,
      thunder: 0,
      cafe: 0,
      hearth: 0,
      ocean: 0,
      wind: 22,
      vinyl: 14,
      binaural: 30,
    }),
  }),
  Object.freeze({
    id: 'rainy-cafe',
    label: 'Rainy Café',
    scene: 'rain',
    mode: 'flow',
    binauralBand: 'alpha',
    mix: Object.freeze({
      rain: 64,
      thunder: 24,
      cafe: 52,
      hearth: 0,
      ocean: 0,
      wind: 0,
      vinyl: 18,
      binaural: 0,
    }),
  }),
  Object.freeze({
    id: 'midnight-reading',
    label: 'Midnight Reading',
    scene: 'hearth',
    mode: 'clock',
    binauralBand: 'theta',
    mix: Object.freeze({
      rain: 28,
      thunder: 16,
      cafe: 0,
      hearth: 62,
      ocean: 0,
      wind: 0,
      vinyl: 26,
      binaural: 0,
    }),
  }),
  Object.freeze({
    id: 'power-nap',
    label: 'Power Nap',
    scene: 'forest',
    mode: 'breathe',
    binauralBand: 'theta',
    mix: Object.freeze({
      rain: 18,
      thunder: 0,
      cafe: 0,
      hearth: 0,
      ocean: 56,
      wind: 42,
      vinyl: 0,
      binaural: 24,
    }),
  }),
]);

const SCENE_IDS = new Set(SCENES.map((s) => s.id));
const MODE_IDS = new Set(MODES.map((m) => m.id));
const PRESET_MAP = new Map(PRESETS.map((p) => [p.id, p]));
const SCENE_MAP = new Map(SCENES.map((s) => [s.id, s]));
const MODE_MAP = new Map(MODES.map((m) => [m.id, m]));
const GLASS_SET = new Set(GLASS_PREFERENCES);
const BINAURAL_SET = new Set(BINAURAL_BANDS);

export const DEFAULT_MIX = Object.freeze({
  ...PRESETS[0].mix,
});

export const DEFAULT_STATE = Object.freeze({
  scene: 'aurora',
  mode: 'focus',
  preset: 'deep-work',
  glass: 'auto',
  binauralBand: 'alpha',
  masterVolume: 78,
  muted: false,
  mix: DEFAULT_MIX,
});

export function clamp(value, min, max) {
  const num = Number(value);
  if (!Number.isFinite(num)) return min;
  return Math.min(max, Math.max(min, num));
}

export function clampPercent(value, fallback = 0) {
  if (value === null || value === undefined || value === '') return fallback;
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.round(Math.min(100, Math.max(0, num)));
}

export function getSceneById(sceneId) {
  return SCENE_MAP.get(sceneId) || SCENES[0];
}

export function getModeById(modeId) {
  return MODE_MAP.get(modeId) || MODES[0];
}

export function getPresetById(presetId) {
  return PRESET_MAP.get(presetId) || null;
}

export function resolveEffectiveGlass(glassPreference, sceneId) {
  if (glassPreference === 'light' || glassPreference === 'dark') {
    return glassPreference;
  }
  return getSceneById(sceneId).defaultGlass;
}

export function createMix(overrides = {}) {
  const next = {};
  for (const ch of CHANNELS) {
    const raw = Object.hasOwn(overrides, ch.id) ? overrides[ch.id] : DEFAULT_MIX[ch.id];
    next[ch.id] = clampPercent(raw, 0);
  }
  return next;
}

export function sanitizeState(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};

  const scene = typeof source.scene === 'string' && SCENE_IDS.has(source.scene)
    ? source.scene
    : DEFAULT_STATE.scene;

  const mode = typeof source.mode === 'string' && MODE_IDS.has(source.mode)
    ? source.mode
    : DEFAULT_STATE.mode;

  const preset = source.preset === 'custom'
    ? 'custom'
    : (typeof source.preset === 'string' && PRESET_MAP.has(source.preset)
      ? source.preset
      : 'custom');

  const glass = typeof source.glass === 'string' && GLASS_SET.has(source.glass)
    ? source.glass
    : DEFAULT_STATE.glass;

  const binauralBand = typeof source.binauralBand === 'string' && BINAURAL_SET.has(source.binauralBand)
    ? source.binauralBand
    : DEFAULT_STATE.binauralBand;

  const masterVolume = clampPercent(source.masterVolume, DEFAULT_STATE.masterVolume);
  const muted = Boolean(source.muted);

  const rawMix = source.mix && typeof source.mix === 'object' ? source.mix : {};
  const mix = {};
  for (const ch of CHANNELS) {
    const val = Object.hasOwn(rawMix, ch.id) ? rawMix[ch.id] : DEFAULT_MIX[ch.id];
    mix[ch.id] = clampPercent(val, 0);
  }

  return {
    scene,
    mode,
    preset,
    glass,
    binauralBand,
    masterVolume,
    muted,
    mix,
  };
}

export function applyPreset(currentState, presetId) {
  const preset = getPresetById(presetId);
  const base = sanitizeState(currentState);
  if (!preset) return base;
  return {
    ...base,
    scene: preset.scene,
    mode: preset.mode,
    preset: preset.id,
    binauralBand: preset.binauralBand,
    mix: { ...preset.mix },
  };
}

export function countActiveChannels(mix) {
  if (!mix || typeof mix !== 'object') return 0;
  let count = 0;
  for (const ch of CHANNELS) {
    if (Object.hasOwn(mix, ch.id) && clampPercent(mix[ch.id], 0) > 0) {
      count += 1;
    }
  }
  return count;
}

export function formatTime(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number.isFinite(Number(totalSeconds)) ? Number(totalSeconds) : 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  if (hours > 0) {
    return `${hours}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function getTimerProgress(remainingSeconds, totalSeconds) {
  const total = Number(totalSeconds);
  const remaining = Number(remainingSeconds);
  if (!Number.isFinite(total) || total <= 0) return 0;
  if (!Number.isFinite(remaining)) return 0;
  return clamp(1 - remaining / total, 0, 1);
}

export function getBreathingPhase(elapsedSeconds) {
  const safeElapsed = Math.max(0, Number.isFinite(Number(elapsedSeconds)) ? Number(elapsedSeconds) : 0);
  const cycleCount = Math.floor(safeElapsed / BREATHE_CYCLE_SECONDS) + 1;
  let offset = safeElapsed % BREATHE_CYCLE_SECONDS;

  for (const step of BREATHE_PATTERN) {
    if (offset < step.duration) {
      const phaseProgress = clamp(offset / step.duration, 0, 1);
      const eased = 0.5 - 0.5 * Math.cos(phaseProgress * Math.PI);
      const phaseRemaining = Math.max(1, Math.ceil(step.duration - offset));

      let orbScale = 0.62;
      if (step.phase === 'inhale') {
        orbScale = 0.58 + 0.42 * eased;
      } else if (step.phase === 'hold') {
        orbScale = 1.0 - 0.015 * Math.sin(phaseProgress * Math.PI * 2);
      } else {
        orbScale = 1.0 - 0.42 * eased;
      }

      return {
        phase: step.phase,
        label: step.label,
        hint: step.hint,
        phaseProgress,
        phaseRemaining,
        phaseDuration: step.duration,
        cycleCount,
        orbScale: Number(orbScale.toFixed(4)),
      };
    }
    offset -= step.duration;
  }

  return {
    phase: 'inhale',
    label: 'Inhale',
    hint: BREATHE_PATTERN[0].hint,
    phaseProgress: 0,
    phaseRemaining: BREATHE_PATTERN[0].duration,
    phaseDuration: BREATHE_PATTERN[0].duration,
    cycleCount,
    orbScale: 0.58,
  };
}

/**
 * Serializes state to a clean, shareable URL hash fragment (without leading '#').
 */
export function serializeStateToHash(state) {
  const safe = sanitizeState(state);
  const mixValues = CHANNELS.map((ch) => safe.mix[ch.id]).join(',');
  const params = new URLSearchParams();
  params.set('s', safe.scene);
  params.set('m', safe.mode);
  if (safe.preset && safe.preset !== 'custom') {
    params.set('p', safe.preset);
  }
  if (safe.glass !== 'auto') {
    params.set('g', safe.glass);
  }
  params.set('b', safe.binauralBand);
  params.set('v', String(safe.masterVolume));
  if (safe.muted) {
    params.set('mute', '1');
  }
  params.set('mix', mixValues);
  return `#${params.toString()}`;
}

/**
 * Parses and sanitizes a URL hash string into a safe state object.
 * Handles malformed strings, out-of-range numbers, and XSS attempts safely.
 */
export function parseStateFromHash(hash) {
  if (typeof hash !== 'string') {
    return sanitizeState(DEFAULT_STATE);
  }

  const trimmed = hash.trim().replace(/^#/, '').slice(0, 512);
  if (!trimmed) {
    return sanitizeState(DEFAULT_STATE);
  }

  let params;
  try {
    params = new URLSearchParams(trimmed);
  } catch {
    return sanitizeState(DEFAULT_STATE);
  }

  const rawPreset = params.get('p') || params.get('preset');
  const basePreset = rawPreset && PRESET_MAP.has(rawPreset) ? PRESET_MAP.get(rawPreset) : null;

  const sceneParam = params.get('s') || params.get('scene');
  const modeParam = params.get('m') || params.get('mode');
  const glassParam = params.get('g') || params.get('glass');
  const binParam = params.get('b') || params.get('bin');
  const volParam = params.get('v') || params.get('master');
  const muteParam = params.get('mute');
  const mixParam = params.get('mix');

  const mix = { ...(basePreset ? basePreset.mix : DEFAULT_MIX) };
  if (typeof mixParam === 'string' && mixParam.length > 0) {
    const parts = mixParam.split(',');
    for (let i = 0; i < CHANNELS.length; i += 1) {
      if (i < parts.length && parts[i] !== '') {
        mix[CHANNELS[i].id] = clampPercent(parts[i], 0);
      } else if (i >= parts.length) {
        mix[CHANNELS[i].id] = 0;
      }
    }
  }

  const resolvedState = sanitizeState({
    scene: sceneParam ?? (basePreset ? basePreset.scene : DEFAULT_STATE.scene),
    mode: modeParam ?? (basePreset ? basePreset.mode : DEFAULT_STATE.mode),
    preset: basePreset ? basePreset.id : 'custom',
    glass: glassParam ?? DEFAULT_STATE.glass,
    binauralBand: binParam ?? (basePreset ? basePreset.binauralBand : DEFAULT_STATE.binauralBand),
    masterVolume: volParam !== null ? clampPercent(volParam, DEFAULT_STATE.masterVolume) : DEFAULT_STATE.masterVolume,
    muted: muteParam === '1' || muteParam === 'true',
    mix,
  });

  if (!basePreset && !mixParam) {
    resolvedState.preset = detectMatchingPreset(resolvedState);
  }
  return resolvedState;
}

export function detectMatchingPreset(state) {
  const safe = sanitizeState(state);
  for (const preset of PRESETS) {
    const mixMatches = CHANNELS.every((ch) => safe.mix[ch.id] === preset.mix[ch.id]);
    if (mixMatches && safe.binauralBand === preset.binauralBand) {
      return preset.id;
    }
  }
  return 'custom';
}
