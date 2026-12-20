/**
 * VelvetNote — Pure local-first data store, block model, wiki-link resolver,
 * Markdown round-trip serializer/parser, and safe standalone HTML exporter.
 * Zero DOM or third-party dependencies so it runs identically in Node & browsers.
 */

export const STORAGE_KEY = 'velvetnote_state_v1';
export const SCHEMA_VERSION = 1;
const MAX_HISTORY = 60;

export const COVERS = [
  { id: 'dawn', label: 'Warm Dawn' },
  { id: 'sage', label: 'Whisper Sage' },
  { id: 'stone', label: 'Soft Linen' },
  { id: 'mist', label: 'Quiet Mist' },
  { id: 'dusk', label: 'Velvet Dusk' },
  { id: 'obsidian', label: 'Ink Slate' },
];

export const SLASH_COMMANDS = [
  { type: 'paragraph', group: 'Basic', label: 'Text', desc: 'Start writing with plain text', icon: 'type', keywords: 'text paragraph body p' },
  { type: 'h1', group: 'Basic', label: 'Heading 1', desc: 'Large section title', icon: 'type', badge: 'H1', keywords: 'heading title h1 big' },
  { type: 'h2', group: 'Basic', label: 'Heading 2', desc: 'Medium section heading', icon: 'type', badge: 'H2', keywords: 'heading subtitle h2' },
  { type: 'h3', group: 'Basic', label: 'Heading 3', desc: 'Compact subsection heading', icon: 'type', badge: 'H3', keywords: 'heading small h3' },
  { type: 'todo', group: 'Basic', label: 'To-do list', desc: 'Track tasks with checkboxes', icon: 'todo', keywords: 'todo task check checklist checkbox' },
  { type: 'bullet', group: 'Basic', label: 'Bulleted list', desc: 'Simple airy bullet item', icon: 'list', keywords: 'bullet list dot ul' },
  { type: 'callout', group: 'Editorial', label: 'Callout', desc: 'Quiet tinted note for key context', icon: 'callout', keywords: 'callout note info tip highlight' },
  { type: 'toggle', group: 'Editorial', label: 'Toggle', desc: 'Collapsible accordion section', icon: 'toggle', keywords: 'toggle accordion collapse details fold' },
  { type: 'quote', group: 'Editorial', label: 'Quote', desc: 'Capture an editorial pull quote', icon: 'quote', keywords: 'quote blockquote cite' },
  { type: 'code', group: 'Editorial', label: 'Code block', desc: 'Monospace snippet with copy button', icon: 'code', keywords: 'code snippet js ts py sql' },
  { type: 'divider', group: 'Editorial', label: 'Divider', desc: 'Delicate horizontal hairline', icon: 'divider', keywords: 'divider hr line separator rule' },
  { type: 'table', group: 'Canvas', label: 'Table', desc: 'Clean editable data grid', icon: 'table', keywords: 'table grid spreadsheet matrix' },
  { type: 'kanban', group: 'Canvas', label: 'Mini Kanban', desc: 'Three-column interactive task board', icon: 'columns', keywords: 'kanban board columns cards tasks workflow' },
];

export const KANBAN_COLUMNS = [
  { id: 'todo', label: 'To Do' },
  { id: 'doing', label: 'In Progress' },
  { id: 'done', label: 'Done' },
];

