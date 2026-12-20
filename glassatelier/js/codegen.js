/**
 * glassatelier — Liquid Glass Physics & Multi-Target Code Generator
 * Pure ES module (zero DOM dependencies) generating production-ready
 * CSS, Tailwind v4, React + Framer Motion, and SwiftUI .glassEffect() code.
 */

export const PARAM_LIMITS = Object.freeze({
  blur: Object.freeze({ min: 0, max: 64, step: 1, default: 22 }),
  opacity: Object.freeze({ min: 0, max: 0.85, step: 0.01, default: 0.16 }),
  saturation: Object.freeze({ min: 100, max: 240, step: 1, default: 175 }),
  specular: Object.freeze({ min: 0, max: 1, step: 0.01, default: 0.68 }),
  refraction: Object.freeze({ min: 0, max: 60, step: 1, default: 18 }),
  radius: Object.freeze({ min: 0, max: 48, step: 1, default: 26 }),
  hue: Object.freeze({ min: 0, max: 360, step: 1, default: 212 }),
  tintAmount: Object.freeze({ min: 0, max: 0.45, step: 0.01, default: 0.1 }),
  shadowDepth: Object.freeze({ min: 0, max: 1, step: 0.01, default: 0.54 }),
  edgeAngle: Object.freeze({ min: 0, max: 360, step: 1, default: 132 }),
  brightness: Object.freeze({ min: 0.75, max: 1.35, step: 0.01, default: 1.06 }),
});

export const DEFAULT_PARAMS = Object.freeze({
  blur: PARAM_LIMITS.blur.default,
  opacity: PARAM_LIMITS.opacity.default,
  saturation: PARAM_LIMITS.saturation.default,
  specular: PARAM_LIMITS.specular.default,
  refraction: PARAM_LIMITS.refraction.default,
  radius: PARAM_LIMITS.radius.default,
  hue: PARAM_LIMITS.hue.default,
  tintAmount: PARAM_LIMITS.tintAmount.default,
  shadowDepth: PARAM_LIMITS.shadowDepth.default,
  edgeAngle: PARAM_LIMITS.edgeAngle.default,
  brightness: PARAM_LIMITS.brightness.default,
  refractionEnabled: true,
  surface: 'dark', // 'light' | 'dark'
  presetId: 'frosted-tahoe',
});

