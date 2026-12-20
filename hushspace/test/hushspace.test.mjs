import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import {
  SCENES,
  CHANNELS,
  PRESETS,
  MODES,
  BREATHE_CYCLE_SECONDS,
  DEFAULT_STATE,
  applyPreset,
  clamp,
  clampPercent,
  countActiveChannels,
  detectMatchingPreset,
  formatTime,
  getBreathingPhase,
  getTimerProgress,
  parseStateFromHash,
  resolveEffectiveGlass,
  sanitizeState,
  serializeStateToHash,
} from '../js/state.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('catalog defines 5 scenes, 8 audio channels, 4 required presets, and 4 modes', () => {
  assert.equal(SCENES.length, 5);
  assert.deepEqual(
    SCENES.map((s) => s.id),
    ['aurora', 'rain', 'forest', 'hearth', 'alpine']
  );

  assert.equal(CHANNELS.length, 8);
  assert.deepEqual(
    PRESETS.map((p) => p.label),
    ['Deep Work', 'Rainy Café', 'Midnight Reading', 'Power Nap']
  );

  assert.deepEqual(
    MODES.map((m) => m.id),
    ['focus', 'flow', 'breathe', 'clock']
  );
  assert.equal(BREATHE_CYCLE_SECONDS, 19);
});

test('clamp and clampPercent bound extreme, NaN, and nullish values safely', () => {
  assert.equal(clamp(5, 0, 10), 5);
  assert.equal(clamp(-3, 0, 10), 0);
  assert.equal(clamp(42, 0, 10), 10);
  assert.equal(clamp(Number.NaN, 2, 10), 2);
  assert.equal(clamp(Infinity, 1, 9), 1);

  assert.equal(clampPercent(64.6), 65);
  assert.equal(clampPercent(-50), 0);
  assert.equal(clampPercent(999), 100);
  assert.equal(clampPercent('not-a-number', 12), 12);
  assert.equal(clampPercent(undefined, 7), 7);
  assert.equal(clampPercent('', 9), 9);
});

test('applyPreset returns new immutable state with preset scene, mode, and mix', () => {
  const base = sanitizeState(DEFAULT_STATE);
  const next = applyPreset(base, 'rainy-cafe');

  assert.equal(next.scene, 'rain');
  assert.equal(next.mode, 'flow');
  assert.equal(next.preset, 'rainy-cafe');
  assert.equal(next.mix.rain, 64);
  assert.equal(next.mix.cafe, 52);
  assert.equal(base.scene, 'aurora', 'original state must not mutate');
  assert.equal(detectMatchingPreset(next), 'rainy-cafe');
  assert.equal(countActiveChannels(next.mix), 4);

  const custom = { ...next, mix: { ...next.mix, rain: 65 } };
  assert.equal(detectMatchingPreset(custom), 'custom');
});

test('URL hash serialization round-trips exact studio state', () => {
  const state = {
    scene: 'alpine',
    mode: 'breathe',
    preset: 'custom',
    glass: 'light',
    binauralBand: 'theta',
    masterVolume: 63,
    muted: true,
    mix: {
      rain: 10,
      thunder: 20,
      cafe: 30,
      hearth: 40,
      ocean: 50,
      wind: 60,
      vinyl: 70,
      binaural: 80,
    },
  };

  const hash = serializeStateToHash(state);
  assert.ok(hash.startsWith('#'));
  assert.ok(!hash.includes('<'));
  assert.ok(!hash.includes('>'));

  const parsed = parseStateFromHash(hash);
  assert.deepEqual(parsed, state);
});

