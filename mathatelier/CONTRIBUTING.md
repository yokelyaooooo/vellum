# Contributing to mathatelier

Thank you for helping make visual math and AI intuition more tactile and joyful.

## Zero-Build Philosophy

`mathatelier` runs directly in the browser with pure HTML, CSS, Canvas 2D, and native ES modules — no bundler, no build step, zero runtime dependencies.

## Development Workflow

1. Fork and clone the repository.
2. Serve locally with any static server, for example:
   ```bash
   python -m http.server 4173
   # or
   npm run serve
   ```
3. Run the math unit test suite:
   ```bash
   npm test
   ```
4. Keep pure mathematical logic inside `js/math-core.js` so it remains deterministic and testable in Node without DOM globals.
5. Keep UI controls minimal and restrained — prefer direct canvas manipulation (drag, draw, hover, scrub) over forms or walls of text.

## Visual Standards

- Support both Daylight Studio and Obsidian (dark) themes cleanly via CSS variables and canvas theme tokens.
- Verify no horizontal overflow, label overlap, or console errors at `1440x900` and mobile widths.
- Avoid introducing external runtime dependencies unless strongly justified.

## License

By contributing, you agree that your contributions will be licensed under the [MIT License](LICENSE).
