/**
 * Pure procedural Web Audio API soundscape engine for hushspace.
 * Zero external audio files — 100% offline synthesis with click-free gain ramping.
 */

import { CHANNELS, clamp } from './state.js';

function createPinkNoiseBuffer(ctx, durationSeconds = 4) {
  const length = Math.floor(ctx.sampleRate * durationSeconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch += 1) {
    const data = buffer.getChannelData(ch);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
      b6 = white * 0.115926;
    }
    // Gentle crossfade at seam to avoid loop click
    const fade = Math.min(2048, Math.floor(length * 0.05));
    for (let i = 0; i < fade; i += 1) {
      const t = i / fade;
      data[length - fade + i] = data[length - fade + i] * (1 - t) + data[i] * t;
    }
  }
  return buffer;
}

function createBrownNoiseBuffer(ctx, durationSeconds = 5) {
  const length = Math.floor(ctx.sampleRate * durationSeconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch += 1) {
    const data = buffer.getChannelData(ch);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 1.4;
    }
    const fade = Math.min(2400, Math.floor(length * 0.05));
    for (let i = 0; i < fade; i += 1) {
      const t = i / fade;
      data[length - fade + i] = data[length - fade + i] * (1 - t) + data[i] * t;
    }
  }
  return buffer;
}

function createVinylCrackleBuffer(ctx, durationSeconds = 6) {
  const length = Math.floor(ctx.sampleRate * durationSeconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch += 1) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i += 1) {
      let sample = (Math.random() * 2 - 1) * 0.008;
      // Sparse delicate dust ticks
      if (Math.random() < 0.00045) {
        const amp = 0.08 + Math.random() * 0.24;
        sample += (Math.random() > 0.5 ? 1 : -1) * amp;
        if (i + 1 < length) data[i + 1] += sample * -0.4;
      }
      data[i] += sample;
    }
  }
  return buffer;
}

function createLoopingSource(ctx, buffer, playbackRate = 1) {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.playbackRate.value = playbackRate;
  return source;
}

