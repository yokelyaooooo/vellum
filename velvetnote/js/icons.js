/**
 * Crisp inline SVG icon library (zero external dependencies).
 * Uniform 1.6px stroke geometry matching quiet editorial aesthetics.
 */

const PATHS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  sidebar: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M9 4v16"/>',
  star: '<path d="m12 3.5 2.65 5.37 5.93.86-4.29 4.18 1.01 5.9L12 17.02l-5.3 2.79 1.01-5.9-4.29-4.18 5.93-.86Z"/>',
  starFilled: '<path fill="currentColor" stroke="currentColor" d="m12 3.5 2.65 5.37 5.93.86-4.29 4.18 1.01 5.9L12 17.02l-5.3 2.79 1.01-5.9-4.29-4.18 5.93-.86Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2.5 12h2M19.5 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>',
  moon: '<path d="M20.2 14.5A8.5 8.5 0 0 1 9.5 3.8a8.5 8.5 0 1 0 10.7 10.7Z"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
  download: '<path d="M12 3.5v11.5"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M4 17.5v1.5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-1.5"/>',
  upload: '<path d="M12 15V3.5"/><path d="m7.5 8 4.5-4.5L16.5 8"/><path d="M4 17.5v1.5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-1.5"/>',
  printer: '<path d="M6 9V3.5h12V9"/><rect x="3.5" y="9" width="17" height="8" rx="2"/><path d="M6 14h12v6.5H6Z"/>',
  trash: '<path d="M4.5 7h15"/><path d="M9.5 7V4.5h5V7"/><path d="M7 7l1 13h8l1-13"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  chevronRight: '<path d="m9.5 6.5 5.5 5.5-5.5 5.5"/>',
  chevronDown: '<path d="m6.5 9.5 5.5 5.5 5.5-5.5"/>',
  arrowUp: '<path d="M12 19V5"/><path d="m6.5 10.5 5.5-5.5 5.5 5.5"/>',
  arrowRight: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  arrowLeft: '<path d="M19 12H5"/><path d="m11 6-6 6 6 6"/>',
  grip: '<circle cx="9" cy="6" r="1.15" fill="currentColor" stroke="none"/><circle cx="15" cy="6" r="1.15" fill="currentColor" stroke="none"/><circle cx="9" cy="12" r="1.15" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1.15" fill="currentColor" stroke="none"/><circle cx="9" cy="18" r="1.15" fill="currentColor" stroke="none"/><circle cx="15" cy="18" r="1.15" fill="currentColor" stroke="none"/>',
  width: '<path d="M3.5 12h17"/><path d="m7 8.5-3.5 3.5L7 15.5"/><path d="m17 8.5 3.5 3.5-3.5 3.5"/>',
  more: '<circle cx="5.5" cy="12" r="1.25" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.25" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.25" fill="currentColor" stroke="none"/>',
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="9.5" r="1.5"/><path d="m20.5 15.5-4.5-4.5-7 7"/>',
  close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  link: '<path d="M10 13.5a4 4 0 0 0 5.66 0l2.84-2.84a4 4 0 0 0-5.66-5.66L11.5 6.3"/><path d="M14 10.5a4 4 0 0 0-5.66 0L5.5 13.34a4 4 0 0 0 5.66 5.66L12.5 17.7"/>',
  fileText: '<path d="M14 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5Z"/><path d="M14 3.5v5h5M8.5 12.5h7M8.5 16h5"/>',
  code: '<path d="m8 8.5-4 3.5 4 3.5M16 8.5l4 3.5-4 3.5M13.5 6l-3 12"/>',
  columns: '<rect x="3.5" y="4" width="17" height="16" rx="2"/><path d="M9.5 4v16M14.5 4v16"/>',
  table: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M3.5 14.5h17M9.5 4.5v15"/>',
  quote: '<path d="M5 10.5h4.5v4.5a3 3 0 0 1-3 3H5.5"/><path d="M14.5 10.5H19v4.5a3 3 0 0 1-3 3H15"/><path d="M5 10.5V8a2 2 0 0 1 2-2h1M14.5 10.5V8a2 2 0 0 1 2-2h1"/>',
  list: '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.5" cy="6.5" r="1" fill="currentColor" stroke="none"/><circle cx="4.5" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="4.5" cy="17.5" r="1" fill="currentColor" stroke="none"/>',
  todo: '<rect x="4" y="4.5" width="16" height="15" rx="3"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  callout: '<circle cx="12" cy="12" r="8.5"/><path d="M12 10.5v5"/><circle cx="12" cy="7.5" r=".75" fill="currentColor" stroke="none"/>',
  divider: '<path d="M3.5 12h17"/>',
  toggle: '<path d="m9 6.5 6 5.5-6 5.5V6.5Z"/>',
  type: '<path d="M5 6h14M12 6v12.5M9.5 18.5h5"/>',
  // Page emblem icons
  sparkle: '<path d="m12 3 1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9Z"/><path d="m18.5 16 .8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8Z"/>',
  compass: '<circle cx="12" cy="12" r="8.5"/><path d="m15.8 8.2-2.2 5.4-5.4 2.2 2.2-5.4Z"/>',
  feather: '<path d="M19.5 4.5a5 5 0 0 0-7 0L5.5 11.5 4 20l8.5-1.5 7-7a5 5 0 0 0 0-7Z"/><path d="M15.5 8.5 4 20"/>',
  book: '<path d="M4.5 5.5A2.5 2.5 0 0 1 7 3h11.5v15H7a2.5 2.5 0 0 0-2.5 2.5Z"/><path d="M4.5 19.5A2 2 0 0 1 6.5 18H18.5v3H6.5a2 2 0 0 1-2-1.5Z"/>',
  layers: '<path d="m12 3.5 8.5 4.7-8.5 4.7L3.5 8.2Z"/><path d="m3.5 12.2 8.5 4.7 8.5-4.7"/><path d="m3.5 16.2 8.5 4.7 8.5-4.7"/>',
  leaf: '<path d="M19 5c-6.5 0-12 3-13.5 10.5a4 4 0 0 0 4 4C17 18 20 12.5 19 5Z"/><path d="M5 19c3-3.5 6.5-6.5 10.5-9"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 9.5h17M8 3v3.5M16 3v3.5"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.6 4 5.5 4 8.5s-1.4 5.9-4 8.5c-2.6-2.6-4-5.5-4-8.5s1.4-5.9 4-8.5Z"/>',
  note: '<path d="M14.5 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14.5 3.5V8H19"/>',
};

