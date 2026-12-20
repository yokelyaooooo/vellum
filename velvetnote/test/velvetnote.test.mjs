import test from 'node:test';
import assert from 'node:assert/strict';

import {
  STORAGE_KEY,
  createBlock,
  createSeedState,
  createStore,
  escapeHtml,
  extractWikiLinks,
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
  sanitizeUrl,
} from '../js/store.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    dump: () => map,
  };
}

test('seed workspace includes 4 realistic starter pages covering key block types', () => {
  const seed = createSeedState();
  assert.equal(seed.pages.length, 4);
  assert.equal(seed.theme, 'light');

  const types = new Set();
  for (const page of seed.pages) {
    assert.ok(page.title.trim().length > 0);
    assert.ok(!/lorem ipsum/i.test(JSON.stringify(page)), 'Seed should contain zero lorem ipsum');
    for (const block of page.blocks) types.add(block.type);
  }
  for (const required of ['paragraph', 'h2', 'todo', 'bullet', 'callout', 'toggle', 'quote', 'code', 'divider', 'table', 'kanban']) {
    assert.ok(types.has(required), `Missing seeded block type: ${required}`);
  }
});

test('page CRUD supports creating, nesting, favoriting, and deleting pages cleanly', () => {
  const storage = createMemoryStorage();
  const store = createStore({ storage });

  const parent = store.createPage({ title: 'Design Systems', cover: 'mist' });
  assert.equal(store.getActivePage().id, parent.id);

  const child = store.createPage({ title: 'Typography Tokens', parentId: parent.id });
  assert.equal(child.parentId, parent.id);

  store.toggleFavorite(child.id);
  assert.equal(store.getPage(child.id).favorite, true);

  store.deletePage(parent.id);
  // Child should be cleanly reparented instead of orphaned
  assert.equal(store.getPage(child.id).parentId, null);
  assert.ok(storage.getItem(STORAGE_KEY).includes('Typography Tokens'));
});

test('block CRUD: add, update, duplicate, change type, reorder, and delete', () => {
  const store = createStore({ storage: createMemoryStorage() });
  const page = store.getActivePage();
  const startLen = page.blocks.length;

  const added = store.addBlock(page.id, { type: 'paragraph', content: 'First thought' });
  assert.equal(store.getActivePage().blocks.length, startLen + 1);

  store.updateBlock(page.id, added.id, { content: '/todo Ship calm release' });
  const converted = store.changeBlockType(page.id, added.id, 'todo');
  assert.equal(converted.type, 'todo');
  assert.equal(converted.checked, false);

  const dup = store.duplicateBlock(page.id, added.id);
  assert.ok(dup && dup.id !== added.id);
  assert.equal(store.getActivePage().blocks.length, startLen + 2);

  // Move duplicate to top
  store.moveBlock(page.id, dup.id, 0);
  assert.equal(store.getActivePage().blocks[0].id, dup.id);

  // Delete duplicate
  store.deleteBlock(page.id, dup.id);
  assert.equal(store.getActivePage().blocks.length, startLen + 1);
});

test('kanban & table CRUD mutate structured blocks accurately', () => {
  const store = createStore({ storage: createMemoryStorage() });
  const launch = store.getPage('page_q1_launch');
  const kanban = launch.blocks.find((b) => b.type === 'kanban');
  const table = launch.blocks.find((b) => b.type === 'table');

  const card = store.addKanbanCard(launch.id, kanban.id, 'todo', 'Polish print stylesheet', 'CSS');
  assert.equal(card.col, 'todo');
  store.moveKanbanCard(launch.id, kanban.id, card.id, 'done');
  assert.equal(kanban.cards.find((c) => c.id === card.id).col, 'done');
  store.updateKanbanCard(launch.id, kanban.id, card.id, { title: 'Verify print CSS' });
  assert.equal(kanban.cards.find((c) => c.id === card.id).title, 'Verify print CSS');
  store.deleteKanbanCard(launch.id, kanban.id, card.id);
  assert.equal(kanban.cards.some((c) => c.id === card.id), false);

  const rowsBefore = table.rows.length;
  const colsBefore = table.rows[0].length;
  store.addTableRow(launch.id, table.id);
  store.addTableCol(launch.id, table.id);
  store.updateTableCell(launch.id, table.id, rowsBefore, 0, 'Follow-up');
  assert.equal(table.rows.length, rowsBefore + 1);
  assert.equal(table.rows[0].length, colsBefore + 1);
  assert.equal(table.rows[rowsBefore][0], 'Follow-up');
  store.deleteTableRow(launch.id, table.id, rowsBefore);
  store.deleteTableCol(launch.id, table.id, colsBefore);
  assert.equal(table.rows.length, rowsBefore);
  assert.equal(table.rows[0].length, colsBefore);
});

