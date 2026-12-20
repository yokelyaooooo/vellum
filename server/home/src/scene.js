import { stardust } from './lights.js'
import { enhanceSky } from './sky.js'
import { frameAt, smooth } from './sequence.js'

export function landscape(stage) {
  const sky = stage.querySelector('#sky')
  const valley = stage.querySelector('#valley')
  const hill = stage.querySelector('#hill')
  const tail = stage.querySelector('.tail')
  const light = stage.querySelector('#bloom')
  const verse = stage.querySelector('#verse')
  const [, aurora, orbit] = sky.querySelectorAll('picture')
  const night = valley.querySelector('picture:last-child')
  const dust = stardust(stage.querySelector('#stardust'))
  const aim = { x: 0, y: 0 }
  const pan = { x: 0, y: 0 }
  let frame = frameAt(0, false)
  let reduced, film, frozen, width, height, gl, raf
  let lastPaint = 0

  function resize() {
    width = stage.clientWidth
    height = stage.clientHeight
    dust.resize(width, height)
    gl?.resize(width, height)
    paint(performance.now())
  }

  function camera(now) {
    const breathing = reduced || film ? 0 : Math.sin(now / 8000) * .008
    const push = frame.push
    const x = pan.x * Math.min(10, width * .009)
    const y = pan.y * 5
    const move = (node, parallax, scale) => {
      node.style.transform = `translate3d(${x * parallax}px,${y * parallax}px,0) scale(${scale})`
    }
    move(sky, -.78, 1.023 + push * .25 + breathing)
    move(valley, .68, 1.04 + push * .18)
    move(hill, 1.8, 1.054 + push * (width < height ? .19 : .34))
  }

  function paint(now) {
    pan.x += (aim.x - pan.x) * .074
    pan.y += (aim.y - pan.y) * .074
    camera(now)
    if (!reduced) gl?.draw(film ? frame.time : now / 1000, frame.blend)
    dust.draw(now / 1000, frame, film, reduced, pan.x)
  }

  function loop(now) {
    if (now - lastPaint >= (width < 740 ? 32 : 22)) {
      paint(now)
      lastPaint = now
    }
    raf = requestAnimationFrame(loop)
  }

  function schedule() {
    cancelAnimationFrame(raf)
    if (!reduced && !frozen && !document.hidden) raf = requestAnimationFrame(loop)
  }

  function present(time, inFilm, still, paused) {
    const changed = reduced !== still || frozen !== paused || film !== inFilm
    frame = frameAt(time, still)
    reduced = still
    frozen = paused
    film = inFilm
    const { blend, flash, opacity, caption, chapter } = frame
    aurora.style.opacity = Math.min(1, blend)
    orbit.style.opacity = Math.max(0, blend - 1)
    night.style.opacity = 1 - Math.abs(1 - blend)
    light.style.opacity = flash * .47
    const line = film ? caption : ''
    if (verse.textContent !== line) verse.textContent = line
    verse.style.opacity = film ? opacity : 0
    const tip = smooth(8.8, 10, time) * smooth(13.3, 12.1, time)
    tail.style.rotate = film && !still ? `${tip * (Math.sin(time * 5.1) * 16 - 8)}deg` : ''
    if (changed) {
      if (reduced || film) aim.x = aim.y = pan.x = pan.y = 0
      if (!still && gl === undefined) {
        try {
          gl = enhanceSky(sky)
          gl?.resize(width, height)
        } catch {
          // A browser may allow a context but not the required shader precision.
          gl = null
        }
      }
      if (still) gl?.fallback()
      schedule()
    }
    if (changed || frozen || reduced) paint(performance.now())
    return chapter
  }

  stage.addEventListener('pointermove', event => {
    if (reduced || film || event.pointerType !== 'mouse') return
    aim.x = 1 - 2 * event.clientX / width
    aim.y = 1 - 2 * event.clientY / height
  })
  stage.addEventListener('pointerleave', () => { aim.x = aim.y = 0 })
  document.addEventListener('visibilitychange', schedule)
  resize()
  new ResizeObserver(resize).observe(stage)
  return {
    present,
    wish(x, y) {
      if (reduced) {
        // A stationary point of light is also feedback, without a streak.
        const star = document.createElement('i')
        star.className = 'wish'
        star.style.left = `${x}px`
        star.style.top = `${y}px`
        stage.append(star)
        setTimeout(() => star.remove(), 1400)
      } else {
        dust.wish(x, y)
      }
    },
  }
}