export const PRESETS = Object.freeze([
  Object.freeze({
    id: 'clear-ice',
    name: 'Clear Ice',
    description: 'High-clarity optical glass with crisp rim refraction',
    swatch: 'linear-gradient(135deg, rgba(220,244,255,0.92), rgba(145,205,240,0.35))',
    params: Object.freeze({
      blur: 14,
      opacity: 0.1,
      saturation: 190,
      specular: 0.88,
      refraction: 28,
      radius: 28,
      hue: 204,
      tintAmount: 0.12,
      shadowDepth: 0.44,
      edgeAngle: 128,
      brightness: 1.12,
      refractionEnabled: true,
      surface: 'dark',
    }),
  }),
  Object.freeze({
    id: 'frosted-tahoe',
    name: 'Frosted Tahoe',
    description: 'Balanced macOS Tahoe desktop & panel glass',
    swatch: 'linear-gradient(135deg, rgba(235,245,255,0.8), rgba(110,152,210,0.45))',
    params: Object.freeze({
      blur: 22,
      opacity: 0.16,
      saturation: 175,
      specular: 0.68,
      refraction: 18,
      radius: 26,
      hue: 212,
      tintAmount: 0.1,
      shadowDepth: 0.54,
      edgeAngle: 132,
      brightness: 1.06,
      refractionEnabled: true,
      surface: 'dark',
    }),
  }),
  Object.freeze({
    id: 'smoked-obsidian',
    name: 'Smoked Obsidian',
    description: 'Deep cinema-grade smoked glass with bright edge caustics',
    swatch: 'linear-gradient(135deg, rgba(72,78,94,0.9), rgba(18,22,30,0.95))',
    params: Object.freeze({
      blur: 30,
      opacity: 0.42,
      saturation: 155,
      specular: 0.56,
      refraction: 14,
      radius: 24,
      hue: 224,
      tintAmount: 0.16,
      shadowDepth: 0.78,
      edgeAngle: 142,
      brightness: 0.9,
      refractionEnabled: true,
      surface: 'dark',
    }),
  }),
  Object.freeze({
    id: 'rose-quartz',
    name: 'Rose Quartz',
    description: 'Warm sunlit blush tint with luminous pearl rim',
    swatch: 'linear-gradient(135deg, rgba(255,220,232,0.92), rgba(226,138,162,0.52))',
    params: Object.freeze({
      blur: 26,
      opacity: 0.22,
      saturation: 185,
      specular: 0.78,
      refraction: 20,
      radius: 30,
      hue: 344,
      tintAmount: 0.24,
      shadowDepth: 0.48,
      edgeAngle: 120,
      brightness: 1.08,
      refractionEnabled: true,
      surface: 'dark',
    }),
  }),
  Object.freeze({
    id: 'ultra-subtle',
    name: 'Ultra Subtle',
    description: 'Featherweight translucent lens for airy daylight UIs',
    swatch: 'linear-gradient(135deg, rgba(255,255,255,0.68), rgba(224,232,240,0.22))',
    params: Object.freeze({
      blur: 10,
      opacity: 0.06,
      saturation: 135,
      specular: 0.46,
      refraction: 10,
      radius: 22,
      hue: 210,
      tintAmount: 0.04,
      shadowDepth: 0.26,
      edgeAngle: 135,
      brightness: 1.04,
      refractionEnabled: true,
      surface: 'light',
    }),
  }),
]);

export const EXPORT_FORMATS = Object.freeze([
  Object.freeze({ id: 'css', label: 'Pure CSS', lang: 'css' }),
  Object.freeze({ id: 'tailwind', label: 'Tailwind v4', lang: 'css' }),
  Object.freeze({ id: 'react', label: 'React + Motion', lang: 'tsx' }),
  Object.freeze({ id: 'swiftui', label: 'SwiftUI', lang: 'swift' }),
]);

/**
 * Clamp a numeric value strictly into [min, max], falling back on non-finite inputs.
 */
function clampNumber(value, limit) {
  const num = Number(value);
  if (!Number.isFinite(num)) return limit.default;
  const clamped = Math.min(limit.max, Math.max(limit.min, num));
  const decimals = limit.step < 0.1 ? 2 : 0;
  return Number(clamped.toFixed(decimals));
}

/**
 * Escape HTML special characters to eliminate XSS vectors in rendered output.
 */
export function escapeHtml(input) {
  return String(input ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Sanitize a CSS/JS/Swift identifier slug safely.
 */
export function sanitizeClassName(value, fallback = 'liquid-glass') {
  const cleaned = String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '');
  return cleaned || fallback;
}

/**
 * Convert HSL (h: 0-360, s: 0-1, l: 0-1) to RGB [0..255].
 */
export function hslToRgb(h, s, l) {
  const hue = ((Number(h) % 360) + 360) % 360;
  const sat = Math.min(1, Math.max(0, Number(s) || 0));
  const lig = Math.min(1, Math.max(0, Number(l) || 0));
  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255),
  ];
}

/**
 * Clamp and normalize all Liquid Glass physics parameters.
 */
