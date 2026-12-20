import {
  COVERS,
  KANBAN_COLUMNS,
  createStore,
  escapeHtml,
  filterSlashCommands,
  findPageByTitle,
  getComposerCommandPreview,
  getPageStats,
  markdownToPage,
  pageToMarkdown,
  pageToStandaloneHtml,
  parseComposerInput,
  renderInlineMarkdown,
  resolveBacklinks,
} from './store.js';
import { PAGE_EMBLEMS, PAGE_EMOJIS, icon, renderPageIcon } from './icons.js';

const isMac = typeof navigator !== 'undefined' && /Mac|iPod|iPhone|iPad/i.test(navigator.platform || '');
const modLabel = isMac ? '⌘' : 'Ctrl';

const store = createStore({
  storage: (() => {
    try {
      return window.localStorage;
    } catch {
      return null;
    }
  })(),
});

// UI transient state
let focusedBlockId = null;
let dragBlockId = null;
let dragKanban = null; // { blockId, cardId }
let slashState = null; // { blockId, query, index, anchorEl }
let paletteOpen = false;
let paletteIndex = 0;
let paletteItems = [];
let toastTimer = null;
let pulseBlockId = null;
let lastRenderedPageId = null;

// DOM refs
const $ = (id) => document.getElementById(id);
const shell = $('app-shell');
const sidebarNav = $('sidebar-nav');
const sidebarBackdrop = $('sidebar-backdrop');
const breadcrumbEl = $('breadcrumb');
const docRoot = $('doc-root');
const scroller = $('editor-scroller');
const btnOpenSidebar = $('btn-open-sidebar');
const btnCollapseSidebar = $('btn-collapse-sidebar');
const btnUndo = $('btn-undo');
const btnRedo = $('btn-redo');
const btnWidth = $('btn-width-toggle');
const btnFav = $('btn-fav-toggle');
const btnTheme = $('btn-theme-toggle');
const btnExportMenu = $('btn-export-menu');
const exportMenu = $('export-menu');
const fontSwitcher = $('font-switcher');
const composerForm = $('composer-form');
const composerInput = $('composer-input');
const composerSend = $('composer-send');
const composerBadge = $('composer-cmd-badge');
const slashMenu = $('slash-menu');
const coverPopover = $('cover-popover');
const iconPopover = $('icon-popover');
const paletteBackdrop = $('palette-backdrop');
const paletteInput = $('palette-input');
const paletteList = $('palette-list');
const mdFileInput = $('md-file-input');
const toastEl = $('toast');

// Hydrate static chrome icons
btnCollapseSidebar.innerHTML = icon('sidebar', 16);
btnOpenSidebar.innerHTML = icon('sidebar', 16);
btnUndo.innerHTML = icon('undo', 15);
btnRedo.innerHTML = icon('redo', 15);
btnWidth.innerHTML = icon('width', 15);
$('sidebar-search-label').innerHTML = `${icon('search', 14)}<span>Search &amp; jump…</span>`;
$('sidebar-kbd').textContent = `${modLabel} K`;
$('btn-new-page-footer').innerHTML = `${icon('plus', 15)}<span>New page</span>`;
$('palette-search-icon').innerHTML = icon('search', 17);
composerSend.innerHTML = icon('arrowUp', 16);

// Auto-collapse sidebar cleanly on narrow screens on first paint
if (window.innerWidth <= 900) {
  store.toggleSidebar(false);
}

// ---------------------------------------------------------------------------
// Utility helpers
// ---------------------------------------------------------------------------

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 2200);
}

function autoResize(el) {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
}

function formatRelativeTime(iso) {
  if (!iso) return 'Just now';
  const diffSec = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (Number.isNaN(diffSec) || diffSec < 45) return 'Saved just now';
  if (diffSec < 3600) return `Edited ${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `Edited ${Math.floor(diffSec / 3600)}h ago`;
  const d = new Date(iso);
  return `Edited ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
}

