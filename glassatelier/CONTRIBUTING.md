# Contributing to glassatelier

Thank you for helping refine **glassatelier**. This project ships zero runtime dependencies and runs directly as static ES modules.

## Local Development

1. Clone the repository:
   ```bash
   git clone https://github.com/yokelyaooooo/glassatelier.git
   cd glassatelier
   ```
2. Run any static file server from the repo root:
   ```bash
   python3 -m http.server 4173
   # or: npm run serve
   ```
3. Run the unit test suite:
   ```bash
   npm test
   ```

## Project Structure

- `index.html` — App shell, SVG refraction filter (`#liquid-refraction`), layout containers.
- `css/styles.css` — Liquid Glass material tokens, specular rims, components, and responsive drawer styles.
- `js/codegen.js` — Pure ES module generating CSS, Tailwind v4, React + Framer Motion, and SwiftUI `.glassEffect()` output.
- `js/wallpapers.js` — Procedural high-DPR `<canvas>` wallpapers with layered lighting and subtle film grain.
- `js/components.js` — Interactive iOS 26 / macOS Tahoe component demos and Stage Showcase composition.
- `js/app.js` — State management, physics controls, exporter drawer, and keyboard shortcuts.
- `test/glassatelier.test.mjs` — `node:test` coverage for `js/codegen.js`.

## Guidelines

- Keep `js/codegen.js` DOM-free so it stays directly testable in Node.
- Never interpolate unescaped user strings into HTML templates or generated code comments.
- Avoid introducing runtime dependencies or external font requests that could break offline rendering.
- Run `npm test` before opening a pull request.
