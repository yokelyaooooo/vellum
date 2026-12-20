# Contributing to plotatelier

Thanks for helping make publication-grade figure composition faster, cleaner, and more accessible.

## Local Development

`plotatelier` has **zero runtime dependencies** and runs directly as native ES modules:

```bash
# Run unit tests (Node.js 20+)
npm test

# Serve locally for interactive studio editing
npx --yes serve .
# or: python3 -m http.server 4173
```

## Architecture

- `js/stats.js` — Pure statistical math & RFC-4180 CSV parser (zero DOM dependencies).
- `js/themes.js` — Journal presets (`Nature`, `Science`, `Cell`, `NeurIPS`), palettes, and CVD `feColorMatrix` filters.
- `js/charts.js` — Pure SVG multi-panel figure & 6-chart vector renderer (zero DOM dependencies).
- `js/datasets.js` — Built-in sample datasets.
- `js/export.js` — Standalone SVG downloader, 300-DPI PNG canvas rasterizer, and LaTeX snippet builder.
- `js/app.js` — Interactive studio shell, undo/redo history, millimeter rulers, and live CSV inspector.

## Pull Request Checklist

1. Keep `js/stats.js` and `js/charts.js` free of DOM dependencies so `node --test` covers them directly.
2. Escape all dynamic SVG text/attributes with `escapeXml()`.
3. Verify zero console errors and inspect rendered figure outputs before submitting.
4. Run `npm test` and confirm all checks pass.