test('wiki-link extraction and backlink resolution ignore case and self-links', () => {
  const links = extractWikiLinks('See [[Q1 Product Launch]], [[q1 product launch]], and [[Reading Notes & Ideas]].');
  assert.deepEqual(links, ['Q1 Product Launch', 'Reading Notes & Ideas']);

  const state = createSeedState();
  const readingBacklinks = resolveBacklinks(state, 'page_reading');
  const titles = readingBacklinks.map((b) => b.pageTitle);
  assert.ok(titles.includes('Welcome to VelvetNote'));
  assert.ok(titles.includes('Q1 Product Launch'));
  assert.ok(titles.includes('Weekly Reflection'));
  assert.ok(!titles.includes('Reading Notes & Ideas'));

  assert.equal(findPageByTitle(state, 'weekly reflection')?.id, 'page_reflection');
});

test('markdown serialization round-trip preserves core block structures', () => {
  const original = {
    id: 'p_rt',
    title: 'Architecture Notes',
    blocks: [
      createBlock('h2', { content: 'Goals' }),
      createBlock('callout', { content: 'Keep state pure and portable.' }),
      createBlock('todo', { checked: true, content: 'Zero runtime dependencies' }),
      createBlock('todo', { checked: false, content: 'Add print stylesheet' }),
      createBlock('bullet', { content: 'Fast cold load' }),
      createBlock('quote', { content: 'Simplicity scales.' }),
      createBlock('toggle', { content: 'Details', body: 'Inside the toggle block' }),
      createBlock('code', { lang: 'javascript', content: 'const ok = true;' }),
      createBlock('divider'),
      createBlock('table', { rows: [['Name', 'Role'], ['Ada', 'Author']] }),
      createBlock('paragraph', { content: 'Closing paragraph.' }),
    ],
  };

  const md = pageToMarkdown(original);
  const parsed = markdownToPage(md);

  assert.equal(parsed.title, 'Architecture Notes');
  const parsedTypes = parsed.blocks.map((b) => b.type);
  assert.deepEqual(parsedTypes, ['h2', 'callout', 'todo', 'todo', 'bullet', 'quote', 'toggle', 'code', 'divider', 'table', 'paragraph']);
  assert.equal(parsed.blocks[2].checked, true);
  assert.equal(parsed.blocks[3].checked, false);
  assert.equal(parsed.blocks[6].body, 'Inside the toggle block');
  assert.equal(parsed.blocks[7].lang, 'javascript');
  assert.equal(parsed.blocks[7].content, 'const ok = true;');
  assert.deepEqual(parsed.blocks[9].rows, [['Name', 'Role'], ['Ada', 'Author']]);
});

