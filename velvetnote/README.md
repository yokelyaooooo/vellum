# VelvetNote

**Live Demo: https://yokelyaooooo.github.io/velvetnote/**

A whisper-quiet, local-first **Notion × ChatGPT** workspace and block canvas. Open the page and start writing immediately — zero sign-up, zero trackers, zero runtime dependencies, 100% saved in your browser.

![VelvetNote Hero Workspace](assets/hero-light.png)

## Why VelvetNote

- **Quiet Notion × ChatGPT aesthetic** — warm paper-white canvas (`#ffffff`) with a whisper-grey sidebar (`#f7f7f5`), ultra-delicate hairlines, translucent frosted top bar, and a refined obsidian Dark Mode (`#181818` / `#1f1f1f`).
- **Effortless block editor** — headings (`H1–H3`), to-do checklists, bullets, callouts, toggle accordions, quotes, code blocks with copy button, dividers, editable tables, and **embedded interactive mini Kanban boards**.
- **Slash Command Menu (`/`)** — type `/` inside any block to filter and insert structured blocks straight from the keyboard.
- **Drag-and-drop everywhere** — reorder document blocks via left hover drag handles (`⋮⋮`), and drag Kanban cards smoothly across *To Do*, *In Progress*, and *Done* (or move them with `← / →` controls).
- **Floating Quick-Capture Composer** — ChatGPT-style elevated bottom bar. Capture a plain thought or prefix `/todo`, `/callout`, `/code js`, `/quote`, `/toggle`, `/table`, or `/kanban` and hit `Enter` to append it directly to the active page.
- **`Cmd/Ctrl + K` Spotlight Palette** — jump across pages, create notes, toggle Dark Mode, switch page font (**Sans / Serif / Mono**), expand full width, or trigger exports in milliseconds.
- **Live Wiki-Links & Backlinks** — wrap any page title in `[[Page Title]]` to create clickable jump chips and automatic backlink cards below referenced pages.
- **Portable & Safe** — one-click export to clean `.md`, XSS-safe standalone styled `.html`, Print-to-PDF (`@media print`), plus `.md` file import.

## Demo

![VelvetNote interactive walkthrough](assets/demo.gif)

| Mini Kanban & Slash Menu | Obsidian Dark Mode & Spotlight (`Cmd+K`) |
| :---: | :---: |
| ![Q1 Launch Kanban and Slash Menu](assets/kanban-slash.png) | ![Dark Mode and Command Palette](assets/dark-palette.png) |

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Cmd/Ctrl + K` | Open Spotlight Command Palette |
| `/` (in empty block) | Open Slash Command Menu |
| `Cmd/Ctrl + \` | Collapse / expand sidebar |
| `Cmd/Ctrl + Z` | Undo |
| `Cmd/Ctrl + Shift + Z` | Redo |
| `Enter` (in composer) | Append captured block to current page |

## Quick Start

VelvetNote is pure ES modules — zero build step required.

```bash
# Clone and run unit tests (Node 18+)
git clone https://github.com/yokelyaooooo/velvetnote.git
cd velvetnote
npm test

# Serve locally
python3 -m http.server 8000
```

Open `http://localhost:8000` in any modern browser.

## Project Structure

```text
velvetnote/
├── index.html               # Semantic workspace shell
├── styles/velvetnote.css    # Whisper-quiet Light & Dark design system + @media print
├── js/
│   ├── store.js             # Pure data store, backlinks, Markdown/HTML I/O, undo/redo
│   ├── icons.js             # Crisp inline SVG icons & page emblems
│   └── app.js               # Interactive editor, drag-and-drop, slash menu, palette
├── test/velvetnote.test.mjs # node:test unit suite for store.js
├── assets/                  # Screenshots & animated demo
└── .github/workflows/       # CI tests & GitHub Pages deployment
```

## License

[MIT](LICENSE)