export function clampParams(raw = {}) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const surface = input.surface === 'light' ? 'light' : 'dark';
  const presetId =
    typeof input.presetId === 'string' && PRESETS.some((p) => p.id === input.presetId)
      ? input.presetId
      : 'custom';
  const refractionEnabled =
    typeof input.refractionEnabled === 'boolean'
      ? input.refractionEnabled
      : DEFAULT_PARAMS.refractionEnabled;

  return {
    blur: clampNumber(input.blur, PARAM_LIMITS.blur),
    opacity: clampNumber(input.opacity, PARAM_LIMITS.opacity),
    saturation: clampNumber(input.saturation, PARAM_LIMITS.saturation),
    specular: clampNumber(input.specular, PARAM_LIMITS.specular),
    refraction: clampNumber(input.refraction, PARAM_LIMITS.refraction),
    radius: clampNumber(input.radius, PARAM_LIMITS.radius),
    hue: clampNumber(input.hue, PARAM_LIMITS.hue),
    tintAmount: clampNumber(input.tintAmount, PARAM_LIMITS.tintAmount),
    shadowDepth: clampNumber(input.shadowDepth, PARAM_LIMITS.shadowDepth),
    edgeAngle: clampNumber(input.edgeAngle, PARAM_LIMITS.edgeAngle),
    brightness: clampNumber(input.brightness, PARAM_LIMITS.brightness),
    refractionEnabled,
    surface,
    presetId,
  };
}

/**
 * Compute consistent optical CSS/SwiftUI tokens from clamped physics parameters.
 */
export function deriveGlassTokens(rawParams = {}) {
  const p = clampParams(rawParams);
  const isLight = p.surface === 'light';
  const satNormalized = Math.min(0.75, 0.14 + p.tintAmount * 1.45);
  const baseLightness = isLight ? 0.94 : p.presetId === 'smoked-obsidian' ? 0.12 : 0.72;
  const [tr, tg, tb] = hslToRgb(p.hue, p.tintAmount > 0.005 ? satNormalized : 0.04, baseLightness);

  // Subtle smoked depth when opacity rises on dark surface
  const isDarkTint = !isLight && p.opacity > 0.34;
  const fillR = isDarkTint ? Math.round(tr * 0.28 + 10) : isLight ? Math.round(tr * 0.32 + 173) : Math.round(tr * 0.52 + 122);
  const fillG = isDarkTint ? Math.round(tg * 0.28 + 12) : isLight ? Math.round(tg * 0.32 + 173) : Math.round(tg * 0.52 + 122);
  const fillB = isDarkTint ? Math.round(tb * 0.28 + 16) : isLight ? Math.round(tb * 0.32 + 173) : Math.round(tb * 0.52 + 122);

  // Secondary chromatic highlight shifted across the spectrum for caustic rim shimmer
  const [cr, cg, cb] = hslToRgb((p.hue + 48) % 360, 0.85, 0.82);
  const [wr, wg, wb] = hslToRgb((p.hue + 210) % 360, 0.78, 0.82);

  // SwiftUI normalized sRGB components
  const sR = (tr / 255).toFixed(3);
  const sG = (tg / 255).toFixed(3);
  const sB = (tb / 255).toFixed(3);

  const rimTopAlpha = Number((0.18 + p.specular * (isLight ? 0.74 : 0.54)).toFixed(3));
  const rimSideAlpha = Number((0.06 + p.specular * (isLight ? 0.36 : 0.22)).toFixed(3));
  const rimBottomAlpha = Number((0.05 + p.specular * (isLight ? 0.34 : 0.16)).toFixed(3));
  const chromaticAlpha = Number((0.04 + p.specular * 0.26).toFixed(3));
  const ambientY = Math.round(8 + p.shadowDepth * 26);
  const ambientBlur = Math.round(18 + p.shadowDepth * 44);
  const ambientAlpha = Number((isLight ? 0.06 + p.shadowDepth * 0.16 : 0.16 + p.shadowDepth * 0.34).toFixed(3));
  const contactY = Math.round(2 + p.shadowDepth * 8);
  const contactBlur = Math.round(4 + p.shadowDepth * 14);
  const contactAlpha = Number((isLight ? 0.04 + p.shadowDepth * 0.09 : 0.1 + p.shadowDepth * 0.2).toFixed(3));
  const effectiveRefraction = p.refractionEnabled ? p.refraction : 0;

  // Higher fill clarity on light backgrounds ensures crisp text contrast
  const effectiveFillAlpha = Number(
    (isLight ? Math.min(0.86, p.opacity * 1.45 + 0.16) : p.opacity).toFixed(3)
  );

  const borderAlpha = Number((isLight ? 0.28 + p.specular * 0.42 : 0.12 + p.specular * 0.24).toFixed(3));
  const innerShadeAlpha = Number((isLight ? 0.05 : 0.12 + p.shadowDepth * 0.1).toFixed(3));

  return {
    params: p,
    isLight,
    fillRgb: [fillR, fillG, fillB],
    tintRgb: [tr, tg, tb],
    swiftRgb: [sR, sG, sB],
    chromaticRgb: [cr, cg, cb],
    complementRgb: [wr, wg, wb],
    bgRgba: `rgba(${fillR}, ${fillG}, ${fillB}, ${effectiveFillAlpha})`,
    tintRgba: `rgba(${tr}, ${tg}, ${tb}, ${Number((0.08 + p.tintAmount * 0.72).toFixed(3))})`,
    borderRgba: `rgba(255, 255, 255, ${borderAlpha})`,
    rimTopRgba: `rgba(255, 255, 255, ${rimTopAlpha})`,
    rimSideRgba: `rgba(255, 255, 255, ${rimSideAlpha})`,
    rimBottomRgba: `rgba(${cr}, ${cg}, ${cb}, ${rimBottomAlpha})`,
    chromaticRgba: `rgba(${cr}, ${cg}, ${cb}, ${chromaticAlpha})`,
    complementRgba: `rgba(${wr}, ${wg}, ${wb}, ${Number((chromaticAlpha * 0.85).toFixed(3))})`,
    ambientShadow: `0 ${ambientY}px ${ambientBlur}px rgba(${isLight ? '18, 28, 45' : '0, 0, 0'}, ${ambientAlpha})`,
    contactShadow: `0 ${contactY}px ${contactBlur}px rgba(${isLight ? '18, 28, 45' : '0, 0, 0'}, ${contactAlpha})`,
    innerHighlight: `inset 0 1px 0.5px rgba(255, 255, 255, ${rimTopAlpha})`,
    innerGlow: `inset 0 -1px 0 rgba(255, 255, 255, ${Number((rimBottomAlpha * 0.55).toFixed(3))})`,
    innerDepth: `inset 0 -12px 28px rgba(${isLight ? '15, 28, 46' : '0, 0, 0'}, ${innerShadeAlpha})`,
    backdropFilter: `blur(${p.blur}px) saturate(${p.saturation}%) brightness(${p.brightness})`,
    effectiveRefraction,
    effectiveFillAlpha,
    ambientY,
    ambientBlur,
    ambientAlpha,
    swiftGlassStyle: p.opacity <= 0.14 && p.blur <= 16 ? '.clear' : '.regular',
  };
}