test('XSS escaping and URL sanitization protect inline markdown and HTML export', () => {
  assert.equal(escapeHtml('<img src=x onerror="alert(1)">'), '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
  assert.equal(sanitizeUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(sanitizeUrl('https://yokelyaooooo.github.io/velvetnote/'), 'https://yokelyaooooo.github.io/velvetnote/');

  const inline = renderInlineMarkdown('<script>alert(1)</script> [bad](javascript:alert(1)) [ok](https://example.com) **bold**');
  assert.ok(!inline.includes('<script>'));
  assert.ok(!inline.includes('javascript:'));
  assert.ok(inline.includes('href="https://example.com/"'));
  assert.ok(inline.includes('<strong>bold</strong>'));

  const maliciousPage = {
    title: 'Safe <script>alert(1)</script>',
    font: 'serif',
    wide: false,
    blocks: [
      createBlock('paragraph', { content: '<img src=x onerror=alert(1)>' }),
      createBlock('code', { lang: 'html', content: '<script>evil()</script>' }),
      createBlock('kanban', { content: '<b>Board</b>', cards: [{ id: 'c1', col: 'todo', title: '<svg onload=alert(1)>', tag: 'sec' }] }),
    ],
  };

  const html = pageToStandaloneHtml(maliciousPage, { theme: 'dark' });
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('<img src=x'));
  assert.ok(!html.includes('<svg onload='));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;svg onload=alert(1)&gt;'));
});

test('undo / redo stack reverts and reapplies mutations with branch truncation', () => {
  const store = createStore({ storage: createMemoryStorage() });
  const page = store.getActivePage();
  const initialCount = page.blocks.length;

  assert.equal(store.canUndo(), false);
  const b1 = store.addBlock(page.id, { type: 'paragraph', content: 'Alpha' });
  assert.equal(store.canUndo(), true);
  store.addBlock(page.id, { type: 'paragraph', content: 'Beta' });
  assert.equal(store.getActivePage().blocks.length, initialCount + 2);

  assert.equal(store.undo(), true);
  assert.equal(store.getActivePage().blocks.length, initialCount + 1);
  assert.equal(store.canRedo(), true);

  assert.equal(store.redo(), true);
  assert.equal(store.getActivePage().blocks.length, initialCount + 2);

  // Branching edit after undo clears redo stack
  store.undo();
  store.updateBlock(page.id, b1.id, { content: 'Alpha updated' });
  assert.equal(store.canRedo(), false);
  assert.equal(store.getActivePage().blocks.find((b) => b.id === b1.id).content, 'Alpha updated');
});

test('slash command filter and floating composer parser handle prefixes cleanly', () => {
  const kanbanCmds = filterSlashCommands('kan');
  assert.equal(kanbanCmds.length, 1);
  assert.equal(kanbanCmds[0].type, 'kanban');
  assert.ok(filterSlashCommands('').length >= 12);

  assert.equal(parseComposerInput('   '), null);
  const todo = parseComposerInput('/todo Review PR #4');
  assert.equal(todo.type, 'todo');
  assert.equal(todo.content, 'Review PR #4');

  const callout = parseComposerInput('/callout Calm tools win');
  assert.equal(callout.type, 'callout');
  assert.equal(callout.content, 'Calm tools win');

  const code = parseComposerInput('/code js const x = 42;');
  assert.equal(code.type, 'code');
  assert.equal(code.lang, 'javascript');
  assert.equal(code.content, 'const x = 42;');

  const divider = parseComposerInput('/divider');
  assert.equal(divider.type, 'divider');

  const kanban = parseComposerInput('/kanban Sprint 4');
  assert.equal(kanban.type, 'kanban');
  assert.equal(kanban.content, 'Sprint 4');

  const plain = parseComposerInput('Just a quiet thought');
  assert.equal(plain.type, 'paragraph');
  assert.equal(plain.content, 'Just a quiet thought');

  assert.equal(getComposerCommandPreview('/todo buy tea'), 'To-do');
  assert.equal(getComposerCommandPreview('plain text'), null);
});

test('corrupt localStorage payload recovers gracefully to seed state', () => {
  const storage = createMemoryStorage();
  storage.setItem(STORAGE_KEY, '{not valid json');
  const store = createStore({ storage });
  assert.equal(store.getState().pages.length, 4);

  const stats = getPageStats(store.getActivePage());
  assert.ok(stats.words > 30);
  assert.ok(stats.readMinutes >= 1);
});