export const PAGE_EMBLEMS = [
  { id: 'emblem:sparkle', label: 'Spark', tint: '#a4753d', bg: 'rgba(164,117,61,0.11)' },
  { id: 'emblem:layers', label: 'Launch', tint: '#3b6d5c', bg: 'rgba(59,109,92,0.11)' },
  { id: 'emblem:feather', label: 'Journal', tint: '#6f5c7a', bg: 'rgba(111,92,122,0.11)' },
  { id: 'emblem:book', label: 'Reading', tint: '#4b6178', bg: 'rgba(75,97,120,0.11)' },
  { id: 'emblem:compass', label: 'Explore', tint: '#5f6b53', bg: 'rgba(95,107,83,0.11)' },
  { id: 'emblem:leaf', label: 'Calm', tint: '#467461', bg: 'rgba(70,116,97,0.11)' },
  { id: 'emblem:target', label: 'Focus', tint: '#8d534a', bg: 'rgba(141,83,74,0.11)' },
  { id: 'emblem:calendar', label: 'Weekly', tint: '#5b5e66', bg: 'rgba(91,94,102,0.11)' },
  { id: 'emblem:globe', label: 'Notes', tint: '#48637a', bg: 'rgba(72,99,122,0.11)' },
  { id: 'emblem:note', label: 'Draft', tint: '#6a655a', bg: 'rgba(106,101,90,0.11)' },
];

export const PAGE_EMOJIS = ['✦', '◈', '◇', '○', '◐', '📝', '📚', '🌿', '🧭', '☕', '🎯', '🗂️'];

export function icon(name, size = 16, className = '') {
  const body = PATHS[name] || PATHS.note;
  return `<svg class="vn-icon ${className}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export function renderPageIcon(pageIcon, size = 16, mode = 'sidebar') {
  const val = pageIcon || 'emblem:note';
  if (val.startsWith('emblem:')) {
    const key = val.slice(7);
    const meta = PAGE_EMBLEMS.find((e) => e.id === val) || PAGE_EMBLEMS[PAGE_EMBLEMS.length - 1];
    if (mode === 'hero') {
      return `<span class="vn-hero-emblem" style="--emblem-tint:${meta.tint};--emblem-bg:${meta.bg}">${icon(key, size)}</span>`;
    }
    return `<span class="vn-nav-emblem" style="color:${meta.tint}">${icon(key, size)}</span>`;
  }
  const cls = mode === 'hero' ? 'vn-hero-glyph' : 'vn-nav-glyph';
  const safeText = String(val).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<span class="${cls}" aria-hidden="true">${safeText}</span>`;
}
