import { smooth } from './sequence.js'

// Pre-bake soft sprites once rather than blurring the whole viewport every frame.
function light(color) {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 64
  const ctx = tile.getContext('2d')
  const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  glow.addColorStop(0, '#fffef4')
  glow.addColorStop(.105, '#fff9e8')
  glow.addColorStop(.18, color + 'ad')
  glow.addColorStop(.42, color + '40')
  glow.addColorStop(1, color + '00')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 64, 64)
  return tile
}

export function stardust(canvas) {
  const ctx = canvas.getContext('2d')
  const gold = light('#ffa543')
  const ice = light('#b5dfff')
  const motes = Array.from({ length: 240 }, () => ({
    x: Math.random(), y: Math.random(), z: Math.random(), angle: Math.random() * Math.PI * 2,
  }))
  const wishes = []
  let w, h, unit, density

  function resize(width, height) {
    w = width
    h = height
    unit = Math.min(h, w * 1.38)
    density = Math.min(1, w / 1024)
    const dpr = Math.min(devicePixelRatio, 1.65, 2250 / w, 1440 / h)
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.globalCompositeOperation = 'lighter'
  }

  function glow(image, x, y, radius, alpha) {
    ctx.globalAlpha = Math.min(1, Math.max(0, alpha))
    ctx.drawImage(image, x - radius, y - radius, radius * 2, radius * 2)
  }

  function streak(x, y, dx, dy, alpha, thickness) {
    const trail = ctx.createLinearGradient(x, y, x + dx, y + dy)
    trail.addColorStop(0, '#fffef6')
    trail.addColorStop(.32, '#ffd9a99a')
    trail.addColorStop(1, '#aad9ff00')
    ctx.globalAlpha = alpha
    ctx.strokeStyle = trail
    ctx.lineWidth = thickness
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + dx, y + dy)
    ctx.stroke()
    glow(ice, x, y, thickness * 7, alpha)
  }

  function meteor(tx, ty, age, length, intensity, scatter = false) {
    if (age < 0 || age > 1.8) return
    const dx = length * unit
    const dy = -.56 * Math.abs(dx)
    if (age <= 1) {
      const x = tx + (1 - age) * dx
      const y = ty + (1 - age) * dy
      const alpha = intensity * Math.sin(age * Math.PI * (scatter ? .72 : 1))
      streak(x, y, dx * .4, dy * .4, alpha, Math.max(.8, unit * .00185 * intensity))
      glow(gold, x, y, 13 * intensity, alpha * .71)
    }
    if (scatter && age > .94) {
      const dt = (age - .94) / .86
      glow(gold, tx, ty, 39, (1 - dt) ** 4)
      for (const mote of motes.slice(0, 26)) {
        const radius = (1 - (1 - dt) ** 3) * (14 + 75 * mote.z)
        glow(mote.x < .5 ? ice : gold, tx + radius * Math.cos(mote.angle),
          ty + radius * Math.sin(mote.angle) + dt * dt * 24, 2 + mote.z * 5, (1 - dt) ** 1.6)
      }
    }
  }

  function draw(now, frame, film, still, pan) {
    ctx.clearRect(0, 0, w, h)
    const time = still ? 0 : film ? frame.time : now
    const { flash, blend } = frame
    const night = blend > .5 && blend < 1.5
    const release = film ? smooth(16.2, 21.8, time) : smooth(1.5, 2, blend) * .28
    const count = Math.floor((84 + 156 * release) * (.47 + .53 * density))
    for (let i = 0; i < count; i++) {
      const { x, y, z, angle } = motes[i]
      const flicker = .54 + .45 * Math.sin(time * (1.1 + z) + angle)
      const depth = .3 + z * z * .85
      const px = x * w + depth * (pan * 16 + Math.cos(time * .38 + angle) * 22)
      const py = (.878 - Math.pow(y, 2.6) * (.17 + release * .47)) * h -
        depth * Math.sin(angle + time * .61) * 17
      glow(night ? ice : gold, px, py, depth * (7.2 + release * 5), flicker * (.6 + depth * .45))
    }

    for (let i = 0; i < 155 * density; i++) {
      const { x, y, z, angle } = motes[i]
      const px = x * w
      const py = y * h * .56
      if (flash > .025) {
        const d = (px - w * .5) * flash * z
        const v = (py - h * .58) * flash * z
        streak(px + d * .38, py + v * .38, -d * .18, -v * .18, flash * z * .78, 1.23)
      } else if (py < h * .24 || Math.abs(px - w * .5) > h * .45 || night) {
        glow(ice, px, py, 1.6 + z * 4.7, .47 + .45 * Math.sin(angle + time * (1 + z)))
      }
    }

    if (still) return
    if (film) {
      meteor(.61 * w, .48 * h, (time - .35) * .68, .7, .92)
      for (let i = 0; i < 43; i++) {
        const star = motes[i]
        meteor(star.x * w, (.66 + star.z * .15) * h, (time - 12.8 - star.y * 5.6) * .72,
          .85 + .97 * star.z, .26 + .73 * star.z)
      }
    } else {
      meteor(.16 * w, .42 * h, (time + .5) % 10.3, .54, .71)
      meteor(.73 * w, .36 * h, (time + 7) % 12.8, .43, .66)
    }
    while (wishes.length && now - wishes[0].birth > 1.55) wishes.shift()
    for (const { x, y, birth } of wishes) {
      const pulse = smooth(.55, 0, now - birth)
      glow(ice, x, y, 24 - 14 * pulse, pulse)
      meteor(x, y, (now - birth) * 1.23, x > w * .75 ? -.68 : .68, 1, true)
    }
  }

  function wish(x, y) {
    wishes.push({ x, y, birth: performance.now() / 1000 })
    if (wishes.length > 7) wishes.shift()
  }
  return { resize, draw, wish }
}
