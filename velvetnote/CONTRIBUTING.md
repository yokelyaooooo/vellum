# Contributing to VelvetNote

Thank you for helping keep **VelvetNote** calm, fast, and dependency-free.

## Principles

1. **Zero runtime dependencies** — pure HTML, CSS, and ES modules so cold loads stay instant and offline-ready.
2. **Local-first by default** — never add telemetry, trackers, or required cloud accounts.
3. **Quiet craft** — favor typography, spacing, and hairline contrast over decorative chrome.
4. **Safe rendering** — every user string passed to HTML must go through `escapeHtml` / `renderInlineMarkdown`, and URLs must pass `sanitizeUrl`.

## Local Development

```bash
# Run unit tests (Node 18+)
npm test

# Preview locally with any static file server
python3 -m http.server 8000
```

## Pull Request Checklist

- [ ] `npm test` passes with zero failures.
- [ ] Tested both Light and Dark themes with zero console/page errors.
- [ ] Exported Markdown and standalone HTML stay properly escaped and readable.
