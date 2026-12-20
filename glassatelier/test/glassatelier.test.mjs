import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PARAMS,
  PRESETS,
  PARAM_LIMITS,
  clampParams,
  escapeHtml,
  sanitizeClassName,
  deriveGlassTokens,
  generateCSS,
  generateTailwind,
  generateReact,
  generateSwiftUI,
  generateCode,
  highlightCode,
} from '../js/codegen.js';

test('PRESETS includes all 5 curated materials with valid clamped values', () => {
  const expectedIds = [
    'clear-ice',
    'frosted-tahoe',
    'smoked-obsidian',
    'rose-quartz',
    'ultra-subtle',
  ];
  assert.deepEqual(PRESETS.map((p) => p.id), expectedIds);

  for (const preset of PRESETS) {
    assert.ok(preset.name.length > 0);
    assert.ok(preset.swatch.includes('gradient'));
    const clamped = clampParams({ ...preset.params, presetId: preset.id });
    assert.equal(clamped.presetId, preset.id);
    assert.ok(clamped.blur >= PARAM_LIMITS.blur.min && clamped.blur <= PARAM_LIMITS.blur.max);
    assert.ok(clamped.saturation >= PARAM_LIMITS.saturation.min && clamped.saturation <= PARAM_LIMITS.saturation.max);
    assert.ok(clamped.opacity >= PARAM_LIMITS.opacity.min && clamped.opacity <= PARAM_LIMITS.opacity.max);
  }
});

test('clampParams enforces bounds and handles invalid inputs safely', () => {
  const out = clampParams({
    blur: 999,
    opacity: -0.5,
    saturation: 40,
    specular: Number.NaN,
    refraction: 250,
    radius: -12,
    hue: 720,
    shadowDepth: Infinity,
    edgeAngle: -45,
    brightness: 2.5,
    surface: 'invalid',
    refractionEnabled: 'not-a-bool',
    presetId: '<script>alert(1)</script>',
  });

  assert.equal(out.blur, 64);
  assert.equal(out.opacity, 0);
  assert.equal(out.saturation, 100);
  assert.equal(out.specular, DEFAULT_PARAMS.specular);
  assert.equal(out.refraction, 60);
  assert.equal(out.radius, 0);
  assert.equal(out.hue, 360);
  assert.equal(out.shadowDepth, DEFAULT_PARAMS.shadowDepth);
  assert.equal(out.edgeAngle, 0);
  assert.equal(out.brightness, 1.35);
  assert.equal(out.surface, 'dark');
  assert.equal(out.refractionEnabled, true);
  assert.equal(out.presetId, 'custom');
});

test('escapeHtml and sanitizeClassName neutralize XSS payloads', () => {
  const xss = `<img src=x onerror="alert('xss')">&`;
  const escaped = escapeHtml(xss);
  assert.ok(!escaped.includes('<'));
  assert.ok(!escaped.includes('>'));
  assert.ok(escaped.includes('&lt;img'));
  assert.ok(escaped.includes('&quot;'));
  assert.ok(escaped.includes('&#39;'));
  assert.ok(escaped.includes('&amp;'));

  assert.equal(sanitizeClassName('My Glass!! @Card'), 'my-glass-card');
  assert.equal(sanitizeClassName('///'), 'liquid-glass');
});

test('deriveGlassTokens reflects light vs dark mode and refraction toggle', () => {
  const darkTokens = deriveGlassTokens({ ...DEFAULT_PARAMS, surface: 'dark', refractionEnabled: true, refraction: 24 });
  const lightTokens = deriveGlassTokens({ ...DEFAULT_PARAMS, surface: 'light', refractionEnabled: false, refraction: 24 });

  assert.equal(darkTokens.effectiveRefraction, 24);
  assert.equal(lightTokens.effectiveRefraction, 0);
  assert.ok(lightTokens.effectiveFillAlpha > darkTokens.effectiveFillAlpha);
  assert.match(darkTokens.backdropFilter, /blur\(22px\) saturate\(175%\)/);
});

