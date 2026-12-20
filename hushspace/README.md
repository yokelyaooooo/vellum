<div align="center">

# hushspace

**An offline-first Apple iOS 26 / macOS Tahoe Liquid Glass spatial focus studio & procedural Web Audio soundscape mixer.**

Zero signup · Zero external MP3s · Zero build step · 100% Web Audio API synthesis

[**Live Demo → https://yokelyaooooo.github.io/hushspace/**](https://yokelyaooooo.github.io/hushspace/)

[![CI](https://github.com/yokelyaooooo/hushspace/actions/workflows/ci.yml/badge.svg)](https://github.com/yokelyaooooo/hushspace/actions/workflows/ci.yml)
[![Pages](https://github.com/yokelyaooooo/hushspace/actions/workflows/pages.yml/badge.svg)](https://yokelyaooooo.github.io/hushspace/)
[![License: MIT](https://img.shields.io/badge/License-MIT-5cebd2.svg)](LICENSE)

<img src="assets/demo.gif" alt="hushspace animated showcase cycling through living atmospheres, spatial focus ring, and Liquid Glass sound mixer" width="100%" />

</div>

---

## Visual Tour

### Coastal Aurora · Focus Ring & Liquid Glass Mixer
Luminous sea-glass teal aurora curtains drifting over reflective fjord twilight, paired with tactile dark Liquid Glass sheets and 8 real-time procedural audio channels.

<img src="assets/hero-aurora.png" alt="hushspace Coastal Aurora scene with spatial focus ring and Liquid Glass soundscape mixer" width="100%" />

### Rainy Tokyo Window · Animated Raindrops & Warm Bokeh
Warm amber and lantern-rose city bokeh glowing behind condensation-misted glass, with realistic trailing raindrops sliding down the pane in Flow 50:00 mode.

<img src="assets/scene-rain.png" alt="hushspace Rainy Tokyo Window scene with trailing raindrops and amber bokeh" width="100%" />

### Sunlit Morning Forest · Bright Light Glass Mode & 4-7-8 Breathing Orb
Dappled sage, diagonal golden sunbeams, and drifting pollen motes paired with luminous pearl-white **Light Glass** surfaces and a smoothly expanding **4-7-8 Breathing Orb**.

<img src="assets/scene-forest.png" alt="hushspace Sunlit Morning Forest bright Light Glass mode with 4-7-8 breathing orb" width="100%" />

<div align="center">
  <img src="assets/mobile-ios.png" alt="hushspace iOS 26 mobile layout at 390x844" width="320" />
  <br />
  <sub><em>iOS 26 responsive layout (390×844) with slide-up Liquid Glass mixer sheet &amp; floating capsule dock</em></sub>
</div>

---

## Highlights

- **5 Living Procedural Atmospheres** (60 fps DPR-aware `<canvas>` with smooth crossfade & `prefers-reduced-motion` support):
  1. **Coastal Aurora** — multi-octave teal/violet aurora ribbons, fjord silhouettes, twinkling stars, and shimmering water reflections
  2. **Rainy Tokyo Window** — soft city skyline, warm amber/rose/cyan bokeh, clinging glass beads, and stick-slip trailing raindrops
  3. **Sunlit Morning Forest** — bright sage mist, volumetric golden sunbeams, dappled canopy bokeh, and floating pollen (auto-pairs with **Light Glass**)
  4. **Midnight Hearth** — warm breathing ember radiance and swirling rising spark motes
  5. **Alpine Dusk** — macOS Sequoia/Tahoe-inspired peach-lavender horizon with 5 layered mountain ridges
- **8 Real Procedural Web Audio API Channels** (zero external audio files, click-free `setTargetAtTime` ramping, master limiter):
  - **Soft Rain** — filtered Paul Kellet pink noise + stochastic panned droplet pings
  - **Distant Thunder** — modulated brown-noise bed + occasional low rolling swells
  - **Café Murmur** — 3 LFO-swept formant bandpass layers + sparse delicate porcelain clinks
  - **Fireplace Crackle** — warm ember rumble + resonant stochastic wood pop transients
  - **Ocean Surf** — slow asymmetric 9-second wave LFO filtering brown/pink noise
  - **Forest Wind** — dual detuned sweeping canopy breeze bands
  - **Vinyl Crackle** — warm analog hiss + delicate dust micro-ticks
  - **Binaural Focus** — stereo dual-oscillator drone with switchable **Alpha (`10 Hz`)** focus & **Theta (`6 Hz`)** calm bands
- **Spatial Focus Ring Modes**:
  - **Focus** (`25:00`) & **Flow** (`50:00`) countdown rings with optical bloom & precision tick marks
  - **Breathe** (`4-7-8`) guided cycle with smooth cosine-eased luminous Breathing Orb
  - **Clock** live ambient timepiece with sweeping seconds arc
- **4 Curated Studio Presets**: *Deep Work*, *Rainy Café*, *Midnight Reading*, *Power Nap*
- **Shareable Mood Room Links**: full studio state serializes cleanly into the URL `#hash` with strict numeric clamping and enum sanitization (zero backend, zero XSS)
- **Light / Dark Glass Tint & Fullscreen Zen**: switch effortlessly between frosted obsidian glass and bright pearl glass, or hide the mixer for distraction-free stillness

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `Space` | Start / Pause Focus timer, Breathing guide, or Audio |
| `1` – `5` | Switch atmosphere scene |
| `M` | Mute / Unmute master output |
| `G` | Toggle Light / Dark Liquid Glass tint |
| `F` | Toggle Fullscreen Zen |
| `Esc` | Close mobile mixer sheet |

## Run Locally & Test

No bundler, build step, or runtime dependencies required.

```bash
git clone https://github.com/yokelyaooooo/hushspace.git
cd hushspace

# Serve locally (ES modules require HTTP)
python -m http.server 4173
# Open http://localhost:4173

# Run syntax checks & unit tests (Node.js >= 20)
npm run check
```

## Project Structure

```text
hushspace/
├── index.html                 # Zero-CDN semantic shell & SVG icon definitions
├── styles/liquid-glass.css    # Multi-layer optical Liquid Glass design system (Dark & Light)
├── js/
│   ├── state.js               # Pure ES module: presets, timer math, 4-7-8 breathing & safe hash codec
│   ├── audio-engine.js        # Procedural Web Audio API synthesizer (8 channels + binaural alpha/theta)
│   ├── scenes.js              # 60fps DPR-aware living canvas renderer (5 scenes + crossfade)
│   └── app.js                 # UI controller connecting state, audio engine & canvas scenes
├── test/hushspace.test.mjs    # node:test suite (presets, hash XSS safety, timer/breathing math, syntax)
└── .github/workflows/         # Automated CI & official GitHub Pages deployment
```

## License

MIT © 2026 [YokelYao](LICENSE)
