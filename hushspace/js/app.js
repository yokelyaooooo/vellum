/**
 * hushspace main UI orchestrator.
 * Connects pure state model, Web Audio procedural engine, and living canvas scenes.
 */

import {
  SCENES,
  CHANNELS,
  PRESETS,
  MODES,
  DEFAULT_STATE,
  applyPreset,
  countActiveChannels,
  detectMatchingPreset,
  formatTime,
  getBreathingPhase,
  getModeById,
  getSceneById,
  getTimerProgress,
  parseStateFromHash,
  resolveEffectiveGlass,
  serializeStateToHash,
} from './state.js';
import { SoundscapeEngine } from './audio-engine.js';
import { SceneRenderer } from './scenes.js';

const RING_RADIUS = 160;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const ICONS = {
  play: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2Z"/></svg>`,
  pause: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.5" y="5" width="4.2" height="14" rx="1.4"/><rect x="13.3" y="5" width="4.2" height="14" rx="1.4"/></svg>`,
  reset: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>`,
  sun: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/></svg>`,
  moon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z"/></svg>`,
  share: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/><path d="m16 6-4-4-4 4"/><path d="M12 2v13"/></svg>`,
  expand: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>`,
  shrink: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/></svg>`,
  sliders: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true"><path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/></svg>`,
  volumeOn: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 5.2a9.5 9.5 0 0 1 0 13.6"/></svg>`,
  volumeOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="m22 9-6 6M16 9l6 6"/></svg>`,
  rain: `<svg class="channel-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M7 13a4.5 4.5 0 0 1 1-8.9A5.5 5.5 0 0 1 18.6 6.5 3.8 3.8 0 0 1 18 14H7"/><path d="m9 17-1 3M13 17l-1 3M17 17l-1 3"/></svg>`,
  thunder: `<svg class="channel-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 14A4.5 4.5 0 0 1 8 5.2 5.4 5.4 0 0 1 18.4 7a3.6 3.6 0 0 1-.4 7"/><path d="m13 12-2.5 5h3L11 22"/></svg>`,
  cafe: `<svg class="channel-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9Z"/><path d="M16 10h2a2.5 2.5 0 0 1 0 5h-2"/><path d="M8 5.5c0-1 1-1.5 1-2.5M12 5.5c0-1 1-1.5 1-2.5"/></svg>`,
  hearth: `<svg class="channel-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21c4.2 0 7-2.8 7-6.8 0-3.2-2.1-5.4-4-8.2-.4 2.1-1.5 3.1-2.5 3.6C12.3 6.8 11 4.6 9.5 3 7.5 6.4 5 9.8 5 14.2 5 18.2 7.8 21 12 21Z"/><path d="M12 21c1.7 0 2.8-1.2 2.8-2.9 0-1.5-1.1-2.6-2.8-4.1-1.7 1.5-2.8 2.6-2.8 4.1 0 1.7 1.1 2.9 2.8 2.9Z"/></svg>`,
  ocean: `<svg class="channel-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 10c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/><path d="M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/></svg>`,
  wind: `<svg class="channel-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 9h11.5a2.5 2.5 0 1 0-2.5-2.5"/><path d="M3 14h15a2.5 2.5 0 1 1-2.5 2.5"/><path d="M3 18.5h7"/></svg>`,
  vinyl: `<svg class="channel-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3a9 9 0 0 1 8.5 6.2" opacity="0.5"/></svg>`,
  binaural: `<svg class="channel-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 12c2.2-5 4.4-5 6.6 0s4.4 5 6.6 0 3.3-3.5 4.8-1"/><path d="M3 12c2.2 4 4.4 4 6.6 0s4.4-4 6.6 0" opacity="0.45"/></svg>`,
};

class HushspaceApp {
  constructor() {
    const initialFromHash = window.location.hash ? parseStateFromHash(window.location.hash) : { ...DEFAULT_STATE, mix: { ...DEFAULT_STATE.mix } };
    this.state = initialFromHash;
    this.audio = new SoundscapeEngine();
    this.renderer = new SceneRenderer(document.getElementById('scene-canvas'), this.state.scene);

    this.timerRunning = false;
    this.timerTotalSeconds = this._getInitialDuration(this.state.mode);
    this.timerRemainingSeconds = this.timerTotalSeconds;
    this.timerLastTick = 0;

    this.breatheRunning = true;
    this.breatheElapsed = 0;
    this.breatheLastTick = performance.now();

    this.mixerVisibleDesktop = true;
    this.mobileMixerOpen = false;
    this.toastTimer = null;
    this._lastPrimaryKey = '';
    this._lastEyebrow = '';
    this._lastDisplay = '';
    this._lastSubtext = '';

    this.dom = {
      shell: document.getElementById('app-shell'),
      sceneName: document.getElementById('active-scene-name'),
      statusDot: document.getElementById('audio-status-dot'),
      btnGlass: document.getElementById('btn-glass-toggle'),
      btnShare: document.getElementById('btn-share'),
      btnFullscreen: document.getElementById('btn-fullscreen'),
      btnMixerToggle: document.getElementById('btn-mixer-toggle'),
      modeSwitcher: document.getElementById('mode-switcher'),
      ringShell: document.getElementById('focus-ring-shell'),
      ringTicks: document.getElementById('ring-ticks'),
      ringProgress: document.getElementById('ring-progress'),
      ringProgressGlow: document.getElementById('ring-progress-glow'),
      ringTip: document.getElementById('ring-tip'),
      orbWrap: document.getElementById('breathing-orb-wrap'),
      ringEyebrow: document.getElementById('ring-eyebrow'),
      ringDisplay: document.getElementById('ring-display'),
      ringSubtext: document.getElementById('ring-subtext'),
      btnPrimary: document.getElementById('btn-primary-action'),
      btnReset: document.getElementById('btn-reset'),
      captionHint: document.getElementById('caption-hint'),
      captionLayers: document.getElementById('caption-layers'),
      mixerCount: document.getElementById('mixer-active-count'),
      btnClearMix: document.getElementById('btn-clear-mix'),
      mixerChannels: document.getElementById('mixer-channels'),
      masterSlider: document.getElementById('master-volume'),
      masterValue: document.getElementById('master-volume-value'),
      dockScenes: document.getElementById('dock-scenes'),
      dockPresets: document.getElementById('dock-presets'),
      dockPlay: document.getElementById('dock-play'),
      dockMute: document.getElementById('dock-mute'),
      dockGlass: document.getElementById('dock-glass'),
      dockShare: document.getElementById('dock-share'),
      dockFullscreen: document.getElementById('dock-fullscreen'),
      backdrop: document.getElementById('sheet-backdrop'),
      toast: document.getElementById('toast'),
    };

    this._buildRingTicks();
    this._buildChannelRows();
    this._buildDockScenes();
    this._buildDockPresets();
    this._bindEvents();

    // Sync initial audio levels without triggering autoplay
    this.audio.setBinauralBand(this.state.binauralBand);
    this.audio.setMasterVolume(this.state.masterVolume);
    this.audio.setMuted(this.state.muted);
    this.audio.applyMix(this.state.mix);

    this._renderAll();
    this.renderer.start();

    this._loop = this._loop.bind(this);
    this.rafId = window.requestAnimationFrame(this._loop);
  }

  _getInitialDuration(modeId) {
    const m = getModeById(modeId);
    return m.durationSeconds > 0 ? m.durationSeconds : 25 * 60;
  }

  _buildRingTicks() {
    const ns = 'http://www.w3.org/2000/svg';
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 60; i += 1) {
      const angle = (i / 60) * Math.PI * 2;
      const major = i % 5 === 0;
      const rOuter = 175;
      const rInner = major ? 168 : 171.5;
      const line = document.createElementNS(ns, 'line');
      line.setAttribute('x1', (180 + Math.cos(angle) * rInner).toFixed(2));
      line.setAttribute('y1', (180 + Math.sin(angle) * rInner).toFixed(2));
      line.setAttribute('x2', (180 + Math.cos(angle) * rOuter).toFixed(2));
      line.setAttribute('y2', (180 + Math.sin(angle) * rOuter).toFixed(2));
      line.setAttribute('stroke-width', major ? '1.6' : '0.9');
      line.setAttribute('class', 'ring-tick');
      line.setAttribute('opacity', major ? '0.78' : '0.36');
      frag.appendChild(line);
    }
    this.dom.ringTicks.appendChild(frag);
    this.dom.ringProgress.style.strokeDasharray = `${RING_CIRCUMFERENCE}`;
    this.dom.ringProgressGlow.style.strokeDasharray = `${RING_CIRCUMFERENCE}`;
  }

  _buildChannelRows() {
    const frag = document.createDocumentFragment();
    this.channelEls = new Map();

    for (const ch of CHANNELS) {
      const row = document.createElement('div');
      row.className = 'channel-row';
      row.dataset.channel = ch.id;

      const bandToggleHtml = ch.id === 'binaural'
        ? `<span class="band-toggle" role="group" aria-label="Binaural frequency">
            <button type="button" class="band-btn" data-band="alpha">α 10</button>
            <button type="button" class="band-btn" data-band="theta">θ 6</button>
          </span>`
        : '';

      row.innerHTML = `
        <div class="channel-top">
          <div class="channel-info">
            ${ICONS[ch.id] || ICONS.rain}
            <span class="channel-name">${ch.label}</span>
          </div>
          <div class="channel-meta">
            ${bandToggleHtml}
            <span class="channel-value" data-value="${ch.id}">0%</span>
          </div>
        </div>
        <div class="pill-slider-wrap">
          <input
            type="range"
            class="pill-slider"
            min="0"
            max="100"
            step="1"
            value="0"
            data-slider="${ch.id}"
            aria-label="${ch.label} volume"
          />
        </div>
      `;

      const slider = row.querySelector(`[data-slider="${ch.id}"]`);
      const valueEl = row.querySelector(`[data-value="${ch.id}"]`);
      slider.addEventListener('input', () => {
        const val = Number(slider.value);
        this.state.mix[ch.id] = val;
        this.state.preset = detectMatchingPreset(this.state);
        this.audio.setChannelVolume(ch.id, val);
        this._syncUrlHash();
        this._renderMixer();
        this._renderPresets();
        this._renderCaption();
      });

      if (ch.id === 'binaural') {
        row.querySelectorAll('.band-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            this.state.binauralBand = btn.dataset.band === 'theta' ? 'theta' : 'alpha';
            this.audio.setBinauralBand(this.state.binauralBand);
            this.state.preset = detectMatchingPreset(this.state);
            this._syncUrlHash();
            this._renderMixer();
            this._renderPresets();
          });
        });
      }

      this.channelEls.set(ch.id, { row, slider, valueEl });
      frag.appendChild(row);
    }

    this.dom.mixerChannels.appendChild(frag);
  }

  _buildDockScenes() {
    const frag = document.createDocumentFragment();
    this.sceneBtns = new Map();
    for (const s of SCENES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'scene-orb';
      btn.title = s.label;
      btn.setAttribute('aria-label', `Switch to ${s.label} scene`);
      btn.style.setProperty('--swatch', s.swatch);
      btn.dataset.scene = s.id;
      btn.addEventListener('click', () => this.setScene(s.id));
      this.sceneBtns.set(s.id, btn);
      frag.appendChild(btn);
    }
    this.dom.dockScenes.appendChild(frag);
  }

  _buildDockPresets() {
    const frag = document.createDocumentFragment();
    this.presetBtns = new Map();
    for (const p of PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-pill';
      btn.textContent = p.label;
      btn.dataset.preset = p.id;
      btn.addEventListener('click', () => this.selectPreset(p.id));
      this.presetBtns.set(p.id, btn);
      frag.appendChild(btn);
    }
    this.dom.dockPresets.appendChild(frag);
  }

  _bindEvents() {
    // Mode switcher
    this.dom.modeSwitcher.querySelectorAll('.mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => this.setMode(btn.dataset.mode));
    });

    // Primary focus ring action & reset
    this.dom.btnPrimary.addEventListener('click', () => this._handlePrimaryAction());
    this.dom.btnReset.addEventListener('click', () => this._handleReset());

    // Mixer controls
    this.dom.btnClearMix.addEventListener('click', () => {
      for (const ch of CHANNELS) {
        this.state.mix[ch.id] = 0;
        this.audio.setChannelVolume(ch.id, 0);
      }
      this.state.preset = 'custom';
      this._syncUrlHash();
      this._renderMixer();
      this._renderPresets();
      this._renderCaption();
      this._showToast('Soundscape cleared');
    });

    this.dom.masterSlider.addEventListener('input', () => {
      const val = Number(this.dom.masterSlider.value);
      this.state.masterVolume = val;
      if (this.state.muted && val > 0) this.state.muted = false;
      this.audio.setMasterVolume(val);
      this.audio.setMuted(this.state.muted);
      this._syncUrlHash();
      this._renderMaster();
      this._renderActionIcons();
    });

    // Top bar & dock utility buttons
    const toggleGlass = () => this.toggleGlass();
    const shareLink = () => this.shareMood();
    const toggleFs = () => this.toggleFullscreen();

    this.dom.btnGlass.addEventListener('click', toggleGlass);
    this.dom.dockGlass.addEventListener('click', toggleGlass);
    this.dom.btnShare.addEventListener('click', shareLink);
    this.dom.dockShare.addEventListener('click', shareLink);
    this.dom.btnFullscreen.addEventListener('click', toggleFs);
    this.dom.dockFullscreen.addEventListener('click', toggleFs);
    this.dom.btnMixerToggle.addEventListener('click', () => this.toggleMixer());
    this.dom.backdrop.addEventListener('click', () => this._closeMobileMixer());

    this.dom.dockPlay.addEventListener('click', () => this.toggleAudio());
    this.dom.dockMute.addEventListener('click', () => this.toggleMute());

    document.addEventListener('fullscreenchange', () => this._renderActionIcons());

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        this._handlePrimaryAction();
      } else if (e.key.toLowerCase() === 'm') {
        this.toggleMute();
      } else if (e.key.toLowerCase() === 'f') {
        this.toggleFullscreen();
      } else if (e.key.toLowerCase() === 'g') {
        this.toggleGlass();
      } else if (e.key === 'Escape' && this.mobileMixerOpen) {
        this._closeMobileMixer();
      } else if (['1', '2', '3', '4', '5'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (SCENES[idx]) this.setScene(SCENES[idx].id);
      }
    });

    window.addEventListener('hashchange', () => {
      const next = parseStateFromHash(window.location.hash);
      this.state = next;
      this.renderer.setScene(this.state.scene);
      this.audio.setBinauralBand(this.state.binauralBand);
      this.audio.setMasterVolume(this.state.masterVolume);
      this.audio.setMuted(this.state.muted);
      this.audio.applyMix(this.state.mix);
      this._renderAll();
    });
  }

  _isMobile() {
    return window.matchMedia('(max-width: 960px)').matches;
  }

  _syncUrlHash() {
    const hash = serializeStateToHash(this.state);
    if (window.location.hash !== hash) {
      window.history.replaceState(null, '', hash);
    }
  }

  setScene(sceneId) {
    if (!SCENES.some((s) => s.id === sceneId)) return;
    this.state.scene = sceneId;
    // Let auto glass tint harmonize naturally with bright Morning Forest
    this.state.glass = 'auto';
    this.renderer.setScene(sceneId);
    this._syncUrlHash();
    this._renderTheme();
    this._renderScenes();
    this._renderActionIcons();
  }

  setMode(modeId) {
    if (!MODES.some((m) => m.id === modeId)) return;
    this.state.mode = modeId;
    if (modeId === 'focus' || modeId === 'flow') {
      this.timerRunning = false;
      this.timerTotalSeconds = this._getInitialDuration(modeId);
      this.timerRemainingSeconds = this.timerTotalSeconds;
    } else if (modeId === 'breathe') {
      this.breatheElapsed = 0;
      this.breatheLastTick = performance.now();
    }
    this._syncUrlHash();
    this._renderModes();
    this._renderRingState();
    this._renderCaption();
  }

  selectPreset(presetId) {
    const next = applyPreset(this.state, presetId);
    this.state = next;
    this.state.glass = 'auto';
    this.renderer.setScene(this.state.scene);
    this.audio.setBinauralBand(this.state.binauralBand);
    this.audio.applyMix(this.state.mix);
    if (this.state.mode === 'focus' || this.state.mode === 'flow') {
      this.timerRunning = false;
      this.timerTotalSeconds = this._getInitialDuration(this.state.mode);
      this.timerRemainingSeconds = this.timerTotalSeconds;
    }
    if (this.state.mode === 'breathe') {
      this.breatheElapsed = 0;
      this.breatheLastTick = performance.now();
    }
    this._syncUrlHash();
    this._renderAll();
    const presetObj = PRESETS.find((p) => p.id === presetId);
    if (presetObj) this._showToast(`${presetObj.label} preset loaded`);
  }

  toggleGlass() {
    const effective = resolveEffectiveGlass(this.state.glass, this.state.scene);
    this.state.glass = effective === 'light' ? 'dark' : 'light';
    this._syncUrlHash();
    this._renderTheme();
    this._renderActionIcons();
    this._showToast(this.state.glass === 'light' ? 'Light Glass enabled' : 'Dark Glass enabled');
  }

  toggleMixer() {
    if (this._isMobile()) {
      this.mobileMixerOpen = !this.mobileMixerOpen;
      this.dom.shell.classList.toggle('mobile-mixer-open', this.mobileMixerOpen);
      this.dom.btnMixerToggle.classList.toggle('is-active', this.mobileMixerOpen);
      this.dom.btnMixerToggle.setAttribute('aria-expanded', String(this.mobileMixerOpen));
    } else {
      this.mixerVisibleDesktop = !this.mixerVisibleDesktop;
      this.dom.shell.classList.toggle('mixer-hidden', !this.mixerVisibleDesktop);
      this.dom.btnMixerToggle.classList.toggle('is-active', this.mixerVisibleDesktop);
      this.dom.btnMixerToggle.setAttribute('aria-expanded', String(this.mixerVisibleDesktop));
    }
  }

  _closeMobileMixer() {
    this.mobileMixerOpen = false;
    this.dom.shell.classList.remove('mobile-mixer-open');
    this.dom.btnMixerToggle.classList.remove('is-active');
    this.dom.btnMixerToggle.setAttribute('aria-expanded', 'false');
  }

  async toggleAudio() {
    const nowPlaying = await this.audio.toggle(
      this.state.mix,
      this.state.masterVolume,
      this.state.muted,
      this.state.binauralBand
    );
    if (nowPlaying && this.state.muted) {
      this.state.muted = false;
      this.audio.setMuted(false);
    }
    this._renderActionIcons();
    this._renderCaption();
    this._renderRingState();
  }

  toggleMute() {
    this.state.muted = !this.state.muted;
    this.audio.setMuted(this.state.muted);
    this._syncUrlHash();
    this._renderActionIcons();
    this._showToast(this.state.muted ? 'Sound muted' : 'Sound unmuted');
  }

  async _handlePrimaryAction() {
    if (this.state.mode === 'focus' || this.state.mode === 'flow') {
      if (this.timerRemainingSeconds <= 0) {
        this.timerRemainingSeconds = this.timerTotalSeconds;
      }
      this.timerRunning = !this.timerRunning;
      this.timerLastTick = performance.now();
      if (this.timerRunning && !this.audio.isPlaying && countActiveChannels(this.state.mix) > 0) {
        await this.audio.play();
      } else if (!this.timerRunning && this.audio.isPlaying) {
        this.audio.pause();
      }
    } else if (this.state.mode === 'breathe') {
      this.breatheRunning = !this.breatheRunning;
      this.breatheLastTick = performance.now();
      if (this.breatheRunning && !this.audio.isPlaying && countActiveChannels(this.state.mix) > 0) {
        await this.audio.play();
      }
    } else {
      await this.toggleAudio();
    }
    this._renderActionIcons();
    this._renderRingState();
    this._renderCaption();
  }

  _handleReset() {
    if (this.state.mode === 'focus' || this.state.mode === 'flow') {
      this.timerRunning = false;
      this.timerRemainingSeconds = this.timerTotalSeconds;
    } else if (this.state.mode === 'breathe') {
      this.breatheElapsed = 0;
      this.breatheLastTick = performance.now();
    }
    this._renderRingState();
  }

  async shareMood() {
    const hash = serializeStateToHash(this.state);
    window.history.replaceState(null, '', hash);
    const shareUrl = `${window.location.origin}${window.location.pathname}${hash}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      this._showToast('Room link copied to clipboard');
    } catch {
      this._showToast('Shareable link updated in address bar');
    }
  }

  toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  _showToast(message) {
    this.dom.toast.textContent = message;
    this.dom.toast.classList.add('is-visible');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.dom.toast.classList.remove('is-visible');
    }, 2200);
  }

  _setRingProgress(fraction) {
    const clamped = Math.max(0, Math.min(1, fraction));
    const offset = RING_CIRCUMFERENCE * (1 - clamped);
    this.dom.ringProgress.style.strokeDashoffset = `${offset}`;
    this.dom.ringProgressGlow.style.strokeDashoffset = `${offset}`;
    if (clamped <= 0.004) {
      this.dom.ringTip.style.opacity = '0';
    } else {
      const angle = clamped * Math.PI * 2;
      this.dom.ringTip.setAttribute('cx', (180 + Math.cos(angle) * RING_RADIUS).toFixed(2));
      this.dom.ringTip.setAttribute('cy', (180 + Math.sin(angle) * RING_RADIUS).toFixed(2));
      this.dom.ringTip.style.opacity = '1';
    }
  }

  _renderTheme() {
    const scene = getSceneById(this.state.scene);
    const effectiveGlass = resolveEffectiveGlass(this.state.glass, this.state.scene);
    this.dom.shell.dataset.glass = effectiveGlass;
    this.dom.shell.dataset.scene = scene.id;
    this.dom.shell.style.setProperty('--accent', scene.accent);
    this.dom.shell.style.setProperty('--accent-soft', scene.accentSoft);
    this.dom.shell.style.setProperty('--accent-glow', scene.glow);
    this.dom.sceneName.textContent = scene.label;
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.content = effectiveGlass === 'light' ? '#ddebd2' : '#071e30';
    }
  }

  _renderScenes() {
    for (const [id, btn] of this.sceneBtns) {
      const active = id === this.state.scene;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
  }

  _renderPresets() {
    for (const [id, btn] of this.presetBtns) {
      const active = id === this.state.preset;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
  }

  _renderModes() {
    this.dom.modeSwitcher.querySelectorAll('.mode-btn').forEach((btn) => {
      const active = btn.dataset.mode === this.state.mode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    this.dom.ringShell.dataset.mode = this.state.mode;
  }

  _renderMixer() {
    const activeCount = countActiveChannels(this.state.mix);
    this.dom.mixerCount.textContent = `${activeCount} active`;
    for (const ch of CHANNELS) {
      const val = this.state.mix[ch.id] ?? 0;
      const entry = this.channelEls.get(ch.id);
      if (!entry) continue;
      entry.slider.value = String(val);
      entry.slider.style.setProperty('--fill', `${val}%`);
      entry.valueEl.textContent = `${val}%`;
      entry.row.classList.toggle('is-active', val > 0);
      if (ch.id === 'binaural') {
        entry.row.querySelectorAll('.band-btn').forEach((btn) => {
          btn.classList.toggle('is-active', btn.dataset.band === this.state.binauralBand);
        });
      }
    }
  }

  _renderMaster() {
    const v = this.state.masterVolume;
    this.dom.masterSlider.value = String(v);
    this.dom.masterSlider.style.setProperty('--fill', `${v}%`);
    this.dom.masterValue.textContent = `${v}%`;
  }

  _renderActionIcons() {
    const effectiveGlass = resolveEffectiveGlass(this.state.glass, this.state.scene);
    const glassIcon = effectiveGlass === 'light' ? ICONS.moon : ICONS.sun;
    const fsIcon = document.fullscreenElement ? ICONS.shrink : ICONS.expand;
    const muteIcon = this.state.muted ? ICONS.volumeOff : ICONS.volumeOn;

    this.dom.btnGlass.innerHTML = glassIcon;
    this.dom.dockGlass.innerHTML = glassIcon;
    this.dom.btnShare.innerHTML = ICONS.share;
    this.dom.dockShare.innerHTML = ICONS.share;
    this.dom.btnFullscreen.innerHTML = fsIcon;
    this.dom.dockFullscreen.innerHTML = fsIcon;
    this.dom.btnMixerToggle.innerHTML = ICONS.sliders;
    this.dom.dockMute.innerHTML = muteIcon;
    this.dom.dockMute.classList.toggle('is-active', this.state.muted);

    this.dom.dockPlay.innerHTML = this.audio.isPlaying ? ICONS.pause : ICONS.play;
    this.dom.dockPlay.classList.toggle('is-playing', this.audio.isPlaying);
    this.dom.statusDot.classList.toggle('is-playing', this.audio.isPlaying && !this.state.muted);
    this.dom.btnReset.innerHTML = ICONS.reset;
  }

  _renderCaption() {
    const count = countActiveChannels(this.state.mix);
    this.dom.captionHint.textContent = this.audio.isPlaying ? 'Soundscape playing' : 'Space to play';
    this.dom.captionLayers.textContent = count === 1 ? '1 sound layer' : `${count} sound layers`;
  }

  _setRingText(eyebrow, display, subtext, primaryKey, primaryIcon, primaryLabel, showReset) {
    if (eyebrow !== this._lastEyebrow) {
      this._lastEyebrow = eyebrow;
      this.dom.ringEyebrow.textContent = eyebrow;
    }
    if (display !== this._lastDisplay) {
      this._lastDisplay = display;
      this.dom.ringDisplay.textContent = display;
    }
    if (subtext !== this._lastSubtext) {
      this._lastSubtext = subtext;
      this.dom.ringSubtext.textContent = subtext;
    }
    if (primaryKey !== this._lastPrimaryKey) {
      this._lastPrimaryKey = primaryKey;
      this.dom.btnPrimary.innerHTML = `${primaryIcon}<span>${primaryLabel}</span>`;
    }
    this.dom.btnReset.classList.toggle('is-hidden', !showReset);
  }

  _renderRingState() {
    const mode = this.state.mode;
    this.dom.ringShell.classList.toggle('is-active', this.timerRunning || this.audio.isPlaying || mode === 'breathe');

    if (mode === 'focus' || mode === 'flow') {
      const progress = getTimerProgress(this.timerRemainingSeconds, this.timerTotalSeconds);
      const eyebrow = mode === 'focus' ? 'DEEP FOCUS' : 'FLOW STATE';
      const display = formatTime(this.timerRemainingSeconds);
      let subtext = 'Ready when you are';
      if (this.timerRemainingSeconds <= 0) {
        subtext = 'Session complete — take a breath';
      } else if (this.timerRunning) {
        subtext = this.audio.isPlaying ? 'Ambient audio active' : 'Stay gently present';
      } else if (this.timerRemainingSeconds < this.timerTotalSeconds) {
        subtext = 'Paused';
      }
      const label = this.timerRunning
        ? 'Pause'
        : (this.timerRemainingSeconds < this.timerTotalSeconds && this.timerRemainingSeconds > 0 ? 'Resume' : 'Begin');
      this._setRingText(eyebrow, display, subtext, `${mode}-${label}`, this.timerRunning ? ICONS.pause : ICONS.play, label, true);
      // Subtle ambient starter ring preview when untouched so it glows optically
      this._setRingProgress(progress > 0 ? progress : 0.72);
      if (progress === 0) {
        this.dom.ringProgress.style.opacity = '0.32';
        this.dom.ringProgressGlow.style.opacity = '0.18';
        this.dom.ringTip.style.opacity = '0';
      } else {
        this.dom.ringProgress.style.opacity = '1';
        this.dom.ringProgressGlow.style.opacity = '0.38';
      }
    } else if (mode === 'breathe') {
      const p = getBreathingPhase(this.breatheElapsed);
      const label = this.breatheRunning ? 'Pause' : 'Resume';
      this._setRingText(
        `${p.label.toUpperCase()} · CYCLE ${p.cycleCount}`,
        String(p.phaseRemaining),
        p.hint,
        `breathe-${label}`,
        this.breatheRunning ? ICONS.pause : ICONS.play,
        label,
        true
      );
      this.dom.orbWrap.style.setProperty('--orb-scale', String(p.orbScale));
      this.dom.ringProgress.style.opacity = '1';
      this.dom.ringProgressGlow.style.opacity = '0.38';
      this._setRingProgress(p.phaseProgress);
    } else {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const dateStr = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
      const label = this.audio.isPlaying ? 'Pause' : 'Listen';
      this._setRingText(
        dateStr.toUpperCase(),
        `${hh}:${mm}`,
        this.audio.isPlaying ? 'Soundscape playing' : 'Ambient clock',
        `clock-${label}`,
        this.audio.isPlaying ? ICONS.pause : ICONS.play,
        label,
        false
      );
      this.dom.ringProgress.style.opacity = '1';
      this.dom.ringProgressGlow.style.opacity = '0.32';
      this._setRingProgress((now.getSeconds() + now.getMilliseconds() / 1000) / 60);
    }
  }

  _renderAll() {
    this._renderTheme();
    this._renderScenes();
    this._renderPresets();
    this._renderModes();
    this._renderMixer();
    this._renderMaster();
    this._renderActionIcons();
    this._renderCaption();
    this._renderRingState();
  }

  _loop(now) {
    if ((this.state.mode === 'focus' || this.state.mode === 'flow') && this.timerRunning) {
      const dt = (now - this.timerLastTick) / 1000;
      this.timerLastTick = now;
      this.timerRemainingSeconds = Math.max(0, this.timerRemainingSeconds - dt);
      if (this.timerRemainingSeconds <= 0) {
        this.timerRunning = false;
        this._showToast('Session complete');
      }
      this._renderRingState();
    } else if (this.state.mode === 'breathe') {
      if (this.breatheRunning) {
        const dt = (now - this.breatheLastTick) / 1000;
        this.breatheElapsed += dt;
      }
      this.breatheLastTick = now;
      this._renderRingState();
    } else if (this.state.mode === 'clock') {
      this._renderRingState();
    }

    this.rafId = window.requestAnimationFrame(this._loop);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.__hushspace = new HushspaceApp();
});