export class SoundscapeEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.limiter = null;
    this.channelGains = new Map();
    this.channelLevels = Object.fromEntries(CHANNELS.map((ch) => [ch.id, 0]));
    this.masterVolume = 0.78;
    this.muted = false;
    this.isPlaying = false;
    this.binauralBand = 'alpha';
    this.binauralOscs = null;
    this.timers = [];
    this.pinkBuffer = null;
    this.brownBuffer = null;
    this.vinylBuffer = null;
    this.initialized = false;
  }

  ensureContext() {
    if (this.initialized) return true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    // Gentle compressor to keep stacked soundscapes silky & distortion-free
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.knee.value = 18;
    limiter.ratio.value = 4;
    limiter.attack.value = 0.02;
    limiter.release.value = 0.24;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;

    masterGain.connect(limiter);
    limiter.connect(ctx.destination);

    this.masterGain = masterGain;
    this.limiter = limiter;

    this.pinkBuffer = createPinkNoiseBuffer(ctx, 4.5);
    this.brownBuffer = createBrownNoiseBuffer(ctx, 5.5);
    this.vinylBuffer = createVinylCrackleBuffer(ctx, 6);

    for (const ch of CHANNELS) {
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(masterGain);
      this.channelGains.set(ch.id, gain);
    }

    this._buildSoftRain(this.channelGains.get('rain'));
    this._buildDistantThunder(this.channelGains.get('thunder'));
    this._buildCafeMurmur(this.channelGains.get('cafe'));
    this._buildFireplace(this.channelGains.get('hearth'));
    this._buildOceanSurf(this.channelGains.get('ocean'));
    this._buildForestWind(this.channelGains.get('wind'));
    this._buildVinyl(this.channelGains.get('vinyl'));
    this._buildBinaural(this.channelGains.get('binaural'));

    this.initialized = true;
    return true;
  }

  _buildSoftRain(out) {
    const ctx = this.ctx;
    const base = createLoopingSource(ctx, this.pinkBuffer, 1.0);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1750;
    lp.Q.value = 0.65;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 180;

    const shimmer = createLoopingSource(ctx, this.pinkBuffer, 1.38);
    const shimmerBP = ctx.createBiquadFilter();
    shimmerBP.type = 'bandpass';
    shimmerBP.frequency.value = 3200;
    shimmerBP.Q.value = 1.1;
    const shimmerGain = ctx.createGain();
    shimmerGain.gain.value = 0.22;

    base.connect(hp);
    hp.connect(lp);
    lp.connect(out);

    shimmer.connect(shimmerBP);
    shimmerBP.connect(shimmerGain);
    shimmerGain.connect(out);

    base.start();
    shimmer.start();

    // Stochastic droplet pings
    const scheduleDrop = () => {
      if (!this.ctx) return;
      if (this.isPlaying && !this.muted && this.channelLevels.rain > 0.02) {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        const pan = ctx.createStereoPanner();
        const freq = 900 + Math.random() * 1800;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.45, now + 0.045);
        pan.pan.value = Math.random() * 1.6 - 0.8;
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(0.028 * Math.random(), now + 0.005);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
        osc.connect(env);
        env.connect(pan);
        pan.connect(out);
        osc.start(now);
        osc.stop(now + 0.09);
      }
      const nextMs = 110 + Math.random() * 340;
      const id = window.setTimeout(scheduleDrop, nextMs);
      this.timers.push(id);
    };
    scheduleDrop();
  }

  _buildDistantThunder(out) {
    const ctx = this.ctx;
    const rumble = createLoopingSource(ctx, this.brownBuffer, 0.72);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 95;
    lp.Q.value = 1.4;

    const swellGain = ctx.createGain();
    swellGain.gain.value = 0.28;

    const lfo = ctx.createOscillator();
    const lfoDepth = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.055;
    lfoDepth.gain.value = 32;
    lfo.connect(lfoDepth);
    lfoDepth.connect(lp.frequency);

    rumble.connect(lp);
    lp.connect(swellGain);
    swellGain.connect(out);

    rumble.start();
    lfo.start();

    // Occasional distant rolling thunder swells
    const scheduleRoll = () => {
      if (!this.ctx) return;
      if (this.isPlaying && !this.muted && this.channelLevels.thunder > 0.02) {
        const now = ctx.currentTime;
        const src = ctx.createBufferSource();
        src.buffer = this.brownBuffer;
        src.playbackRate.value = 0.55 + Math.random() * 0.25;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(75, now);
        filter.frequency.linearRampToValueAtTime(165 + Math.random() * 75, now + 0.9);
        filter.frequency.exponentialRampToValueAtTime(52, now + 4.8);
        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(0.85, now + 0.85);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 5.2);
        const pan = ctx.createStereoPanner();
        pan.pan.value = Math.random() * 1.4 - 0.7;
        src.connect(filter);
        filter.connect(env);
        env.connect(pan);
        pan.connect(out);
        src.start(now);
        src.stop(now + 5.4);
      }
      const nextMs = 6500 + Math.random() * 10500;
      const id = window.setTimeout(scheduleRoll, nextMs);
      this.timers.push(id);
    };
    scheduleRoll();
  }

  _buildCafeMurmur(out) {
    const ctx = this.ctx;
    const formants = [
      { freq: 340, q: 2.2, lfoHz: 0.17, depth: 85, gain: 0.48, rate: 0.92 },
      { freq: 720, q: 2.6, lfoHz: 0.23, depth: 160, gain: 0.36, rate: 1.07 },
      { freq: 1420, q: 3.1, lfoHz: 0.13, depth: 240, gain: 0.2, rate: 1.24 },
    ];
    for (const f of formants) {
      const src = createLoopingSource(ctx, this.pinkBuffer, f.rate);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f.freq;
      bp.Q.value = f.q;
      const lfo = ctx.createOscillator();
      const lfoDepth = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = f.lfoHz;
      lfoDepth.gain.value = f.depth;
      lfo.connect(lfoDepth);
      lfoDepth.connect(bp.frequency);
      const g = ctx.createGain();
      g.gain.value = f.gain;
      src.connect(bp);
      bp.connect(g);
      g.connect(out);
      src.start();
      lfo.start();
    }

    // Subtle occasional porcelain cup clink
    const scheduleClink = () => {
      if (!this.ctx) return;
      if (this.isPlaying && !this.muted && this.channelLevels.cafe > 0.08) {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const env = ctx.createGain();
        const pan = ctx.createStereoPanner();
        const baseFreq = 2250 + Math.random() * 1100;
        osc.type = 'sine';
        osc.frequency.value = baseFreq;
        overtone.type = 'sine';
        overtone.frequency.value = baseFreq * 2.13;
        pan.pan.value = Math.random() * 1.4 - 0.7;
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(0.022, now + 0.004);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
        osc.connect(env);
        overtone.connect(env);
        env.connect(pan);
        pan.connect(out);
        osc.start(now);
        overtone.start(now);
        osc.stop(now + 0.26);
        overtone.stop(now + 0.26);
      }
      const nextMs = 3800 + Math.random() * 6800;
      const id = window.setTimeout(scheduleClink, nextMs);
      this.timers.push(id);
    };
    scheduleClink();
  }

  _buildFireplace(out) {
    const ctx = this.ctx;
    const hearthBed = createLoopingSource(ctx, this.brownBuffer, 0.85);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 155;
    const bedGain = ctx.createGain();
    bedGain.gain.value = 0.44;
    hearthBed.connect(lp);
    lp.connect(bedGain);
    bedGain.connect(out);
    hearthBed.start();

    // Resonant wood crackle pops
    const schedulePop = () => {
      if (!this.ctx) return;
      if (this.isPlaying && !this.muted && this.channelLevels.hearth > 0.02) {
        const now = ctx.currentTime;
        const len = Math.floor(ctx.sampleRate * (0.015 + Math.random() * 0.028));
        const popBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = popBuf.getChannelData(0);
        for (let i = 0; i < len; i += 1) {
          data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
        }
        const src = ctx.createBufferSource();
        src.buffer = popBuf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1100 + Math.random() * 2600;
        bp.Q.value = 1.6 + Math.random() * 1.4;
        const env = ctx.createGain();
        env.gain.value = 0.14 + Math.random() * 0.34;
        const pan = ctx.createStereoPanner();
        pan.pan.value = Math.random() * 1.1 - 0.55;
        src.connect(bp);
        bp.connect(env);
        env.connect(pan);
        pan.connect(out);
        src.start(now);
      }
      const nextMs = 95 + Math.random() * 520;
      const id = window.setTimeout(schedulePop, nextMs);
      this.timers.push(id);
    };
    schedulePop();
  }

  _buildOceanSurf(out) {
    const ctx = this.ctx;
    const surf = createLoopingSource(ctx, this.brownBuffer, 0.96);
    const foam = createLoopingSource(ctx, this.pinkBuffer, 0.9);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 460;
    lp.Q.value = 0.7;

    const waveGain = ctx.createGain();
    waveGain.gain.value = 0.42;

    const lfoFreq = ctx.createOscillator();
    lfoFreq.type = 'sine';
    lfoFreq.frequency.value = 0.11;
    const lfoFreqDepth = ctx.createGain();
    lfoFreqDepth.gain.value = 340;
    lfoFreq.connect(lfoFreqDepth);
    lfoFreqDepth.connect(lp.frequency);

    const lfoAmp = ctx.createOscillator();
    lfoAmp.type = 'sine';
    lfoAmp.frequency.value = 0.11;
    const lfoAmpDepth = ctx.createGain();
    lfoAmpDepth.gain.value = 0.28;
    lfoAmp.connect(lfoAmpDepth);
    lfoAmpDepth.connect(waveGain.gain);

    const foamGain = ctx.createGain();
    foamGain.gain.value = 0.3;

    surf.connect(lp);
    foam.connect(foamGain);
    foamGain.connect(lp);
    lp.connect(waveGain);
    waveGain.connect(out);

    surf.start();
    foam.start();
    lfoFreq.start();
    lfoAmp.start();
  }

  _buildForestWind(out) {
    const ctx = this.ctx;
    const pairs = [
      { freq: 440, q: 1.5, lfoHz: 0.08, depth: 220, gain: 0.45, rate: 1.0 },
      { freq: 890, q: 2.0, lfoHz: 0.13, depth: 290, gain: 0.24, rate: 1.18 },
    ];
    for (const p of pairs) {
      const src = createLoopingSource(ctx, this.pinkBuffer, p.rate);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = p.freq;
      bp.Q.value = p.q;
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = p.lfoHz;
      const depth = ctx.createGain();
      depth.gain.value = p.depth;
      lfo.connect(depth);
      depth.connect(bp.frequency);
      const g = ctx.createGain();
      g.gain.value = p.gain;
      src.connect(bp);
      bp.connect(g);
      g.connect(out);
      src.start();
      lfo.start();
    }
  }

  _buildVinyl(out) {
    const ctx = this.ctx;
    const src = createLoopingSource(ctx, this.vinylBuffer, 1.0);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 650;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 4800;
    const g = ctx.createGain();
    g.gain.value = 0.52;
    src.connect(hp);
    hp.connect(lp);
    lp.connect(g);
    g.connect(out);
    src.start();
  }

  _buildBinaural(out) {
    const ctx = this.ctx;
    const freqs = this._getBinauralFreqs(this.binauralBand);

    const oscL = ctx.createOscillator();
    const oscR = ctx.createOscillator();
    const sub = ctx.createOscillator();

    oscL.type = 'sine';
    oscR.type = 'sine';
    sub.type = 'sine';
    oscL.frequency.value = freqs.left;
    oscR.frequency.value = freqs.right;
    sub.frequency.value = freqs.left * 0.5;

    const panL = ctx.createStereoPanner();
    const panR = ctx.createStereoPanner();
    panL.pan.value = -0.82;
    panR.pan.value = 0.82;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;

    const subGain = ctx.createGain();
    subGain.gain.value = 0.06;

    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.14;

    oscL.connect(panL);
    oscR.connect(panR);
    panL.connect(droneGain);
    panR.connect(droneGain);
    sub.connect(subGain);
    subGain.connect(droneGain);
    droneGain.connect(lp);
    lp.connect(out);

    oscL.start();
    oscR.start();
    sub.start();

    this.binauralOscs = { oscL, oscR, sub };
  }

  _getBinauralFreqs(band) {
    if (band === 'theta') {
      return { left: 174, right: 180 }; // 6 Hz Theta calm/nap
    }
    return { left: 204, right: 214 }; // 10 Hz Alpha focus
  }

  setBinauralBand(band) {
    this.binauralBand = band === 'theta' ? 'theta' : 'alpha';
    if (!this.ctx || !this.binauralOscs) return;
    const now = this.ctx.currentTime;
    const freqs = this._getBinauralFreqs(this.binauralBand);
    this.binauralOscs.oscL.frequency.setTargetAtTime(freqs.left, now, 0.35);
    this.binauralOscs.oscR.frequency.setTargetAtTime(freqs.right, now, 0.35);
    this.binauralOscs.sub.frequency.setTargetAtTime(freqs.left * 0.5, now, 0.35);
  }

  _syncMasterGain() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const target = this.isPlaying && !this.muted ? Math.max(0.0001, this.masterVolume * 0.85) : 0.0001;
    this.masterGain.gain.setTargetAtTime(target, now, 0.18);
  }

  setMasterVolume(percent) {
    this.masterVolume = clamp(percent, 0, 100) / 100;
    this._syncMasterGain();
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    this._syncMasterGain();
  }

  setChannelVolume(channelId, percent) {
    const normalized = clamp(percent, 0, 100) / 100;
    // Slight perceptual curve for natural fader feel
    const gainValue = normalized * normalized * 0.95;
    this.channelLevels[channelId] = normalized;
    const gain = this.channelGains.get(channelId);
    if (this.ctx && gain) {
      gain.gain.setTargetAtTime(gainValue, this.ctx.currentTime, 0.08);
    }
  }

  applyMix(mix) {
    for (const ch of CHANNELS) {
      if (Object.hasOwn(mix, ch.id)) {
        this.setChannelVolume(ch.id, mix[ch.id]);
      }
    }
  }

  async play() {
    if (!this.ensureContext()) return false;
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    this.isPlaying = true;
    for (const ch of CHANNELS) {
      this.setChannelVolume(ch.id, this.channelLevels[ch.id] * 100);
    }
    this._syncMasterGain();
    return true;
  }

  pause() {
    this.isPlaying = false;
    this._syncMasterGain();
  }

  async toggle(mix, masterVolume, muted, binauralBand) {
    if (this.isPlaying) {
      this.pause();
      return false;
    }
    this.setBinauralBand(binauralBand);
    this.setMasterVolume(masterVolume);
    this.setMuted(muted);
    this.applyMix(mix);
    return this.play();
  }

  dispose() {
    for (const id of this.timers) {
      window.clearTimeout(id);
    }
    this.timers = [];
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.initialized = false;
  }
}
