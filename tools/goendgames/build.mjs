// node tools/goendgames/build.mjs <url of the dev server> [seconds] [positions wanted]
// Makes the endgames of go to practise (`src/goendgamelist.ts`). KataGo's network at 9 dan plays itself on 9×9; once all
// but a few border points are its or the other's beyond doubt, the dead stones are taken off and `Solver` reads the rest
// out. Kept are positions where the first move matters, few moves are right, and the network agrees with the count at
// the end. What a run finds is added to `.shots/goendgames.json`, so it can be run in parts; the list is written from all.
import { chromium } from 'playwright-core'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
const url = process.argv[2] ?? 'http://localhost:5173/'
const seconds = Number(process.argv[3] ?? 50)
const wanted = Number(process.argv[4] ?? 24)
const store = '.shots/goendgames.json'
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const p = await b.newPage()
p.on('pageerror', (e) => console.error(e.message))
// the dev server loads the page again when it meets a library for the first time: that is got over with first
for (let i = 0; i < 2; i++) {
  await p.goto(new URL('gpu-test.html', url).href)
  await p.evaluate(() => Promise.all(['/src/engine/goai.ts', '/src/engine/kata.ts', '/src/goendgames.ts'].map((m) => import(m)))).catch(() => undefined)
  await p.waitForTimeout(2000)
}
const { found, tried } = await p.evaluate(async (seconds) => {
  const { Go } = await import('/src/go.ts')
  const { GoPlayer } = await import('/src/engine/goai.ts')
  const { deadStones } = await import('/src/engine/kata.ts')
  const { Solver, Unsolvable, openPoints } = await import('/src/goendgames.ts')
  const player = new GoPlayer()
  const until = performance.now() + seconds * 1000
  const found = []
  const tried = { games: 0, looked: 0, unsure: 0, wide: 0, unsolvable: 0, dull: 0, disagree: 0, shaky: 0, ms: 0 }
  const say = (board, colour) => [...board.keys()].filter((q) => board[q] === colour)
  while (performance.now() < until) {
    tried.games++
    const g = new Go({ size: 9, scoring: 'area', komi: 7.5 })
    let last = null
    while (performance.now() < until && !g.counting && g.moves.length < 110) {
      const r = await player.think(g, '9d')
      const turn = g.turn === 'b' ? 1 : 2
      if (g.moves.length >= 26) {
        tried.looked++
        const board = Uint8Array.from(g.board)
        for (const q of deadStones(g, r)) board[q] = 0
        // what the network is not sure of
        const open = [...board.keys()].filter((q) => Math.abs(r.ownership[q]) <= 0.8)
        const near = openPoints(board, 9)
        // every point but the open ones belongs to somebody beyond doubt, and stones to those who played them
        const own = (q) => (turn === 1 ? r.ownership[q] : -r.ownership[q])
        const sure = [...board.keys()].every((q) => open.includes(q) || (!board[q] || own(q) > 0 === (board[q] === 1)))
        if (!sure) tried.unsure++
        else if (near.length < 4 || near.length > 10 || open.some((q) => board[q])) tried.wide++
        else {
          const t = performance.now()
          try {
            // the player is Black
            const own = turn === 1 ? board : board.map((v) => (v ? 3 - v : 0))
            const s = new Solver(own)
            const first = s.moves(own, 1)
            const best = first[0].value
            const right = first.filter((m) => m.value === best)
            // how often the player must find the right move, along a line of best play
            let choices = 0
            let costs = 0
            let at = own
            let side = 1
            for (let n = 0; n < 40; n++) {
              const all = s.moves(at, side)
              if (all.some((m) => m.p < 0 && m.value === all[0].value) && side === 1) break
              if (side === 1) {
                const wrong = all.filter((m) => m.p >= 0 && m.value < all[0].value)
                if (wrong.length) choices++, (costs += (all[0].value - wrong[0].value) > 0 ? 1 : 0)
              }
              const m = all.find((m) => m.p >= 0 && m.value === all[0].value)
              if (!m) { side = 3 - side; continue }
              at = s.after(at, m.p, side)
              side = 3 - side
            }
            const clear = right.length <= 2 && !right.some((m) => m.p < 0) && best - first.find((m) => m.value !== best)?.value >= 1 && first.length - right.length >= 2
            if (!clear || choices < 2 || s.positions > 100000) tried.dull++
            else {
              // the network looks at the end of that line, and has to count as the solver does
              const names = new Go({ size: 9, scoring: 'area', komi: 0 })
              const end = new Go({ size: 9, scoring: 'area', komi: 0, setup: { b: say(at, 1).map((q) => names.name(q)), w: say(at, 2).map((q) => names.name(q)) }, first: 'b' })
              const seen = await player.think(end, '9d')
              const settled = [...at.keys()].every((q) => !at[q] || (seen.ownership[q] > 0.6) === (at[q] === 1) && Math.abs(seen.ownership[q]) > 0.6)
              const start = new Go({ size: 9, scoring: 'area', komi: best - 0.5, setup: { b: say(own, 1).map((q) => names.name(q)), w: say(own, 2).map((q) => names.name(q)) }, first: 'b' })
              const r2 = await player.think(start, '9d')
              const liked = r2.moves.slice(0, 5).some((m) => right.some((x) => x.p === m.move))
              if (!settled || !liked) tried.disagree++
              else if (!Solver.holds(own, own, 1, 2)) tried.shaky++
              else last = { b: start.settings.setup.b, w: start.settings.setup.w, best, open: near.length, choices, right: right.length, gap: best - first.find((m) => m.value !== best).value, positions: s.positions, instinct: right.some((x) => x.p === r2.moves[0].move), ply: g.moves.length }
              // of one game, the earliest that will do
              if (last) { found.push(last); break }
            }
          } catch (e) {
            if (!(e instanceof Unsolvable)) throw e
            tried.unsolvable++
          }
          tried.ms = Math.max(tried.ms, Math.round(performance.now() - t))
        }
      }
      // varied openings, then what a 9 dan would play
      let move = r.moves[0].move
      if (g.moves.length < 14) {
        const some = r.moves.filter((m) => m.p > 0.08)
        let x = Math.random() * some.reduce((s, m) => s + m.p, 0)
        move = some.find((m) => (x -= m.p) <= 0)?.move ?? move
      }
      if (!g.play(move)) g.play('pass')
    }
  }
  return { found, tried }
}, seconds)
await b.close()
mkdirSync('.shots', { recursive: true })
const all = existsSync(store) ? JSON.parse(readFileSync(store, 'utf8')) : []
all.push(...found)
writeFileSync(store, JSON.stringify(all))
console.log(tried, 'found', found.length, 'in all', all.length)
console.log(found.map((f) => `open ${f.open} choices ${f.choices} right ${f.right} gap ${f.gap} best ${f.best} read ${f.positions} ply ${f.ply}`).join('\n'))
// from easy to hard: by the moves to find, then by what is open
const list = all.sort((x, y) => x.choices - y.choices || x.open - y.open || x.positions - y.positions)
// spread over the whole range when there are more than wanted
const kept = list.length <= wanted ? list : Array.from({ length: wanted }, (_, i) => list[Math.round((i * (list.length - 1)) / (wanted - 1))])
const text = kept.map((f, i) => `  { id: '${i + 1}', b: '${f.b.join(' ')}'.split(' '), w: '${f.w.join(' ')}'.split(' '), best: ${f.best} },`).join('\n')
writeFileSync('src/goendgamelist.ts', `// made by tools/goendgames/build.mjs, from easy to hard\nimport type { GoEndgame } from './goendgames'\n\nexport const ENDGAME_LIST: GoEndgame[] = [\n${text}\n]\n`)
