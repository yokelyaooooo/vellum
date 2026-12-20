import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ScrollToPlugin } from 'gsap/ScrollToPlugin'
import { companions } from './constellations.js'
import { landscape } from './scene.js'
import { destination, duration, stops } from './sequence.js'
import { soundtrack } from './sound.js'

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin)

const $ = id => document.getElementById(id)
const stage = $('stage')
const body = document.body
const note = $('note')
const tracks = [...document.querySelectorAll('.tracks button')]
const preference = matchMedia('(prefers-reduced-motion: reduce)')
const reduced = () => $('reduce').checked
const scene = landscape(stage)
const sound = soundtrack()
const closeStars = companions(sound, reduced)
const inFilm = () => body.dataset.mode !== 'explore'
const paused = () => body.dataset.mode === 'paused'
const two = number => String(number).padStart(2, '0')
let time = 0
let chapter = 0
let target = 0
let gestureFrom = null
let travel
let film
let noticeTimer

function notify(text) {
  $('notice').textContent = text
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => { $('notice').textContent = '' }, 2600)
}

function render(seconds) {
  time = Math.max(0, Math.min(seconds, duration))
  const next = scene.present(time, inFilm(), reduced(), paused() || note.open)
  if (next !== chapter) {
    chapter = next
    body.dataset.scene = chapter
    $('number').textContent = two(chapter + 1)
    $('chapter').textContent = tracks[chapter].getAttribute('aria-label')
    $('explore').querySelector('span').textContent = chapter === 2 ? '回到起点' : '滚动换景'
    tracks.forEach((button, i) => {
      if (i === chapter) button.setAttribute('aria-current', 'true')
      else button.removeAttribute('aria-current')
    })
    sound.move(chapter)
  }
  if (inFilm()) {
    const input = $('seek')
    input.value = time
    input.style.setProperty('--played', `${100 * time / duration}%`)
    input.setAttribute('aria-valuetext', `${Math.floor(time)} 秒，共 ${duration} 秒`)
    $('elapsed').textContent = `00:${two(Math.floor(time))}`
  }
}

function syncSound() {
  sound.mute(document.hidden || note.open || paused())
}

function setMode(mode) {
  body.dataset.mode = mode
  $('transport').hidden = !inFilm()
  $('pause').setAttribute('aria-label', paused() ? '继续播放' : '暂停')
  $('travellers').inert = inFilm()
  syncSound()
  render(time)
}

function stopTravel() {
  travel?.kill()
  travel = null
}

function go(index, instant = false) {
  closeStars()
  stopTravel()
  gestureFrom = null
  target = (index + stops.length) % stops.length
  const y = Math.round(ScrollTrigger.maxScroll(window) * stops[target] / duration)
  if (instant || reduced() || Math.abs(scrollY - y) < 2) {
    window.scrollTo(0, y)
    render(stops[target])
    return
  }
  travel = gsap.to(window, {
    scrollTo: { y, autoKill: true, onAutoKill: stopTravel },
    duration: Math.abs(time - stops[target]) > 13 ? 1.4 : 1.07,
    ease: 'power1.inOut',
    onComplete() {
      travel = null
      render(stops[target])
    },
  })
}

function step(direction) {
  go((travel ? target : chapter) + direction)
}

function leaveFilm(finished = false) {
  if (!inFilm()) return
  const restore = $('transport').contains(document.activeElement)
  film.kill()
  setMode('explore')
  $('play-label').textContent = finished ? '重播序章' : '播放序章'
  go(chapter, true)
  if (restore) $('play').focus({ preventScroll: true })
}

function play() {
  closeStars()
  stopTravel()
  gestureFrom = null
  const clock = { value: 0 }
  time = 0
  setMode('playing')
  film = gsap.to(clock, {
    value: duration,
    duration,
    ease: 'none',
    onUpdate() {
      sound.score(time, clock.value)
      render(clock.value)
    },
    onComplete: () => leaveFilm(true),
  })
  $('pause').focus({ preventScroll: true })
}

function togglePlayback() {
  if (!inFilm()) return play()
  if (paused()) {
    setMode('playing')
    if (time >= duration) film.restart()
    else film.resume()
  } else {
    film.pause()
    setMode('paused')
  }
}

