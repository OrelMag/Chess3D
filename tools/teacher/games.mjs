// node tools/teacher/games.mjs <url of the dev server> [seconds]
// First of three steps that make the exercises of the go teacher (`src/teacherlist.ts`): the go network plays itself on
// 9×9 at weak ranks, whose games are full of stones to be caught. Each run writes a file
// of its own, `.shots/teacher/games-*.json`, so that two can go side by side.
import { chromium } from 'playwright-core'
import { mkdirSync, writeFileSync } from 'node:fs'
const url = process.argv[2] ?? 'http://localhost:5173/'
const seconds = Number(process.argv[3] ?? 45)
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const p = await b.newPage()
p.on('pageerror', (e) => console.error(e.message))
const play = async (seconds) => {
  const [{ Go }, { GoPlayer }, { choose }] = await Promise.all(['/src/go.ts', '/src/engine/goai.ts', '/src/engine/kata.ts'].map((m) => import(m)))
  const player = new GoPlayer()
  await player.load()
  const ranks = ['20k', '17k', '14k', '11k', '8k', '5k']
  const games = []
  const until = performance.now() + seconds * 1000
  while (performance.now() < until) {
    const g = new Go({ size: 9, scoring: 'area', komi: 7.5 })
    const at = [0, 1].map(() => ranks[Math.floor(Math.random() * ranks.length)])
    while (performance.now() < until && !g.counting && g.moves.length < 60) if (!g.play(choose(g, await player.think(g, at[g.moves.length % 2])))) g.play('pass')
    games.push(g.moves.filter((m) => m !== 'pass').length > 12 ? g.moves : [])
  }
  return { games: games.filter((g) => g.length), look: player.lookAt(9), where: player.where }
}
// the dev server loads the page again when it meets a library for the first time
await p.goto(new URL('gpu-test.html', url).href)
await p.evaluate(play, 0.1).catch(() => undefined)
await p.waitForTimeout(1500)
await p.goto(new URL('gpu-test.html', url).href)
const { games, look, where } = await p.evaluate(play, seconds)
mkdirSync('.shots/teacher', { recursive: true })
writeFileSync(`.shots/teacher/games-${process.pid}.json`, JSON.stringify(games))
console.log(`${games.length} games; ${look.toFixed(1)} ms a look ${where}`)
await b.close()
