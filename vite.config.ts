import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

// Vitest loads itself twice when Windows hands it a lower-case drive letter.
if (process.platform === 'win32') process.chdir(process.cwd().replace(/^[a-z]:/, (d) => d.toUpperCase()))

/**
 * Files that are not kept at install, so that a first visit downloads only what the first picture needs.
 * Maia's network and the go network, which their workers keep themselves, and the runtime they need; the sets, room and table surfaces
 * other than the ones a new visitor sees (Staunton in the day room, on no table); and the puzzles.
 * Each is kept the first time it is asked for, and so is there offline once it has been used.
 */
const LATER = [/^maia\//, /^kata\/.*\.onnx$/, /^assets\/ort-.*\.wasm$/, /^models\/(?!staunton\.glb$)/, /^textures\/surface_/, /^textures\/fireplace_/, /^puzzles\.tsv$/]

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
      const sum = (f: string) => createHash('sha256').update(readFileSync(join(out, f))).digest('hex').slice(0, 12)
      const hash = createHash('sha256')
      for (const f of kept) hash.update(f).update(readFileSync(join(out, f)))
      const url = (f: string) => (f === 'index.html' ? './' : f)
      const sw = readFileSync('src/offline/sw.js', 'utf8')
        .replace('__VERSION__', hash.digest('hex').slice(0, 12))
        .replace('__KEPT__', JSON.stringify(kept.map(url)))
        // a file kept on first use carries its contents' sum, so a set that changes under the same name is fetched again
        .replace('__FILES__', JSON.stringify(Object.fromEntries(files.map((f) => [url(f), sum(f)]))))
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
