// node --experimental-transform-types tools/maia/compare.mjs original.onnx quantised.onnx
// Agreement of two Maia files over random human-like games at several ratings.
import * as ort from 'onnxruntime-web'
import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { encodeBoard, legalPolicy, outcome } from '../../src/engine/encoding.ts'

ort.env.wasm.numThreads = 1
const open = (f) => ort.InferenceSession.create(new Uint8Array(readFileSync(f)), { graphOptimizationLevel: 'basic' })
const files = process.argv.slice(2)
const sessions = []
for (const f of files) {
  const t = performance.now()
  sessions.push(await open(f))
  console.log(f, 'load ms', Math.round(performance.now() - t))
}
const run = async (s, fen, elo) => {
  const t = performance.now()
  const r = await s.run({
    tokens: new ort.Tensor('float32', encodeBoard(fen), [1, 64, 12]),
    elo_self: new ort.Tensor('float32', new Float32Array([elo]), [1]),
    elo_oppo: new ort.Tensor('float32', new Float32Array([elo]), [1]),
  })
  return { policy: legalPolicy(r.logits_move.data, fen), value: outcome(r.logits_value.data), ms: performance.now() - t }
}
const show = (r) => r.policy.slice(0, 5).map((m) => `${m.uci} ${(m.p * 100).toFixed(1)}%`).join('  ') + '  LDW ' + r.value.map((v) => v.toFixed(2)).join('/') + `  ${r.ms | 0}ms`
for (const fen of [new Chess().fen(), 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2', 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4'])
  for (const elo of [600, 1500, 2600]) for (const s of sessions) console.log(elo, show(await run(s, fen, elo)))
let n = 0, same = 0, tv = 0, worst = 0, dv = 0
for (let g = 0; sessions[1] && g < 8; g++) {
  const c = new Chess()
  const elo = 600 + g * 280
  for (let ply = 0; ply < 60 && !c.isGameOver(); ply++) {
    const [a, b] = [await run(sessions[0], c.fen(), elo), await run(sessions[1], c.fen(), elo)]
    const pb = new Map(b.policy.map((m) => [m.uci, m.p]))
    const d = a.policy.reduce((s, m) => s + Math.abs(m.p - pb.get(m.uci)), 0) / 2
    n++; tv += d; worst = Math.max(worst, d); same += a.policy[0].uci === b.policy[0].uci
    dv = Math.max(dv, Math.abs(a.value[2] - b.value[2]))
    let r = Math.random(), pick = a.policy[0]
    for (const m of a.policy) { if ((r -= m.p) < 0) { pick = m; break } }
    c.move({ from: pick.uci.slice(0, 2), to: pick.uci.slice(2, 4), promotion: pick.uci[4] })
  }
}
if (n) console.log({ positions: n, sameTopMove: (same / n).toFixed(3), meanShift: (tv / n).toFixed(4), worstShift: worst.toFixed(3), worstWinProbShift: dv.toFixed(3) })
