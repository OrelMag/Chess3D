import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

// Vitest loads itself twice when Windows hands it a lower-case drive letter.
if (process.platform === 'win32') process.chdir(process.cwd().replace(/^[a-z]:/, (d) => d.toUpperCase()))

/**
 * Files that are not kept at install, so that a first visit downloads only what the first picture needs.
 * Stockfish for several cores, which only a second visit can use; Maia's network and the go network, which their workers keep themselves, and the runtime they need; the sets, room and table surfaces
 * other than the ones a new visitor sees (Staunton in the day room, on no table); the picture shown beside a link to the site and the larger one behind the main menu, which a page asks for itself; and the puzzles and go problems.
 * Each is kept the first time it is asked for, and so is there offline once it has been used.
 */
const LATER = [/^maia\//, /^engine\/stockfish-19-lite\./, /^kata\/.*\.onnx$/, /^assets\/ort-.*\.wasm$/, /^models\/(?!staunton\.glb$)/, /^textures\/surface_/, /^textures\/fireplace_/, /^(preview\.jpg|front\.webp)$/, /^puzzles\.tsv$/, /^goproblems\.json$/]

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

/**
 * onnxruntime asks for a shared memory that may grow to 4 GiB. A shared memory cannot move, so Safari on iPhones reserves
 * all of it at once, and refuses ("RangeError: Out of memory") once the page holds other things. Maia uses 65 MiB and
 * the go network 73 MiB, so 256 MiB is plenty. The WebGPU build, which runs the go network on the graphics card, asks the same way. The build fails if a new version of onnxruntime is written differently.
 */
const ORT_MEMORY = 'maximum:65536,shared:!0'
function smallMemory(): Plugin {
  return {
    name: 'small-memory',
    apply: 'build',
    transform(code, id) {
      if (!/onnxruntime-web[\\/]dist[\\/]ort\.(wasm|webgpu|jspi)\.bundle/.test(id)) return
      if (!code.includes(ORT_MEMORY)) throw new Error(`onnxruntime no longer asks for its memory as ${ORT_MEMORY}`)
      return { code: code.replaceAll(ORT_MEMORY, 'maximum:4096,shared:!0'), map: null }
    },
  }
}

export default defineConfig({
  // the publishing server is slow at times, and a few tests go through hundreds of games there
  test: { testTimeout: 30_000 },
  base: './', // works at any path, so the repository can have any name
  // gpu-test.html: the go network alone on the graphics card, to find what runs an iPhone out of memory
  build: { target: 'es2022', chunkSizeWarningLimit: 1200, rollupOptions: { input: { main: 'index.html', gpu: 'gpu-test.html' } } },
  worker: { format: 'es', plugins: () => [smallMemory()] },
  plugins: [offline()],
})
