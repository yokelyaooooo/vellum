/**
 * glassatelier — 12 Interactive iOS 26 / macOS Tahoe Liquid Glass Components
 * + Harmonized Stage Showcase bento view.
 */

export const COMPONENTS = Object.freeze([
  Object.freeze({ id: 'stage', label: 'Stage', badge: '6 hero' }),
  Object.freeze({ id: 'dock', label: 'Dock', badge: 'macOS' }),
  Object.freeze({ id: 'media', label: 'Media', badge: 'iOS 26' }),
  Object.freeze({ id: 'spotlight', label: 'Spotlight', badge: '⌘K' }),
  Object.freeze({ id: 'weather', label: 'Weather', badge: 'Widget' }),
  Object.freeze({ id: 'notifications', label: 'Stacks', badge: 'iOS 26' }),
  Object.freeze({ id: 'segmented', label: 'Segmented', badge: 'Control' }),
  Object.freeze({ id: 'composer', label: 'Composer', badge: 'AI' }),
  Object.freeze({ id: 'profile', label: 'Profile', badge: 'Bento' }),
  Object.freeze({ id: 'slider', label: 'Slider', badge: 'Physics' }),
  Object.freeze({ id: 'navbar', label: 'Nav Bar', badge: 'Tahoe' }),
  Object.freeze({ id: 'menu', label: 'Menu', badge: 'Popover' }),
  Object.freeze({ id: 'modal', label: 'Sheet', badge: 'Action' }),
]);

const TRACKS = [
  { title: 'Midnight Over Emerald', artist: 'Sierra Ambient', album: 'Lake Tahoe Sessions', duration: 248, art: 'linear-gradient(135deg, #1b4e7a 0%, #4d9bb0 52%, #e8a46c 100%)' },
  { title: 'Refracted Morning', artist: 'Glass Optics Trio', album: 'Cupertino Sketches', duration: 214, art: 'linear-gradient(135deg, #2b82c9 0%, #63cfa8 60%, #f3d28c 100%)' },
  { title: 'Kyoto Lantern Drift', artist: 'Akiro Takahashi', album: 'Autumn Reflections', duration: 282, art: 'linear-gradient(135deg, #5d1814 0%, #cb4d22 58%, #f4bc59 100%)' },
];

const SPOTLIGHT_ITEMS = [
  { icon: 'sparkles', title: 'Apply Clear Ice Material', meta: 'Preset · Refraction 28', kbd: '1' },
  { icon: 'code', title: 'Export SwiftUI .glassEffect()', meta: 'Code Exporter · iOS 26', kbd: 'E' },
  { icon: 'sun', title: 'Switch to Cupertino Daylight', meta: 'Wallpaper · Light Glass', kbd: '2' },
  { icon: 'layers', title: 'Open Stage Showcase', meta: 'View · 6 Hero Components', kbd: 'S' },
  { icon: 'sliders', title: 'Toggle Refraction Filter', meta: 'SVG feDisplacementMap', kbd: 'R' },
  { icon: 'doc', title: 'Copy Pure CSS Tokens', meta: 'Clipboard · CSS Variables', kbd: '⌘C' },
];

