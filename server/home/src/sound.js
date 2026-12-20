// Five sustained voices and a glass bell. No media request or audio context
// until a visitor explicitly enables sound.
const chords = [
  [73.42, 110, 146.83, 220, 277.18],
  [49, 98, 146.83, 220, 246.94],
  [55, 82.41, 146.83, 220, 329.63],
]

// The same falling interval returns upside down as the fireflies rise.
const cues = [
  [.32, 659.26], [1.12, 493.88], [2.4, 440], [4.1, 293.66],
  [7.45, 246.94], [9.6, 440], [10.15, 493.88], [11.9, 293.66],
  [13.4, 587.33], [13.92, 493.88], [14.65, 440], [15.5, 293.66],
  [18.8, 293.66], [19.6, 440], [20.55, 493.88], [21.7, 659.26], [22.15, 880],
]

export function soundtrack() {
  let ctx, output, space
  let on = false
  let chapter = 0
  let quiet = false
  let suspendTimer
  const voices = []

  function init() {
    ctx = new AudioContext()
    output = ctx.createGain()
    output.gain.value = 0
    output.connect(ctx.destination)
    space = ctx.createConvolver()
    const impulse = ctx.createBuffer(2, ctx.sampleRate * 3, ctx.sampleRate)
    for (let i = 0; i < 2; ++i) {
      const channel = impulse.getChannelData(i)
      for (let j = 0; j < channel.length; ++j) {
        channel[j] = (Math.random() * 2 - 1) * (1 - j / channel.length) ** 3
      }
    }
    space.buffer = impulse
    space.connect(output)
    chords[chapter].forEach((hz, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      const lfo = ctx.createOscillator()
      const depth = ctx.createGain()
      osc.frequency.value = hz
      osc.type = i < 2 ? 'sine' : 'triangle'
      gain.gain.value = [.12, .09, .04, .021, .014][i]
      depth.gain.value = gain.gain.value * .61
      lfo.frequency.value = .036 + i * .033
      lfo.connect(depth).connect(gain.gain)
      osc.connect(gain).connect(output)
      gain.connect(space)
      voices.push(osc)
      lfo.start()
      osc.start()
    })
  }

  function bell(frequency, delay = 0, volume = .066) {
    if (!on || quiet) return
    const start = ctx.currentTime + delay
    for (const ratio of [1, 2.004, 3.01]) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.frequency.value = frequency * ratio
      gain.gain.setValueAtTime(.0001, start)
      gain.gain.exponentialRampToValueAtTime(volume / ratio ** 2, start + .036)
      gain.gain.exponentialRampToValueAtTime(.0001, start + 3.8 / ratio)
      osc.connect(gain).connect(space)
      gain.connect(output)
      osc.start(start)
      osc.stop(start + 4)
    }
  }

  function swell() {
    const now = ctx.currentTime
    const breeze = ctx.createBufferSource()
    const filter = ctx.createBiquadFilter()
    const gain = ctx.createGain()
    breeze.buffer = space.buffer
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(130, now)
    filter.frequency.exponentialRampToValueAtTime(2450, now + 1.25)
    filter.frequency.exponentialRampToValueAtTime(90, now + 2.2)
    gain.gain.setValueAtTime(.001, now)
    gain.gain.linearRampToValueAtTime(.54, now + 1.25)
    gain.gain.exponentialRampToValueAtTime(.001, now + 2.4)
    breeze.connect(filter).connect(gain).connect(output)
    breeze.start()
    breeze.stop(now + 2.5)
  }

  function update() {
    if (!ctx) return
    clearTimeout(suspendTimer)
    const active = on && !quiet
    output.gain.setTargetAtTime(active ? .58 : 0, ctx.currentTime, active ? .44 : .06)
    if (!active) {
      suspendTimer = setTimeout(() => ctx.suspend().catch(() => {}), 360)
    } else if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {})
    }
  }

  return {
    async toggle() {
      if (!ctx) init()
      if (!on) await ctx.resume()
      on = !on
      update()
      if (on) bell(440, .16)
      return on
    },
    mute(value) {
      quiet = value
      update()
    },
    move(index) {
      chapter = index
      voices.forEach((voice, i) =>
        voice.frequency.setTargetAtTime(chords[index][i], ctx.currentTime, .32))
      bell(chords[index][2] * 2)
      bell(chords[index][4] * 2, .61)
    },
    score(from, to) {
      if (!on || quiet || to <= from || to - from > .5) return
      for (const [at, hz] of cues) {
        if (from < at && to >= at) bell(hz, 0, .081)
      }
      if ((from < 4.75 && to >= 4.75) || (from < 16.75 && to >= 16.75)) swell()
    },
    ring(animal) {
      const notes = animal === 'cat' ? [659.26, 880, 587.33] : [440, 493.88, 659.26]
      notes.forEach((hz, i) => bell(hz, i * .22))
    },
    wish(x) {
      bell([293.66, 440, 493.88, 587.33, 659.26][Math.min(4, Math.floor(x * 5))], .76, .05)
    },
  }
}