function slugifyFilename(title) {
  return (String(title || 'velvetnote').toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-').replace(/^-|-$/g, '') || 'velvetnote');
}

function triggerDownload(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function closeAllPopovers() {
  exportMenu.hidden = true;
  btnExportMenu.setAttribute('aria-expanded', 'false');
  coverPopover.hidden = true;
  iconPopover.hidden = true;
}

function getPageTitleSet() {
  const s = new Set();
  for (const p of store.getState().pages) {
    if (p.title.trim()) s.add(p.title.trim().toLowerCase());
  }
  return s;
}

// ---------------------------------------------------------------------------
// Export / Import / Actions
// ---------------------------------------------------------------------------

function exportActiveMarkdown() {
  const page = store.getActivePage();
  if (!page) return;
  triggerDownload(`${slugifyFilename(page.title)}.md`, pageToMarkdown(page), 'text/markdown;charset=utf-8');
  showToast('Exported Markdown file');
}

function exportActiveHtml() {
  const page = store.getActivePage();
  if (!page) return;
  const html = pageToStandaloneHtml(page, { theme: store.getState().theme });
  triggerDownload(`${slugifyFilename(page.title)}.html`, html, 'text/html;charset=utf-8');
  showToast('Exported standalone HTML');
}

function copyActiveMarkdown() {
  const page = store.getActivePage();
  if (!page) return;
  const md = pageToMarkdown(page);
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(md).then(() => showToast('Copied Markdown')).catch(() => showToast('Copy unavailable'));
  }
}

function renderExportMenu() {
  const page = store.getActivePage();
  exportMenu.innerHTML = `
    <button type="button" class="vn-menu-item" data-act="copy-md">${icon('copy', 14)}<span>Copy as Markdown</span></button>
    <button type="button" class="vn-menu-item" data-act="export-md">${icon('download', 14)}<span>Export .md</span><span class="vn-menu-meta">MD</span></button>
    <button type="button" class="vn-menu-item" data-act="export-html">${icon('fileText', 14)}<span>Export styled .html</span><span class="vn-menu-meta">HTML</span></button>
    <button type="button" class="vn-menu-item" data-act="print-pdf">${icon('printer', 14)}<span>Print / Save PDF</span></button>
    <div class="vn-menu-sep"></div>
    <button type="button" class="vn-menu-item" data-act="import-md">${icon('upload', 14)}<span>Import Markdown (.md)</span></button>
    <div class="vn-menu-sep"></div>
    <button type="button" class="vn-menu-item danger" data-act="delete-page" ${store.getState().pages.length <= 1 ? 'disabled' : ''}>${icon('trash', 14)}<span>Delete "${escapeHtml((page?.title || 'page').slice(0, 14))}"</span></button>
  `;
}

// ---------------------------------------------------------------------------
// Rendering: Sidebar & Topbar
// ---------------------------------------------------------------------------

function renderSidebar() {
  const state = store.getState();
  shell.classList.toggle('sidebar-collapsed', !state.sidebarOpen);
  btnOpenSidebar.hidden = state.sidebarOpen;
  sidebarBackdrop.hidden = !(state.sidebarOpen && window.innerWidth <= 900);

  const favs = state.pages.filter((p) => p.favorite);
  const rootPages = state.pages.filter((p) => !p.parentId || !state.pages.some((x) => x.id === p.parentId));

  const renderRow = (page) => {
    const active = page.id === state.activePageId;
    const children = state.pages.filter((p) => p.parentId === page.id);
    return `
      <div class="vn-nav-node">
        <div class="vn-nav-row ${active ? 'is-active' : ''}" data-page-id="${escapeHtml(page.id)}">
          <button type="button" class="vn-nav-item" data-nav-page="${escapeHtml(page.id)}" title="${escapeHtml(page.title || 'Untitled')}">
            ${renderPageIcon(page.icon, 15, 'sidebar')}
            <span class="vn-nav-item-title">${escapeHtml(page.title || 'Untitled')}</span>
          </button>
          <div class="vn-nav-actions">
            <button type="button" class="vn-nav-action-btn" data-add-child="${escapeHtml(page.id)}" title="Add sub-page">${icon('plus', 13)}</button>
            ${state.pages.length > 1 ? `<button type="button" class="vn-nav-action-btn danger" data-del-page="${escapeHtml(page.id)}" title="Delete page">${icon('trash', 12)}</button>` : ''}
          </div>
        </div>
        ${children.length ? `<div class="vn-nav-children">${children.map(renderRow).join('')}</div>` : ''}
      </div>
    `;
  };

  let html = '';
  if (favs.length) {
    html += `
      <div class="vn-nav-section">
        <div class="vn-nav-section-head"><span>Favorites</span></div>
        ${favs.map((p) => `
          <div class="vn-nav-row ${p.id === state.activePageId ? 'is-active' : ''}">
            <button type="button" class="vn-nav-item" data-nav-page="${escapeHtml(p.id)}" title="${escapeHtml(p.title || 'Untitled')}">
              ${renderPageIcon(p.icon, 15, 'sidebar')}
              <span class="vn-nav-item-title">${escapeHtml(p.title || 'Untitled')}</span>
            </button>
          </div>
        `).join('')}
      </div>
    `;
  }

  html += `
    <div class="vn-nav-section">
      <div class="vn-nav-section-head">
        <span>Workspace</span>
        <button type="button" class="vn-nav-mini-btn" id="btn-new-page-section" title="New page">${icon('plus', 13)}</button>
      </div>
      ${rootPages.map(renderRow).join('')}
    </div>
  `;

  sidebarNav.innerHTML = html;
}

function renderTopbar() {
  const state = store.getState();
  const page = store.getActivePage();
  if (!page) return;

  // Theme chrome
  document.documentElement.dataset.theme = state.theme;
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', state.theme === 'dark' ? '#181818' : '#ffffff');
  btnTheme.innerHTML = icon(state.theme === 'dark' ? 'sun' : 'moon', 15);
  btnTheme.title = state.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';

  // Undo / Redo
  btnUndo.disabled = !store.canUndo();
  btnRedo.disabled = !store.canRedo();

  // Width / Fav / Font segmented
  btnWidth.classList.toggle('is-active', Boolean(page.wide));
  btnFav.classList.toggle('is-fav', Boolean(page.favorite));
  btnFav.innerHTML = icon(page.favorite ? 'starFilled' : 'star', 15);

  for (const btn of fontSwitcher.querySelectorAll('button[data-font]')) {
    btn.classList.toggle('is-active', btn.dataset.font === page.font);
  }

  // Breadcrumb
  const chain = [];
  let cur = page;
  const guard = new Set();
  while (cur && !guard.has(cur.id)) {
    guard.add(cur.id);
    chain.unshift(cur);
    cur = cur.parentId ? store.getPage(cur.parentId) : null;
  }
  breadcrumbEl.innerHTML = chain
    .map((p, i) => {
      const isLast = i === chain.length - 1;
      const sep = i > 0 ? '<span class="vn-crumb-sep">/</span>' : '';
      return `${sep}<button type="button" class="vn-crumb ${isLast ? 'is-current' : ''}" data-nav-page="${escapeHtml(p.id)}">${renderPageIcon(p.icon, 14, 'sidebar')}<span>${escapeHtml(p.title || 'Untitled')}</span></button>`;
    })
    .join('');
}

// ---------------------------------------------------------------------------
// Rendering: Document Blocks & Backlinks
// ---------------------------------------------------------------------------

function getPlaceholderForType(type) {
  switch (type) {
    case 'h1': return 'Heading 1';
    case 'h2': return 'Heading 2';
    case 'h3': return 'Heading 3';
    case 'todo': return 'To-do item…';
    case 'bullet': return 'List item…';
    case 'callout': return 'Write a note or highlight…';
    case 'quote': return 'Quote…';
    case 'toggle': return 'Toggle title…';
    default: return "Type '/' for commands…";
  }
}

function renderBlockHtml(block, pageTitleSet) {
  const isEditing = focusedBlockId === block.id;
  const isPulsing = pulseBlockId === block.id;
  const controls = `
    <div class="vn-block-controls" aria-hidden="true">
      <button type="button" class="vn-handle-btn" data-insert-after="${escapeHtml(block.id)}" title="Add block below">${icon('plus', 13)}</button>
      <button type="button" class="vn-handle-btn is-drag" data-drag-handle="${escapeHtml(block.id)}" draggable="true" title="Drag to reorder">${icon('grip', 13)}</button>
    </div>
  `;

  const renderTextAreaOrView = (extraClass = '') => {
    if (isEditing) {
      return `<textarea class="vn-block-input ${extraClass}" data-block-input="${escapeHtml(block.id)}" rows="1" placeholder="${escapeHtml(getPlaceholderForType(block.type))}">${escapeHtml(block.content || '')}</textarea>`;
    }
    const raw = block.content || '';
    const emptyCls = raw.trim() ? '' : 'is-empty';
    const rendered = raw.trim() ? renderInlineMarkdown(raw, { pageTitleSet }) : '';
    return `<div class="vn-block-view ${emptyCls} ${extraClass}" data-block-view="${escapeHtml(block.id)}" data-placeholder="${escapeHtml(getPlaceholderForType(block.type))}" role="textbox" tabindex="0">${rendered}</div>`;
  };

  let inner = '';
  switch (block.type) {
    case 'h1':
    case 'h2':
    case 'h3':
    case 'paragraph':
      inner = renderTextAreaOrView();
      break;
    case 'todo':
      inner = `
        <div class="vn-todo-row ${block.checked ? 'is-checked' : ''}">
          <button type="button" class="vn-checkbox ${block.checked ? 'is-checked' : ''}" data-toggle-todo="${escapeHtml(block.id)}" aria-label="${block.checked ? 'Mark incomplete' : 'Mark complete'}" aria-pressed="${block.checked ? 'true' : 'false'}">
            ${block.checked ? icon('check', 12) : ''}
          </button>
          <div class="vn-block-content">${renderTextAreaOrView()}</div>
        </div>
      `;
      break;
    case 'bullet':
      inner = `
        <div class="vn-bullet-row">
          <span class="vn-bullet-dot" aria-hidden="true"></span>
          <div class="vn-block-content">${renderTextAreaOrView()}</div>
        </div>
      `;
      break;
    case 'callout':
      inner = `
        <div class="vn-callout" data-tone="${escapeHtml(block.tone || 'warm')}">
          <span class="vn-callout-icon">${icon(block.icon || 'sparkle', 17)}</span>
          <div class="vn-block-content">${renderTextAreaOrView()}</div>
        </div>
      `;
      break;
    case 'quote':
      inner = `<div class="vn-quote">${renderTextAreaOrView()}</div>`;
      break;
    case 'toggle':
      inner = `
        <div class="vn-toggle ${block.open ? 'is-open' : ''}">
          <div class="vn-toggle-head">
            <button type="button" class="vn-toggle-chevron" data-toggle-open="${escapeHtml(block.id)}" aria-expanded="${block.open ? 'true' : 'false'}" aria-label="Toggle section">
              ${icon('chevronRight', 15)}
            </button>
            <div class="vn-block-content">${renderTextAreaOrView()}</div>
          </div>
          ${block.open ? `
            <div class="vn-toggle-body">
              <textarea class="vn-toggle-body-input" data-toggle-body="${escapeHtml(block.id)}" rows="1" placeholder="Write collapsible details…">${escapeHtml(block.body || '')}</textarea>
            </div>
          ` : ''}
        </div>
      `;
      break;
    case 'code':
      inner = `
        <div class="vn-code-card">
          <div class="vn-code-head">
            <select class="vn-code-lang" data-code-lang="${escapeHtml(block.id)}" aria-label="Code language">
              ${['javascript', 'typescript', 'python', 'html', 'css', 'json', 'bash', 'sql', 'markdown', 'text']
                .map((l) => `<option value="${l}" ${block.lang === l ? 'selected' : ''}>${l}</option>`).join('')}
            </select>
            <button type="button" class="vn-code-copy" data-copy-code="${escapeHtml(block.id)}">${icon('copy', 13)}<span>Copy</span></button>
          </div>
          <textarea class="vn-code-input" data-code-input="${escapeHtml(block.id)}" rows="1" spellcheck="false" placeholder="// Write code…">${escapeHtml(block.content || '')}</textarea>
        </div>
      `;
      break;
    case 'divider':
      inner = `<div class="vn-divider"><hr></div>`;
      break;
    case 'table': {
      const rows = block.rows || [];
      const head = rows[0] || [];
      const bodyRows = rows.slice(1);
      inner = `
        <div class="vn-table-wrap">
          <div class="vn-table-scroll">
            <table class="vn-table">
              <thead>
                <tr>
                  ${head.map((cell, ci) => `<th><input class="vn-table-cell" data-table-cell="${escapeHtml(block.id)}" data-row="0" data-col="${ci}" value="${escapeHtml(cell)}" aria-label="Header column ${ci + 1}"></th>`).join('')}
                  <th class="vn-table-row-del-col"></th>
                </tr>
              </thead>
              <tbody>
                ${bodyRows.map((row, rOffset) => {
                  const ri = rOffset + 1;
                  return `
                    <tr>
                      ${row.map((cell, ci) => `<td><input class="vn-table-cell" data-table-cell="${escapeHtml(block.id)}" data-row="${ri}" data-col="${ci}" value="${escapeHtml(cell)}" aria-label="Row ${ri} column ${ci + 1}"></td>`).join('')}
                      <td class="vn-table-row-del-col">
                        ${rows.length > 2 ? `<button type="button" class="vn-table-del-btn" data-table-del-row="${escapeHtml(block.id)}" data-row="${ri}" title="Remove row">${icon('close', 12)}</button>` : ''}
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
          <div class="vn-table-actions">
            <button type="button" class="vn-ghost-chip" data-table-add-row="${escapeHtml(block.id)}">${icon('plus', 12)}<span>Row</span></button>
            <button type="button" class="vn-ghost-chip" data-table-add-col="${escapeHtml(block.id)}">${icon('plus', 12)}<span>Column</span></button>
          </div>
        </div>
      `;
      break;
    }
    case 'kanban': {
      const cards = block.cards || [];
      inner = `
        <div class="vn-kanban">
          <div class="vn-kanban-header">
            <input class="vn-kanban-title" data-kanban-title="${escapeHtml(block.id)}" value="${escapeHtml(block.content || 'Project Board')}" aria-label="Board title">
            <span class="vn-kanban-meta">${cards.length} ${cards.length === 1 ? 'card' : 'cards'} · Drag across columns</span>
          </div>
          <div class="vn-kanban-grid">
            ${KANBAN_COLUMNS.map((col, colIdx) => {
              const colCards = cards.filter((c) => c.col === col.id);
              const prevCol = colIdx > 0 ? KANBAN_COLUMNS[colIdx - 1].id : null;
              const nextCol = colIdx < KANBAN_COLUMNS.length - 1 ? KANBAN_COLUMNS[colIdx + 1].id : null;
              return `
                <div class="vn-kanban-col" data-kanban-col="${col.id}" data-kanban-block="${escapeHtml(block.id)}">
                  <div class="vn-kanban-col-head">
                    <span class="vn-col-label"><span class="vn-col-dot ${col.id}"></span>${escapeHtml(col.label)}</span>
                    <span class="vn-col-count">${colCards.length}</span>
                  </div>
                  <div class="vn-kanban-cards">
                    ${colCards.map((c) => `
                      <div class="vn-kcard" draggable="true" data-kcard-id="${escapeHtml(c.id)}" data-kcard-block="${escapeHtml(block.id)}">
                        <div class="vn-kcard-title">${escapeHtml(c.title)}</div>
                        <div class="vn-kcard-foot">
                          ${c.tag ? `<span class="vn-kcard-tag">${escapeHtml(c.tag)}</span>` : '<span></span>'}
                          <div class="vn-kcard-actions">
                            ${prevCol ? `<button type="button" class="vn-kcard-btn" data-kcard-move="${escapeHtml(c.id)}" data-kcard-block="${escapeHtml(block.id)}" data-target-col="${prevCol}" title="Move left">${icon('arrowLeft', 12)}</button>` : ''}
                            ${nextCol ? `<button type="button" class="vn-kcard-btn" data-kcard-move="${escapeHtml(c.id)}" data-kcard-block="${escapeHtml(block.id)}" data-target-col="${nextCol}" title="Move right">${icon('arrowRight', 12)}</button>` : ''}
                            <button type="button" class="vn-kcard-btn danger" data-kcard-del="${escapeHtml(c.id)}" data-kcard-block="${escapeHtml(block.id)}" title="Delete card">${icon('trash', 11)}</button>
                          </div>
                        </div>
                      </div>
                    `).join('')}
                  </div>
                  <form class="vn-kadd-form" data-kadd-form="${escapeHtml(block.id)}" data-kadd-col="${col.id}">
                    <input class="vn-kadd-input" type="text" placeholder="+ Add card…" aria-label="Add card to ${escapeHtml(col.label)}">
                  </form>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
      break;
    }
    default:
      inner = renderTextAreaOrView();
  }

  return `
    <div class="vn-block ${isPulsing ? 'is-pulse' : ''}" data-block-id="${escapeHtml(block.id)}" data-type="${escapeHtml(block.type)}">
      ${controls}
      <div class="vn-block-content">${inner}</div>
    </div>
  `;
}

function renderDocument() {
  const state = store.getState();
  const page = store.getActivePage();
  if (!page) return;

  const pageTitleSet = getPageTitleSet();
  const stats = getPageStats(page);
  const backlinks = resolveBacklinks(state, page.id);

  docRoot.dataset.font = page.font || 'sans';
  docRoot.classList.toggle('is-wide', Boolean(page.wide));
  docRoot.classList.toggle('has-cover', Boolean(page.cover));

  const coverHtml = page.cover
    ? `
      <div class="vn-cover vn-cover-${escapeHtml(page.cover)}">
        <div class="vn-cover-actions">
          <button type="button" class="vn-cover-btn" id="btn-change-cover">Change cover</button>
          <button type="button" class="vn-cover-btn" id="btn-remove-cover">Hide</button>
        </div>
      </div>
    `
    : '';

  const backlinksHtml = backlinks.length
    ? `
      <section class="vn-backlinks" aria-label="Backlinks">
        <div class="vn-backlinks-head">
          ${icon('link', 13)}
          <span>Backlinks</span>
          <span class="vn-backlinks-count">${backlinks.length}</span>
        </div>
        <div class="vn-backlinks-grid">
          ${backlinks.map((bl) => `
            <button type="button" class="vn-backlink-card" data-nav-page="${escapeHtml(bl.pageId)}">
              <div class="vn-backlink-title">${renderPageIcon(bl.pageIcon, 14, 'sidebar')}<span>${escapeHtml(bl.pageTitle)}</span></div>
              <div class="vn-backlink-snippet">${escapeHtml(bl.snippet)}</div>
            </button>
          `).join('')}
        </div>
      </section>
    `
    : '';

  docRoot.innerHTML = `
    ${coverHtml}
    <div class="vn-doc-inner">
      <header class="vn-doc-header">
        <div class="vn-header-row">
          <button type="button" class="vn-icon-trigger" id="btn-page-icon" title="Change icon">
            ${renderPageIcon(page.icon, 26, 'hero')}
          </button>
          <div class="vn-header-quick">
            ${!page.cover ? `<button type="button" class="vn-ghost-chip" id="btn-add-cover">${icon('image', 13)}<span>Add cover</span></button>` : ''}
            <button type="button" class="vn-ghost-chip" id="btn-open-slash-header">${icon('plus', 13)}<span>Insert block</span></button>
          </div>
        </div>
        <textarea class="vn-page-title" id="page-title-input" rows="1" placeholder="Untitled" aria-label="Page title">${escapeHtml(page.title)}</textarea>
        <div class="vn-page-meta">
          <span>${stats.words} words</span>
          <span class="vn-meta-dot">·</span>
          <span>${stats.readMinutes} min read</span>
          <span class="vn-meta-dot">·</span>
          <span>${stats.blocks} blocks</span>
          <span class="vn-meta-dot">·</span>
          <span>${escapeHtml(formatRelativeTime(page.updatedAt))}</span>
        </div>
      </header>

      <div class="vn-blocks" id="blocks-list">
        ${page.blocks.map((b) => renderBlockHtml(b, pageTitleSet)).join('')}
      </div>

      <div class="vn-canvas-tail">
        <button type="button" class="vn-add-line-btn" id="btn-add-tail-block">${icon('plus', 14)}<span>Click to add a block, or press / inside any line</span></button>
      </div>

      ${backlinksHtml}
    </div>
  `;

  // Auto-size all rendered textareas (title, editing input, toggle bodies, code blocks)
  autoResize($('page-title-input'));
  docRoot.querySelectorAll('.vn-toggle-body-input, .vn-code-input').forEach(autoResize);

  if (focusedBlockId) {
    const activeInput = docRoot.querySelector(`[data-block-input="${CSS.escape(focusedBlockId)}"]`);
    if (activeInput) {
      autoResize(activeInput);
      activeInput.focus();
      const len = activeInput.value.length;
      activeInput.setSelectionRange(len, len);
    }
  }

  if (lastRenderedPageId !== page.id) {
    scroller.scrollTop = 0;
    if (lastRenderedPageId !== null) {
      docRoot.classList.remove('is-page-switch');
      void docRoot.offsetWidth;
      docRoot.classList.add('is-page-switch');
    }
    lastRenderedPageId = page.id;
  }

  if (pulseBlockId) {
    const target = docRoot.querySelector(`[data-block-id="${CSS.escape(pulseBlockId)}"]`);
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    setTimeout(() => { pulseBlockId = null; }, 1200);
  }
}

function renderAll(meta = {}) {
  renderSidebar();
  renderTopbar();
  // Avoid clobbering active typing input when just updating page title/content in-place
  if (meta.reason === 'block-update-silent' || meta.reason === 'page-title-silent' || meta.reason === 'table-cell') {
    updateMetaStripOnly();
    return;
  }
  renderDocument();
  if (slashState) positionAndRenderSlashMenu();
}

function updateMetaStripOnly() {
  const page = store.getActivePage();
  const metaEl = docRoot.querySelector('.vn-page-meta');
  if (!page || !metaEl) return;
  const stats = getPageStats(page);
  metaEl.innerHTML = `
    <span>${stats.words} words</span>
    <span class="vn-meta-dot">·</span>
    <span>${stats.readMinutes} min read</span>
    <span class="vn-meta-dot">·</span>
    <span>${stats.blocks} blocks</span>
    <span class="vn-meta-dot">·</span>
    <span>${escapeHtml(formatRelativeTime(page.updatedAt))}</span>
  `;
}

// ---------------------------------------------------------------------------
// Slash Command Menu
// ---------------------------------------------------------------------------

function openSlashMenu(blockId, query = '', anchorEl = null) {
  const el = anchorEl || docRoot.querySelector(`[data-block-id="${CSS.escape(blockId)}"]`);
  if (!el) return;
  slashState = { blockId, query, index: 0, anchorEl: el };
  positionAndRenderSlashMenu();
}

function closeSlashMenu() {
  slashState = null;
  slashMenu.hidden = true;
}

function positionAndRenderSlashMenu() {
  if (!slashState) {
    slashMenu.hidden = true;
    return;
  }
  const cmds = filterSlashCommands(slashState.query);
  if (slashState.index >= cmds.length) slashState.index = Math.max(0, cmds.length - 1);

  if (!cmds.length) {
    slashMenu.innerHTML = `<div class="vn-slash-empty">No matching blocks for "/${escapeHtml(slashState.query)}"</div>`;
  } else {
    let lastGroup = '';
    slashMenu.innerHTML = cmds.map((cmd, idx) => {
      const groupHead = cmd.group !== lastGroup ? `<div class="vn-slash-group">${escapeHtml(cmd.group)}</div>` : '';
      lastGroup = cmd.group;
      const iconHtml = cmd.badge ? cmd.badge : icon(cmd.icon, 16);
      return `
        ${groupHead}
        <button type="button" class="vn-slash-item ${idx === slashState.index ? 'is-selected' : ''}" data-slash-type="${cmd.type}" data-slash-idx="${idx}" role="option" aria-selected="${idx === slashState.index}">
          <span class="vn-slash-icon">${iconHtml}</span>
          <span class="vn-slash-copy">
            <div class="vn-slash-label">${escapeHtml(cmd.label)}</div>
            <div class="vn-slash-desc">${escapeHtml(cmd.desc)}</div>
          </span>
        </button>
      `;
    }).join('');
  }

  slashMenu.hidden = false;
  const anchor = docRoot.querySelector(`[data-block-id="${CSS.escape(slashState.blockId)}"]`) || slashState.anchorEl;
  const rect = anchor.getBoundingClientRect();
  const menuW = 268;
  const menuH = Math.min(304, slashMenu.scrollHeight || 280);
  const left = Math.max(16, Math.min(window.innerWidth - menuW - 16, rect.left));
  const fitsBelow = window.innerHeight - rect.bottom > menuH + 24;
  const top = fitsBelow ? rect.bottom + 6 : Math.max(60, rect.top - menuH - 6);
  slashMenu.style.left = `${left}px`;
  slashMenu.style.top = `${top}px`;

  const selected = slashMenu.querySelector('.vn-slash-item.is-selected');
  if (selected) selected.scrollIntoView({ block: 'nearest' });
}

function applySlashCommand(type) {
  if (!slashState) return;
  const page = store.getActivePage();
  if (!page) return;
  const { blockId } = slashState;
  closeSlashMenu();
  const updated = store.changeBlockType(page.id, blockId, type);
  if (updated && !['divider', 'table', 'kanban', 'code'].includes(type)) {
    focusedBlockId = updated.id;
    renderDocument();
  } else if (updated && type === 'code') {
    focusedBlockId = null;
    renderDocument();
    const codeEl = docRoot.querySelector(`[data-code-input="${CSS.escape(updated.id)}"]`);
    if (codeEl) codeEl.focus();
  } else {
    focusedBlockId = null;
    renderDocument();
  }
}

// ---------------------------------------------------------------------------
// Spotlight Command Palette (Cmd+K / Ctrl+K)
// ---------------------------------------------------------------------------

function buildPaletteItems(query) {
  const q = String(query || '').trim().toLowerCase();
  const state = store.getState();
  const page = store.getActivePage();

  const pageEntries = state.pages.map((p) => ({
    group: 'Pages',
    title: p.title || 'Untitled',
    hint: p.id === state.activePageId ? 'Current' : (p.favorite ? 'Favorite' : 'Page'),
    iconHtml: renderPageIcon(p.icon, 15, 'sidebar'),
    keywords: `${p.title} page jump open`,
    run: () => {
      focusedBlockId = null;
      store.setActivePage(p.id);
    },
  }));

  const actionEntries = [
    {
      group: 'Workspace',
      title: 'Create new page',
      hint: 'Page',
      iconHtml: icon('plus', 15),
      keywords: 'new create add page note',
      run: () => {
        focusedBlockId = null;
        store.createPage({ title: 'Untitled', cover: 'stone' });
        setTimeout(() => $('page-title-input')?.focus(), 40);
      },
    },
    {
      group: 'Workspace',
      title: state.theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode',
      hint: 'Theme',
      iconHtml: icon(state.theme === 'dark' ? 'sun' : 'moon', 15),
      keywords: 'dark light theme mode obsidian appearance',
      run: () => store.toggleTheme(),
    },
    {
      group: 'Workspace',
      title: page?.wide ? 'Use reading width (740px)' : 'Expand to full width',
      hint: 'Layout',
      iconHtml: icon('width', 15),
      keywords: 'width full wide narrow layout reading',
      run: () => page && store.updatePage(page.id, { wide: !page.wide }),
    },
    {
      group: 'Typography',
      title: 'Switch page font to Sans',
      hint: 'Font',
      iconHtml: icon('type', 15),
      keywords: 'font sans typography clean',
      run: () => page && store.updatePage(page.id, { font: 'sans' }),
    },
    {
      group: 'Typography',
      title: 'Switch page font to Serif',
      hint: 'Font',
      iconHtml: icon('feather', 15),
      keywords: 'font serif editorial typography',
      run: () => page && store.updatePage(page.id, { font: 'serif' }),
    },
    {
      group: 'Typography',
      title: 'Switch page font to Mono',
      hint: 'Font',
      iconHtml: icon('code', 15),
      keywords: 'font mono monospace code typography',
      run: () => page && store.updatePage(page.id, { font: 'mono' }),
    },
    {
      group: 'Export & Import',
      title: 'Export current page as Markdown (.md)',
      hint: 'MD',
      iconHtml: icon('download', 15),
      keywords: 'export download markdown md',
      run: exportActiveMarkdown,
    },
    {
      group: 'Export & Import',
      title: 'Export standalone HTML (.html)',
      hint: 'HTML',
      iconHtml: icon('fileText', 15),
      keywords: 'export download html safe standalone',
      run: exportActiveHtml,
    },
    {
      group: 'Export & Import',
      title: 'Import Markdown file (.md)',
      hint: 'Import',
      iconHtml: icon('upload', 15),
      keywords: 'import open upload markdown md',
      run: () => mdFileInput.click(),
    },
    {
      group: 'Export & Import',
      title: 'Print or Save as PDF',
      hint: 'PDF',
      iconHtml: icon('printer', 15),
      keywords: 'print pdf save',
      run: () => window.print(),
    },
  ];

  const all = [...pageEntries, ...actionEntries];
  if (!q) return all;
  return all.filter((item) => `${item.title} ${item.keywords} ${item.group}`.toLowerCase().includes(q));
}

function openPalette() {
  closeAllPopovers();
  closeSlashMenu();
  paletteOpen = true;
  paletteIndex = 0;
  paletteBackdrop.hidden = false;
  paletteInput.value = '';
  renderPaletteList();
  paletteInput.focus();
}

function closePalette() {
  paletteOpen = false;
  paletteBackdrop.hidden = true;
}

function renderPaletteList() {
  paletteItems = buildPaletteItems(paletteInput.value);
  if (paletteIndex >= paletteItems.length) paletteIndex = Math.max(0, paletteItems.length - 1);
  if (!paletteItems.length) {
    paletteList.innerHTML = `<div class="vn-slash-empty">No pages or commands match "${escapeHtml(paletteInput.value)}"</div>`;
    return;
  }
  let lastGroup = '';
  paletteList.innerHTML = paletteItems.map((item, idx) => {
    const head = item.group !== lastGroup ? `<div class="vn-palette-group">${escapeHtml(item.group)}</div>` : '';
    lastGroup = item.group;
    return `
      ${head}
      <button type="button" class="vn-palette-item ${idx === paletteIndex ? 'is-selected' : ''}" data-palette-idx="${idx}" role="option" aria-selected="${idx === paletteIndex}">
        <span class="vn-palette-item-icon">${item.iconHtml}</span>
        <span class="vn-palette-item-title">${escapeHtml(item.title)}</span>
        <span class="vn-palette-item-hint">${escapeHtml(item.hint)}</span>
      </button>
    `;
  }).join('');
  const sel = paletteList.querySelector('.vn-palette-item.is-selected');
  if (sel) sel.scrollIntoView({ block: 'nearest' });
}

function executePaletteItem(idx) {
  const item = paletteItems[idx];
  if (!item) return;
  closePalette();
  item.run();
}

// ---------------------------------------------------------------------------
// Cover & Icon Popovers
// ---------------------------------------------------------------------------

function openCoverPopover(anchor) {
  closeAllPopovers();
  coverPopover.innerHTML = `
    <div class="vn-picker-title">Quiet Covers</div>
    <div class="vn-cover-grid">
      ${COVERS.map((c) => `<button type="button" class="vn-cover-swatch vn-cover-${c.id}" data-cover="${c.id}" title="${escapeHtml(c.label)}"><span>${escapeHtml(c.label.split(' ')[1] || c.label)}</span></button>`).join('')}
    </div>
  `;
  const r = anchor.getBoundingClientRect();
  coverPopover.style.left = `${Math.max(16, Math.min(window.innerWidth - 288, r.right - 272))}px`;
  coverPopover.style.top = `${r.bottom + 8}px`;
  coverPopover.hidden = false;
}

function openIconPopover(anchor) {
  closeAllPopovers();
  iconPopover.innerHTML = `
    <div class="vn-picker-title">Emblems</div>
    <div class="vn-emblem-grid">
      ${PAGE_EMBLEMS.map((e) => `<button type="button" class="vn-picker-cell" data-pick-icon="${e.id}" title="${escapeHtml(e.label)}">${renderPageIcon(e.id, 18, 'sidebar')}</button>`).join('')}
    </div>
    <div class="vn-picker-title">Symbols &amp; Emoji</div>
    <div class="vn-emoji-grid">
      ${PAGE_EMOJIS.map((em) => `<button type="button" class="vn-picker-cell" data-pick-icon="${escapeHtml(em)}">${escapeHtml(em)}</button>`).join('')}
    </div>
  `;
  const r = anchor.getBoundingClientRect();
  iconPopover.style.left = `${Math.max(16, Math.min(window.innerWidth - 272, r.left))}px`;
  iconPopover.style.top = `${r.bottom + 8}px`;
  iconPopover.hidden = false;
}

// ---------------------------------------------------------------------------
// Event Wiring
// ---------------------------------------------------------------------------

store.subscribe((_, meta) => renderAll(meta));

// Static chrome clicks
$('brand-home').addEventListener('click', () => {
  const first = store.getState().pages[0];
  if (first) store.setActivePage(first.id);
});
btnCollapseSidebar.addEventListener('click', () => store.toggleSidebar(false));
btnOpenSidebar.addEventListener('click', () => store.toggleSidebar(true));
sidebarBackdrop.addEventListener('click', () => store.toggleSidebar(false));
$('btn-open-palette-sidebar').addEventListener('click', openPalette);
$('btn-new-page-footer').addEventListener('click', () => {
  focusedBlockId = null;
  store.createPage({ title: 'Untitled', cover: 'stone' });
  setTimeout(() => $('page-title-input')?.focus(), 40);
});
$('btn-import-md-sidebar').addEventListener('click', () => mdFileInput.click());

btnUndo.addEventListener('click', () => {
  focusedBlockId = null;
  if (store.undo()) showToast('Undone');
});
btnRedo.addEventListener('click', () => {
  focusedBlockId = null;
  if (store.redo()) showToast('Redone');
});
btnWidth.addEventListener('click', () => {
  const p = store.getActivePage();
  if (p) store.updatePage(p.id, { wide: !p.wide });
});
btnFav.addEventListener('click', () => {
  const p = store.getActivePage();
  if (p) store.toggleFavorite(p.id);
});
btnTheme.addEventListener('click', () => store.toggleTheme());

fontSwitcher.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-font]');
  const p = store.getActivePage();
  if (btn && p) store.updatePage(p.id, { font: btn.dataset.font });
});

btnExportMenu.addEventListener('click', (e) => {
  e.stopPropagation();
  const isHidden = exportMenu.hidden;
  closeAllPopovers();
  if (isHidden) {
    renderExportMenu();
    exportMenu.hidden = false;
    btnExportMenu.setAttribute('aria-expanded', 'true');
  }
});

exportMenu.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-act]');
  if (!btn || btn.disabled) return;
  const act = btn.dataset.act;
  closeAllPopovers();
  if (act === 'copy-md') copyActiveMarkdown();
  if (act === 'export-md') exportActiveMarkdown();
  if (act === 'export-html') exportActiveHtml();
  if (act === 'print-pdf') window.print();
  if (act === 'import-md') mdFileInput.click();
  if (act === 'delete-page') {
    const p = store.getActivePage();
    if (p && store.deletePage(p.id)) showToast('Page deleted');
  }
});

// Markdown import file handler
mdFileInput.addEventListener('change', async () => {
  const file = mdFileInput.files?.[0];
  mdFileInput.value = '';
  if (!file) return;
  const text = await file.text();
  const fallback = file.name.replace(/\.(md|markdown|txt)$/i, '') || 'Imported Note';
  const imported = markdownToPage(text, fallback);
  focusedBlockId = null;
  store.importPage(imported);
  showToast(`Imported "${imported.title}"`);
});

// Sidebar delegation
sidebarNav.addEventListener('click', (e) => {
  if (e.target.closest('#btn-new-page-section')) {
    focusedBlockId = null;
    store.createPage({ title: 'Untitled', cover: 'mist' });
    setTimeout(() => $('page-title-input')?.focus(), 40);
    return;
  }
  const addChild = e.target.closest('[data-add-child]');
  if (addChild) {
    focusedBlockId = null;
    store.createPage({ title: 'Untitled', parentId: addChild.dataset.addChild, cover: null });
    setTimeout(() => $('page-title-input')?.focus(), 40);
    return;
  }
  const del = e.target.closest('[data-del-page]');
  if (del) {
    if (store.deletePage(del.dataset.delPage)) showToast('Page deleted');
    return;
  }
  const nav = e.target.closest('[data-nav-page]');
  if (nav) {
    focusedBlockId = null;
    closeSlashMenu();
    store.setActivePage(nav.dataset.navPage);
    if (window.innerWidth <= 900) store.toggleSidebar(false);
  }
});

breadcrumbEl.addEventListener('click', (e) => {
  const nav = e.target.closest('[data-nav-page]');
  if (nav) {
    focusedBlockId = null;
    store.setActivePage(nav.dataset.navPage);
  }
});

// Document clicks
docRoot.addEventListener('click', (e) => {
  const page = store.getActivePage();
  if (!page) return;

  // Wiki-link pill click (before entering edit mode!)
  const wiki = e.target.closest('[data-wikilink]');
  if (wiki) {
    e.stopPropagation();
    const targetTitle = wiki.dataset.wikilink;
    const match = findPageByTitle(store.getState(), targetTitle);
    if (match) {
      focusedBlockId = null;
      store.setActivePage(match.id);
    } else {
      focusedBlockId = null;
      store.createPage({ title: targetTitle, cover: 'stone' });
      showToast(`Created "${targetTitle}"`);
    }
    return;
  }

  // Inline external link click
  if (e.target.closest('a.vn-inline-link')) {
    return;
  }

  // Cover & Icon controls
  if (e.target.closest('#btn-change-cover')) {
    e.stopPropagation();
    openCoverPopover(e.target.closest('#btn-change-cover'));
    return;
  }
  if (e.target.closest('#btn-remove-cover')) {
    store.updatePage(page.id, { cover: null });
    return;
  }
  if (e.target.closest('#btn-add-cover')) {
    store.updatePage(page.id, { cover: 'dawn' });
    return;
  }
  if (e.target.closest('#btn-page-icon')) {
    e.stopPropagation();
    openIconPopover(e.target.closest('#btn-page-icon'));
    return;
  }
  if (e.target.closest('#btn-open-slash-header')) {
    e.stopPropagation();
    const first = store.addBlock(page.id, { type: 'paragraph', content: '' });
    if (first) {
      focusedBlockId = first.id;
      renderDocument();
      openSlashMenu(first.id, '');
    }
    return;
  }

  // Backlink navigation
  const nav = e.target.closest('[data-nav-page]');
  if (nav) {
    focusedBlockId = null;
    store.setActivePage(nav.dataset.navPage);
    return;
  }

  // Todo toggle
  const todoBtn = e.target.closest('[data-toggle-todo]');
  if (todoBtn) {
    const id = todoBtn.dataset.toggleTodo;
    const blk = page.blocks.find((b) => b.id === id);
    if (blk) store.updateBlock(page.id, id, { checked: !blk.checked });
    return;
  }

  // Toggle accordion open/close
  const toggleBtn = e.target.closest('[data-toggle-open]');
  if (toggleBtn) {
    const id = toggleBtn.dataset.toggleOpen;
    const blk = page.blocks.find((b) => b.id === id);
    if (blk) store.updateBlock(page.id, id, { open: !blk.open });
    return;
  }

  // Copy code button
  const copyBtn = e.target.closest('[data-copy-code]');
  if (copyBtn) {
    const blk = page.blocks.find((b) => b.id === copyBtn.dataset.copyCode);
    if (blk && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(blk.content || '').then(() => showToast('Code copied'));
    }
    return;
  }

  // Insert block below button
  const ins = e.target.closest('[data-insert-after]');
  if (ins) {
    e.stopPropagation();
    const created = store.addBlock(page.id, { type: 'paragraph', content: '' }, ins.dataset.insertAfter);
    if (created) {
      focusedBlockId = created.id;
      renderDocument();
      openSlashMenu(created.id, '');
    }
    return;
  }

  // Tail add block
  if (e.target.closest('#btn-add-tail-block')) {
    const created = store.addBlock(page.id, { type: 'paragraph', content: '' });
    if (created) {
      focusedBlockId = created.id;
      renderDocument();
    }
    return;
  }

  // Table actions
  const addRow = e.target.closest('[data-table-add-row]');
  if (addRow) {
    store.addTableRow(page.id, addRow.dataset.tableAddRow);
    return;
  }
  const addCol = e.target.closest('[data-table-add-col]');
  if (addCol) {
    store.addTableCol(page.id, addCol.dataset.tableAddCol);
    return;
  }
  const delRow = e.target.closest('[data-table-del-row]');
  if (delRow) {
    store.deleteTableRow(page.id, delRow.dataset.tableDelRow, Number(delRow.dataset.row));
    return;
  }

  // Kanban card move / delete
  const kMove = e.target.closest('[data-kcard-move]');
  if (kMove) {
    store.moveKanbanCard(page.id, kMove.dataset.kcardBlock, kMove.dataset.kcardMove, kMove.dataset.targetCol);
    return;
  }
  const kDel = e.target.closest('[data-kcard-del]');
  if (kDel) {
    store.deleteKanbanCard(page.id, kDel.dataset.kcardBlock, kDel.dataset.kcardDel);
    return;
  }

  // Enter edit mode for text-like blocks
  const view = e.target.closest('[data-block-view]');
  if (view) {
    focusedBlockId = view.dataset.blockView;
    renderDocument();
  }
});

// Document input listeners (title, blocks, toggle bodies, code, tables, kanban title)
docRoot.addEventListener('input', (e) => {
  const page = store.getActivePage();
  if (!page) return;

  if (e.target.id === 'page-title-input') {
    autoResize(e.target);
    store.updatePage(page.id, { title: e.target.value }, { recordHistory: false });
    renderSidebar();
    renderTopbar();
    return;
  }

  if (e.target.matches('[data-block-input]')) {
    const id = e.target.dataset.blockInput;
    const val = e.target.value;
    autoResize(e.target);
    store.updateBlock(page.id, id, { content: val }, { recordHistory: false });
    // Trigger Slash menu when content starts with `/`
    const slashMatch = val.match(/^\/([a-zA-Z0-9]*)$/);
    if (slashMatch) {
      openSlashMenu(id, slashMatch[1]);
    } else if (slashState && slashState.blockId === id) {
      closeSlashMenu();
    }
    return;
  }

  if (e.target.matches('[data-toggle-body]')) {
    autoResize(e.target);
    store.updateBlock(page.id, e.target.dataset.toggleBody, { body: e.target.value }, { recordHistory: false });
    return;
  }

  if (e.target.matches('[data-code-input]')) {
    autoResize(e.target);
    store.updateBlock(page.id, e.target.dataset.codeInput, { content: e.target.value }, { recordHistory: false });
    return;
  }

  if (e.target.matches('[data-table-cell]')) {
    store.updateTableCell(
      page.id,
      e.target.dataset.tableCell,
      Number(e.target.dataset.row),
      Number(e.target.dataset.col),
      e.target.value,
      { recordHistory: false }
    );
    return;
  }

  if (e.target.matches('[data-kanban-title]')) {
    store.updateBlock(page.id, e.target.dataset.kanbanTitle, { content: e.target.value }, { recordHistory: false });
  }
});

docRoot.addEventListener('change', (e) => {
  const page = store.getActivePage();
  if (!page) return;
  if (e.target.matches('[data-code-lang]')) {
    store.updateBlock(page.id, e.target.dataset.codeLang, { lang: e.target.value });
  }
});

// Kanban add card submit
docRoot.addEventListener('submit', (e) => {
  const form = e.target.closest('[data-kadd-form]');
  if (!form) return;
  e.preventDefault();
  const page = store.getActivePage();
  const input = form.querySelector('input');
  const title = input?.value.trim();
  if (!page || !title) return;
  store.addKanbanCard(page.id, form.dataset.kaddForm, form.dataset.kaddCol, title);
  showToast('Card added');
});

// Blur out of block edit mode cleanly
docRoot.addEventListener('focusout', (e) => {
  if (!e.target.matches('[data-block-input]')) return;
  const blockId = e.target.dataset.blockInput;
  setTimeout(() => {
    if (slashState && slashState.blockId === blockId) return;
    if (document.activeElement?.matches(`[data-block-input="${CSS.escape(blockId)}"]`)) return;
    if (focusedBlockId === blockId) {
      focusedBlockId = null;
      renderDocument();
    }
  }, 120);
});

// Block keyboard handling (Enter splits/adds, Backspace on empty deletes, Slash menu nav)
docRoot.addEventListener('keydown', (e) => {
  const page = store.getActivePage();
  if (!page) return;

  if (e.target.id === 'page-title-input' && e.key === 'Enter') {
    e.preventDefault();
    const first = page.blocks[0];
    if (first) {
      focusedBlockId = first.id;
      renderDocument();
    }
    return;
  }

  if (!e.target.matches('[data-block-input]')) return;
  const id = e.target.dataset.blockInput;

  // Intercept navigation when Slash Menu is open for this block
  if (slashState && slashState.blockId === id) {
    const cmds = filterSlashCommands(slashState.query);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      slashState.index = (slashState.index + 1) % Math.max(1, cmds.length);
      positionAndRenderSlashMenu();
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      slashState.index = (slashState.index - 1 + Math.max(1, cmds.length)) % Math.max(1, cmds.length);
      positionAndRenderSlashMenu();
      return;
    }
    if (e.key === 'Enter' && cmds[slashState.index]) {
      e.preventDefault();
      applySlashCommand(cmds[slashState.index].type);
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      closeSlashMenu();
      return;
    }
  }

  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    const blk = page.blocks.find((b) => b.id === id);
    const nextType = blk && (blk.type === 'todo' || blk.type === 'bullet') ? blk.type : 'paragraph';
    const created = store.addBlock(page.id, { type: nextType, content: '' }, id);
    if (created) {
      focusedBlockId = created.id;
      renderDocument();
    }
    return;
  }

  if (e.key === 'Backspace' && e.target.value === '' && page.blocks.length > 1) {
    e.preventDefault();
    const idx = page.blocks.findIndex((b) => b.id === id);
    const prev = idx > 0 ? page.blocks[idx - 1] : null;
    store.deleteBlock(page.id, id);
    focusedBlockId = prev && !['divider', 'table', 'kanban', 'code'].includes(prev.type) ? prev.id : null;
    renderDocument();
  }
});

// ---------------------------------------------------------------------------
// Drag-and-Drop (Blocks & Kanban Cards)
// ---------------------------------------------------------------------------

docRoot.addEventListener('dragstart', (e) => {
  const kcard = e.target.closest('[data-kcard-id]');
  if (kcard) {
    dragKanban = { blockId: kcard.dataset.kcardBlock, cardId: kcard.dataset.kcardId };
    kcard.classList.add('is-dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', kcard.dataset.kcardId);
    e.stopPropagation();
    return;
  }

  const handle = e.target.closest('[data-drag-handle]');
  if (handle) {
    dragBlockId = handle.dataset.dragHandle;
    const blockEl = handle.closest('.vn-block');
    if (blockEl) blockEl.classList.add('is-dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', dragBlockId);
  }
});

docRoot.addEventListener('dragover', (e) => {
  if (dragKanban) {
    const col = e.target.closest('[data-kanban-col]');
    if (col && col.dataset.kanbanBlock === dragKanban.blockId) {
      e.preventDefault();
      docRoot.querySelectorAll('.vn-kanban-col.is-drop-target').forEach((c) => c.classList.remove('is-drop-target'));
      col.classList.add('is-drop-target');
    }
    return;
  }

  if (dragBlockId) {
    const targetBlock = e.target.closest('.vn-block');
    if (!targetBlock || targetBlock.dataset.blockId === dragBlockId) return;
    e.preventDefault();
    docRoot.querySelectorAll('.drop-before, .drop-after').forEach((el) => el.classList.remove('drop-before', 'drop-after'));
    const rect = targetBlock.getBoundingClientRect();
    const after = e.clientY > rect.top + rect.height / 2;
    targetBlock.classList.add(after ? 'drop-after' : 'drop-before');
  }
});

docRoot.addEventListener('drop', (e) => {
  const page = store.getActivePage();
  if (!page) return;

  if (dragKanban) {
    const col = e.target.closest('[data-kanban-col]');
    if (col && col.dataset.kanbanBlock === dragKanban.blockId) {
      e.preventDefault();
      store.moveKanbanCard(page.id, dragKanban.blockId, dragKanban.cardId, col.dataset.kanbanCol);
    }
    dragKanban = null;
    docRoot.querySelectorAll('.is-drop-target, .is-dragging').forEach((el) => el.classList.remove('is-drop-target', 'is-dragging'));
    return;
  }

  if (dragBlockId) {
    const targetBlock = e.target.closest('.vn-block');
    if (targetBlock && targetBlock.dataset.blockId !== dragBlockId) {
      e.preventDefault();
      const fromIdx = page.blocks.findIndex((b) => b.id === dragBlockId);
      let toIdx = page.blocks.findIndex((b) => b.id === targetBlock.dataset.blockId);
      const after = targetBlock.classList.contains('drop-after');
      if (after && toIdx < page.blocks.length - 1) toIdx += 1;
      if (fromIdx < toIdx) toIdx -= 1;
      store.moveBlock(page.id, dragBlockId, toIdx);
    }
    dragBlockId = null;
    docRoot.querySelectorAll('.drop-before, .drop-after, .is-dragging').forEach((el) => el.classList.remove('drop-before', 'drop-after', 'is-dragging'));
  }
});

docRoot.addEventListener('dragend', () => {
  dragBlockId = null;
  dragKanban = null;
  docRoot.querySelectorAll('.drop-before, .drop-after, .is-drop-target, .is-dragging').forEach((el) => {
    el.classList.remove('drop-before', 'drop-after', 'is-drop-target', 'is-dragging');
  });
});

// Slash menu clicks
slashMenu.addEventListener('mousedown', (e) => {
  // Prevent textarea blur before applying command
  e.preventDefault();
});

slashMenu.addEventListener('click', (e) => {
  const item = e.target.closest('[data-slash-type]');
  if (item) applySlashCommand(item.dataset.slashType);
});

// Cover & Icon popover clicks
coverPopover.addEventListener('click', (e) => {
  const swatch = e.target.closest('[data-cover]');
  const p = store.getActivePage();
  if (swatch && p) {
    store.updatePage(p.id, { cover: swatch.dataset.cover });
    closeAllPopovers();
  }
});

iconPopover.addEventListener('click', (e) => {
  const cell = e.target.closest('[data-pick-icon]');
  const p = store.getActivePage();
  if (cell && p) {
    store.updatePage(p.id, { icon: cell.dataset.pickIcon });
    closeAllPopovers();
  }
});

// ---------------------------------------------------------------------------
// Floating Quick-Capture Composer
// ---------------------------------------------------------------------------

function syncComposerState() {
  const val = composerInput.value;
  composerSend.disabled = !val.trim();
  const cmdLabel = getComposerCommandPreview(val);
  if (cmdLabel) {
    composerBadge.textContent = cmdLabel;
    composerBadge.hidden = false;
  } else {
    composerBadge.hidden = true;
  }
  autoResize(composerInput);
}

composerInput.addEventListener('input', syncComposerState);

composerInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    submitComposer();
  }
});

composerForm.addEventListener('submit', (e) => {
  e.preventDefault();
  submitComposer();
});

$('composer-hints').addEventListener('click', (e) => {
  const chip = e.target.closest('[data-prefix]');
  if (!chip) return;
  composerInput.value = chip.dataset.prefix;
  syncComposerState();
  composerInput.focus();
});

function submitComposer() {
  const page = store.getActivePage();
  const parsed = parseComposerInput(composerInput.value);
  if (!page || !parsed) return;
  focusedBlockId = null;
  pulseBlockId = parsed.id;
  store.addBlock(page.id, parsed);
  composerInput.value = '';
  syncComposerState();
  showToast(`Added ${parsed.type} block`);
}

// ---------------------------------------------------------------------------
// Spotlight Palette Events
// ---------------------------------------------------------------------------

paletteBackdrop.addEventListener('click', (e) => {
  if (e.target === paletteBackdrop) closePalette();
});

paletteInput.addEventListener('input', () => {
  paletteIndex = 0;
  renderPaletteList();
});

paletteInput.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    paletteIndex = (paletteIndex + 1) % Math.max(1, paletteItems.length);
    renderPaletteList();
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    paletteIndex = (paletteIndex - 1 + Math.max(1, paletteItems.length)) % Math.max(1, paletteItems.length);
    renderPaletteList();
  } else if (e.key === 'Enter') {
    e.preventDefault();
    executePaletteItem(paletteIndex);
  } else if (e.key === 'Escape') {
    e.preventDefault();
    closePalette();
  }
});

paletteList.addEventListener('click', (e) => {
  const item = e.target.closest('[data-palette-idx]');
  if (item) executePaletteItem(Number(item.dataset.paletteIdx));
});

// ---------------------------------------------------------------------------
// Global Shortcuts & Outside Click Dismissal
// ---------------------------------------------------------------------------

document.addEventListener('click', (e) => {
  if (!e.target.closest('.vn-dropdown-anchor') && !e.target.closest('#btn-change-cover') && !e.target.closest('#cover-popover') && !e.target.closest('#btn-page-icon') && !e.target.closest('#icon-popover')) {
    closeAllPopovers();
  }
  if (!slashMenu.hidden && !e.target.closest('#slash-menu') && !e.target.closest('#btn-open-slash-header') && !e.target.closest('[data-insert-after]') && !e.target.closest('[data-block-input]')) {
    closeSlashMenu();
  }
});

document.addEventListener('keydown', (e) => {
  const mod = e.metaKey || e.ctrlKey;
  if (mod && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (paletteOpen) closePalette();
    else openPalette();
    return;
  }
  if (mod && e.key === '\\') {
    e.preventDefault();
    store.toggleSidebar();
    return;
  }
  if (e.key === 'Escape') {
    if (paletteOpen) closePalette();
    closeAllPopovers();
    closeSlashMenu();
    return;
  }
  // Undo / Redo when not actively typing inside a native input/textarea
  const inTextField = e.target.matches('input, textarea');
  if (mod && !inTextField && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    focusedBlockId = null;
    if (e.shiftKey) {
      if (store.redo()) showToast('Redone');
    } else if (store.undo()) {
      showToast('Undone');
    }
  }
});

// Initial render
syncComposerState();
renderAll();