const DOCK_APPS = [
  {
    id: 'finder',
    name: 'Finder',
    running: true,
    bg: 'linear-gradient(180deg, #42b0ff 0%, #1d74e8 100%)',
    svg: '<path d="M7.5 10.5v.5m9-.5v.5M12 6.5c0 4-1 6-2.5 7.5h3.5M7.5 15.5c2.2 1.8 6.8 1.8 9 0" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  },
  {
    id: 'safari',
    name: 'Safari',
    running: true,
    bg: 'linear-gradient(180deg, #55c5ff 0%, #1868db 100%)',
    svg: '<circle cx="12" cy="12" r="7.5" stroke="#fff" stroke-width="1.6" fill="none"/><path d="M14.8 9.2l-1.9 4.5-4.5 1.9 1.9-4.5 4.5-1.9z" fill="#fff"/>',
  },
  {
    id: 'messages',
    name: 'Messages',
    running: false,
    bg: 'linear-gradient(180deg, #58e674 0%, #1db947 100%)',
    svg: '<path d="M12 5.5c-4 0-7.2 2.6-7.2 5.8 0 1.6.8 3 2.1 4.1L6 18.5l3.2-1.4c.9.2 1.8.4 2.8.4 4 0 7.2-2.6 7.2-5.8S16 5.5 12 5.5z" fill="#fff"/>',
  },
  {
    id: 'music',
    name: 'Music',
    running: true,
    bg: 'linear-gradient(180deg, #ff6c7c 0%, #e02b47 100%)',
    svg: '<path d="M15.8 6.5l-6.6 1.6v7.1a2 2 0 1 1-1.3-1.9V7l8-2v8.4a2 2 0 1 1-1.3-1.9V6.5z" fill="#fff"/>',
  },
  {
    id: 'photos',
    name: 'Photos',
    running: false,
    bg: 'linear-gradient(180deg, #fefefe 0%, #e6ecf5 100%)',
    svg: '<circle cx="12" cy="8.2" r="3" fill="#ff9f0a" opacity=".9"/><circle cx="15.4" cy="11.2" r="3" fill="#ff453a" opacity=".82"/><circle cx="14" cy="15" r="3" fill="#bf5af2" opacity=".8"/><circle cx="10" cy="15" r="3" fill="#0a84ff" opacity=".8"/><circle cx="8.6" cy="11.2" r="3" fill="#30d158" opacity=".85"/>',
  },
  {
    id: 'notes',
    name: 'Notes',
    running: false,
    bg: 'linear-gradient(180deg, #ffe26a 0%, #f5b400 100%)',
    svg: '<rect x="6.5" y="6" width="11" height="12" rx="2" fill="#fff" opacity=".95"/><path d="M8.8 10h6.4M8.8 12.8h6.4M8.8 15.4h3.8" stroke="#c98d00" stroke-width="1.4" stroke-linecap="round"/>',
  },
  {
    id: 'terminal',
    name: 'Terminal',
    running: true,
    bg: 'linear-gradient(180deg, #3a404d 0%, #151820 100%)',
    svg: '<path d="M7.5 9l3.2 3-3.2 3M12.2 15h4.3" stroke="#70f0b4" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  },
  {
    id: 'atelier',
    name: 'Atelier',
    running: true,
    bg: 'linear-gradient(135deg, #43d3e6 0%, #2478d6 52%, #e6865e 100%)',
    svg: '<path d="M12 5l6 3.5v7L12 19l-6-3.5v-7L12 5z" stroke="#fff" stroke-width="1.6" fill="rgba(255,255,255,0.22)"/><path d="M12 5v14M6 8.5l6 3.5 6-3.5" stroke="#fff" stroke-width="1.3" opacity=".85"/>',
  },
];

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = String(s % 60).padStart(2, '0');
  return `${m}:${r}`;
}

function smallIcon(name) {
  switch (name) {
    case 'sparkles':
      return '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M10 2.5l1.8 4.9 4.9 1.8-4.9 1.8L10 15.9l-1.8-4.9L3.3 9.2l4.9-1.8L10 2.5z" stroke-linejoin="round"/></svg>';
    case 'code':
      return '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7.2 6L3.2 10l4 4M12.8 6l4 4-4 4"/></svg>';
    case 'sun':
      return '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="10" cy="10" r="3.4"/><path d="M10 2.5v1.6M10 15.9v1.6M2.5 10h1.6M15.9 10h1.6M4.7 4.7l1.1 1.1M14.2 14.2l1.1 1.1M15.3 4.7l-1.1 1.1M5.8 14.2l-1.1 1.1"/></svg>';
    case 'layers':
      return '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M10 3l7 3.8-7 3.8-7-3.8L10 3z"/><path d="M3 10.2l7 3.8 7-3.8M3 13.6l7 3.8 7-3.8"/></svg>';
    case 'sliders':
      return '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M3 6h8M15 6h2M3 10h2M9 10h8M3 14h10M17 14h0"/><circle cx="13" cy="6" r="1.8"/><circle cx="7" cy="10" r="1.8"/><circle cx="15" cy="14" r="1.8"/></svg>';
    default:
      return '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M6 3h5l4 4v10a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M11 3v4h4"/></svg>';
  }
}

export function renderDockHTML() {
  const icons = DOCK_APPS.map(
    (app) => `
      <button type="button" class="dock-item" data-dock-app="${app.name}" aria-label="${app.name}" title="${app.name}">
        <span class="dock-icon" style="background: ${app.bg}">
          <svg viewBox="0 0 24 24" aria-hidden="true">${app.svg}</svg>
        </span>
        <span class="dock-tooltip">${app.name}</span>
        ${app.running ? '<span class="dock-dot" aria-hidden="true"></span>' : ''}
      </button>`
  ).join('');

  return `
    <div class="lg-surface dock-shell" data-component="dock" role="toolbar" aria-label="macOS Tahoe Floating Dock">
      <div class="dock-track">${icons}</div>
    </div>`;
}

export function renderMediaHTML(state, compact = false) {
  const track = TRACKS[state.trackIndex % TRACKS.length];
  const progress = Math.round((state.mediaTime / track.duration) * 100);
  const bars = Array.from({ length: 12 }, (_, i) => `<i style="--bar-delay:${(i * 0.09).toFixed(2)}s;--bar-h:${32 + ((i * 29) % 62)}%"></i>`).join('');

  return `
    <article class="lg-surface media-card ${compact ? 'media-compact' : ''} ${state.isPlaying ? 'is-playing' : ''}" data-component="media">
      <div class="media-head">
        <div class="media-art" style="background:${track.art}">
          <span class="media-art-sheen"></span>
          <svg viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.88)" stroke-width="1.6" aria-hidden="true">
            <circle cx="12" cy="12" r="5"/>
            <circle cx="12" cy="12" r="1.4" fill="rgba(255,255,255,0.9)"/>
          </svg>
        </div>
        <div class="media-meta">
          <span class="media-eyebrow">NOW PLAYING · SPATIAL</span>
          <h3 class="media-title">${track.title}</h3>
          <p class="media-artist">${track.artist}</p>
        </div>
        <div class="media-eq" aria-hidden="true">${bars}</div>
      </div>

      <div class="media-scrub">
        <input type="range" class="media-range" data-media-scrub min="0" max="${track.duration}" value="${Math.floor(state.mediaTime)}" aria-label="Track position" style="--scrub:${progress}%" />
        <div class="media-times">
          <span data-media-elapsed>${fmtTime(state.mediaTime)}</span>
          <span>-${fmtTime(track.duration - state.mediaTime)}</span>
        </div>
      </div>

      <div class="media-controls">
        <button type="button" class="media-btn" data-media-action="prev" aria-label="Previous track">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6V6zm3.5 6L18 18V6l-8.5 6z"/></svg>
        </button>
        <button type="button" class="media-btn media-btn-play" data-media-action="toggle" aria-label="${state.isPlaying ? 'Pause' : 'Play'}">
          ${state.isPlaying
            ? '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="5" width="4" height="14" rx="1.4"/><rect x="13.5" y="5" width="4" height="14" rx="1.4"/></svg>'
            : '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.4v13.2a1 1 0 0 0 1.5.86l10.6-6.6a1 1 0 0 0 0-1.72L9.5 4.54A1 1 0 0 0 8 5.4z"/></svg>'}
        </button>
        <button type="button" class="media-btn" data-media-action="next" aria-label="Next track">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M16 6h2v12h-2V6zM6 18l8.5-6L6 6v12z"/></svg>
        </button>
      </div>
    </article>`;
}

export function renderSpotlightHTML(state, compact = false) {
  const query = (state.spotlightQuery || '').trim().toLowerCase();
  const matches = SPOTLIGHT_ITEMS.filter(
    (item) => !query || item.title.toLowerCase().includes(query) || item.meta.toLowerCase().includes(query)
  );
  const rows = (compact ? matches.slice(0, 3) : matches)
    .map(
      (item, idx) => `
      <button type="button" class="spotlight-row ${idx === 0 ? 'is-active' : ''}" data-spotlight-cmd="${item.title}">
        <span class="spotlight-row-icon">${smallIcon(item.icon)}</span>
        <span class="spotlight-row-copy">
          <strong>${item.title}</strong>
          <small>${item.meta}</small>
        </span>
        <kbd>${item.kbd}</kbd>
      </button>`
    )
    .join('');

  return `
    <div class="lg-surface spotlight-card ${compact ? 'spotlight-compact' : ''}" data-component="spotlight">
      <label class="spotlight-input-wrap">
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
          <circle cx="9" cy="9" r="5.5"/><path d="M13.2 13.2L17 17" stroke-linecap="round"/>
        </svg>
        <input type="text" class="spotlight-input" data-spotlight-input value="${(state.spotlightQuery || '').replaceAll('"', '&quot;')}" placeholder="Spotlight Search — presets, SwiftUI, shaders…" aria-label="Spotlight search" />
        <kbd>⌘K</kbd>
      </label>
      ${compact && !query ? '' : `<div class="spotlight-list">${rows || '<p class="spotlight-empty">No matching actions</p>'}</div>`}
    </div>`;
}

export function renderWeatherHTML(compact = false) {
  const hours = [
    { t: 'Now', temp: '22°', icon: 'sun' },
    { t: '16h', temp: '23°', icon: 'sun' },
    { t: '17h', temp: '21°', icon: 'cloud' },
    { t: '18h', temp: '18°', icon: 'cloud' },
    { t: '19h', temp: '15°', icon: 'moon' },
  ];
  const wxIcon = (kind) => {
    if (kind === 'sun') {
      return '<svg viewBox="0 0 24 24" class="wx-mini" aria-hidden="true"><circle cx="12" cy="12" r="5" fill="#ffd257"/><g stroke="#ffd257" stroke-width="1.8" stroke-linecap="round"><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M18.7 5.3l-1.5 1.5M6.8 17.2l-1.5 1.5"/></g></svg>';
    }
    if (kind === 'moon') {
      return '<svg viewBox="0 0 24 24" class="wx-mini" aria-hidden="true"><path d="M16.5 14.5A6.5 6.5 0 0 1 9.5 7.5c0-.6.1-1.2.2-1.7A7 7 0 1 0 18.2 14c-.5.2-1.1.5-1.7.5z" fill="#c7dcff"/></svg>';
    }
    return '<svg viewBox="0 0 24 24" class="wx-mini" aria-hidden="true"><circle cx="9.5" cy="9.5" r="3.4" fill="#ffd257"/><path d="M7.5 17.5h9a3.5 3.5 0 0 0 .3-7 4.6 4.6 0 0 0-8.8-1A3.2 3.2 0 0 0 7.5 17.5z" fill="#f1f5f9"/></svg>';
  };

  return `
    <article class="lg-surface weather-card ${compact ? 'weather-compact' : ''}" data-component="weather">
      <div class="weather-top">
        <div>
          <span class="weather-city">Cupertino <span class="weather-pin">↗</span></span>
          <div class="weather-temp">22°</div>
        </div>
        <div class="weather-glyph" aria-hidden="true">
          <svg viewBox="0 0 64 64">
            <defs>
              <radialGradient id="wxSun" cx="40%" cy="36%" r="60%">
                <stop offset="0%" stop-color="#fff4b8"/>
                <stop offset="55%" stop-color="#ffca45"/>
                <stop offset="100%" stop-color="#f28b1d"/>
              </radialGradient>
              <linearGradient id="wxCloud" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stop-color="#ffffff" stop-opacity="0.98"/>
                <stop offset="100%" stop-color="#d2e4f5" stop-opacity="0.86"/>
              </linearGradient>
            </defs>
            <circle cx="38" cy="24" r="14" fill="url(#wxSun)"/>
            <path d="M18 47h27a9 9 0 0 0 .8-17.96A12 12 0 0 0 22.8 26.2 8.2 8.2 0 0 0 18 47z" fill="url(#wxCloud)"/>
          </svg>
        </div>
      </div>
      <div class="weather-desc-row">
        <span>Partly Sunny</span>
        <span class="weather-hl">H:24° L:13°</span>
      </div>
      <div class="weather-bar"><span style="left:18%;width:54%"></span></div>
      <div class="weather-hours">
        ${hours.slice(0, compact ? 4 : 5).map((h) => `<div><span>${h.t}</span>${wxIcon(h.icon)}<strong>${h.temp}</strong></div>`).join('')}
      </div>
    </article>`;
}

export function renderSegmentedHTML(state) {
  const options = ['Overview', 'Optics', 'Tokens', 'Export'];
  const activeIdx = Math.max(0, Math.min(options.length - 1, state.segmentedIndex || 0));
  return `
    <div class="lg-surface segmented-shell" data-component="segmented" role="tablist" aria-label="View mode">
      <div class="segmented-track" style="--seg-count:${options.length};--seg-index:${activeIdx}">
        <span class="segmented-pill" aria-hidden="true"></span>
        ${options
          .map(
            (opt, idx) => `
          <button type="button" role="tab" aria-selected="${idx === activeIdx}" class="segmented-btn ${idx === activeIdx ? 'is-active' : ''}" data-seg-index="${idx}">
            ${opt}
          </button>`
          )
          .join('')}
      </div>
    </div>`;
}

export function renderNotificationsHTML(state) {
  const all = [
    { app: 'Xcode 26', time: 'now', title: 'SwiftUI Build Succeeded', body: 'GlassEffectContainer rendered at 120 fps on ProMotion.' },
    { app: 'Figma', time: '4m ago', title: 'Maya Chen shared “Tahoe Kit”', body: 'Updated optical rim specular stops & light mode tokens.' },
    { app: 'GitHub', time: '12m ago', title: 'Release v1.0 Ready', body: 'Zero runtime deps · CI green across Node 22 & Pages.' },
  ];
  const visible = all.slice(state.dismissedNotifs || 0);
  if (visible.length === 0) {
    return `
      <div class="notif-empty-wrap" data-component="notifications">
        <div class="lg-surface notif-empty">
          <p>All caught up</p>
          <button type="button" class="lg-pill-btn" data-notif-restore>Restore Stack</button>
        </div>
      </div>`;
  }
  return `
    <div class="notif-stack" data-component="notifications">
      ${visible
        .map(
          (n, i) => `
        <article class="lg-surface notif-card ${i === 0 ? 'is-top' : ''}" style="--stack-i:${i}">
          <div class="notif-head">
            <span class="notif-badge">${n.app[0]}</span>
            <strong>${n.app}</strong>
            <time>${n.time}</time>
            ${i === 0 ? '<button type="button" class="notif-dismiss" data-notif-dismiss aria-label="Dismiss notification">×</button>' : ''}
          </div>
          <h4>${n.title}</h4>
          <p>${n.body}</p>
        </article>`
        )
        .join('')}
    </div>`;
}

export function renderComposerHTML(state) {
  const sent = state.sentMessages || [];
  return `
    <div class="composer-wrap" data-component="composer">
      ${sent.length ? `<div class="composer-echo">${sent.slice(-2).map((m) => `<div class="lg-surface composer-bubble">${m.replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</div>`).join('')}</div>` : ''}
      <form class="lg-surface composer-card" data-composer-form>
        <textarea rows="2" class="composer-input" data-composer-input placeholder="Ask glassatelier to craft a SwiftUI toolbar or CSS sheet…" aria-label="Prompt input"></textarea>
        <div class="composer-bar">
          <div class="composer-chips">
            <button type="button" class="chip-btn" data-composer-chip="iOS 26">iOS 26</button>
            <button type="button" class="chip-btn" data-composer-chip="Refraction">Refraction</button>
            <button type="button" class="chip-btn" data-composer-chip="Light Glass">Light Glass</button>
          </div>
          <button type="submit" class="composer-send" aria-label="Send prompt">
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 15.5V4.5M5.5 9L10 4.5 14.5 9"/></svg>
          </button>
        </div>
      </form>
    </div>`;
}

export function renderProfileHTML(state) {
  return `
    <article class="lg-surface profile-card specular-follow" data-component="profile">
      <div class="profile-head">
        <div class="profile-avatar" aria-hidden="true">
          <svg viewBox="0 0 64 64">
            <defs>
              <linearGradient id="avGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#60d4f0"/>
                <stop offset="52%" stop-color="#2c6ee8"/>
                <stop offset="100%" stop-color="#f09062"/>
              </linearGradient>
            </defs>
            <rect width="64" height="64" rx="20" fill="url(#avGrad)"/>
            <circle cx="32" cy="25" r="10.5" fill="rgba(255,255,255,0.92)"/>
            <path d="M14 54c2.8-10.2 10.2-15 18-15s15.2 4.8 18 15" fill="rgba(255,255,255,0.88)"/>
          </svg>
        </div>
        <div class="profile-id">
          <h3>Elena Lin <span class="verified-dot" title="Verified designer">✓</span></h3>
          <p>Staff Design Engineer · Cupertino</p>
        </div>
        <button type="button" class="lg-pill-btn ${state.following ? 'is-primary' : ''}" data-profile-follow>
          ${state.following ? 'Following' : 'Follow'}
        </button>
      </div>
      <p class="profile-bio">Exploring real-time optical shaders, adaptive light glass materials, and crisp SwiftUI motion curves.</p>
      <div class="profile-stats">
        <div><strong>128</strong><span>Materials</span></div>
        <div><strong>${state.following ? '14.3k' : '14.2k'}</strong><span>Followers</span></div>
        <div><strong>42</strong><span>SwiftUI Kits</span></div>
      </div>
    </article>`;
}

export function renderSliderComponentHTML(state) {
  const val = state.demoSlider ?? 68;
  return `
    <div class="lg-surface slider-demo-card" data-component="slider">
      <div class="slider-demo-head">
        <div>
          <span class="media-eyebrow">OPTICAL INTENSITY</span>
          <h3>Liquid Range Control</h3>
        </div>
        <span class="slider-demo-val" data-demo-slider-val>${val}%</span>
      </div>
      <div class="liquid-range-wrap">
        <div class="liquid-range-track">
          <div class="liquid-range-fill" data-demo-slider-fill style="width:${val}%"></div>
        </div>
        <input type="range" class="liquid-range-input" data-demo-slider min="0" max="100" value="${val}" aria-label="Liquid range slider" />
      </div>
      <div class="slider-ticks"><span>0%</span><span>25%</span><span>50%</span><span>75%</span><span>100%</span></div>
    </div>`;
}

export function renderNavbarHTML(state) {
  const tabs = ['Gallery', 'Materials', 'Tokens'];
  const active = state.navTab ?? 0;
  return `
    <header class="lg-surface navbar-card" data-component="navbar">
      <div class="navbar-left">
        <button type="button" class="nav-icon-btn" aria-label="Back">‹</button>
        <button type="button" class="nav-icon-btn" aria-label="Forward">›</button>
        <span class="nav-breadcrumb">Design System <b>/</b> <strong>Liquid Glass</strong></span>
      </div>
      <nav class="navbar-pills" aria-label="Header navigation">
        ${tabs.map((t, i) => `<button type="button" class="nav-pill ${i === active ? 'is-active' : ''}" data-nav-tab="${i}">${t}</button>`).join('')}
      </nav>
      <div class="navbar-right">
        <button type="button" class="nav-action-btn" data-open-export>Export</button>
      </div>
    </header>`;
}

export function renderMenuHTML() {
  const items = [
    { label: 'Copy Pure CSS', kbd: '⌘C', action: 'copy' },
    { label: 'Duplicate Material', kbd: '⌘D', action: 'dup' },
    { label: 'Export SwiftUI…', kbd: '⇧⌘E', action: 'export' },
    { divider: true },
    { label: 'Toggle Refraction', kbd: 'R', action: 'refract' },
    { label: 'Reset Physics', kbd: '⌥R', action: 'reset', danger: true },
  ];
  return `
    <div class="lg-surface menu-card" data-component="menu" role="menu">
      ${items
        .map((it) =>
          it.divider
            ? '<hr class="menu-divider" />'
            : `<button type="button" role="menuitem" class="menu-item ${it.danger ? 'is-danger' : ''}" data-menu-action="${it.action}">
                <span>${it.label}</span>
                <kbd>${it.kbd}</kbd>
              </button>`
        )
        .join('')}
    </div>`;
}

export function renderModalHTML(state) {
  return `
    <article class="lg-surface modal-card" data-component="modal" role="dialog" aria-label="Publish Material Sheet">
      <div class="modal-badge" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/></svg>
      </div>
      <h3>Ship Tahoe Material</h3>
      <p>Export calibrated CSS custom properties, Tailwind v4 utilities, Framer Motion sheen, and SwiftUI <code>.glassEffect()</code> tokens.</p>
      <div class="modal-actions">
        <button type="button" class="lg-pill-btn is-primary" data-open-export>Open Code Exporter</button>
        <button type="button" class="lg-pill-btn" data-copy-quick>${state.modalCopied ? 'Copied!' : 'Copy CSS Tokens'}</button>
      </div>
    </article>`;
}

/**
 * Render the active Stage Showcase (6 harmonious hero components) or single component view.
 */
export function renderCanvasView(activeId, state) {
  if (activeId === 'stage') {
    return `
      <div class="stage-grid">
        <div class="stage-top-bar">
          ${renderSpotlightHTML(state, true)}
          ${renderSegmentedHTML(state)}
        </div>
        <div class="stage-mid">
          <div class="stage-col-main">
            ${renderMediaHTML(state, true)}
          </div>
          <div class="stage-col-side">
            ${renderWeatherHTML(true)}
            <div class="stage-mini-profile">
              ${renderProfileHTML(state)}
            </div>
          </div>
        </div>
        <div class="stage-dock-row">
          ${renderDockHTML()}
        </div>
      </div>`;
  }

  switch (activeId) {
    case 'dock':
      return `<div class="solo-center">${renderDockHTML()}</div>`;
    case 'media':
      return `<div class="solo-center">${renderMediaHTML(state, false)}</div>`;
    case 'spotlight':
      return `<div class="solo-center">${renderSpotlightHTML(state, false)}</div>`;
    case 'weather':
      return `<div class="solo-center">${renderWeatherHTML(false)}</div>`;
    case 'notifications':
      return `<div class="solo-center">${renderNotificationsHTML(state)}</div>`;
    case 'segmented':
      return `<div class="solo-center solo-wide">${renderSegmentedHTML(state)}</div>`;
    case 'composer':
      return `<div class="solo-center">${renderComposerHTML(state)}</div>`;
    case 'profile':
      return `<div class="solo-center">${renderProfileHTML(state)}</div>`;
    case 'slider':
      return `<div class="solo-center">${renderSliderComponentHTML(state)}</div>`;
    case 'navbar':
      return `<div class="solo-center solo-nav">${renderNavbarHTML(state)}</div>`;
    case 'menu':
      return `<div class="solo-center">${renderMenuHTML()}</div>`;
    case 'modal':
      return `<div class="solo-center">${renderModalHTML(state)}</div>`;
    default:
      return renderCanvasView('stage', state);
  }
}
