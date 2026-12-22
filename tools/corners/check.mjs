// node tools/corners/check.mjs [url of the dev server]
// Asks KataGo's network at 9 dan about every move of the corner sequences (`src/corners.ts`), with the other corners
// settled, and names those it would hardly play there. `share` is the move's part of what the network would play near the corner.
import { chromium } from 'playwright-core'
const url = process.argv[2] ?? 'http://localhost:5173/'
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const p = await b.newPage()
p.on('pageerror', (e) => console.error(e.message))
await p.goto(new URL('gpu-test.html', url).href)
const rows = await p.evaluate(async () => {
  const { Go } = await import('/src/go.ts')
  const { GoPlayer } = await import('/src/engine/goai.ts')
  const { CORNERS, cornerProblem } = await import('/src/corners.ts')
  const goPlayer = new GoPlayer()
  // either side may be the one with more in the other corners
  const others = [{ b: ['Q16', 'O17'], w: ['Q4', 'O3', 'D16'] }, { w: ['Q16', 'O17'], b: ['Q4', 'O3', 'D16'] }]
  const rows = []
  for (const c of CORNERS) {
    const { w, k } = cornerProblem(c.id, 'visit', 0)
    const walk = async (moves, k) => {
      const near = new Map()
      for (const o of others) {
        const g = new Go({ size: 19, scoring: 'territory', komi: 6.5, setup: { b: o.b, w: [...o.w, ...w] }, first: 'b' })
        for (const m of moves) g.play(m)
        const r = await goPlayer.think(g, '9d')
        for (const { move, p } of r.moves) {
          if (move === 'pass' || g.xy(move).some((v) => v > 10)) continue
          near.set(g.name(move), (near.get(g.name(move)) ?? 0) + p / 2)
        }
      }
      const all = [...near.values()].reduce((s, x) => s + x, 0)
      const best = [...near].sort((x, y) => y[1] - x[1])[0]
      for (const next of k) {
        rows.push({ id: c.id, moves: [...w, ...moves, next.m].join(' '), share: (near.get(next.m) ?? 0) / all, all, best: best[0] })
        if (next.k) await walk([...moves, next.m], next.k)
      }
    }
    await walk([], k)
  }
  return rows
})
for (const r of rows) console.log(`${r.share < 0.1 ? '!!' : 'ok'} ${r.id} ${r.moves}: share ${Math.round(r.share * 100)}%, near the corner ${Math.round(r.all * 100)}%, best there ${r.best}`)
await b.close()
process.exitCode = rows.some((r) => r.share < 0.1) ? 1 : 0