let idSeq = 0;
export function uid(prefix = 'id') {
  idSeq = (idSeq + 1) % 100000;
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}_${Date.now().toString(36)}_${idSeq.toString(36)}_${rand}`;
}

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

export function createBlock(type = 'paragraph', overrides = {}) {
  const base = {
    id: overrides.id || uid('blk'),
    type,
    content: overrides.content ?? '',
  };

  if (type === 'todo') {
    return { ...base, checked: Boolean(overrides.checked) };
  }
  if (type === 'callout') {
    return { ...base, tone: overrides.tone || 'warm', icon: overrides.icon || 'sparkle' };
  }
  if (type === 'toggle') {
    return {
      ...base,
      body: overrides.body ?? '',
      open: Boolean(overrides.open),
    };
  }
  if (type === 'code') {
    return { ...base, lang: overrides.lang || 'javascript' };
  }
  if (type === 'table') {
    const rows = Array.isArray(overrides.rows) && overrides.rows.length
      ? overrides.rows.map((r) => r.slice())
      : [
          ['Item', 'Owner', 'Status'],
          ['Outline draft', 'You', 'Ready'],
          ['Quiet review', 'Team', 'Next'],
        ];
    return { ...base, rows };
  }
  if (type === 'kanban') {
    const cards = Array.isArray(overrides.cards)
      ? overrides.cards.map((c) => ({
          id: c.id || uid('crd'),
          col: KANBAN_COLUMNS.some((k) => k.id === c.col) ? c.col : 'todo',
          title: String(c.title ?? ''),
          tag: c.tag ? String(c.tag) : '',
        }))
      : [
          { id: uid('crd'), col: 'todo', title: 'Draft first milestone note', tag: 'Writing' },
          { id: uid('crd'), col: 'doing', title: 'Refine quiet workspace layout', tag: 'Design' },
          { id: uid('crd'), col: 'done', title: 'Set up local-first storage', tag: 'Core' },
        ];
    return { ...base, content: overrides.content ?? 'Project Board', cards };
  }
  return base;
}

export function createSeedState() {
  const now = '2026-04-12T09:30:00.000Z';

  return {
    version: SCHEMA_VERSION,
    theme: 'light',
    sidebarOpen: true,
    activePageId: 'page_welcome',
    pages: [
      {
        id: 'page_welcome',
        title: 'Welcome to VelvetNote',
        icon: 'emblem:sparkle',
        cover: 'dawn',
        font: 'sans',
        wide: false,
        favorite: true,
        parentId: null,
        updatedAt: now,
        blocks: [
          {
            id: 'b_w1',
            type: 'callout',
            tone: 'warm',
            icon: 'sparkle',
            content: 'A whisper-quiet local workspace where **Notion-style blocks** meet an **airy ChatGPT canvas**. Everything saves instantly to your browser — no sign-up, zero clutter, 100% yours.',
          },
          {
            id: 'b_w2',
            type: 'h2',
            content: 'Start in thirty seconds',
          },
          {
            id: 'b_w3',
            type: 'todo',
            checked: true,
            content: 'Open this workspace and enjoy the calm paper canvas',
          },
          {
            id: 'b_w4',
            type: 'todo',
            checked: false,
            content: 'Type `/` in any empty line to insert headings, tables, toggles, or a mini Kanban board',
          },
          {
            id: 'b_w5',
            type: 'todo',
            checked: false,
            content: 'Press `Cmd/Ctrl + K` to jump across pages, switch fonts, or toggle obsidian Dark Mode',
          },
          {
            id: 'b_w6',
            type: 'todo',
            checked: false,
            content: 'Drop a quick thought in the composer below (try `/todo Read ch. 3`)',
          },
          {
            id: 'b_w7',
            type: 'h2',
            content: 'Explore the starter workspace',
          },
          {
            id: 'b_w8',
            type: 'paragraph',
            content: 'Jump straight into [[Q1 Product Launch]] to drag cards across an embedded mini Kanban board, slow down with the serif layout in [[Weekly Reflection]], or browse linked ideas in [[Reading Notes & Ideas]].',
          },
          {
            id: 'b_w9',
            type: 'quote',
            content: 'Calm tools make room for sharper thinking. When the chrome recedes, the work breathes.',
          },
          {
            id: 'b_w10',
            type: 'toggle',
            open: false,
            content: 'Keyboard shortcuts & Markdown tips',
            body: '• Type `/` to open the block command menu\n• Hover any block and drag `⋮⋮` to reorder smoothly\n• Wrap a page title like [[Weekly Reflection]] to create live backlinks\n• Use `**bold**`, `*italic*`, `` `inline code` ``, and `[links](https://example.com)`\n• Press `Cmd/Ctrl + Z` to undo and `Cmd/Ctrl + Shift + Z` to redo',
          },
          {
            id: 'b_w11',
            type: 'divider',
            content: '',
          },
          {
            id: 'b_w12',
            type: 'paragraph',
            content: 'Your notes live entirely in `localStorage`. Export clean **Markdown**, standalone **HTML**, or print to **PDF** anytime from the top bar.',
          },
        ],
      },
      {
        id: 'page_q1_launch',
        title: 'Q1 Product Launch',
        icon: 'emblem:layers',
        cover: 'sage',
        font: 'sans',
        wide: true,
        favorite: true,
        parentId: null,
        updatedAt: '2026-04-12T08:45:00.000Z',
        blocks: [
          {
            id: 'b_q1',
            type: 'paragraph',
            content: 'Focused launch plan for the **VelvetNote 1.0** quiet release — shipping a crisp, fast writing experience with zero backend complexity. Cross-reference background essays in [[Reading Notes & Ideas]].',
          },
          {
            id: 'b_q2',
            type: 'callout',
            tone: 'sage',
            icon: 'target',
            content: '**Launch goal:** Sub-100ms cold load, spotless keyboard navigation, and rock-solid Markdown portability before opening the showcase.',
          },
          {
            id: 'b_q3',
            type: 'h2',
            content: 'Release board',
          },
          {
            id: 'b_q4',
            type: 'kanban',
            content: 'Launch Sprint',
            cards: [
              { id: 'k_1', col: 'todo', title: 'Record 10-second release clip', tag: 'Media' },
              { id: 'k_2', col: 'todo', title: 'Write concise changelog notes', tag: 'Docs' },
              { id: 'k_3', col: 'doing', title: 'Polish dark obsidian contrast', tag: 'Design' },
              { id: 'k_4', col: 'doing', title: 'Test Markdown import edge cases', tag: 'QA' },
              { id: 'k_5', col: 'done', title: 'Ship slash menu & drag handles', tag: 'Core' },
              { id: 'k_6', col: 'done', title: 'Add Cmd+K spotlight palette', tag: 'UX' },
            ],
          },
          {
            id: 'b_q5',
            type: 'h2',
            content: 'Milestone schedule',
          },
          {
            id: 'b_q6',
            type: 'table',
            content: '',
            rows: [
              ['Milestone', 'Focus', 'Target', 'Status'],
              ['Alpha canvas', 'Block CRUD & undo stack', 'Apr 14', 'Complete'],
              ['Quiet polish', 'Typography, glass bars, dark mode', 'Apr 18', 'In progress'],
              ['Public release', 'Docs, live demo, print CSS', 'Apr 24', 'Queued'],
            ],
          },
          {
            id: 'b_q7',
            type: 'toggle',
            open: false,
            content: 'Launch day checklist',
            body: '1. Verify zero console errors in light and dark themes\n2. Confirm sample pages export cleanly to Markdown and HTML\n3. Double-check mobile sidebar drawer spacing',
          },
        ],
      },
      {
        id: 'page_reflection',
        title: 'Weekly Reflection',
        icon: 'emblem:feather',
        cover: 'stone',
        font: 'serif',
        wide: false,
        favorite: false,
        parentId: null,
        updatedAt: '2026-04-11T19:10:00.000Z',
        blocks: [
          {
            id: 'b_r1',
            type: 'paragraph',
            content: 'A slow Sunday page set in serif type. Quiet space to review what moved forward, what felt noisy, and what deserves undivided attention next week.',
          },
          {
            id: 'b_r2',
            type: 'h2',
            content: 'Three calm questions',
          },
          {
            id: 'b_r3',
            type: 'bullet',
            content: '**What gave me energy?** Shipping small, tactile details without waiting on meetings or heavy tooling.',
          },
          {
            id: 'b_r4',
            type: 'bullet',
            content: '**Where did friction creep in?** Keeping too many reference tabs open instead of collecting excerpts in [[Reading Notes & Ideas]].',
          },
          {
            id: 'b_r5',
            type: 'bullet',
            content: '**One priority for Monday:** Finish the final copy pass for [[Q1 Product Launch]] before noon.',
          },
          {
            id: 'b_r6',
            type: 'h2',
            content: 'Daily rhythm',
          },
          {
            id: 'b_r7',
            type: 'todo',
            checked: true,
            content: '45 minutes of morning writing before checking messages',
          },
          {
            id: 'b_r8',
            type: 'todo',
            checked: true,
            content: 'Afternoon walk without podcasts or notifications',
          },
          {
            id: 'b_r9',
            type: 'todo',
            checked: false,
            content: 'Read twenty pages of paper print before sleep',
          },
          {
            id: 'b_r10',
            type: 'h2',
            content: 'Tiny focus-session helper',
          },
          {
            id: 'b_r11',
            type: 'code',
            lang: 'javascript',
            content: 'export function formatFocusBlock(minutes = 45) {\n  const end = new Date(Date.now() + minutes * 60_000);\n  return `Quiet focus until ${end.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;\n}',
          },
          {
            id: 'b_r12',
            type: 'quote',
            content: 'How we spend our mornings is how we spend our craft.',
          },
        ],
      },
      {
        id: 'page_reading',
        title: 'Reading Notes & Ideas',
        icon: 'emblem:book',
        cover: 'mist',
        font: 'sans',
        wide: false,
        favorite: false,
        parentId: 'page_welcome',
        updatedAt: '2026-04-10T15:20:00.000Z',
        blocks: [
          {
            id: 'b_rd1',
            type: 'paragraph',
            content: 'Curated passages on **calm software**, generous typography, and local-first tools. Check the **Backlinks** panel below to see every page connected here.',
          },
          {
            id: 'b_rd2',
            type: 'h2',
            content: 'On quiet interfaces',
          },
          {
            id: 'b_rd3',
            type: 'quote',
            content: 'Good tools disappear until your hand reaches for them. Whitespace is not emptiness — it is pacing.',
          },
          {
            id: 'b_rd4',
            type: 'bullet',
            content: '**Typography over decoration:** Hierarchy comes from weight, scale, and line-height before a single accent color appears.',
          },
          {
            id: 'b_rd5',
            type: 'bullet',
            content: '**Local-first ownership:** Instant keystrokes and plain Markdown exports outlast every subscription silo.',
          },
          {
            id: 'b_rd6',
            type: 'bullet',
            content: '**Progressive disclosure:** Hide drag handles, formatting controls, and secondary actions until the moment you hover.',
          },
          {
            id: 'b_rd7',
            type: 'h2',
            content: 'Idea queue',
          },
          {
            id: 'b_rd8',
            type: 'todo',
            checked: false,
            content: 'Collect three strong editorial callout examples for [[Welcome to VelvetNote]]',
          },
          {
            id: 'b_rd9',
            type: 'todo',
            checked: false,
            content: 'Draft a short note on designing hairline borders that adapt smoothly to dark mode',
          },
          {
            id: 'b_rd10',
            type: 'callout',
            tone: 'mist',
            icon: 'book',
            content: 'Add `[[Page Title]]` anywhere in a note to weave pages together automatically — no tagging taxonomy required.',
          },
        ],
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// Wiki-links & Backlinks
// ---------------------------------------------------------------------------

export function extractWikiLinks(text) {
  if (!text) return [];
  const matches = [];
  const seen = new Set();
  const re = /\[\[([^\]\n]+?)\]\]/g;
  let m;
  while ((m = re.exec(String(text))) !== null) {
    const title = m[1].trim();
    if (!title) continue;
    const key = title.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      matches.push(title);
    }
  }
  return matches;
}