test('generateCSS emits accurate CSS variables, specular rim, and SVG filter hook', () => {
  const css = generateCSS(
    { blur: 32, opacity: 0.24, saturation: 205, radius: 30, edgeAngle: 145, refraction: 26, refractionEnabled: true, presetId: 'clear-ice' },
    { className: 'Hero Glass!' }
  );

  assert.match(css, /--glass-blur:\s*32px;/);
  assert.match(css, /--glass-saturation:\s*205%;/);
  assert.match(css, /--glass-radius:\s*30px;/);
  assert.match(css, /--glass-angle:\s*145deg;/);
  assert.match(css, /--glass-refraction:\s*26;/);
  assert.match(css, /\.hero-glass\s*\{/);
  assert.match(css, /backdrop-filter:\s*url\(#liquid-refraction\) blur\(32px\) saturate\(205%\)/);
  assert.match(css, /feDisplacementMap/);
  assert.match(css, /prefers-reduced-transparency:\s*reduce/);
});

test('generateTailwind emits Tailwind v4 @import, @theme, and @utility syntax', () => {
  const tw = generateTailwind({ blur: 18, radius: 22, saturation: 180, refractionEnabled: false });
  assert.match(tw, /@import "tailwindcss";/);
  assert.match(tw, /@theme\s*\{/);
  assert.match(tw, /@utility liquid-glass\s*\{/);
  assert.match(tw, /backdrop-blur-\[18px\]/);
  assert.match(tw, /backdrop-saturate-\[180%\]/);
  assert.ok(!tw.includes('url(#liquid-refraction)'));
});

test('generateReact emits Framer Motion card with reduced motion and pointer sheen', () => {
  const rx = generateReact({ blur: 20, radius: 24, specular: 0.72 }, { componentName: 'DemoGlass<Script>' });
  assert.match(rx, /from "framer-motion"/);
  assert.match(rx, /useReducedMotion/);
  assert.match(rx, /export function DemoGlassScript/);
  assert.match(rx, /borderRadius:\s*24/);
  assert.match(rx, /onPointerMove/);
  assert.ok(!rx.includes('<Script>'));
});

test('generateSwiftUI emits iOS 26 / macOS 26 .glassEffect() syntax', () => {
  const swiftClear = generateSwiftUI({ blur: 12, opacity: 0.1, radius: 28, refraction: 22, presetId: 'clear-ice' });
  assert.match(swiftClear, /@available\(iOS 26\.0, macOS 26\.0, \*\)/);
  assert.match(swiftClear, /GlassEffectContainer/);
  assert.match(swiftClear, /\.glassEffect\(/);
  assert.match(swiftClear, /\.clear/);
  assert.match(swiftClear, /\.interactive\(\)/);
  assert.match(swiftClear, /in:\s*\.rect\(cornerRadius:\s*28\)/);

  const swiftReg = generateSwiftUI({ blur: 28, opacity: 0.36, radius: 20 });
  assert.match(swiftReg, /\.regular/);
});

test('generateCode dispatches all 4 formats cleanly', () => {
  assert.equal(generateCode('css', DEFAULT_PARAMS), generateCSS(DEFAULT_PARAMS));
  assert.equal(generateCode('tailwind', DEFAULT_PARAMS), generateTailwind(DEFAULT_PARAMS));
  assert.equal(generateCode('react', DEFAULT_PARAMS), generateReact(DEFAULT_PARAMS));
  assert.equal(generateCode('swiftui', DEFAULT_PARAMS), generateSwiftUI(DEFAULT_PARAMS));
  assert.equal(generateCode('unknown', DEFAULT_PARAMS), generateCSS(DEFAULT_PARAMS));
});

test('highlightCode escapes untrusted HTML before adding token spans', () => {
  const hostile = `<script>alert("x")</script> /* 12px */ --glass-blur: 12px;`;
  const html = highlightCode(hostile, 'css');
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('class="tok-com"'));
  assert.ok(html.includes('class="tok-prop"'));
  assert.ok(html.includes('class="tok-num"'));
});
