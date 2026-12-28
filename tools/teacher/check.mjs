// node tools/teacher/check.mjs <url of the dev server> <part> <of> [seconds]
// Third step, which `list.mjs` ends: the go network at 9 dan looks at what was found, and at the problems of the
// collection. An exercise is kept where the stones change hands by the move and by nothing else, and where the move is one
// a strong player would think of there. A problem is about living or killing by whose stones its solution decides.
// Writes `.shots/teacher/checked-<part>.json`; several parts can go side by side.
import { chromium } from 'playwright-core'
import { readFileSync, writeFileSync } from 'node:fs'
const [url = 'http://localhost:5173/', part = '0', of = '1', seconds = '55'] = process.argv.slice(2)
const mine = (_, i) => i % Number(of) === Number(part)
const found = JSON.parse(readFileSync('.shots/teacher/found.json', 'utf8'))
// so many of each kind, spread over the easy and the crowded ones
const MOST = 70
const kinds = [...new Set(found.map((f) => f.kind))]
const some = kinds.flatMap((k) => {
  const all = found.filter((f) => f.kind === k)
  return all.filter((_, i) => all.length <= MOST || Math.floor((i * MOST) / all.length) !== Math.floor(((i - 1) * MOST) / all.length))
})
// all kinds alike, should the time run out
const jobs = Array.from({ length: MOST }, (_, i) => kinds.map((k) => some.filter((f) => f.kind === k)[i])).flat().filter(Boolean).filter(mine)
const problems = process.argv[6] === 'problems' ? JSON.parse(readFileSync('public/goproblems.json', 'utf8')).filter(mine) : []
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const p = await b.newPage()
p.on('pageerror', (e) => console.error(e.message))
await p.goto(new URL('gpu-test.html', url).href)
const out = await p.evaluate(async ({ jobs, problems, seconds }) => {
  const [{ Go }, { GoPlayer }, { solution }] = await Promise.all(['/src/go.ts', '/src/engine/goai.ts', '/src/goproblems.ts'].map((m) => import(m)))
  const player = new GoPlayer()
  await player.load()
  const until = performance.now() + seconds * 1000
  const mean = (g, r, names) => names.reduce((s, n) => s + r.ownership[g.parse(n)] * (g.turn === 'b' ? 1 : -1), 0) / names.length
  const checked = []
  const lives = []
  if (!problems.length)
    for (const f of jobs) {
      if (performance.now() > until) break
      const at = () => new Go({ size: 9, scoring: 'area', komi: 7.5, setup: { b: f.b, w: f.w }, first: 'b' })
      const [start, moved, passed] = [at(), at(), at()]
      if (!moved.play(f.ok[0])) continue
      passed.play('pass')
      const r = await player.think(start, '9d')
      const rank = r.moves.findIndex((m) => m.move === start.parse(f.ok[0]))
      checked.push({ ...f, after: mean(moved, await player.think(moved, '9d'), f.target), without: mean(passed, await player.think(passed, '9d'), f.target), rank, p: r.moves[rank]?.p ?? 0 })
    }
  for (const p of problems) {
    if (performance.now() > until) break
    const at = () => new Go({ size: 19, scoring: 'territory', komi: 0, setup: { b: p.b, w: p.w }, first: 'b' })
    const [solved, passed] = [at(), at()]
    for (const m of solution(p)) solved.play(m)
    passed.play('pass')
    const [s, q] = [await player.think(solved, '9d'), await player.think(passed, '9d')]
    const own = (g, r, n) => r.ownership[g.parse(n)] * (g.turn === 'b' ? 1 : -1)
    // the stones that are Black's with the solution, and White's when White is first
    const turns = (names) => names.filter((n) => own(solved, s, n) > 0.5 && own(passed, q, n) < -0.5).length
    lives.push({ id: p.id, saved: turns(p.b), killed: turns(p.w), b: p.b.length, w: p.w.length })
  }
  return { checked, lives, look: player.lookAt(9) }
}, { jobs, problems, seconds: Number(seconds) })
writeFileSync(`.shots/teacher/checked-${problems.length ? 'p' : ''}${part}.json`, JSON.stringify(out))
console.log(`part ${part}: ${out.checked.length} of ${jobs.length} exercises, ${out.lives.length} of ${problems.length} problems, ${out.look.toFixed(0)} ms a look`)
await b.close()