function getBlockSearchableText(block) {
  if (!block) return '';
  if (block.type === 'toggle') return `${block.content || ''} ${block.body || ''}`.trim();
  if (block.type === 'kanban') {
    return `${block.content || ''} ${(block.cards || []).map((c) => c.title).join(' ')}`.trim();
  }
  if (block.type === 'table') {
    return (block.rows || []).flat().join(' ').trim();
  }
  return String(block.content || '');
}

export function resolveBacklinks(state, pageId) {
  if (!state || !Array.isArray(state.pages)) return [];
  const target = state.pages.find((p) => p.id === pageId);
  if (!target || !target.title.trim()) return [];
  const targetKey = target.title.trim().toLowerCase();

  const results = [];
  for (const page of state.pages) {
    if (page.id === pageId) continue;
    for (const block of page.blocks || []) {
      const text = getBlockSearchableText(block);
      const links = extractWikiLinks(text);
      if (links.some((l) => l.toLowerCase() === targetKey)) {
        const clean = text
          .replace(/\[\[([^\]\n]+?)\]\]/g, '$1')
          .replace(/\*\*([^*\n]+)\*\*/g, '$1')
          .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1$2')
          .replace(/`([^`\n]+)`/g, '$1')
          .replace(/\s+/g, ' ')
          .trim();
        results.push({
          pageId: page.id,
          pageTitle: page.title || 'Untitled',
          pageIcon: page.icon || 'emblem:note',
          blockId: block.id,
          snippet: clean.length > 120 ? `${clean.slice(0, 117)}…` : clean,
        });
        break; // one backlink card per referencing page
      }
    }
  }
  return results;
}

export function findPageByTitle(state, title) {
  const key = String(title || '').trim().toLowerCase();
  if (!key || !state || !Array.isArray(state.pages)) return null;
  return state.pages.find((p) => (p.title || '').trim().toLowerCase() === key) || null;
}

// ---------------------------------------------------------------------------
// Slash Command Filter & Floating Composer Parser
// ---------------------------------------------------------------------------

export function filterSlashCommands(query = '') {
  const q = String(query || '').trim().toLowerCase().replace(/^\/+/, '');
  if (!q) return SLASH_COMMANDS.slice();
  return SLASH_COMMANDS.filter((cmd) => {
    const hay = `${cmd.label} ${cmd.type} ${cmd.desc} ${cmd.keywords}`.toLowerCase();
    return hay.includes(q);
  });
}

export function parseComposerInput(raw) {
  const input = String(raw ?? '').trim();
  if (!input) return null;

  const cmdMatch = input.match(/^\/([a-zA-Z0-9]+)(?:\s+([\s\S]*))?$/);
  if (!cmdMatch) {
    return createBlock('paragraph', { content: input });
  }

  const cmd = cmdMatch[1].toLowerCase();
  const rest = (cmdMatch[2] || '').trim();

  switch (cmd) {
    case 'todo':
    case 'task':
    case 'check':
      return createBlock('todo', { content: rest || 'New task', checked: false });
    case 'done':
      return createBlock('todo', { content: rest || 'Completed task', checked: true });
    case 'h1':
      return createBlock('h1', { content: rest || 'Untitled heading' });
    case 'h2':
      return createBlock('h2', { content: rest || 'Section heading' });
    case 'h3':
      return createBlock('h3', { content: rest || 'Subsection' });
    case 'bullet':
    case 'list':
    case 'li':
      return createBlock('bullet', { content: rest || 'New item' });
    case 'callout':
    case 'note':
    case 'tip':
      return createBlock('callout', { content: rest || 'Quiet note', tone: 'warm', icon: 'sparkle' });
    case 'quote':
      return createBlock('quote', { content: rest || 'A thought worth keeping.' });
    case 'toggle':
      return createBlock('toggle', { content: rest || 'Toggle details', body: '', open: true });
    case 'code': {
      const firstSpace = rest.search(/\s/);
      const KNOWN_LANGS = new Set(['js', 'javascript', 'ts', 'typescript', 'py', 'python', 'html', 'css', 'json', 'sh', 'bash', 'sql', 'md', 'markdown', 'text']);
      if (firstSpace > 0) {
        const maybeLang = rest.slice(0, firstSpace).toLowerCase();
        if (KNOWN_LANGS.has(maybeLang)) {
          const normalized = maybeLang === 'js' ? 'javascript' : maybeLang === 'ts' ? 'typescript' : maybeLang === 'py' ? 'python' : maybeLang === 'sh' ? 'bash' : maybeLang === 'md' ? 'markdown' : maybeLang;
          return createBlock('code', { lang: normalized, content: rest.slice(firstSpace + 1).trim() });
        }
      }
      return createBlock('code', { lang: 'javascript', content: rest });
    }
    case 'divider':
    case 'hr':
    case 'line':
      return createBlock('divider', { content: '' });
    case 'table':
      return createBlock('table');
    case 'kanban':
    case 'board':
      return createBlock('kanban', { content: rest || 'Project Board' });
    default:
      return createBlock('paragraph', { content: input });
  }
}

export function getComposerCommandPreview(raw) {
  const input = String(raw ?? '').trimStart();
  const m = input.match(/^\/([a-zA-Z0-9]+)/);
  if (!m) return null;
  const cmd = m[1].toLowerCase();
  const map = {
    todo: 'To-do',
    task: 'To-do',
    check: 'To-do',
    done: 'Completed To-do',
    h1: 'Heading 1',
    h2: 'Heading 2',
    h3: 'Heading 3',
    bullet: 'Bullet',
    list: 'Bullet',
    callout: 'Callout',
    note: 'Callout',
    tip: 'Callout',
    quote: 'Quote',
    toggle: 'Toggle',
    code: 'Code Block',
    divider: 'Divider',
    hr: 'Divider',
    table: 'Table',
    kanban: 'Mini Kanban',
    board: 'Mini Kanban',
  };
  return map[cmd] || null;
}

// ---------------------------------------------------------------------------
// Safe Escaping, Inline Markdown & HTML Exporter
// ---------------------------------------------------------------------------

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeUrl(url) {
  const raw = String(url ?? '').trim();
  if (!raw) return '';
  if (raw.startsWith('#') || raw.startsWith('/')) return raw;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'mailto:') {
      return parsed.href;
    }
    return '';
  } catch {
    return '';
  }
}

/**
 * Safely renders inline formatting (escapes all HTML before transforming Markdown tokens).
 * Supports **bold**, *italic*, `code`, [label](url), and [[Wiki Link]].
 */
export function renderInlineMarkdown(text, { pageTitleSet = null, linkWiki = true } = {}) {
  const escaped = escapeHtml(text);
  const codeTokens = [];

  // Stash inline code first so markdown syntax inside backticks stays literal
  let out = escaped.replace(/`([^`\n]+)`/g, (_, code) => {
    const idx = codeTokens.length;
    codeTokens.push(`<code class="vn-inline-code">${code}</code>`);
    return `\u0000CODE${idx}\u0000`;
  });

  // Links [label](url) — strictly sanitized protocol
  out = out.replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, (_, label, rawHref) => {
    const decodedHref = rawHref.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
    const safeHref = sanitizeUrl(decodedHref);
    if (!safeHref) return label;
    return `<a class="vn-inline-link" href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  });

  // Wiki-links [[Page Title]]
  if (linkWiki) {
    out = out.replace(/\[\[([^\]\n]+?)\]\]/g, (_, rawTitle) => {
      const title = rawTitle.trim();
      const exists = pageTitleSet ? pageTitleSet.has(title.toLowerCase()) : true;
      const cls = exists ? 'vn-wikilink' : 'vn-wikilink is-missing';
      return `<button type="button" class="${cls}" data-wikilink="${escapeHtml(title)}">${title}</button>`;
    });
  }

  // Bold & italic
  out = out.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');

  // Restore inline code
  out = out.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => codeTokens[Number(idx)] || '');
  return out;
}

// ---------------------------------------------------------------------------
// Markdown Serializer & Parser (Round-trip)
// ---------------------------------------------------------------------------

function escapePipeCell(cell) {
  return String(cell ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
}

export function pageToMarkdown(page) {
  if (!page) return '';
  const lines = [];
  lines.push(`# ${page.title || 'Untitled'}`);
  lines.push('');

  for (const block of page.blocks || []) {
    switch (block.type) {
      case 'h1':
        lines.push(`# ${block.content || ''}`);
        lines.push('');
        break;
      case 'h2':
        lines.push(`## ${block.content || ''}`);
        lines.push('');
        break;
      case 'h3':
        lines.push(`### ${block.content || ''}`);
        lines.push('');
        break;
      case 'todo':
        lines.push(`- [${block.checked ? 'x' : ' '}] ${block.content || ''}`);
        break;
      case 'bullet':
        lines.push(`- ${block.content || ''}`);
        break;
      case 'callout':
        lines.push(`> [!NOTE] ${(block.content || '').replace(/\n/g, '\n> ')}`);
        lines.push('');
        break;
      case 'quote':
        lines.push(`> ${(block.content || '').replace(/\n/g, '\n> ')}`);
        lines.push('');
        break;
      case 'toggle':
        lines.push(`<details><summary>${block.content || 'Toggle'}</summary>`);
        if (block.body) {
          lines.push('');
          lines.push(block.body);
          lines.push('');
        }
        lines.push('</details>');
        lines.push('');
        break;
      case 'code':
        lines.push(`\`\`\`${block.lang || ''}`);
        lines.push(block.content || '');
        lines.push('```');
        lines.push('');
        break;
      case 'divider':
        lines.push('---');
        lines.push('');
        break;
      case 'table': {
        const rows = block.rows || [];
        if (rows.length) {
          lines.push(`| ${rows[0].map(escapePipeCell).join(' | ')} |`);
          lines.push(`| ${rows[0].map(() => '---').join(' | ')} |`);
          for (let r = 1; r < rows.length; r++) {
            lines.push(`| ${rows[r].map(escapePipeCell).join(' | ')} |`);
          }
          lines.push('');
        }
        break;
      }
      case 'kanban': {
        lines.push(`### ${block.content || 'Board'} (Kanban)`);
        for (const col of KANBAN_COLUMNS) {
          const cards = (block.cards || []).filter((c) => c.col === col.id);
          lines.push(`**${col.label}**`);
          if (!cards.length) {
            lines.push('- _(empty)_');
          } else {
            for (const c of cards) {
              const mark = col.id === 'done' ? '[x]' : '[ ]';
              const tag = c.tag ? ` \`${c.tag}\`` : '';
              lines.push(`- ${mark} ${c.title}${tag}`);
            }
          }
          lines.push('');
        }
        break;
      }
      default:
        lines.push(block.content || '');
        lines.push('');
        break;
    }
  }

  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

function splitTableRow(line) {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  const cells = [];
  let cur = '';
  for (let i = 0; i < trimmed.length; i++) {
    if (trimmed[i] === '\\' && trimmed[i + 1] === '|') {
      cur += '|';
      i++;
    } else if (trimmed[i] === '|') {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += trimmed[i];
    }
  }
  cells.push(cur.trim());
  return cells;
}

export function markdownToPage(md, fallbackTitle = 'Imported Note') {
  const rawLines = String(md ?? '').replace(/\r\n/g, '\n').split('\n');
  let title = '';
  const blocks = [];
  let i = 0;

  while (i < rawLines.length) {
    const line = rawLines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // First H1 becomes page title if not yet set
    if (!title && /^#\s+/.test(trimmed)) {
      title = trimmed.replace(/^#\s+/, '').trim();
      i++;
      continue;
    }

    // Fenced code block
    const fence = trimmed.match(/^```([\w-]*)$/);
    if (fence) {
      const lang = fence[1] || 'text';
      const codeLines = [];
      i++;
      while (i < rawLines.length && !rawLines[i].trim().startsWith('```')) {
        codeLines.push(rawLines[i]);
        i++;
      }
      i++; // skip closing fence
      blocks.push(createBlock('code', { lang, content: codeLines.join('\n') }));
      continue;
    }

    // Toggle <details><summary>...</summary>...</details>
    const detMatch = trimmed.match(/^<details>\s*<summary>([\s\S]*?)<\/summary>/i);
    if (detMatch) {
      const summary = detMatch[1].trim();
      const bodyLines = [];
      const sameLineClose = trimmed.match(/<\/summary>([\s\S]*?)<\/details>/i);
      if (sameLineClose) {
        blocks.push(createBlock('toggle', { content: summary, body: sameLineClose[1].trim(), open: false }));
        i++;
        continue;
      }
      i++;
      while (i < rawLines.length && !rawLines[i].trim().toLowerCase().includes('</details>')) {
        bodyLines.push(rawLines[i]);
        i++;
      }
      i++;
      blocks.push(createBlock('toggle', { content: summary, body: bodyLines.join('\n').trim(), open: false }));
      continue;
    }

    // Divider
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(createBlock('divider'));
      i++;
      continue;
    }

    // Pipe table
    if (trimmed.startsWith('|') && i + 1 < rawLines.length && /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?$/.test(rawLines[i + 1].trim())) {
      const rows = [splitTableRow(trimmed)];
      i += 2; // skip header & separator
      while (i < rawLines.length && rawLines[i].trim().startsWith('|')) {
        rows.push(splitTableRow(rawLines[i].trim()));
        i++;
      }
      blocks.push(createBlock('table', { rows }));
      continue;
    }

    // Headings
    if (/^###\s+/.test(trimmed)) {
      blocks.push(createBlock('h3', { content: trimmed.replace(/^###\s+/, '') }));
      i++;
      continue;
    }
    if (/^##\s+/.test(trimmed)) {
      blocks.push(createBlock('h2', { content: trimmed.replace(/^##\s+/, '') }));
      i++;
      continue;
    }
    if (/^#\s+/.test(trimmed)) {
      blocks.push(createBlock('h1', { content: trimmed.replace(/^#\s+/, '') }));
      i++;
      continue;
    }

    // Callout > [!NOTE] ... or Quote > ...
    if (trimmed.startsWith('>')) {
      const isCallout = /^>\s*\[!(NOTE|TIP|INFO|IMPORTANT|WARNING)\]\s*/i.test(trimmed);
      const quoteLines = [];
      while (i < rawLines.length && rawLines[i].trim().startsWith('>')) {
        quoteLines.push(rawLines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      if (isCallout) {
        quoteLines[0] = quoteLines[0].replace(/^\[!(NOTE|TIP|INFO|IMPORTANT|WARNING)\]\s*/i, '');
        blocks.push(createBlock('callout', { content: quoteLines.join('\n').trim(), tone: 'warm', icon: 'sparkle' }));
      } else {
        blocks.push(createBlock('quote', { content: quoteLines.join('\n').trim() }));
      }
      continue;
    }

    // To-do item
    const todoMatch = trimmed.match(/^[-*]\s+\[([ xX])\]\s+(.*)$/);
    if (todoMatch) {
      blocks.push(createBlock('todo', { checked: todoMatch[1].toLowerCase() === 'x', content: todoMatch[2] }));
      i++;
      continue;
    }

    // Bullet item
    const bulletMatch = trimmed.match(/^[-*]\s+(.*)$/);
    if (bulletMatch) {
      blocks.push(createBlock('bullet', { content: bulletMatch[1] }));
      i++;
      continue;
    }

    // Paragraph (join contiguous non-structural lines)
    const pLines = [trimmed];
    i++;
    while (
      i < rawLines.length &&
      rawLines[i].trim() &&
      !/^(#{1,3}\s|[-*]\s|```|>|<details>|\||---|\*\*\*)/.test(rawLines[i].trim())
    ) {
      pLines.push(rawLines[i].trim());
      i++;
    }
    blocks.push(createBlock('paragraph', { content: pLines.join(' ') }));
  }

  return {
    id: uid('page'),
    title: title || fallbackTitle,
    icon: 'emblem:note',
    cover: 'stone',
    font: 'sans',
    wide: false,
    favorite: false,
    parentId: null,
    updatedAt: new Date().toISOString(),
    blocks: blocks.length ? blocks : [createBlock('paragraph', { content: '' })],
  };
}

// ---------------------------------------------------------------------------
// Standalone Safe HTML Exporter
// ---------------------------------------------------------------------------

export function pageToStandaloneHtml(page, { theme = 'light' } = {}) {
  const safeTitle = escapeHtml(page?.title || 'Untitled');
  const fontFamily = page?.font === 'serif'
    ? 'Georgia, "Iowan Old Style", "Palatino Linotype", serif'
    : page?.font === 'mono'
      ? '"SF Mono", "Cascadia Code", ui-monospace, monospace'
      : '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", system-ui, sans-serif';

  const bodyParts = [];
  for (const b of page?.blocks || []) {
    const inline = (txt) => renderInlineMarkdown(txt, { linkWiki: false });
    switch (b.type) {
      case 'h1':
        bodyParts.push(`<h1>${inline(b.content)}</h1>`);
        break;
      case 'h2':
        bodyParts.push(`<h2>${inline(b.content)}</h2>`);
        break;
      case 'h3':
        bodyParts.push(`<h3>${inline(b.content)}</h3>`);
        break;
      case 'todo':
        bodyParts.push(`<div class="todo ${b.checked ? 'done' : ''}"><span class="box">${b.checked ? '✓' : ''}</span><span>${inline(b.content)}</span></div>`);
        break;
      case 'bullet':
        bodyParts.push(`<div class="bullet"><span class="dot">•</span><span>${inline(b.content)}</span></div>`);
        break;
      case 'callout':
        bodyParts.push(`<aside class="callout">${inline(b.content)}</aside>`);
        break;
      case 'quote':
        bodyParts.push(`<blockquote>${inline(b.content)}</blockquote>`);
        break;
      case 'toggle':
        bodyParts.push(`<details><summary>${inline(b.content || 'Toggle')}</summary><div class="details-body">${escapeHtml(b.body || '').replace(/\n/g, '<br>')}</div></details>`);
        break;
      case 'code':
        bodyParts.push(`<pre data-lang="${escapeHtml(b.lang || '')}"><code>${escapeHtml(b.content || '')}</code></pre>`);
        break;
      case 'divider':
        bodyParts.push('<hr>');
        break;
      case 'table': {
        const rows = b.rows || [];
        if (rows.length) {
          const head = rows[0].map((c) => `<th>${inline(c)}</th>`).join('');
          const body = rows.slice(1).map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('');
          bodyParts.push(`<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`);
        }
        break;
      }
      case 'kanban': {
        const colsHtml = KANBAN_COLUMNS.map((col) => {
          const cards = (b.cards || []).filter((c) => c.col === col.id);
          const cardsHtml = cards.map((c) => `<div class="k-card">${escapeHtml(c.title)}${c.tag ? ` <span class="k-tag">${escapeHtml(c.tag)}</span>` : ''}</div>`).join('');
          return `<div class="k-col"><div class="k-head">${escapeHtml(col.label)}</div>${cardsHtml}</div>`;
        }).join('');
        bodyParts.push(`<section class="kanban"><h3>${escapeHtml(b.content || 'Board')}</h3><div class="k-grid">${colsHtml}</div></section>`);
        break;
      }
      default:
        bodyParts.push(`<p>${inline(b.content)}</p>`);
        break;
    }
  }

  const isDark = theme === 'dark';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${safeTitle} — VelvetNote</title>
<style>
  :root{color-scheme:${isDark ? 'dark' : 'light'}}
  body{margin:0;padding:64px 24px;background:${isDark ? '#181818' : '#ffffff'};color:${isDark ? '#ececec' : '#202123'};font-family:${fontFamily};line-height:1.68;font-size:16px}
  main{max-width:${page?.wide ? '980px' : '720px'};margin:0 auto}
  .doc-title{font-size:2.4rem;line-height:1.18;letter-spacing:-0.025em;margin:0 0 28px;font-weight:700}
  h1,h2,h3{letter-spacing:-0.02em;margin:1.5em 0 .5em;line-height:1.25}
  p{margin:.55em 0}
  .callout{margin:16px 0;padding:14px 18px;border-radius:12px;background:${isDark ? '#242320' : '#f7f5f0'};border:1px solid ${isDark ? 'rgba(255,255,255,.08)' : 'rgba(55,53,47,.08)'}}
  blockquote{margin:16px 0;padding:4px 0 4px 18px;border-left:2.5px solid ${isDark ? 'rgba(255,255,255,.28)' : 'rgba(55,53,47,.25)'};color:${isDark ? '#c6c6ca' : '#4a4a4e'};font-style:italic}
  .todo,.bullet{display:flex;gap:10px;align-items:flex-start;margin:7px 0}
  .todo .box{display:inline-flex;align-items:center;justify-content:center;width:17px;height:17px;margin-top:4px;border-radius:5px;border:1.5px solid ${isDark ? 'rgba(255,255,255,.28)' : 'rgba(55,53,47,.28)'};font-size:11px;flex-shrink:0}
  .todo.done{opacity:.6;text-decoration:line-through}
  .todo.done .box{background:${isDark ? '#ececec' : '#202123'};color:${isDark ? '#181818' : '#fff'};border-color:transparent}
  pre{margin:16px 0;padding:16px 18px;border-radius:12px;background:${isDark ? '#111113' : '#f6f6f4'};border:1px solid ${isDark ? 'rgba(255,255,255,.08)' : 'rgba(55,53,47,.08)'};overflow-x:auto;font-family:"SF Mono","Cascadia Code",ui-monospace,monospace;font-size:13.5px}
  code.vn-inline-code{padding:2px 6px;border-radius:5px;background:${isDark ? 'rgba(255,255,255,.09)' : 'rgba(55,53,47,.07)'};font-family:"SF Mono","Cascadia Code",ui-monospace,monospace;font-size:.9em}
  hr{border:0;border-top:1px solid ${isDark ? 'rgba(255,255,255,.09)' : 'rgba(55,53,47,.09)'};margin:28px 0}
  table{width:100%;border-collapse:collapse;margin:16px 0;font-size:14.5px}
  th,td{border:1px solid ${isDark ? 'rgba(255,255,255,.1)' : 'rgba(55,53,47,.1)'};padding:9px 12px;text-align:left}
  th{background:${isDark ? '#222224' : '#f7f7f5'};font-weight:600}
  details{margin:12px 0;padding:10px 14px;border-radius:10px;border:1px solid ${isDark ? 'rgba(255,255,255,.08)' : 'rgba(55,53,47,.08)'}}
  summary{cursor:pointer;font-weight:600}
  .details-body{margin-top:8px;opacity:.85}
  .k-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
  .k-col{background:${isDark ? '#212122' : '#f7f7f5'};padding:10px;border-radius:10px}
  .k-head{font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;margin-bottom:8px;opacity:.65}
  .k-card{background:${isDark ? '#181818' : '#fff'};padding:9px 10px;border-radius:8px;margin-bottom:8px;border:1px solid ${isDark ? 'rgba(255,255,255,.08)' : 'rgba(55,53,47,.08)'};font-size:13.5px}
  .k-tag{font-size:11px;opacity:.65;margin-left:4px}
  a.vn-inline-link{color:inherit;text-decoration:underline;text-underline-offset:3px}
  footer{margin-top:52px;padding-top:16px;border-top:1px solid ${isDark ? 'rgba(255,255,255,.08)' : 'rgba(55,53,47,.08)'};font-size:12.5px;opacity:.5}
  @media print{body{padding:0;background:#fff;color:#111}}
</style>
</head>
<body>
<main>
  <h1 class="doc-title">${safeTitle}</h1>
  ${bodyParts.join('\n  ')}
  <footer>Exported from VelvetNote</footer>
</main>
</body>
</html>
`;
}

// ---------------------------------------------------------------------------
// Document Metrics
// ---------------------------------------------------------------------------

export function getPageStats(page) {
  if (!page) return { words: 0, blocks: 0, readMinutes: 1 };
  const chunks = [page.title || ''];
  for (const b of page.blocks || []) {
    chunks.push(getBlockSearchableText(b));
  }
  const text = chunks.join(' ').replace(/\[\[|\]\]/g, '').trim();
  const words = text ? text.split(/\s+/).length : 0;
  return {
    words,
    blocks: (page.blocks || []).length,
    readMinutes: Math.max(1, Math.round(words / 220)),
  };
}

// ---------------------------------------------------------------------------
// Reactive Store with Persistence & Undo/Redo Stack
// ---------------------------------------------------------------------------

function normalizeState(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.pages) || raw.pages.length === 0) {
    return null;
  }
  const pages = raw.pages.filter((p) => p && typeof p.id === 'string').map((p) => ({
    id: p.id,
    title: typeof p.title === 'string' ? p.title : 'Untitled',
    icon: typeof p.icon === 'string' ? p.icon : 'emblem:note',
    cover: p.cover === null ? null : (typeof p.cover === 'string' ? p.cover : 'stone'),
    font: ['sans', 'serif', 'mono'].includes(p.font) ? p.font : 'sans',
    wide: Boolean(p.wide),
    favorite: Boolean(p.favorite),
    parentId: typeof p.parentId === 'string' ? p.parentId : null,
    updatedAt: typeof p.updatedAt === 'string' ? p.updatedAt : new Date().toISOString(),
    blocks: Array.isArray(p.blocks) ? p.blocks.map((b) => createBlock(b.type || 'paragraph', b)) : [],
  }));
  if (!pages.length) return null;
  const activeExists = pages.some((p) => p.id === raw.activePageId);
  return {
    version: SCHEMA_VERSION,
    theme: raw.theme === 'dark' ? 'dark' : 'light',
    sidebarOpen: raw.sidebarOpen !== false,
    activePageId: activeExists ? raw.activePageId : pages[0].id,
    pages,
  };
}

export function createStore({ storage = null, seed = createSeedState } = {}) {
  let state = null;
  if (storage) {
    try {
      const saved = storage.getItem(STORAGE_KEY);
      if (saved) state = normalizeState(JSON.parse(saved));
    } catch {
      state = null;
    }
  }
  if (!state) state = seed();

  let past = [];
  let future = [];
  const listeners = new Set();

  function persist() {
    if (!storage) return;
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  function emit(meta = {}) {
    persist();
    for (const fn of listeners) fn(state, meta);
  }

  function pushSnapshot() {
    past.push(deepClone(state));
    if (past.length > MAX_HISTORY) past.shift();
    future = [];
  }

  function touchPage(page) {
    page.updatedAt = new Date().toISOString();
  }

  function getPage(pageId = state.activePageId) {
    return state.pages.find((p) => p.id === pageId) || null;
  }

  return {
    getState: () => state,
    getActivePage: () => getPage(state.activePageId) || state.pages[0] || null,
    getPage,
    canUndo: () => past.length > 0,
    canRedo: () => future.length > 0,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    undo() {
      if (!past.length) return false;
      future.push(deepClone(state));
      state = past.pop();
      emit({ reason: 'undo' });
      return true;
    },

    redo() {
      if (!future.length) return false;
      past.push(deepClone(state));
      state = future.pop();
      emit({ reason: 'redo' });
      return true;
    },

    setTheme(theme) {
      const next = theme === 'dark' ? 'dark' : 'light';
      if (state.theme === next) return;
      state.theme = next;
      emit({ reason: 'theme' });
    },

    toggleTheme() {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      emit({ reason: 'theme' });
    },

    toggleSidebar(open) {
      state.sidebarOpen = typeof open === 'boolean' ? open : !state.sidebarOpen;
      emit({ reason: 'sidebar' });
    },

    setActivePage(pageId) {
      if (!state.pages.some((p) => p.id === pageId)) return false;
      if (state.activePageId === pageId) return true;
      state.activePageId = pageId;
      emit({ reason: 'navigate' });
      return true;
    },

    createPage({ title = 'Untitled', icon = 'emblem:note', cover = null, parentId = null, blocks = null, font = 'sans' } = {}) {
      pushSnapshot();
      const page = {
        id: uid('page'),
        title,
        icon,
        cover,
        font,
        wide: false,
        favorite: false,
        parentId: parentId && state.pages.some((p) => p.id === parentId) ? parentId : null,
        updatedAt: new Date().toISOString(),
        blocks: Array.isArray(blocks) && blocks.length
          ? blocks.map((b) => createBlock(b.type || 'paragraph', b))
          : [createBlock('paragraph', { content: '' })],
      };
      state.pages.push(page);
      state.activePageId = page.id;
      emit({ reason: 'page-create', pageId: page.id });
      return page;
    },

    importPage(pageObj) {
      pushSnapshot();
      const normalized = {
        id: pageObj.id || uid('page'),
        title: pageObj.title || 'Imported Note',
        icon: pageObj.icon || 'emblem:note',
        cover: pageObj.cover ?? 'stone',
        font: ['sans', 'serif', 'mono'].includes(pageObj.font) ? pageObj.font : 'sans',
        wide: Boolean(pageObj.wide),
        favorite: Boolean(pageObj.favorite),
        parentId: null,
        updatedAt: new Date().toISOString(),
        blocks: Array.isArray(pageObj.blocks) && pageObj.blocks.length
          ? pageObj.blocks.map((b) => createBlock(b.type || 'paragraph', b))
          : [createBlock('paragraph', { content: '' })],
      };
      state.pages.push(normalized);
      state.activePageId = normalized.id;
      emit({ reason: 'page-import', pageId: normalized.id });
      return normalized;
    },

    updatePage(pageId, patch, { recordHistory = true } = {}) {
      const page = getPage(pageId);
      if (!page) return false;
      if (recordHistory) pushSnapshot();
      Object.assign(page, patch);
      touchPage(page);
      emit({ reason: 'page-update', pageId });
      return true;
    },

    toggleFavorite(pageId) {
      const page = getPage(pageId);
      if (!page) return false;
      pushSnapshot();
      page.favorite = !page.favorite;
      touchPage(page);
      emit({ reason: 'page-favorite', pageId });
      return true;
    },

    deletePage(pageId) {
      if (state.pages.length <= 1) return false;
      const idx = state.pages.findIndex((p) => p.id === pageId);
      if (idx === -1) return false;
      pushSnapshot();
      const removedParent = state.pages[idx].parentId || null;
      state.pages.splice(idx, 1);
      // Reparent orphaned children cleanly
      for (const p of state.pages) {
        if (p.parentId === pageId) p.parentId = removedParent;
      }
      if (state.activePageId === pageId) {
        state.activePageId = state.pages[Math.max(0, idx - 1)].id;
      }
      emit({ reason: 'page-delete', pageId });
      return true;
    },

    addBlock(pageId, blockSpec, afterBlockId = null) {
      const page = getPage(pageId);
      if (!page) return null;
      pushSnapshot();
      const block = blockSpec && blockSpec.id ? createBlock(blockSpec.type || 'paragraph', blockSpec) : createBlock(blockSpec?.type || 'paragraph', blockSpec || {});
      if (afterBlockId) {
        const idx = page.blocks.findIndex((b) => b.id === afterBlockId);
        if (idx !== -1) {
          page.blocks.splice(idx + 1, 0, block);
        } else {
          page.blocks.push(block);
        }
      } else {
        page.blocks.push(block);
      }
      touchPage(page);
      emit({ reason: 'block-add', pageId, blockId: block.id });
      return block;
    },

    updateBlock(pageId, blockId, patch, { recordHistory = true } = {}) {
      const page = getPage(pageId);
      if (!page) return false;
      const block = page.blocks.find((b) => b.id === blockId);
      if (!block) return false;
      if (recordHistory) pushSnapshot();
      Object.assign(block, patch);
      touchPage(page);
      emit({ reason: 'block-update', pageId, blockId });
      return true;
    },

    changeBlockType(pageId, blockId, nextType) {
      const page = getPage(pageId);
      if (!page) return null;
      const idx = page.blocks.findIndex((b) => b.id === blockId);
      if (idx === -1) return null;
      pushSnapshot();
      const prev = page.blocks[idx];
      const cleanedContent = String(prev.content || '').replace(/^\/[a-zA-Z0-9]*$/, '');
      const next = createBlock(nextType, {
        id: prev.id,
        content: nextType === 'divider' ? '' : (nextType === 'kanban' ? (cleanedContent || 'Project Board') : cleanedContent),
        checked: nextType === 'todo' ? Boolean(prev.checked) : undefined,
        body: nextType === 'toggle' ? (prev.body || '') : undefined,
        open: nextType === 'toggle' ? true : undefined,
        lang: nextType === 'code' ? (prev.lang || 'javascript') : undefined,
      });
      page.blocks[idx] = next;
      touchPage(page);
      emit({ reason: 'block-type', pageId, blockId: next.id });
      return next;
    },

    duplicateBlock(pageId, blockId) {
      const page = getPage(pageId);
      if (!page) return null;
      const idx = page.blocks.findIndex((b) => b.id === blockId);
      if (idx === -1) return null;
      pushSnapshot();
      const copy = deepClone(page.blocks[idx]);
      copy.id = uid('blk');
      if (Array.isArray(copy.cards)) {
        copy.cards = copy.cards.map((c) => ({ ...c, id: uid('crd') }));
      }
      page.blocks.splice(idx + 1, 0, copy);
      touchPage(page);
      emit({ reason: 'block-duplicate', pageId, blockId: copy.id });
      return copy;
    },

    deleteBlock(pageId, blockId) {
      const page = getPage(pageId);
      if (!page) return false;
      const idx = page.blocks.findIndex((b) => b.id === blockId);
      if (idx === -1) return false;
      pushSnapshot();
      page.blocks.splice(idx, 1);
      if (!page.blocks.length) {
        page.blocks.push(createBlock('paragraph', { content: '' }));
      }
      touchPage(page);
      emit({ reason: 'block-delete', pageId, blockId });
      return true;
    },

    moveBlock(pageId, sourceBlockId, targetIndex) {
      const page = getPage(pageId);
      if (!page) return false;
      const from = page.blocks.findIndex((b) => b.id === sourceBlockId);
      if (from === -1) return false;
      const clamped = Math.max(0, Math.min(page.blocks.length - 1, targetIndex));
      if (from === clamped) return false;
      pushSnapshot();
      const [item] = page.blocks.splice(from, 1);
      page.blocks.splice(clamped, 0, item);
      touchPage(page);
      emit({ reason: 'block-move', pageId, blockId: sourceBlockId });
      return true;
    },

    // Kanban mutations
    addKanbanCard(pageId, blockId, col, title, tag = '') {
      const page = getPage(pageId);
      const block = page?.blocks.find((b) => b.id === blockId && b.type === 'kanban');
      const cleanTitle = String(title || '').trim();
      if (!block || !cleanTitle) return null;
      const validCol = KANBAN_COLUMNS.some((c) => c.id === col) ? col : 'todo';
      pushSnapshot();
      const card = { id: uid('crd'), col: validCol, title: cleanTitle, tag: String(tag || '').trim() };
      block.cards.push(card);
      touchPage(page);
      emit({ reason: 'kanban-add', pageId, blockId });
      return card;
    },

    moveKanbanCard(pageId, blockId, cardId, targetCol) {
      const page = getPage(pageId);
      const block = page?.blocks.find((b) => b.id === blockId && b.type === 'kanban');
      if (!block || !KANBAN_COLUMNS.some((c) => c.id === targetCol)) return false;
      const card = block.cards.find((c) => c.id === cardId);
      if (!card || card.col === targetCol) return false;
      pushSnapshot();
      card.col = targetCol;
      touchPage(page);
      emit({ reason: 'kanban-move', pageId, blockId });
      return true;
    },

    updateKanbanCard(pageId, blockId, cardId, patch) {
      const page = getPage(pageId);
      const block = page?.blocks.find((b) => b.id === blockId && b.type === 'kanban');
      const card = block?.cards.find((c) => c.id === cardId);
      if (!card) return false;
      pushSnapshot();
      Object.assign(card, patch);
      touchPage(page);
      emit({ reason: 'kanban-update', pageId, blockId });
      return true;
    },

    deleteKanbanCard(pageId, blockId, cardId) {
      const page = getPage(pageId);
      const block = page?.blocks.find((b) => b.id === blockId && b.type === 'kanban');
      if (!block) return false;
      const idx = block.cards.findIndex((c) => c.id === cardId);
      if (idx === -1) return false;
      pushSnapshot();
      block.cards.splice(idx, 1);
      touchPage(page);
      emit({ reason: 'kanban-delete', pageId, blockId });
      return true;
    },

    // Table mutations
    updateTableCell(pageId, blockId, rowIdx, colIdx, value, { recordHistory = false } = {}) {
      const page = getPage(pageId);
      const block = page?.blocks.find((b) => b.id === blockId && b.type === 'table');
      if (!block || !block.rows?.[rowIdx] || colIdx < 0 || colIdx >= block.rows[rowIdx].length) return false;
      if (recordHistory) pushSnapshot();
      block.rows[rowIdx][colIdx] = String(value ?? '');
      touchPage(page);
      emit({ reason: 'table-cell', pageId, blockId });
      return true;
    },

    addTableRow(pageId, blockId) {
      const page = getPage(pageId);
      const block = page?.blocks.find((b) => b.id === blockId && b.type === 'table');
      if (!block || !block.rows?.length) return false;
      pushSnapshot();
      block.rows.push(block.rows[0].map(() => ''));
      touchPage(page);
      emit({ reason: 'table-row', pageId, blockId });
      return true;
    },

    addTableCol(pageId, blockId) {
      const page = getPage(pageId);
      const block = page?.blocks.find((b) => b.id === blockId && b.type === 'table');
      if (!block || !block.rows?.length) return false;
      pushSnapshot();
      block.rows.forEach((r, idx) => r.push(idx === 0 ? `Column ${r.length + 1}` : ''));
      touchPage(page);
      emit({ reason: 'table-col', pageId, blockId });
      return true;
    },

    deleteTableRow(pageId, blockId, rowIdx) {
      const page = getPage(pageId);
      const block = page?.blocks.find((b) => b.id === blockId && b.type === 'table');
      if (!block || block.rows.length <= 2 || rowIdx <= 0 || rowIdx >= block.rows.length) return false;
      pushSnapshot();
      block.rows.splice(rowIdx, 1);
      touchPage(page);
      emit({ reason: 'table-row-del', pageId, blockId });
      return true;
    },

    deleteTableCol(pageId, blockId, colIdx) {
      const page = getPage(pageId);
      const block = page?.blocks.find((b) => b.id === blockId && b.type === 'table');
      if (!block || !block.rows[0] || block.rows[0].length <= 2 || colIdx < 0 || colIdx >= block.rows[0].length) return false;
      pushSnapshot();
      for (const r of block.rows) r.splice(colIdx, 1);
      touchPage(page);
      emit({ reason: 'table-col-del', pageId, blockId });
      return true;
    },

    resetWorkspace() {
      pushSnapshot();
      state = seed();
      emit({ reason: 'reset' });
    },
  };
}
