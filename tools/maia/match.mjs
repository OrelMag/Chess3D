// node --experimental-transform-types tools/maia/match.mjs 1200 1600 20
// Plays the real opponent code against itself at two levels, to check the levels are ordered.
import * as ort from 'onnxruntime-web'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { Chess } from 'chess.js'
const { encodeBoard, legalPolicy, outcome } = await import('../../src/engine/encoding.ts')
const { choose } = await import('../../src/engine/opponent.ts')
const { Stockfish } = await import('../../src/engine/stockfish.ts')

const [a, b, games] = process.argv.slice(2).map(Number)
ort.env.wasm.numThreads = 1
const session = await ort.InferenceSession.create(new Uint8Array(readFileSync('public/maia/maia3-int8.onnx')), { graphOptimizationLevel: 'basic' })
const init = createRequire(import.meta.url)('stockfish')
const port = { onmessage: null, postMessage: (l) => ready.then((e) => e.processCommand(l)) }
const ready = new Promise((res) => { const e = init('lite-single', (l) => port.onmessage?.({ data: l })); Promise.resolve(e).then(res) })
const sf = new Stockfish(() => port)
const minds = {
  search: (f, o) => sf.search(f, o),
  async predict(fen, elo, opp) {
    const r = await session.run({
      tokens: new ort.Tensor('float32', encodeBoard(fen), [1, 64, 12]),
      elo_self: new ort.Tensor('float32', new Float32Array([elo]), [1]),
      elo_oppo: new ort.Tensor('float32', new Float32Array([opp]), [1]),
    })
    return { policy: legalPolicy(r.logits_move.data, fen), value: outcome(r.logits_value.data) }
  },
}
let score = 0
for (let g = 0; g < games; g++) {
  const c = new Chess()
  const white = g % 2 ? b : a
  while (!c.isGameOver() && c.history().length < 240) {
    const me = (c.turn() === 'w') === (white === a) ? a : b
    const m = (await choose(minds, c.fen(), me, me === a ? b : a)).uci
    c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] })
  }
  const aWhite = white === a
  if (c.isCheckmate()) score += (c.turn() === 'b') === aWhite ? 1 : 0
  else score += 0.5
}
const p = Math.min(0.99, Math.max(0.01, score / games))
console.log(`${a} vs ${b}: ${score}/${games}  implied gap ${Math.round(-400 * Math.log10(1 / p - 1))}`)
process.exit(0)