/**
 * Generate pure production-ready CSS custom properties + class rules.
 */
export function generateCSS(rawParams = {}, options = {}) {
  const t = deriveGlassTokens(rawParams);
  const p = t.params;
  const cls = sanitizeClassName(options.className, 'liquid-glass');
  const filterRule = t.effectiveRefraction > 0
    ? `  backdrop-filter: url(#liquid-refraction) ${t.backdropFilter};\n`
    : `  backdrop-filter: ${t.backdropFilter};\n`;

  return `/* glassatelier — Pure CSS Liquid Glass (${p.presetId}) */
:root {
  --glass-blur: ${p.blur}px;
  --glass-opacity: ${t.effectiveFillAlpha};
  --glass-saturation: ${p.saturation}%;
  --glass-brightness: ${p.brightness};
  --glass-radius: ${p.radius}px;
  --glass-angle: ${p.edgeAngle}deg;
  --glass-refraction: ${t.effectiveRefraction};
  --glass-bg: ${t.bgRgba};
  --glass-border: ${t.borderRgba};
}

.${cls} {
  position: relative;
  isolation: isolate;
  border-radius: var(--glass-radius);
  background:
    linear-gradient(
      var(--glass-angle),
      rgba(255, 255, 255, ${(0.08 + p.specular * 0.14).toFixed(2)}) 0%,
      ${t.bgRgba} 46%,
      ${t.tintRgba} 100%
    );
${filterRule}  -webkit-backdrop-filter: ${t.backdropFilter};
  border: 1px solid var(--glass-border);
  box-shadow:
    ${t.ambientShadow},
    ${t.contactShadow},
    ${t.innerHighlight},
    ${t.innerGlow},
    ${t.innerDepth};
}

/* Directional specular rim + chromatic caustic edge */
.${cls}::before {
  content: "";
  position: absolute;
  inset: 0;
  padding: 1px;
  border-radius: inherit;
  pointer-events: none;
  background: linear-gradient(
    var(--glass-angle),
    ${t.rimTopRgba} 0%,
    ${t.rimSideRgba} 32%,
    ${t.chromaticRgba} 68%,
    ${t.complementRgba} 100%
  );
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
}

/* Optional SVG edge refraction filter (Chromium backdrop-filter) */
/*
<svg width="0" height="0" aria-hidden="true">
  <filter id="liquid-refraction">
    <feTurbulence type="fractalNoise" baseFrequency="0.012 0.012" numOctaves="2" seed="7" result="noise" />
    <feGaussianBlur in="noise" stdDeviation="2.4" result="softNoise" />
    <feDisplacementMap in="SourceGraphic" in2="softNoise" scale="${t.effectiveRefraction}" xChannelSelector="R" yChannelSelector="G" />
  </filter>
</svg>
*/

@media (prefers-reduced-transparency: reduce) {
  .${cls} {
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
    background: ${t.isLight ? 'rgba(248, 250, 252, 0.94)' : 'rgba(22, 26, 36, 0.92)'};
  }
}`;
}

