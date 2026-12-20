import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

export default defineConfig({
  build: {
    assetsDir: '_yokel',
    license: { fileName: '_yokel/dependencies.txt' },
  },
  plugins: [{
    name: 'font-notice',
    apply: 'build',
    generateBundle() {
      const license = new URL(import.meta.resolve('@fontsource-variable/manrope/LICENSE'))
      this.emitFile({ type: 'asset', fileName: '_yokel/manrope.txt', source: readFileSync(license) })
    },
  }],
})
