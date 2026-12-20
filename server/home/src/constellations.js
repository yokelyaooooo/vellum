// The coordinates are in the viewBox of the figure, not viewport pixels.
const shapes = {
  lamb: [
    [[54, 86], [38, 72], [44, 52], [62, 49], [68, 32], [89, 30], [104, 22],
      [126, 33], [141, 30], [153, 43], [165, 48]],
    [[165, 48], [166, 32], [179, 23], [191, 28], [194, 46], [219, 49], [203, 61],
      [195, 60], [191, 77], [174, 84], [161, 73], [155, 54], [142, 58], [127, 47], [165, 48]],
    [[161, 73], [153, 91], [150, 126], [137, 126], [133, 98], [108, 105],
      [83, 99], [75, 126], [62, 126], [54, 86], [23, 77], [31, 94], [54, 86]],
    [[62, 49], [89, 70], [54, 86], [83, 99], [89, 70], [126, 33]],
    [[89, 70], [133, 98], [161, 73], [127, 47]],
  ],
  cat: [
    [[69, 54], [67, 13], [93, 33], [118, 31], [138, 12], [140, 51], [131, 65],
      [123, 70], [143, 85], [157, 110], [152, 136], [103, 136], [86, 130], [91, 85],
      [85, 70], [69, 54]],
    [[85, 70], [102, 76], [123, 70], [118, 31], [93, 33], [85, 70]],
    [[91, 85], [123, 70], [111, 103], [103, 136], [135, 116], [143, 85]],
    [[111, 103], [135, 116], [152, 136], [183, 126], [194, 103], [183, 80], [191, 65]],
  ],
}

function drawStars(svg, paths) {
  const points = new Set()
  function add(tag, attrs) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag)
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value)
    svg.append(el)
    return el
  }
  svg.replaceChildren()
  for (const path of paths) {
    add('path', {
      d: 'M' + path.join('L'), fill: 'none', stroke: '#d5edff',
      'stroke-width': .79, 'stroke-opacity': .76, pathLength: 1,
    })
    for (const coord of path) points.add(coord.toString())
  }
  let count = 0
  for (const point of points) {
    const [cx, cy] = point.split(',')
    const r = count % 5 === 0 ? 2.6 : 1.55
    add('circle', { cx, cy, r, fill: '#fffcf0' }).style.animationDelay = `${count++ * .018}s`
  }
}

export function companions(sound, reduced) {
  const figure = document.querySelector('#constellation')
  const buttons = [...document.querySelectorAll('.animal')]
  let current, expiry
  function close() {
    if (!current) return
    clearTimeout(expiry)
    current.setAttribute('aria-pressed', 'false')
    current = null
    figure.hidden = true
    document.body.classList.remove('watching-stars')
  }
  for (const button of buttons) {
    button.addEventListener('click', () => {
      const same = current === button
      close()
      if (same) return
      current = button
      button.setAttribute('aria-pressed', 'true')
      drawStars(figure.querySelector('svg'), shapes[button.id])
      figure.querySelector('figcaption').textContent = button.getAttribute('aria-label')
      document.body.classList.add('watching-stars')
      figure.hidden = false
      sound.ring(button.id)
      if (!reduced()) {
        button.animate([
          { transform: 'none' },
          { transform: 'scale(1.06,.92)', offset: .18 },
          { transform: `translateY(-10%) rotate(${button.id === 'cat' ? -4 : 3}deg)`, offset: .55 },
          { transform: 'none' },
        ], { duration: 570, easing: 'ease-out' })
        expiry = setTimeout(close, 5200)
      }
    })
  }
  return close
}