// Programmatic playback doesn't animate window.scrollY. A real wheel or touch
// gesture takes over at the current film frame, before the browser scrolls.
function takeOver(event) {
  if (note.open || event.ctrlKey || event.touches?.length > 1 || event.target.closest?.('input')) return
  stopTravel()
  gestureFrom ??= time
  if (!inFilm()) return
  film.kill()
  target = chapter
  setMode('explore')
  window.scrollTo(0, ScrollTrigger.maxScroll(window) * time / duration)
}

function motionPreference(value) {
  $('reduce').checked = value
  body.classList.toggle('reduced', value)
  if (travel) go(target, true)
  render(time)
}
motionPreference(preference.matches)
preference.addEventListener('change', event => motionPreference(event.matches))
$('reduce').addEventListener('change', () => motionPreference(reduced()))

const scroll = ScrollTrigger.create({
  start: 0,
  end: 'max',
  onUpdate(self) {
    if (inFilm() || note.open) return
    if (!travel) gestureFrom ??= time
    closeStars()
    render(self.progress * duration)
  },
})
ScrollTrigger.addEventListener('scrollEnd', () => {
  if (travel || inFilm() || note.open || gestureFrom === null) return
  const stop = destination(gestureFrom, time)
  gestureFrom = null
  if (Math.abs(time - stops[stop]) > .04) go(stop)
  else target = stop
})
render(scroll.progress * duration)
target = chapter
window.addEventListener('wheel', takeOver, { passive: true })
window.addEventListener('touchmove', takeOver, { passive: true })

$('home').addEventListener('click', () => {
  leaveFilm()
  go(0)
})
$('previous').addEventListener('click', () => step(-1))
$('next').addEventListener('click', () => step(1))
$('explore').addEventListener('click', () => step(1))
tracks.forEach((button, i) => button.addEventListener('click', () => go(i)))
$('play').addEventListener('click', play)
$('pause').addEventListener('click', togglePlayback)
$('exit').addEventListener('click', () => leaveFilm())
$('seek').addEventListener('input', event => {
  const position = event.target.valueAsNumber
  if (!paused()) togglePlayback()
  film.time(position, true)
  render(position)
})

$('wish-area').addEventListener('click', event => {
  if (!$('constellation').hidden) return closeStars()
  const x = event.detail ? event.clientX : innerWidth * .72
  const y = event.detail ? event.clientY : innerHeight * .29
  scene.wish(x, y)
  sound.wish(x / innerWidth)
})

$('sound').addEventListener('click', async () => {
  try {
    const active = await sound.toggle()
    $('sound').setAttribute('aria-pressed', String(active))
    $('sound-label').textContent = active ? '关闭声音' : '开启声音'
  } catch {
    notify('此浏览器暂时无法播放声音')
  }
})

const full = $('fullscreen')
full.hidden = !document.fullscreenEnabled
full.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    notify('当前窗口不支持全屏')
  }
})
document.addEventListener('fullscreenchange', () => {
  full.title = document.fullscreenElement ? '退出全屏' : '进入全屏'
  full.setAttribute('aria-label', full.title)
})

$('about').addEventListener('click', () => {
  closeStars()
  if (travel) go(target, true)
  if (inFilm() && !paused()) togglePlayback()
  note.showModal()
  syncSound()
  render(time)
})
$('close-about').addEventListener('click', () => note.close())
note.addEventListener('click', event => {
  if (event.target !== note) return
  const { left, right, top, bottom } = note.getBoundingClientRect()
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) note.close()
})
note.addEventListener('close', () => {
  syncSound()
  render(time)
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && inFilm() && !paused()) togglePlayback()
  syncSound()
})

document.addEventListener('keydown', event => {
  if (note.open || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
  if (event.key === 'Escape') {
    closeStars()
    leaveFilm()
    return
  }
  if (event.target.matches('input')) return
  if (event.code === 'Space') {
    if (event.target.matches('button')) return
    event.preventDefault()
    if (!event.repeat) togglePlayback()
    return
  }
  const keys = { ArrowLeft: -1, ArrowUp: -1, PageUp: -1, ArrowRight: 1, ArrowDown: 1, PageDown: 1 }
  if (!keys[event.key] && event.key !== 'Home' && event.key !== 'End') return
  event.preventDefault()
  if (event.repeat) return
  leaveFilm()
  if (event.key === 'Home') go(0)
  else if (event.key === 'End') go(2)
  else step(keys[event.key])
})
