// Bundle the exact production cut into one file for local viewing. Keep it
// outside dist so web visitors still get responsive images and browser caching.
import { readFileSync, writeFileSync } from 'node:fs'
import { extname } from 'node:path'

const folder = new URL('../dist/', import.meta.url)
const asset = (name, encoding) => readFileSync(new URL(`_yokel/${name}`, folder), encoding)
const types = { '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
const embed = name => `data:${types[extname(name)]};base64,${asset(name, 'base64')}#${name}`
const notices = ['dependencies.txt', 'manrope.txt'].map(name => asset(name, 'utf8')).join('\n')

const page = readFileSync(new URL('index.html', folder), 'utf8')
  .replace(/(src|srcset|href)="\/_yokel\/([\w.-]+\.(?:svg|webp))"/g,
    (_, attr, name) => `${attr}="${embed(name)}"`)
  .replace(/<link rel="stylesheet"[^>]*href="\/_yokel\/([\w.-]+\.css)"[^>]*>/, (_, name) => {
    const sheet = asset(name, 'utf8').replace(/url\(["']?\/_yokel\/([\w.-]+\.woff2)["']?\)/g,
      (_, font) => `url("${embed(font)}")`)
    return `<style>${sheet}</style>`
  })
  .replace(/<script type="module"[^>]*src="\/_yokel\/([\w.-]+\.js)"><\/script>/, (_, name) =>
    `<script type="module">${asset(name, 'utf8').replace(/<\/script/gi, '<\\/script')}</script>`)
  .replace('</head>', () => `<script type="text/plain" id="licenses">${notices}</script></head>`)

if (page.includes('/_yokel/') && /(?:src(?:set)?=|href=|url\()["']?\/_yokel\//.test(page)) {
  throw new Error('The offline page still references a site asset')
}
writeFileSync(new URL('../Yokel.html', import.meta.url), page)
console.log(`Yokel.html · ${(Buffer.byteLength(page) / 1024 ** 2).toFixed(2)} MiB`)
