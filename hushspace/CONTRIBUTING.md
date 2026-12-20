# Contributing to hushspace

Thank you for helping make **hushspace** calmer, more tactile, and more refined.

## Principles

- **100% offline & zero external audio** — every sound layer is synthesized with the Web Audio API.
- **Zero build step & zero runtime dependencies** — keep HTML, CSS, and ES modules clean and directly openable in any modern browser.
- **Liquid Glass craft** — preserve specular rim highlights, optical spacing, calm contrast, and `prefers-reduced-motion` support.
- **Privacy & safety** — no accounts, no analytics, no cookies; URL hash parsing must remain strictly sanitized.

## Local Development

```bash
# Serve locally (ES modules require HTTP rather than file://)
python -m http.server 4173
# Open http://localhost:4173
```

## Verification

Run syntax checks and unit tests before opening a pull request:

```bash
npm run check
```

## Pull Request Checklist

- [ ] `npm run check` passes cleanly
- [ ] Tested on desktop (`1440×900`) and mobile (`390×844`) viewports
- [ ] Verified both Dark Glass and Light Glass tints stay crisp and legible
- [ ] Zero external media/CDN dependencies added
