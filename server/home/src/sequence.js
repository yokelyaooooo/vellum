export const stops = [0, 12, 24]
export const duration = stops.at(-1)

const captions = [
  [1.2, 5.45, '小羊问，落下的星星都去哪儿了？'],
  [8.75, 13.35, '小猫轻轻摇了摇尾巴。'],
  [19.05, 23.3, '脚边，亮起了另一片银河。'],
]

export function smooth(a, b, value) {
  const f = Math.min(1, Math.max(0, (value - a) / (b - a)))
  return f * f * (3 - 2 * f)
}

// Each cut has a slow dolly, a fast passage through light and a soft landing.
// Playback, native scroll and the film scrubber all sample the same curve.
export function frameAt(time, reduced) {
  const chapter = Math.round(time / 12)
  const first = smooth(4.35, 7.65, time)
  const second = smooth(16.35, 19.65, time)
  const surge = Math.sin(Math.PI * (first + second)) ** 2
  const drift = Math.sin(time / 12 * Math.PI) ** 2
  const cue = captions.find(([from, to]) => time >= from && time <= to)
  return {
    time,
    chapter,
    blend: reduced ? chapter : first + second,
    flash: reduced ? 0 : surge,
    push: reduced ? 0 : .65 * drift + .35 * surge,
    caption: cue?.[2] ?? '',
    opacity: !cue ? 0 : reduced ? 1 :
      smooth(cue[0], cue[0] + .82, time) * smooth(cue[1], cue[1] - .72, time),
  }
}

// A trackpad flick can travel well past the next stop. Only promote small
// movements that would otherwise snap back to the exact starting chapter.
export function destination(start, time) {
  const nearest = Math.round(time / 12)
  const delta = time - start
  if (Math.abs(start - stops[nearest]) < .04 && Math.abs(delta) > .32) {
    return nearest + Math.sign(delta)
  }
  return nearest
}