test('parseStateFromHash sanitizes XSS, prototype pollution, invalid enums, and oversized payloads', () => {
  const malicious =
    '#s=<script>alert(1)</script>&m=evil&p=__proto__&g=neon&b=gamma&v=99999&mix=-20,500,NaN,25,<img src=x>,10,999';
  const safe = parseStateFromHash(malicious);

  assert.equal(safe.scene, 'aurora');
  assert.equal(safe.mode, 'focus');
  assert.equal(safe.preset, 'custom');
  assert.equal(safe.glass, 'auto');
  assert.equal(safe.binauralBand, 'alpha');
  assert.equal(safe.masterVolume, 100);
  assert.deepEqual(safe.mix, {
    rain: 0,
    thunder: 100,
    cafe: 0,
    hearth: 25,
    ocean: 0,
    wind: 10,
    vinyl: 100,
    binaural: 0,
  });

  // Malformed or empty inputs cleanly fall back to DEFAULT_STATE
  assert.deepEqual(parseStateFromHash(''), sanitizeState(DEFAULT_STATE));
  assert.deepEqual(parseStateFromHash(null), sanitizeState(DEFAULT_STATE));
  assert.deepEqual(parseStateFromHash(`#${'a'.repeat(5000)}`), sanitizeState(DEFAULT_STATE));
});

test('formatTime and getTimerProgress handle edge cases cleanly', () => {
  assert.equal(formatTime(25 * 60), '25:00');
  assert.equal(formatTime(4 * 60 + 9), '04:09');
  assert.equal(formatTime(0), '00:00');
  assert.equal(formatTime(-15), '00:00');
  assert.equal(formatTime(3665), '1:01:05');

  assert.equal(getTimerProgress(1500, 1500), 0);
  assert.equal(getTimerProgress(750, 1500), 0.5);
  assert.equal(getTimerProgress(0, 1500), 1);
  assert.equal(getTimerProgress(-10, 1500), 1);
  assert.equal(getTimerProgress(10, 0), 0);
});

test('getBreathingPhase transitions smoothly across 4-7-8 cycles', () => {
  const inhaleStart = getBreathingPhase(0);
  assert.equal(inhaleStart.phase, 'inhale');
  assert.equal(inhaleStart.label, 'Inhale');
  assert.equal(inhaleStart.phaseRemaining, 4);
  assert.equal(inhaleStart.cycleCount, 1);

  const inhaleEnd = getBreathingPhase(3.9);
  assert.equal(inhaleEnd.phase, 'inhale');
  assert.ok(inhaleEnd.orbScale > inhaleStart.orbScale);

  const hold = getBreathingPhase(4.0);
  assert.equal(hold.phase, 'hold');
  assert.equal(hold.phaseRemaining, 7);

  const exhale = getBreathingPhase(11.0);
  assert.equal(exhale.phase, 'exhale');
  assert.equal(exhale.phaseRemaining, 8);

  const exhaleLate = getBreathingPhase(18.5);
  assert.equal(exhaleLate.phase, 'exhale');
  assert.ok(exhaleLate.orbScale < hold.orbScale);

  const cycleTwo = getBreathingPhase(19.0);
  assert.equal(cycleTwo.phase, 'inhale');
  assert.equal(cycleTwo.cycleCount, 2);
});

test('resolveEffectiveGlass harmonizes auto mode with Morning Forest light glass', () => {
  assert.equal(resolveEffectiveGlass('auto', 'forest'), 'light');
  assert.equal(resolveEffectiveGlass('auto', 'aurora'), 'dark');
  assert.equal(resolveEffectiveGlass('auto', 'rain'), 'dark');
  assert.equal(resolveEffectiveGlass('light', 'aurora'), 'light');
  assert.equal(resolveEffectiveGlass('dark', 'forest'), 'dark');
});

test('all JS modules pass node --check syntax validation', () => {
  const jsFiles = ['js/state.js', 'js/audio-engine.js', 'js/scenes.js', 'js/app.js'];
  for (const rel of jsFiles) {
    execFileSync(process.execPath, ['--check', path.join(ROOT, rel)]);
  }
});

test('index.html has zero external runtime audio/script CDNs and links local modules', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('id="scene-canvas"'));
  assert.ok(html.includes('href="styles/liquid-glass.css"'));
  assert.ok(html.includes('src="js/app.js"'));
  assert.ok(!/\.mp3|\.wav|\.ogg/i.test(html), 'must use zero external audio files');
  assert.ok(!/<script[^>]+src="https?:/i.test(html), 'must have zero external script CDNs');
  assert.ok(!/<link[^>]+href="https?:/i.test(html), 'must have zero external font/CSS CDNs');
  assert.equal(countActiveChannels(DEFAULT_STATE.mix), 4);
});