/**
 * Generate Tailwind CSS v4 @utility + ready-to-paste HTML/JSX snippet.
 */
export function generateTailwind(rawParams = {}, options = {}) {
  const t = deriveGlassTokens(rawParams);
  const p = t.params;
  const cls = sanitizeClassName(options.className, 'liquid-glass');

  return `/* glassatelier — Tailwind v4 Utility (${p.presetId}) */
@import "tailwindcss";

@theme {
  --radius-glass: ${p.radius}px;
  --color-glass-tint: ${t.tintRgba};
}

@utility ${cls} {
  position: relative;
  isolation: isolate;
  border-radius: var(--radius-glass);
  background: linear-gradient(
    ${p.edgeAngle}deg,
    rgba(255, 255, 255, ${(0.08 + p.specular * 0.14).toFixed(2)}) 0%,
    ${t.bgRgba} 46%,
    ${t.tintRgba} 100%
  );
  backdrop-filter: ${t.effectiveRefraction > 0 ? `url(#liquid-refraction) ${t.backdropFilter}` : t.backdropFilter};
  -webkit-backdrop-filter: ${t.backdropFilter};
  border: 1px solid ${t.borderRgba};
  box-shadow:
    ${t.ambientShadow},
    ${t.contactShadow},
    ${t.innerHighlight},
    ${t.innerGlow};
}

/* Ready-to-use markup */
/*
<section class="${cls} p-6 ${t.isLight ? 'text-slate-900' : 'text-white'} rounded-[${p.radius}px] backdrop-blur-[${p.blur}px] backdrop-saturate-[${p.saturation}%]">
  <h3 class="text-lg font-semibold tracking-tight">Liquid Glass Surface</h3>
  <p class="mt-1 text-sm opacity-75">iOS 26 / macOS Tahoe optical material.</p>
</section>
*/`;
}

/**
 * Generate React + Framer Motion component code with live pointer specular sheen.
 */
export function generateReact(rawParams = {}, options = {}) {
  const t = deriveGlassTokens(rawParams);
  const p = t.params;
  const componentName = String(options.componentName || 'LiquidGlassCard')
    .replace(/[^a-zA-Z0-9_]/g, '') || 'LiquidGlassCard';

  return `// glassatelier — React + Framer Motion (${p.presetId})
import { useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

interface ${componentName}Props {
  children: ReactNode;
  className?: string;
}

export function ${componentName}({ children, className = "" }: ${componentName}Props) {
  const prefersReduced = useReducedMotion();
  const [sheen, setSheen] = useState({ x: 50, y: 20, active: false });

  return (
    <motion.div
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setSheen({
          x: ((e.clientX - rect.left) / rect.width) * 100,
          y: ((e.clientY - rect.top) / rect.height) * 100,
          active: true,
        });
      }}
      onPointerLeave={() => setSheen((s) => ({ ...s, active: false }))}
      whileHover={prefersReduced ? undefined : { y: -2, scale: 1.006 }}
      whileTap={prefersReduced ? undefined : { scale: 0.99 }}
      transition={{ type: "spring", stiffness: 360, damping: 28, mass: 0.8 }}
      className={\`relative isolate overflow-hidden \${className}\`}
      style={{
        borderRadius: ${p.radius},
        background: \`linear-gradient(${p.edgeAngle}deg, rgba(255,255,255,${(0.08 + p.specular * 0.14).toFixed(2)}) 0%, ${t.bgRgba} 46%, ${t.tintRgba} 100%)\`,
        backdropFilter: "${t.effectiveRefraction > 0 ? `url(#liquid-refraction) ${t.backdropFilter}` : t.backdropFilter}",
        WebkitBackdropFilter: "${t.backdropFilter}",
        border: "1px solid ${t.borderRgba}",
        boxShadow: "${t.ambientShadow}, ${t.contactShadow}, ${t.innerHighlight}, ${t.innerGlow}",
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: sheen.active ? ${(0.18 + p.specular * 0.34).toFixed(2)} : 0,
          background: \`radial-gradient(280px circle at \${sheen.x}% \${sheen.y}%, rgba(255,255,255,0.65), transparent 62%)\`,
        }}
      />
      <div className="relative z-10">{children}</div>
    </motion.div>
  );
}`;
}

/**
 * Generate idiomatic iOS 26 / macOS Tahoe SwiftUI .glassEffect() code.
 */
export function generateSwiftUI(rawParams = {}, options = {}) {
  const t = deriveGlassTokens(rawParams);
  const p = t.params;
  const viewName = String(options.viewName || 'LiquidGlassCard')
    .replace(/[^a-zA-Z0-9_]/g, '') || 'LiquidGlassCard';
  const [r, g, b] = t.swiftRgb;
  const tintOpacity = Number((0.06 + p.tintAmount * 0.65 + p.opacity * 0.25).toFixed(2));
  const strokeOpacity = Number((0.18 + p.specular * 0.56).toFixed(2));
  const shadowRadius = Math.round(6 + p.shadowDepth * 26);
  const shadowY = Math.round(4 + p.shadowDepth * 16);
  const shadowOpacity = Number((t.isLight ? 0.08 + p.shadowDepth * 0.14 : 0.18 + p.shadowDepth * 0.3).toFixed(2));

  return `// glassatelier — SwiftUI Liquid Glass (${p.presetId})
import SwiftUI

@available(iOS 26.0, macOS 26.0, *)
struct ${viewName}<Content: View>: View {
    @ViewBuilder var content: () -> Content
    private let shape = RoundedRectangle(cornerRadius: ${p.radius}, style: .continuous)

    var body: some View {
        GlassEffectContainer(spacing: 16) {
            content()
                .padding(20)
                .glassEffect(
                    ${t.swiftGlassStyle}
                        .tint(Color(red: ${r}, green: ${g}, blue: ${b}).opacity(${tintOpacity}))
                        .interactive(),
                    in: .rect(cornerRadius: ${p.radius})
                )
                .overlay(
                    shape
                        .strokeBorder(
                            LinearGradient(
                                colors: [
                                    .white.opacity(${strokeOpacity}),
                                    .white.opacity(${(strokeOpacity * 0.28).toFixed(2)}),
                                    Color(red: ${(t.chromaticRgb[0] / 255).toFixed(3)}, green: ${(t.chromaticRgb[1] / 255).toFixed(3)}, blue: ${(t.chromaticRgb[2] / 255).toFixed(3)}).opacity(${(strokeOpacity * 0.42).toFixed(2)})
                                ],
                                startPoint: .topLeading,
                                endPoint: .bottomTrailing
                            ),
                            lineWidth: 1
                        )
                        .allowsHitTesting(false)
                )
                .shadow(color: .black.opacity(${shadowOpacity}), radius: ${shadowRadius}, x: 0, y: ${shadowY})
        }
    }
}

// Note: blur ≈ ${p.blur}pt · saturation ≈ ${p.saturation}% · refraction ≈ ${t.effectiveRefraction} · angle ${p.edgeAngle}°`;
}

/**
 * Dispatch code generation for any supported export target.
 */
export function generateCode(format, rawParams = {}, options = {}) {
  switch (format) {
    case 'tailwind':
      return generateTailwind(rawParams, options);
    case 'react':
      return generateReact(rawParams, options);
    case 'swiftui':
      return generateSwiftUI(rawParams, options);
    case 'css':
    default:
      return generateCSS(rawParams, options);
  }
}

/**
 * Minimal XSS-safe single-pass syntax highlighter (always escapes HTML first).
 */
export function highlightCode(code, lang = 'css') {
  const safe = escapeHtml(code);

  if (lang === 'swift') {
    const tokenRe = /(\/\/[^\n]*)|(@available|@ViewBuilder|\.(?:glassEffect|tint|interactive|overlay|strokeBorder|shadow|padding|opacity|rect|continuous|regular|clear|topLeading|bottomTrailing|allowsHitTesting)\b)|\b(import|struct|var|let|some|private|func|return|View|Content|ViewBuilder)\b|\b(\d+(?:\.\d+)?)\b/g;
    return safe.replace(tokenRe, (m, com, prop, kw, num) => {
      if (com) return `<span class="tok-com">${com}</span>`;
      if (prop) return `<span class="tok-prop">${prop}</span>`;
      if (kw) return `<span class="tok-kw">${kw}</span>`;
      if (num) return `<span class="tok-num">${num}</span>`;
      return m;
    });
  }

  if (lang === 'tsx') {
    const tokenRe = /(\/\/[^\n]*)|(&quot;[^&]*&quot;)|\b(import|from|export|function|const|return|interface|type|undefined|true|false)\b|\b(motion|useState|useReducedMotion|ReactNode|LiquidGlassCard)\b|\b(\d+(?:\.\d+)?)\b/g;
    return safe.replace(tokenRe, (m, com, str, kw, prop, num) => {
      if (com) return `<span class="tok-com">${com}</span>`;
      if (str) return `<span class="tok-str">${str}</span>`;
      if (kw) return `<span class="tok-kw">${kw}</span>`;
      if (prop) return `<span class="tok-prop">${prop}</span>`;
      if (num) return `<span class="tok-num">${num}</span>`;
      return m;
    });
  }

  const tokenRe = /(\/\*[\s\S]*?\*\/)|(&quot;[^&]*&quot;)|(--[a-z0-9-]+|@(?:import|theme|utility|media)\b)|\b(position|isolation|border-radius|background|backdrop-filter|-webkit-backdrop-filter|border|box-shadow|content|inset|padding|pointer-events|-webkit-mask|-webkit-mask-composite|mask-composite)\b(?=\s*:)|\b(\d+(?:\.\d+)?(?:px|deg|%)?)\b/g;
  return safe.replace(tokenRe, (m, com, str, prop, kw, num) => {
    if (com) return `<span class="tok-com">${com}</span>`;
    if (str) return `<span class="tok-str">${str}</span>`;
    if (prop) return `<span class="tok-prop">${prop}</span>`;
    if (kw) return `<span class="tok-kw">${kw}</span>`;
    if (num) return `<span class="tok-num">${num}</span>`;
    return m;
  });
}
