(() => {
  'use strict';

  const body = document.body;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const T0 = performance.now() / 1000;
  const clock = () => performance.now() / 1000 - T0;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = matchMedia('(pointer: coarse)').matches;

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  scrollTo(0, 0);

  // ───────────────────────── viewport & layout ─────────────────────────

  const view = { w: innerWidth, h: innerHeight, dpr: 1, small: false };
  function measure() {
    view.w = innerWidth;
    view.h = innerHeight;
    view.small = view.w < 860;
    view.dpr = Math.min(devicePixelRatio || 1, view.small ? 1.5 : 2);
  }
  measure();

  // Shape anchors in world units (CSS px, origin at screen centre, y down).
  const A = { text: {}, lamb: {}, cat: {}, planet: {} };
  function anchors() {
    const { w, h, small } = view;
    A.text.cx = 0;
    A.text.cy = small ? -h * 0.1 : -h * 0.05;
    A.text.s = small ? w * 0.44 : Math.min(w * 0.38, 660);
    if (small) {
      const s = Math.min(w * 0.4, h * 0.22);
      Object.assign(A.lamb, { cx: 0, cy: -h * 0.2, s });
      Object.assign(A.cat, { cx: 0, cy: -h * 0.2, s: s * 0.95 });
      Object.assign(A.planet, { cx: 0, cy: -h * 0.17, s: Math.min(w * 0.19, h * 0.13) });
    } else {
      const s = Math.min(w * 0.2, h * 0.36);
      Object.assign(A.lamb, { cx: w * 0.22, cy: h * 0.02, s });
      Object.assign(A.cat, { cx: -w * 0.22, cy: 0, s: s * 0.95 });
      Object.assign(A.planet, { cx: 0, cy: -h * 0.16, s: Math.min(w * 0.13, h * 0.15) });
    }
  }
  anchors();

  // ───────────────────────── sound ─────────────────────────

  const Sound = {
    ctx: null, master: null, noise: null, on: false,
    init() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      const ctx = (this.ctx = new AC());
      this.master = ctx.createGain();
      this.master.gain.value = 0;
      this.master.connect(ctx.destination);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 640; lp.Q.value = 0.8;
      lp.connect(this.master);
      [110, 164.81, 220, 246.94, 329.63].forEach((f, k) => {
        const o = ctx.createOscillator();
        o.type = k % 2 ? 'triangle' : 'sine';
        o.frequency.value = f;
        o.detune.value = (k - 2) * 5;
        const g = ctx.createGain();
        g.gain.value = 0.045;
        o.connect(g).connect(lp);
        o.start();
      });
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.06;
      const lg = ctx.createGain();
      lg.gain.value = 360;
      lfo.connect(lg).connect(lp.frequency);
      lfo.start();

      const len = ctx.sampleRate * 2;
      this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return true;
    },
    toggle() {
      if (!this.ctx && !this.init()) return false;
      this.on = !this.on;
      this.ctx.resume();
      this.master.gain.setTargetAtTime(this.on ? 0.9 : 0, this.ctx.currentTime, 0.35);
      if (this.on) this.chime();
      return this.on;
    },
    env(g, t, peak, attack, decay) {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    },
    whoosh() {
      if (!this.on) return;
      const { ctx } = this, t = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = this.noise;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.1;
      bp.frequency.setValueAtTime(160, t);
      bp.frequency.exponentialRampToValueAtTime(2600, t + 0.75);
      const g = ctx.createGain(); this.env(g, t, 0.32, 0.35, 0.6);
      src.connect(bp).connect(g).connect(this.master);
      src.start(t); src.stop(t + 1.1);
    },
    thump(low = 1) {
      if (!this.on) return;
      const { ctx } = this, t = ctx.currentTime;
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(150 * low, t);
      o.frequency.exponentialRampToValueAtTime(36, t + 0.4);
      const g = ctx.createGain(); this.env(g, t, 0.55, 0.008, 0.45);
      o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.5);
    },
    chime() {
      if (!this.on) return;
      const { ctx } = this, t = ctx.currentTime;
      [880, 1318.5, 1760, 2637].forEach((f, k) => {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
        const g = ctx.createGain(); this.env(g, t + k * 0.07, 0.08, 0.01, 1.4);
        o.connect(g).connect(this.master); o.start(t + k * 0.07); o.stop(t + k * 0.07 + 1.5);
      });
    },
    baa() {
      if (!this.on) return;
      const { ctx } = this, t = ctx.currentTime;
      const o = ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(340, t);
      o.frequency.linearRampToValueAtTime(300, t + 0.65);
      const vib = ctx.createOscillator(); vib.frequency.value = 7.5;
      const vg = ctx.createGain(); vg.gain.value = 22;
      vib.connect(vg).connect(o.frequency);
      const trem = ctx.createOscillator(); trem.frequency.value = 9;
      const tg = ctx.createGain(); tg.gain.value = 0.35;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1150; bp.Q.value = 2.2;
      const g = ctx.createGain(); this.env(g, t, 0.5, 0.06, 0.62);
      const amp = ctx.createGain(); amp.gain.value = 0.65;
      trem.connect(tg).connect(amp.gain);
      o.connect(bp).connect(amp).connect(g).connect(this.master);
      [o, vib, trem].forEach((n) => { n.start(t); n.stop(t + 0.8); });
    },
    meow() {
      if (!this.on) return;
      const { ctx } = this, t = ctx.currentTime;
      const o = ctx.createOscillator(); o.type = 'triangle';
      o.frequency.setValueAtTime(480, t);
      o.frequency.exponentialRampToValueAtTime(900, t + 0.16);
      o.frequency.exponentialRampToValueAtTime(560, t + 0.55);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 3;
      bp.frequency.setValueAtTime(900, t);
      bp.frequency.exponentialRampToValueAtTime(2200, t + 0.18);
      bp.frequency.exponentialRampToValueAtTime(1100, t + 0.55);
      const g = ctx.createGain(); this.env(g, t, 0.6, 0.05, 0.55);
      o.connect(bp).connect(g).connect(this.master); o.start(t); o.stop(t + 0.7);
    },
    boom() {
      if (!this.on) return;
      this.thump(0.7); this.whoosh(); this.chime();
    },
  };

  // ───────────────────────── particle engine ─────────────────────────

  const engine = createEngine();

  function createEngine() {
    const canvas = $('#stage');
    let gl;
    try {
      gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance' });
    } catch (e) { gl = null; }
    if (!gl) return null;

    const VS = `
      attribute vec3 aPos; attribute vec3 aCol; attribute vec2 aMeta;
      uniform vec2 uRes; uniform float uDpr, uFocal, uTime, uRx, uRy, uAlpha;
      varying vec3 vCol; varying float vA;
      void main() {
        vec3 p = aPos;
        float cy = cos(uRy), sy = sin(uRy);
        p = vec3(cy * p.x + sy * p.z, p.y, -sy * p.x + cy * p.z);
        float cx = cos(uRx), sx = sin(uRx);
        p = vec3(p.x, cx * p.y - sx * p.z, sx * p.y + cx * p.z);
        float persp = uFocal / max(uFocal - p.z, 40.0);
        vec2 s = p.xy * persp;
        gl_Position = vec4(s.x / (uRes.x * 0.5), -s.y / (uRes.y * 0.5), 0.0, 1.0);
        float spark = step(0.965, aMeta.y);
        float tw = 0.6 + 0.4 * sin(uTime * (1.5 + aMeta.y * 4.0) + aMeta.y * 60.0);
        gl_PointSize = 2.6 * aMeta.x * clamp(persp, 0.25, 2.6) * uDpr * (1.0 + spark * (1.2 + 1.4 * tw));
        vCol = aCol * (1.0 + spark * tw * 0.9);
        vA = uAlpha * smoothstep(0.08, 0.45, persp);
      }`;
    const FS = `
      precision mediump float;
      varying vec3 vCol; varying float vA;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        float core = 1.0 - smoothstep(0.0, 0.2, d);
        float halo = exp(-d * d * 30.0) * 0.32;
        float a = core * core + halo;
        gl_FragColor = vec4(vCol * a * vA, min(a, 1.0) * vA * 0.6);
      }`;

    function shader(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    let prog;
    try {
      prog = gl.createProgram();
      gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
      gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    } catch (e) {
      console.warn('[yokel] WebGL unavailable:', e);
      return null;
    }
    gl.useProgram(prog);

    const SMALL = view.small || coarse;
    const NS = SMALL ? 700 : 1500;
    const NM = SMALL ? 9000 : 19000;
    const N = NS + NM;
    let activeMain = NM;

    const Pos = new Float32Array(N * 3);
    const Vel = new Float32Array(N * 3);
    const Col = new Float32Array(N * 3);
    const Meta = new Float32Array(N * 2);
    const R = new Float32Array(N);
    const R2 = new Float32Array(N);
    const Dir = new Float32Array(N * 3);
    const baseA = new Float32Array(N * 3);
    const baseB = new Float32Array(N * 3);
    const partA = new Uint8Array(N);
    const partB = new Uint8Array(N);
    const shA = new Uint8Array(N);
    const shB = new Uint8Array(N);
    const sw = new Float32Array(N);

    for (let i = 0; i < N; i++) {
      R[i] = Math.random();
      R2[i] = Math.random();
      const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u);
      Dir[i * 3] = r * Math.cos(th); Dir[i * 3 + 1] = u; Dir[i * 3 + 2] = r * Math.sin(th);
      const star = i < NS;
      Meta[i * 2] = star ? 0.7 + Math.random() * 1.1 : 1.0 + Math.pow(Math.random(), 2) * 1.8;
      Meta[i * 2 + 1] = Math.random();
    }

    function buffer(data, attr, size, usage) {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, usage);
      const loc = gl.getAttribLocation(prog, attr);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
      return b;
    }
    const bPos = buffer(Pos, 'aPos', 3, gl.DYNAMIC_DRAW);
    const bCol = buffer(Col, 'aCol', 3, gl.DYNAMIC_DRAW);
    buffer(Meta, 'aMeta', 2, gl.STATIC_DRAW);

    const U = {};
    ['uRes', 'uDpr', 'uFocal', 'uTime', 'uRx', 'uRy', 'uAlpha'].forEach((n) => (U[n] = gl.getUniformLocation(prog, n)));

    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.clearColor(0, 0, 0, 0);

    const FOCAL = 900;

    function resize() {
      canvas.width = Math.round(view.w * view.dpr);
      canvas.height = Math.round(view.h * view.dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    resize();

    // ───── stars ─────
    function seedStar(i, far) {
      const i3 = i * 3;
      Pos[i3] = (Math.random() * 2 - 1) * view.w * 1.4;
      Pos[i3 + 1] = (Math.random() * 2 - 1) * view.h * 1.4;
      Pos[i3 + 2] = far ? -2600 - Math.random() * 300 : -2600 + Math.random() * 3000;
      const v = 0.18 + Math.pow(R[i], 3) * 0.6;
      Col[i3] = v * 0.8; Col[i3 + 1] = v * 0.88; Col[i3 + 2] = v;
    }
    for (let i = 0; i < NS; i++) seedStar(i, false);

    // ───── shapes ─────
    const PT = {
      BODY: 1, HEAD: 2, EYE_L: 3, EYE_R: 4, TAIL: 5, LEG: 6, EAR: 7, NOSE: 8, WHISKER: 9, CHEEK: 10,
      HOOF: 11, PAW: 12, CHEST: 13, EAR_IN: 14, SPHERE: 15, RING: 16, WOOL_HEAD: 17, MUZZLE: 18,
    };
    const SH = { SING: 0, FREE: 1, TEXT: 2, FIELD: 3, LAMB: 4, CAT: 5, PLANET: 6 };

    const circle = (x, y, r, part) => ({ t: 'c', x, y, r, part });
    const ellipse = (x, y, rx, ry, a, part) => ({ t: 'e', x, y, rx, ry, c: Math.cos(-a), s: Math.sin(-a), part });
    const seg = (ax, ay, bx, by, r, part, extra) => ({ t: 's', ax, ay, bx, by, r, part, extra });
    const tri = (q, part) => ({ t: 't', q, part });
    const cut = (p) => ((p.cut = true), p);

    function sdSeg(px, py, ax, ay, bx, by) {
      const pax = px - ax, pay = py - ay, bax = bx - ax, bay = by - ay;
      const h = clamp((pax * bax + pay * bay) / (bax * bax + bay * bay), 0, 1);
      const dx = pax - bax * h, dy = pay - bay * h;
      return Math.sqrt(dx * dx + dy * dy);
    }
    function sdTri(px, py, q) {
      const [ax, ay, bx, by, cx, cy] = q;
      const e0x = bx - ax, e0y = by - ay, e1x = cx - bx, e1y = cy - by, e2x = ax - cx, e2y = ay - cy;
      const v0x = px - ax, v0y = py - ay, v1x = px - bx, v1y = py - by, v2x = px - cx, v2y = py - cy;
      const h0 = clamp((v0x * e0x + v0y * e0y) / (e0x * e0x + e0y * e0y), 0, 1);
      const h1 = clamp((v1x * e1x + v1y * e1y) / (e1x * e1x + e1y * e1y), 0, 1);
      const h2 = clamp((v2x * e2x + v2y * e2y) / (e2x * e2x + e2y * e2y), 0, 1);
      const q0x = v0x - e0x * h0, q0y = v0y - e0y * h0;
      const q1x = v1x - e1x * h1, q1y = v1y - e1y * h1;
      const q2x = v2x - e2x * h2, q2y = v2y - e2y * h2;
      const s = Math.sign(e0x * e2y - e0y * e2x);
      const d = Math.min(q0x * q0x + q0y * q0y, q1x * q1x + q1y * q1y, q2x * q2x + q2y * q2y);
      const w = Math.min(s * (v0x * e0y - v0y * e0x), s * (v1x * e1y - v1y * e1x), s * (v2x * e2y - v2y * e2x));
      return -Math.sqrt(d) * Math.sign(w);
    }
    function sdf(p, x, y) {
      switch (p.t) {
        case 'c': return Math.hypot(x - p.x, y - p.y) - p.r;
        case 'e': {
          const dx = x - p.x, dy = y - p.y;
          const qx = (dx * p.c - dy * p.s) / p.rx, qy = (dx * p.s + dy * p.c) / p.ry;
          return (Math.hypot(qx, qy) - 1) * Math.min(p.rx, p.ry);
        }
        case 's': return sdSeg(x, y, p.ax, p.ay, p.bx, p.by) - p.r;
        default: return sdTri(x, y, p.q);
      }
    }

    function sampleSDF(prims, n, b, thick) {
      const base = new Float32Array(n * 3), part = new Uint8Array(n);
      let k = 0;
      for (const p of prims) {
        if (!p.extra) continue;
        for (let j = 0; j < p.extra && k < n; j++, k++) {
          const u = Math.random();
          base[k * 3] = lerp(p.ax, p.bx, u) + (Math.random() - 0.5) * 0.008;
          base[k * 3 + 1] = lerp(p.ay, p.by, u) + (Math.random() - 0.5) * 0.008;
          base[k * 3 + 2] = (Math.random() - 0.5) * 0.02;
          part[k] = p.part;
        }
      }
      const solid = prims.filter((p) => !p.cut), cuts = prims.filter((p) => p.cut);
      let guard = 0;
      outer: while (k < n && guard++ < n * 80) {
        const x = b[0] + Math.random() * (b[2] - b[0]), y = b[1] + Math.random() * (b[3] - b[1]);
        for (const c of cuts) if (sdf(c, x, y) < 0) continue outer;
        let d = Infinity, pp = 0;
        for (const p of solid) { const s = sdf(p, x, y); if (s < d) d = s; if (s < 0) pp = p.part; }
        if (d >= 0) continue;
        base[k * 3] = x; base[k * 3 + 1] = y;
        base[k * 3 + 2] = (Math.random() * 2 - 1) * Math.sqrt(-d) * thick;
        part[k] = pp; k++;
      }
      for (; k < n; k++) {
        const j = (Math.random() * k) | 0;
        base[k * 3] = base[j * 3]; base[k * 3 + 1] = base[j * 3 + 1]; base[k * 3 + 2] = base[j * 3 + 2];
        part[k] = part[j];
      }
      return { base, part };
    }

    const LAMB_PRIMS = [
      seg(-0.42, 0.3, -0.45, 0.8, 0.075, PT.LEG), seg(-0.18, 0.32, -0.17, 0.82, 0.075, PT.LEG),
      seg(0.18, 0.32, 0.2, 0.82, 0.075, PT.LEG), seg(0.42, 0.28, 0.46, 0.78, 0.075, PT.LEG),
      circle(-0.45, 0.82, 0.08, PT.HOOF), circle(-0.17, 0.84, 0.08, PT.HOOF),
      circle(0.2, 0.84, 0.08, PT.HOOF), circle(0.46, 0.8, 0.08, PT.HOOF),
      circle(-0.88, -0.02, 0.13, PT.TAIL),
      circle(-0.38, -0.02, 0.36, PT.BODY), circle(-0.02, -0.16, 0.38, PT.BODY), circle(0.34, -0.04, 0.33, PT.BODY),
      circle(-0.08, 0.16, 0.36, PT.BODY), circle(-0.55, 0.13, 0.27, PT.BODY), circle(0.3, 0.16, 0.3, PT.BODY),
      circle(-0.64, -0.14, 0.22, PT.BODY), circle(0.12, -0.32, 0.24, PT.BODY), circle(-0.3, -0.3, 0.22, PT.BODY),
      ellipse(0.74, -0.3, 0.24, 0.2, -0.35, PT.HEAD), ellipse(0.92, -0.2, 0.13, 0.11, -0.2, PT.HEAD),
      circle(0.6, -0.52, 0.12, PT.WOOL_HEAD), circle(0.74, -0.55, 0.1, PT.WOOL_HEAD), circle(0.5, -0.44, 0.1, PT.WOOL_HEAD),
      ellipse(0.47, -0.34, 0.2, 0.075, 0.28, PT.EAR),
      circle(0.85, -0.2, 0.055, PT.CHEEK),
      circle(0.8, -0.31, 0.05, PT.EYE_L),
      cut(circle(0.805, -0.305, 0.022)),
    ];
    const LAMB_OFF = [0.02, 0.08];

    const CAT_PRIMS = (() => {
      const prims = [];
      const P0 = [0.38, 0.74], P1 = [0.98, 0.86], P2 = [1.04, 0.2], P3 = [0.72, -0.04];
      for (let k = 0; k <= 30; k++) {
        const u = k / 30, v = 1 - u;
        const x = v * v * v * P0[0] + 3 * v * v * u * P1[0] + 3 * v * u * u * P2[0] + u * u * u * P3[0];
        const y = v * v * v * P0[1] + 3 * v * v * u * P1[1] + 3 * v * u * u * P2[1] + u * u * u * P3[1];
        prims.push(circle(x, y, 0.085 - 0.032 * u, PT.TAIL));
      }
      prims.push(
        ellipse(0, 0.42, 0.47, 0.5, 0, PT.BODY), ellipse(0, 0.68, 0.55, 0.28, 0, PT.BODY),
        ellipse(0, 0.3, 0.22, 0.3, 0, PT.CHEST),
        ellipse(-0.19, 0.9, 0.13, 0.075, 0, PT.PAW), ellipse(0.19, 0.9, 0.13, 0.075, 0, PT.PAW),
        tri([-0.42, -0.42, -0.34, -0.96, -0.05, -0.62], PT.EAR), tri([0.42, -0.42, 0.34, -0.96, 0.05, -0.62], PT.EAR),
        tri([-0.34, -0.5, -0.31, -0.82, -0.14, -0.62], PT.EAR_IN), tri([0.34, -0.5, 0.31, -0.82, 0.14, -0.62], PT.EAR_IN),
        ellipse(0, -0.3, 0.43, 0.36, 0, PT.HEAD),
        ellipse(-0.3, -0.18, 0.19, 0.14, 0.35, PT.HEAD), ellipse(0.3, -0.18, 0.19, 0.14, -0.35, PT.HEAD),
        ellipse(0, -0.14, 0.17, 0.1, 0, PT.MUZZLE),
        ellipse(-0.17, -0.34, 0.09, 0.105, 0.12, PT.EYE_L), ellipse(0.17, -0.34, 0.09, 0.105, -0.12, PT.EYE_R),
        cut(ellipse(-0.17, -0.34, 0.034, 0.085, 0)), cut(ellipse(0.17, -0.34, 0.034, 0.085, 0)),
        tri([-0.05, -0.215, 0.05, -0.215, 0, -0.16], PT.NOSE),
        seg(-0.14, -0.16, -0.68, -0.25, 0.006, PT.WHISKER, 80), seg(-0.14, -0.13, -0.7, -0.11, 0.006, PT.WHISKER, 80),
        seg(-0.14, -0.1, -0.63, 0.03, 0.006, PT.WHISKER, 70),
        seg(0.14, -0.16, 0.68, -0.25, 0.006, PT.WHISKER, 80), seg(0.14, -0.13, 0.7, -0.11, 0.006, PT.WHISKER, 80),
        seg(0.14, -0.1, 0.63, 0.03, 0.006, PT.WHISKER, 70),
      );
      return prims;
    })();
    const CAT_OFF = [0.12, 0.0];
    const CAT_HEAD = new Uint8Array(32);
    [PT.HEAD, PT.EAR, PT.EAR_IN, PT.EYE_L, PT.EYE_R, PT.NOSE, PT.WHISKER, PT.MUZZLE].forEach((p) => (CAT_HEAD[p] = 1));

    function sampleText(str, n) {
      const c = document.createElement('canvas');
      const ctx = c.getContext('2d');
      const fs = 240;
      const font = `800 ${fs}px Unbounded, "Arial Black", sans-serif`;
      ctx.font = font;
      const w = Math.ceil(ctx.measureText(str).width) + 20, h = Math.ceil(fs * 1.25);
      c.width = w; c.height = h;
      ctx.font = font; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(str, w / 2, h / 2);
      const data = ctx.getImageData(0, 0, w, h).data;
      const pts = [];
      for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (data[(y * w + x) * 4 + 3] > 140) pts.push(x, y);
      const half = (w - 20) / 2;
      const base = new Float32Array(n * 3), part = new Uint8Array(n).fill(PT.BODY);
      const m = pts.length / 2;
      for (let k = 0; k < n; k++) {
        const j = ((Math.random() * m) | 0) * 2;
        base[k * 3] = (pts[j] + Math.random() * 2 - w / 2) / half;
        base[k * 3 + 1] = (pts[j + 1] + Math.random() * 2 - h / 2) / half;
        base[k * 3 + 2] = (Math.random() - 0.5) * 0.05;
      }
      return { base, part };
    }

    function sampleField(n) {
      const cols = Math.round(Math.sqrt(n * 2.6)), rows = Math.ceil(n / cols);
      const base = new Float32Array(n * 3), part = new Uint8Array(n).fill(PT.BODY);
      for (let k = 0; k < n; k++) {
        const c = k % cols, r = (k / cols) | 0;
        base[k * 3] = ((c + Math.random() * 0.7) / cols) * 2 - 1;
        base[k * 3 + 1] = Math.pow((r + Math.random() * 0.7) / rows, 0.8);
        base[k * 3 + 2] = Math.random();
      }
      // shuffle so dropping the tail (adaptive quality) thins the field evenly
      for (let k = n - 1; k > 0; k--) {
        const j = (Math.random() * (k + 1)) | 0;
        for (let q = 0; q < 3; q++) { const t = base[k * 3 + q]; base[k * 3 + q] = base[j * 3 + q]; base[j * 3 + q] = t; }
      }
      return { base, part };
    }

    function samplePlanet(n) {
      const base = new Float32Array(n * 3), part = new Uint8Array(n);
      const ns = Math.round(n * 0.56);
      for (let k = 0; k < n; k++) {
        if (k < ns) {
          const y = 1 - ((k + 0.5) / ns) * 2, r = Math.sqrt(1 - y * y), th = k * 2.399963;
          const j = 1 + (Math.random() - 0.5) * 0.04;
          base[k * 3] = Math.cos(th) * r * j; base[k * 3 + 1] = y * j; base[k * 3 + 2] = Math.sin(th) * r * j;
          part[k] = PT.SPHERE;
        } else {
          let r;
          do r = 1.5 + Math.pow(Math.random(), 0.85) * 0.9; while (r > 1.96 && r < 2.04);
          const a = Math.random() * Math.PI * 2;
          base[k * 3] = Math.cos(a) * r; base[k * 3 + 1] = (Math.random() - 0.5) * 0.025; base[k * 3 + 2] = Math.sin(a) * r;
          part[k] = PT.RING;
        }
      }
      for (let k = n - 1; k > 0; k--) {
        const j = (Math.random() * (k + 1)) | 0;
        for (let q = 0; q < 3; q++) { const t = base[k * 3 + q]; base[k * 3 + q] = base[j * 3 + q]; base[j * 3 + q] = t; }
        const tp = part[k]; part[k] = part[j]; part[j] = tp;
      }
      return { base, part };
    }

    const cache = {};
    function sample(id) {
      if (cache[id]) return cache[id];
      let s;
      if (id === SH.TEXT) s = sampleText('YOKEL', NM);
      else if (id === SH.FIELD) s = sampleField(NM);
      else if (id === SH.LAMB) s = sampleSDF(LAMB_PRIMS, NM, [-1.05, -0.7, 1.1, 0.95], 0.55);
      else if (id === SH.CAT) s = sampleSDF(CAT_PRIMS, NM, [-0.75, -1.0, 1.15, 1.0], 0.5);
      else if (id === SH.PLANET) s = samplePlanet(NM);
      else s = { base: new Float32Array(NM * 3), part: new Uint8Array(NM) };
      return (cache[id] = s);
    }

    // ───── per-frame shape state (driven by interactions) ─────
    const ST = {
      lambHopT: -10, lambY: 0, wool: 1, earFlop: 0,
      catHappyT: -10, catY: 0, tail: 0, head: 0, eyeX: 0, eyeY: 0, eyeS: 1, nextBlink: 3, blinkT: -10,
    };
    const ptr = { x: 0, y: 0, inside: false, holding: false };

    function updateState(t) {
      const lp = (t - ST.lambHopT) / 0.9;
      if (lp >= 0 && lp < 1) {
        ST.lambY = -Math.abs(Math.sin(lp * Math.PI * 2)) * 0.15 * (1 - lp * 0.4);
        ST.earFlop = Math.sin(lp * Math.PI * 4) * 0.35;
      } else { ST.lambY = 0; ST.earFlop = 0; }
      ST.wool = 1 + 0.1 * Math.exp(-Math.max(0, t - ST.lambHopT) * 3.2) * (t > ST.lambHopT ? 1 : 0);

      const cp = (t - ST.catHappyT) / 1.1;
      const happy = cp >= 0 && cp < 1;
      ST.catY = happy ? -Math.abs(Math.sin(cp * Math.PI)) * 0.05 : 0;
      ST.tail = Math.sin(t * 2.1) * 0.2 + (happy ? Math.sin(t * 13) * 0.32 : 0);

      if (t > ST.nextBlink) { ST.blinkT = t; ST.nextBlink = t + 2.4 + Math.random() * 4; }
      const bp = (t - ST.blinkT) / 0.18;
      const blink = bp >= 0 && bp < 1 ? 1 - Math.sin(bp * Math.PI) * 0.9 : 1;
      ST.eyeS = lerp(ST.eyeS, happy ? 0.12 : blink, happy ? 0.3 : 0.6);

      const a = A.cat;
      const ex = a.cx - CAT_OFF[0] * a.s, ey = a.cy + (-0.34 - CAT_OFF[1]) * a.s;
      let lx, ly;
      if (ptr.inside) { lx = ptr.x - ex; ly = ptr.y - ey; }
      else { lx = Math.sin(t * 0.6) * 300; ly = Math.cos(t * 0.45) * 120; }
      const len = Math.hypot(lx, ly) + 1e-3, f = Math.min(1, len / (a.s * 1.6));
      ST.eyeX = lerp(ST.eyeX, (lx / len) * 0.04 * f, 0.15);
      ST.eyeY = lerp(ST.eyeY, (ly / len) * 0.03 * f, 0.15);
      ST.head = lerp(ST.head, clamp(lx / (view.w * 0.6), -1, 1) * 0.17, 0.06);
    }

    // ───── shape evaluators: write target xyz + colour into o[0..5] ─────
    const o = new Float32Array(6);

    // A bright core with a spinning accretion disk, waiting for the big bang.
    function evalSing(i, t) {
      const grow = smooth(0.2, 2.2, t);
      if (R2[i] > 0.72) {
        const r = (22 + Math.pow(R[i], 0.7) * 90) * grow;
        const a = R[i] * 40 + t * (2.6 - R[i] * 1.6);
        const c = Math.cos(a), s = Math.sin(a);
        o[0] = c * r; o[1] = s * r * 0.18 + (R2[i] - 0.86) * 4; o[2] = s * r * 0.6;
        const v = 0.2 + (1 - R[i]) * 0.35;
        o[3] = v; o[4] = v * 0.62; o[5] = v * 0.3;
      } else {
        const r = (2 + R[i] * 6) * (1 + Math.sin(t * 5 + R2[i] * 6) * 0.25);
        o[0] = Dir[i * 3] * r; o[1] = Dir[i * 3 + 1] * r; o[2] = Dir[i * 3 + 2] * r;
        o[3] = 0.42; o[4] = 0.4; o[5] = 0.36;
      }
    }

    function evalText(i, bx, by, bz, t) {
      const a = A.text;
      o[0] = a.cx + (bx + Math.sin(t * 1.3 + R[i] * 20) * 0.0025) * a.s;
      o[1] = a.cy + (by + Math.cos(t * 1.1 + R2[i] * 20) * 0.0025) * a.s;
      o[2] = bz * a.s;
      const u = (bx + 1) * 0.5, ph = (t % 6.5) / 6.5, sx = lerp(-1.9, 1.9, ph);
      const m = 0.62 * (1 + Math.exp(-(bx - sx) * (bx - sx) * 24) * 1.5);
      o[3] = lerp(0.7, 1.0, u) * m; o[4] = lerp(0.84, 0.8, u) * m; o[5] = lerp(1.0, 0.55, u) * m;
    }

    function evalField(i, bx, by, bz, t) {
      const z = lerp(-1500, 360, by);
      const wave = Math.sin(bx * 5 + t * 1.1) * 0.45 + Math.sin(by * 11 - t * 1.5 + bx * 2.2) * 0.35 + Math.sin((bx * 1.3 + by) * 17 + t * 2.3) * 0.12;
      // spread so every depth row just covers the screen width after perspective
      o[0] = bx * view.w * lerp(1.45, 0.36, by);
      o[1] = view.h * 0.2 + wave * 36 - bz * 6;
      o[2] = z;
      const k = clamp((wave + 0.9) / 1.8, 0, 1), near = 0.3 + 0.7 * by;
      o[3] = lerp(0.1, 1.0, k) * near * 0.9;
      o[4] = lerp(0.42, 0.7, k) * near * 0.9;
      o[5] = lerp(0.48, 0.28, k) * near * 0.9;
    }

    function evalLamb(i, bx, by, bz, part, t) {
      const a = A.lamb;
      let x = bx - LAMB_OFF[0], y = by - LAMB_OFF[1], z = bz;
      const wool = part === PT.BODY || part === PT.TAIL || part === PT.WOOL_HEAD;
      if (wool) {
        const k = ST.wool * (1 + Math.sin(t * 1.7 + bx * 2) * 0.015);
        x *= k; y *= k; z *= k;
      }
      if (part === PT.EAR) {
        const rx = 0.64 - LAMB_OFF[0], ry = -0.32 - LAMB_OFF[1];
        const ang = Math.sin(t * 2.3) * 0.12 + ST.earFlop, c = Math.cos(ang), s = Math.sin(ang);
        const dx = x - rx, dy = y - ry;
        x = rx + dx * c - dy * s; y = ry + dx * s + dy * c;
      }
      if (part === PT.TAIL) y += Math.sin(t * 10) * 0.012;
      y += ST.lambY + Math.sin(t * 1.3) * 0.008;
      o[0] = a.cx + x * a.s; o[1] = a.cy + y * a.s; o[2] = z * a.s;

      let r, g, b;
      if (wool) {
        const v = (0.56 + R[i] * 0.42) * (0.78 + 0.22 * Math.sin(bx * 46) * Math.sin(by * 46));
        r = v; g = 0.93 * v; b = 0.8 * v;
      } else if (part === PT.HEAD) { r = 0.4; g = 0.27; b = 0.2; }
      else if (part === PT.EAR) { r = 0.8; g = 0.4; b = 0.42; }
      else if (part === PT.CHEEK) { r = 1.0; g = 0.36; b = 0.52; }
      else if (part === PT.EYE_L) { r = 1.1; g = 1.05; b = 0.95; }
      else if (part === PT.LEG) { r = 0.36; g = 0.26; b = 0.2; }
      else { r = 0.22; g = 0.16; b = 0.14; }
      o[3] = r; o[4] = g; o[5] = b;
    }

    function evalCat(i, bx, by, bz, part, t) {
      const a = A.cat;
      let x = bx, y = by;
      if (part === PT.TAIL) {
        const c = Math.cos(ST.tail), s = Math.sin(ST.tail), dx = x - 0.38, dy = y - 0.74;
        x = 0.38 + dx * c - dy * s; y = 0.74 + dx * s + dy * c;
      } else if (part === PT.EYE_L || part === PT.EYE_R) {
        y = -0.34 + (y + 0.34) * ST.eyeS + ST.eyeY;
        x += ST.eyeX;
      } else if (part === PT.BODY || part === PT.CHEST) {
        y = 0.4 + (y - 0.4) * (1 + Math.sin(t * 1.5) * 0.012);
      }
      if (CAT_HEAD[part]) {
        const c = Math.cos(ST.head), s = Math.sin(ST.head), dx = x, dy = y - 0.02;
        x = dx * c - dy * s; y = 0.02 + dx * s + dy * c;
      }
      o[0] = a.cx + (x - CAT_OFF[0]) * a.s;
      o[1] = a.cy + (y - CAT_OFF[1] + ST.catY) * a.s;
      o[2] = bz * a.s;

      let r, g, b;
      if (part === PT.EYE_L || part === PT.EYE_R) { r = 0.5; g = 1.35; b = 1.1; }
      else if (part === PT.CHEST || part === PT.PAW || part === PT.MUZZLE) { r = 0.62; g = 0.56; b = 0.48; }
      else if (part === PT.EAR_IN || part === PT.NOSE) { r = 0.95; g = 0.45; b = 0.58; }
      else if (part === PT.WHISKER) { r = 0.8; g = 0.8; b = 0.78; }
      else {
        const stripe = Math.sin(by * 30 + Math.abs(bx) * 8 + Math.sin(bx * 6) * 2) > 0.35 ? 0.48 : 1;
        r = 0.66 * stripe; g = 0.38 * stripe; b = 0.13 * stripe;
      }
      o[3] = r; o[4] = g; o[5] = b;
    }

    const TILT_X = 0.42, TILT_Z = -0.22;
    const ctx_ = Math.cos(TILT_X), stx = Math.sin(TILT_X), ctz = Math.cos(TILT_Z), stz = Math.sin(TILT_Z);
    const LIGHT = (() => { const l = [-0.55, -0.5, 0.67], m = Math.hypot(...l); return l.map((v) => v / m); })();

    function evalPlanet(i, bx, by, bz, part, t) {
      const a = A.planet;
      const ang = part === PT.SPHERE ? t * 0.22 : t * 0.07;
      const c = Math.cos(ang), s = Math.sin(ang);
      let x = bx * c + bz * s, y = by, z = -bx * s + bz * c;
      let y2 = y * ctx_ - z * stx; z = y * stx + z * ctx_; y = y2;
      const x2 = x * ctz - y * stz; y = x * stz + y * ctz; x = x2;
      o[0] = a.cx + x * a.s; o[1] = a.cy + y * a.s; o[2] = z * a.s;

      if (part === PT.SPHERE) {
        const lam = Math.max(0, x * LIGHT[0] + y * LIGHT[1] + z * LIGHT[2]);
        const band = 0.5 + 0.5 * Math.sin(by * 13 + Math.sin(by * 4 + bx) * 1.6);
        const rim = Math.pow(1 - Math.max(0, z), 3) * 0.3 * (z > -0.2 ? 1 : 0);
        // back hemisphere is mostly hidden so the terminator reads as a solid body
        const v = (0.04 + 0.9 * lam) * (z > 0 ? 1 : 0.12 + 0.88 * smooth(-0.35, 0, z) * 0.3);
        o[3] = lerp(0.72, 1.0, band * 0.65) * v + rim * 0.3;
        o[4] = lerp(0.84, 0.76, band * 0.65) * v + rim * 0.9;
        o[5] = lerp(1.0, 0.5, band * 0.65) * v + rim * 0.85;
      } else {
        const r = Math.hypot(bx, bz);
        const hidden = z < 0 && x * x + y * y < 1.05 ? 0.18 : 1;
        const v = (0.32 + 0.22 * Math.sin(r * 22)) * hidden;
        o[3] = 1.0 * v; o[4] = 0.74 * v; o[5] = 0.42 * v;
      }
    }

    // ───── morphing ─────
    let shapeNow = SH.SING;
    let alpha = 0, alphaTarget = 0;
    let warp = 0;

    function morph(id, delay = 0) {
      if (id === shapeNow) return;
      shapeNow = id;
      const t = clock();
      const smp = sample(id);
      for (let j = 0; j < NM; j++) {
        const i = NS + j, i3 = i * 3, s3 = j * 3;
        if (t >= sw[i]) {
          baseA[i3] = baseB[i3]; baseA[i3 + 1] = baseB[i3 + 1]; baseA[i3 + 2] = baseB[i3 + 2];
          partA[i] = partB[i]; shA[i] = shB[i];
        }
        baseB[i3] = smp.base[s3]; baseB[i3 + 1] = smp.base[s3 + 1]; baseB[i3 + 2] = smp.base[s3 + 2];
        partB[i] = smp.part[j]; shB[i] = id;
        const wx = id === SH.FIELD ? 1 - smp.base[s3 + 1] : (clamp(smp.base[s3], -1.2, 1.2) + 1.2) / 2.4;
        sw[i] = t + delay + wx * 0.5 + R[i] * 0.45;
      }
      warp = 34;
    }

    function bang() {
      const t = clock();
      shapeNow = SH.FREE;
      morph(SH.TEXT);
      for (let j = 0; j < NM; j++) {
        const i = NS + j, i3 = i * 3;
        shA[i] = SH.FREE;
        const sp = 3 + Math.pow(R2[i], 3) * 44;
        Vel[i3] = Dir[i3] * sp; Vel[i3 + 1] = Dir[i3 + 1] * sp; Vel[i3 + 2] = Dir[i3 + 2] * sp;
        sw[i] = t + 0.3 + R[i] * 0.7 + ((baseB[i3] + 1) / 2) * 0.35;
      }
      warp = 60;
      alpha = alphaTarget = 1;
    }

    function jumpTo(id) {
      morph(id);
      const t = clock();
      for (let i = NS; i < N; i++) sw[i] = t;
      alpha = alphaTarget = 1;
    }

    // ───── impulses ─────
    function project(i3) {
      const p = FOCAL / Math.max(FOCAL - Pos[i3 + 2], 40);
      return p;
    }
    function impulse(cx, cy, radius, strength, pull) {
      for (let i = NS; i < NS + activeMain; i++) {
        const i3 = i * 3, p = project(i3);
        const dx = Pos[i3] * p - cx, dy = Pos[i3 + 1] * p - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 > radius * radius) continue;
        const d = Math.sqrt(d2) + 1e-3, f = Math.pow(1 - d / radius, 1.6) * strength / p;
        const sgn = pull ? -1 : 1;
        Vel[i3] += (dx / d) * f * sgn; Vel[i3 + 1] += (dy / d) * f * sgn;
        Vel[i3 + 2] += (R[i] - 0.5) * f * 0.9;
      }
    }

    // ───── frame loop ─────
    const K = 0.034;
    let last = clock(), rotX = 0, rotY = 0, frames = 0, slow = 0;

    function frame() {
      const t = clock();
      const dt = Math.min(Math.max(t - last, 0.001), 0.05);
      last = t;
      const k60 = dt * 60;
      const damp = Math.pow(0.86, k60);
      anchors();
      updateState(t);
      alpha = lerp(alpha, alphaTarget, 0.04 * k60);
      warp *= Math.pow(0.94, k60);

      // stars
      const sp = (0.8 + warp) * k60;
      for (let i = 0; i < NS; i++) {
        const i3 = i * 3;
        Pos[i3 + 2] += sp;
        if (Pos[i3 + 2] > 600) seedStar(i, true);
      }

      // main particles
      const mouse = ptr.inside;
      const RR = view.small ? 80 : 120, RR2 = RR * RR;
      const HR = 360, HR2 = HR * HR;
      const holding = ptr.holding;
      const end = NS + activeMain;
      for (let i = NS; i < end; i++) {
        const i3 = i * 3;
        const onB = t >= sw[i];
        const sh = onB ? shB[i] : shA[i];
        const bb = onB ? baseB : baseA;
        const bx = bb[i3], by = bb[i3 + 1], bz = bb[i3 + 2];
        const part = onB ? partB[i] : partA[i];

        let k = K, swirl = 0;
        switch (sh) {
          case SH.TEXT: evalText(i, bx, by, bz, t); break;
          case SH.FIELD: evalField(i, bx, by, bz, t); break;
          case SH.LAMB: evalLamb(i, bx, by, bz, part, t); break;
          case SH.CAT: evalCat(i, bx, by, bz, part, t); break;
          case SH.PLANET: evalPlanet(i, bx, by, bz, part, t); break;
          case SH.FREE: k = 0; o[3] = 0.9; o[4] = 0.8; o[5] = 0.66; break;
          default: evalSing(i, t);
        }
        if (onB) {
          const a = smooth(0, 1, (t - sw[i]) * 1.15);
          k *= 0.06 + 0.94 * a;
          swirl = (1 - a) * 1.1;
        } else if (sw[i] > t && sh !== SH.FREE) {
          k *= 0.5;
          swirl = 0.35;
        }

        const x = Pos[i3], y = Pos[i3 + 1], z = Pos[i3 + 2];
        let ax = (o[0] - x) * k, ay = (o[1] - y) * k, az = (o[2] - z) * k;
        if (swirl > 0.002) {
          const ph = R[i] * 6.283;
          ax += Math.sin(y * 0.009 + t * 0.9 + ph) * swirl;
          ay += Math.cos(x * 0.009 - t * 1.1 + ph) * swirl;
          az += Math.sin((x - y) * 0.007 + t * 0.7) * swirl;
        }
        if (mouse) {
          const p = FOCAL / Math.max(FOCAL - z, 40);
          const dx = x * p - ptr.x, dy = y * p - ptr.y, d2 = dx * dx + dy * dy;
          if (d2 < RR2) {
            const d = Math.sqrt(d2) + 1e-3, f = (1 - d / RR) * (1 - d / RR) * 2.4 / p;
            ax += (dx / d) * f; ay += (dy / d) * f;
          }
          if (holding && d2 < HR2) {
            const d = Math.sqrt(d2) + 1e-3, f = (1 - d / HR) / p;
            ax += (-dx / d * 1.5 - dy / d * 2.1) * f;
            ay += (-dy / d * 1.5 + dx / d * 2.1) * f;
            az += (R2[i] - 0.5) * f * 0.6;
            ax -= (o[0] - x) * k * f * p * 0.9;
            ay -= (o[1] - y) * k * f * p * 0.9;
          }
        }
        Vel[i3] = Vel[i3] * damp + ax * k60;
        Vel[i3 + 1] = Vel[i3 + 1] * damp + ay * k60;
        Vel[i3 + 2] = Vel[i3 + 2] * damp + az * k60;
        Pos[i3] = x + Vel[i3] * k60;
        Pos[i3 + 1] = y + Vel[i3 + 1] * k60;
        Pos[i3 + 2] = z + Vel[i3 + 2] * k60;

        const ck = Math.min(1, 0.08 * k60);
        Col[i3] += (o[3] - Col[i3]) * ck;
        Col[i3 + 1] += (o[4] - Col[i3 + 1]) * ck;
        Col[i3 + 2] += (o[5] - Col[i3 + 2]) * ck;
      }

      // scene rotation: gentle parallax from the pointer plus slow drift
      const fieldDamp = shapeNow === SH.FIELD ? 0.25 : 1;
      const nx = ptr.inside ? ptr.x / (view.w * 0.5) : 0;
      const ny = ptr.inside ? ptr.y / (view.h * 0.5) : 0;
      rotY = lerp(rotY, (nx * 0.2 + Math.sin(t * 0.27) * 0.05) * fieldDamp, 0.05);
      rotX = lerp(rotX, -ny * 0.12 * fieldDamp, 0.05);

      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindBuffer(gl.ARRAY_BUFFER, bPos);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, Pos.subarray(0, end * 3));
      gl.bindBuffer(gl.ARRAY_BUFFER, bCol);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, Col.subarray(0, end * 3));
      gl.uniform2f(U.uRes, view.w, view.h);
      gl.uniform1f(U.uDpr, view.dpr);
      gl.uniform1f(U.uFocal, FOCAL);
      gl.uniform1f(U.uTime, t);
      gl.uniform1f(U.uRx, rotX);
      gl.uniform1f(U.uRy, rotY);
      gl.uniform1f(U.uAlpha, alpha);
      gl.drawArrays(gl.POINTS, 0, end);

      // adaptive quality: thin the swarm if frames are consistently slow
      if (ui.ready && activeMain === NM) {
        frames++;
        if (dt > 1 / 38) slow++;
        if (frames === 150) {
          if (slow > 90) activeMain = Math.round(NM * 0.55);
          frames = slow = 0;
        }
      }
      ui.tick(t);
      requestAnimationFrame(frame);
    }

    return {
      SH, ST, ptr, morph, bang, jumpTo, impulse, resize, sample,
      start() { alphaTarget = 1; requestAnimationFrame(frame); },
      get shape() { return shapeNow; },
      lambHit(x, y) { const a = A.lamb; return Math.hypot(x - a.cx, (y - a.cy) * 1.15) < a.s * 0.95; },
      catHit(x, y) { const a = A.cat; return Math.hypot(x - a.cx, y - a.cy) < a.s * 0.95; },
      lambHead() { const a = A.lamb; return [a.cx + (0.74 - LAMB_OFF[0]) * a.s, a.cy + (-0.68 - LAMB_OFF[1]) * a.s]; },
      catHead() { const a = A.cat; return [a.cx - CAT_OFF[0] * a.s, a.cy + (-1.02 - CAT_OFF[1]) * a.s]; },
    };
  }

  // ───────────────────────── UI: chapters, HUD, pointer ─────────────────────────

  const sections = $$('.chapter');
  const railBtns = $$('.rail button');
  const label = $('.chapter-label');
  const timecode = $('.timecode');
  const cursor = $('.cursor');
  const fx = $('.fx');
  const soundBtn = $('.sound');
  const LABELS = ['CH.00 — INTRO', 'CH.01 — THE FIELD', 'CH.02 — THE LAMB', 'CH.03 — THE CAT', 'CH.04 — AFTER DARK'];

  const ui = {
    ready: false,
    chapter: -1,
    lastTC: '',
    cur: { x: innerWidth / 2, y: innerHeight / 2, tx: innerWidth / 2, ty: innerHeight / 2 },
    tick(t) {
      const f = Math.floor(t * 24) % 24, s = Math.floor(t) % 60, m = Math.floor(t / 60) % 60, h = Math.floor(t / 3600);
      const tc = [h, m, s, f].map((v) => String(v).padStart(2, '0')).join(':');
      if (tc !== this.lastTC) { timecode.textContent = tc; this.lastTC = tc; }
      const c = this.cur;
      c.x += (c.tx - c.x) * 0.22; c.y += (c.ty - c.y) * 0.22;
      cursor.style.transform = `translate3d(${c.x}px, ${c.y}px, 0)`;
      if (pointer.down && !pointer.moved && !pointer.holding && clock() - pointer.downT > 0.22) startHold();
    },
  };

  function scramble(el, text) {
    const chars = '▚▞▙▟░▒▓#/<>_=+*0123456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    const start = performance.now(), dur = 560;
    cancelAnimationFrame(el._raf);
    const step = () => {
      const p = Math.min(1, (performance.now() - start) / dur);
      let out = '';
      for (let i = 0; i < text.length; i++) out += i < p * text.length || text[i] === ' ' ? text[i] : chars[(Math.random() * chars.length) | 0];
      el.textContent = out;
      if (p < 1) el._raf = requestAnimationFrame(step);
    };
    step();
  }

  const CHAPTER_SHAPES = engine ? [engine.SH.TEXT, engine.SH.FIELD, engine.SH.LAMB, engine.SH.CAT, engine.SH.PLANET] : [];

  function setChapter(c) {
    if (c === ui.chapter) return;
    ui.chapter = c;
    body.dataset.chapter = String(c);
    sections.forEach((s, k) => s.classList.toggle('in', k === c));
    railBtns.forEach((b, k) => b.classList.toggle('on', k === c));
    scramble(label, LABELS[c]);
    if (engine && engine.shape !== CHAPTER_SHAPES[c]) {
      engine.morph(CHAPTER_SHAPES[c]);
      Sound.whoosh();
    }
  }

  function detectChapter() {
    const mid = innerHeight * 0.55;
    let c = 0;
    sections.forEach((s, k) => { if (s.getBoundingClientRect().top <= mid) c = k; });
    return c;
  }

  let scrollQueued = false;
  addEventListener('scroll', () => {
    if (scrollQueued || !ui.ready) return;
    scrollQueued = true;
    requestAnimationFrame(() => { scrollQueued = false; setChapter(detectChapter()); });
  }, { passive: true });

  railBtns.forEach((b) => b.addEventListener('click', () => {
    sections[+b.dataset.go].scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
  }));

  soundBtn.addEventListener('click', () => {
    const on = Sound.toggle();
    soundBtn.setAttribute('aria-pressed', String(on));
    soundBtn.querySelector('b').textContent = on ? 'ON' : 'OFF';
  });

  addEventListener('resize', () => {
    measure();
    anchors();
    if (engine) engine.resize();
  });

  // ───── pointer interactions ─────
  const pointer = { down: false, moved: false, holding: false, downT: 0, downX: 0, downY: 0 };

  function setPtr(e) {
    if (!engine) return;
    engine.ptr.x = e.clientX - view.w / 2;
    engine.ptr.y = e.clientY - view.h / 2;
    engine.ptr.inside = true;
  }

  function spawn(cls, x, y, text) {
    const el = document.createElement('div');
    el.className = cls;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    if (text) el.textContent = text;
    fx.appendChild(el);
    el.addEventListener('animationend', () => el.remove(), { once: true });
  }

  function hotspot(x, y) {
    if (!engine) return '';
    if (ui.chapter === 2 && engine.lambHit(x, y)) return 'lamb';
    if (ui.chapter === 3 && engine.catHit(x, y)) return 'cat';
    return '';
  }

  function lambReact() {
    engine.ST.lambHopT = clock();
    const [x, y] = engine.lambHead();
    spawn('bubble', view.w / 2 + x, view.h / 2 + y, '咩～');
    Sound.baa();
  }

  function catReact() {
    engine.ST.catHappyT = clock();
    const [x, y] = engine.catHead();
    spawn('bubble cat', view.w / 2 + x, view.h / 2 + y, '喵～');
    Sound.meow();
  }

  function startHold() {
    pointer.holding = true;
    if (engine) engine.ptr.holding = true;
    cursor.classList.add('hold');
  }

  addEventListener('pointermove', (e) => {
    setPtr(e);
    if (e.pointerType === 'mouse') body.classList.add('has-pointer');
    ui.cur.tx = e.clientX; ui.cur.ty = e.clientY;
    if (pointer.down && Math.hypot(e.clientX - pointer.downX, e.clientY - pointer.downY) > 12) pointer.moved = true;
    const interactive = e.target.closest && e.target.closest('a, button');
    cursor.classList.toggle('hot', !!interactive || !!hotspot(e.clientX - view.w / 2, e.clientY - view.h / 2));
  }, { passive: true });

  document.addEventListener('mouseout', (e) => { if (!e.relatedTarget && engine) engine.ptr.inside = false; });

  addEventListener('pointerdown', (e) => {
    if (e.target.closest && e.target.closest('a, button')) return;
    if (!ui.ready) { skipIntro(); return; }
    if (e.button && e.button !== 0) return;
    setPtr(e);
    Object.assign(pointer, { down: true, moved: false, holding: false, downT: clock(), downX: e.clientX, downY: e.clientY });
  });

  function endPointer(e, cancelled) {
    if (!pointer.down) return;
    pointer.down = false;
    const x = e.clientX - view.w / 2, y = e.clientY - view.h / 2;
    if (pointer.holding) {
      if (engine && !cancelled) engine.impulse(x, y, 440, 30, false);
      spawn('ring cool', e.clientX, e.clientY);
      Sound.thump(0.6); Sound.whoosh();
    } else if (!cancelled && !pointer.moved && clock() - pointer.downT < 0.35 && engine) {
      const spot = hotspot(x, y);
      engine.impulse(x, y, spot ? 220 : 320, spot ? 10 : 22, false);
      spawn('ring', e.clientX, e.clientY);
      Sound.thump();
      if (spot === 'lamb') lambReact();
      if (spot === 'cat') catReact();
    }
    pointer.holding = false;
    if (engine) {
      engine.ptr.holding = false;
      if (e.pointerType !== 'mouse') engine.ptr.inside = false;
    }
    cursor.classList.remove('hold');
  }
  addEventListener('pointerup', (e) => endPointer(e, false));
  addEventListener('pointercancel', (e) => endPointer(e, true));
  $('#stage').addEventListener('contextmenu', (e) => e.preventDefault());

  // ───── keyboard easter eggs ─────
  let typed = '';
  addEventListener('keydown', (e) => {
    if (!ui.ready) { skipIntro(); return; }
    if (e.key.length !== 1) return;
    typed = (typed + e.key.toLowerCase()).slice(-8);
    const go = (idx, react) => {
      sections[idx].scrollIntoView({ behavior: 'smooth' });
      setTimeout(react, ui.chapter === idx ? 0 : 1100);
      typed = '';
    };
    if (engine && typed.endsWith('meow')) go(3, catReact);
    else if (engine && typed.endsWith('baa')) go(2, lambReact);
  });

  // ───── intro sequence ─────
  let banged = false, introTimer = 0;

  function finishIntro() {
    if (ui.ready) return;
    ui.ready = true;
    body.classList.remove('locked', 'intro-word-on');
    body.classList.add('ready');
    setChapter(detectChapter());
  }

  function bang() {
    if (banged) return;
    banged = true;
    clearTimeout(introTimer);
    body.classList.remove('intro-word-on');
    body.classList.add('bang');
    engine.bang();
    Sound.boom();
    setTimeout(finishIntro, 1300);
  }

  function skipIntro() {
    if (!engine) return finishIntro();
    if (!banged) bang();
    else finishIntro();
  }

  ['wheel', 'touchstart'].forEach((ev) => addEventListener(ev, () => { if (!ui.ready) skipIntro(); }, { passive: true }));

  async function intro() {
    if (!engine) {
      body.classList.add('no-webgl');
      finishIntro();
      const loop = () => { ui.tick(clock()); requestAnimationFrame(loop); };
      loop();
      return;
    }
    body.classList.add('locked');
    try {
      await Promise.race([document.fonts.load('800 120px Unbounded'), sleep(1800)]);
    } catch (e) { /* fall back to system font */ }
    engine.sample(engine.SH.TEXT);
    engine.start();
    if (reduceMotion) {
      engine.jumpTo(engine.SH.TEXT);
      finishIntro();
      return;
    }
    await sleep(200);
    if (banged) return;
    body.classList.add('intro-word-on');
    introTimer = setTimeout(bang, 2000);
  }

  intro();
})();
