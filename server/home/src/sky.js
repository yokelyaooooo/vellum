import fragment from './sky.frag?raw'

const vertex = `
  attribute vec2 position;
  varying vec2 screen;
  void main() {
    screen = vec2(.5, .5) + vec2(.5, -.5) * position;
    gl_Position = vec4(position, 0., 1.);
  }
`

function programFor(gl) {
  const program = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program))
  }
  gl.useProgram(program)
  const location = gl.getAttribLocation(program, 'position')
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(location)
  gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0)
  return name => gl.getUniformLocation(program, name)
}

// The <picture> elements are the first paint AND the fallback. The canvas only
// replaces them after all three source images have made it to the GPU.
export function enhanceSky(sky) {
  const canvas = sky.querySelector('canvas')
  const images = [...sky.querySelectorAll('img')]
  const gl = canvas.getContext('webgl', {
    alpha: false, depth: false, antialias: false, failIfMajorPerformanceCaveat: true,
  })
  if (!gl || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 3456) return null

  const uniform = programFor(gl)
  const clock = uniform('clock')
  const blend = uniform('blend')
  const span = uniform('span')
  const tall = uniform('tall')
  const textures = ['eclipse', 'aurora', 'orbit'].map((name, i) => {
    gl.uniform1i(uniform(name), i)
    return gl.createTexture()
  })
  const fallback = () => sky.classList.remove('enhanced')
  let ready = false

  function upload() {
    fallback()
    ready = false
    const portrait = matchMedia('(max-aspect-ratio: 1/1)').matches
    if (gl.isContextLost() || !images.every(i => i.complete && i.naturalWidth &&
        i.currentSrc.endsWith('-tall.webp') === portrait)) return
    images.forEach((image, i) => {
      gl.activeTexture(gl.TEXTURE0 + i)
      gl.bindTexture(gl.TEXTURE_2D, textures[i])
      for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) {
        gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE)
      }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
    })
    gl.uniform1f(tall, Number(portrait))
    ready = gl.getError() === gl.NO_ERROR
  }
  images.forEach(img => img.addEventListener('load', upload))
  canvas.addEventListener('webglcontextlost', () => {
    ready = false
    fallback()
  })
  upload()

  return {
    fallback,
    resize(w, h) {
      const ratio = Math.min(devicePixelRatio, 1.65, 2560 / w, 1440 / h)
      canvas.width = Math.round(w * ratio)
      canvas.height = Math.round(h * ratio)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform1f(span, Math.min(w / h, w > h ? 2.4 : 1.08))
    },
    draw(time, phase) {
      if (!ready) return
      gl.uniform1f(clock, time)
      gl.uniform1f(blend, phase)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      if (!sky.classList.contains('enhanced')) sky.classList.add('enhanced')
    },
  }
}
