import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

// Vitest loads itself twice when Windows hands it a lower-case drive letter.
if (process.platform === 'win32') process.chdir(process.cwd().replace(/^[a-z]:/, (d) => d.toUpperCase()))

/** Files that are not kept at install: Maia's network, which her worker keeps itself, and the runtime she needs, kept on first use. */
const LATER = [/^maia\//, /^assets\/ort-.*\.wasm$/]

/**
 * Writes `sw.js` into the build, with the build's files and a version made from their contents:
 * a model or a list can change under the same name, and must still reach those who play offline.
 */
function offline(): Plugin {
  let out = 'dist'
  return {
    name: 'offline',
    apply: 'build',
    configResolved(c) {
      out = c.build.outDir
    },
    closeBundle() {
      const walk = (dir: string): string[] =>
        readdirSync(join(out, dir), { withFileTypes: true }).flatMap((e) => {
          // URLs, so always forward slashes
          const path = dir ? `${dir}/${e.name}` : e.name
          return e.isDirectory() ? walk(path) : [path]
        })
      const files = walk('')
        .filter((f) => f !== 'sw.js')
        .sort()
      const kept = files.filter((f) => !LATER.some((r) => r.test(f)))
      const hash = createHash('sha256')
      for (const f of kept) hash.update(f).update(readFileSync(join(out, f)))
      const url = (f: string) => (f === 'index.html' ? './' : f)
      const sw = readFileSync('src/offline/sw.js', 'utf8')
        .replace('__VERSION__', hash.digest('hex').slice(0, 12))
        .replace('__KEPT__', JSON.stringify(kept.map(url)))
        .replace('__FILES__', JSON.stringify(files.map(url)))
      writeFileSync(join(out, 'sw.js'), sw)
    },
  }
}

export default defineConfig({
  base: './', // works at any path, so the repository can have any name
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
  worker: { format: 'es' },
  plugins: [offline()],
})
