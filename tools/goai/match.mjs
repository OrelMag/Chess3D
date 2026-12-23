/**
 * Two networks, or two ways of reading, against each other at go with the site's own code.
 *
 *   npm i --no-save onnxruntime-node
 *   node tools/goai/match.mjs A B SIZE GAMES [SEED]
 *
 * A and B are each `file.onnx:rank:looks[:flags]`: the network, whom it imitates (`pro`, `9d`; `kata` for the one that
 * plays to win), and how many positions it reads a move, 0 for its first thought. They take turns with the colours, and
 * the first moves are drawn from the network's chances so that no two games are alike. A side gives up when it has
 * thought itself lost for three moves in a row and the other agrees; a game played out is counted by the rules, dead stones as A sees them.
 */
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { build } from 'vite'

const [a, b, size, games, seed = '1'] = process.argv.slice(2)
// the sources leave out the extensions of what they import, so they are bundled first
const out = mkdtempSync(join(tmpdir(), 'match-'))
const entry = join(out, 'entry.ts')
const from = (path) => JSON.stringify(resolve(path).replaceAll('\\', '/'))
writeFileSync(entry, `export * from ${from('src/go.ts')}\nexport * from ${from('src/gosearch.ts')}\nexport * as kata from ${from('src/engine/kata.ts')}\n`)
await build({ configFile: false, logLevel: 'error', publicDir: false, build: { outDir: out, emptyOutDir: false, minify: false, lib: { entry, formats: ['es'], fileName: () => 'lib.mjs' } } })
const { Go, KOMI, search, plant, follow, kata } = await import(pathToFileURL(join(out, 'lib.mjs')))
const ort = createRequire(process.env.ORT ?? import.meta.url)('onnxruntime-node')

let s = Number(seed)
const random = () => ((s = (s * 1103515245 + 12345) % 2147483648), s / 2147483648)
const sessions = new Map()
const player = async (text) => {
  const [, file, rank, looks, flags = ''] = /^(.+\.onnx):(\w+):(\d+)(?::(.*))?$/.exec(text)
  if (!sessions.has(file)) sessions.set(file, await ort.InferenceSession.create(file, { intraOpNumThreads: Number(process.env.THREADS ?? 4), executionProviders: (process.env.EP ?? 'cpu').split(',') }))
  const net = sessions.get(file)
  const think = async (g) => {
    const i = kata.encode(g, rank)
    const n = g.size
    const r = await net.run({
      spatial: new ort.Tensor('float32', kata.cut(i.spatial, n), [1, kata.SPATIAL, n, n]),
      global: new ort.Tensor('float32', i.global, [1, kata.GLOBAL]),
      meta: new ort.Tensor('float32', i.meta, [1, kata.META]),
    })
    const w = kata.widen(r.policy.data, r.ownership.data, n)
    return kata.read(g, w.policy, r.value.data, r.lead.data[0], w.ownership)
  }
  return { text, think, looks: Number(looks), flags, tree: null, lost: 0, read: 0, moves: 0 }
}
const [A, B] = [await player(a), await player(b)]
const won = { A: 0, B: 0 }
for (let k = 0; k < Number(games); k++) {
  const g = new Go({ size: Number(size), scoring: 'area', komi: KOMI.area })
  const black = k % 2 ? B : A
  const white = black === A ? B : A
  A.tree = B.tree = null
  A.lost = B.lost = 0
  let winner = null
  while (!g.counting && g.moves.length < size * size * 1.6) {
    const me = g.turn === 'b' ? black : white
    const r = await me.think(g)
    // the better judge knows sooner that it is lost: were its word enough, it would give up games the other may yet lose
    const them = me === A ? B : A
    me.lost = r.win < 0.03 ? me.lost + 1 : 0
    if (me.lost >= 3 && (await them.think(g)).win < 0.05) {
      winner = them
      break
    }
    let move
    // the opening is drawn by chance, alike for both
    if (g.moves.length < 4) move = kata.choose(g, r, random)
    else if (!me.looks) move = kata.firstThought(g, r, random)
    else {
      me.tree = (me.tree && follow(me.tree, g)) || plant(g, r)
      const found = await search(g, r, me.think, (n) => n < me.looks, random, me.tree)
      me.read += found.looks
      me.moves++
      move = found.move
    }
    if (!g.play(move)) throw new Error(`${me.text} played ${move}`)
  }
  if (!winner) {
    const r = await A.think(g)
    for (const p of kata.deadStones(g, r)) g.dead.add(p)
    const c = g.score()
    const lead = c.b.total - c.w.total
    winner = lead > 0 ? black : white
  }
  won[winner === A ? 'A' : 'B']++
  console.log(`game ${k + 1}: ${winner === A ? 'A' : 'B'} won as ${winner === black ? 'black' : 'white'} after ${g.moves.length} moves; A ${won.A}, B ${won.B}`)
}
const per = (p) => (p.moves ? `${Math.round(p.read / p.moves)} looks a move` : 'first thoughts')
console.log(`total A ${won.A} B ${won.B} (A ${per(A)}, B ${per(B)})`)
