// node tools/teacher/mine.mjs [seconds] [workers]
// Second step: looks through the games for what `mine.ts` can prove, on several of the processor's cores, and writes it
// to `.shots/teacher/found.json`, added to what earlier runs found. The positions are looked at in no order until the time is up.
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
const BUNDLE = '.shots/teacher/miner.mjs'
if (isMainThread) {
  const seconds = Number(process.argv[2] ?? 50)
  // some cores are left to whatever else runs here
  const workers = Number(process.argv[3] ?? Math.max(1, Math.floor(availableParallelism() / 2)))
  const { rolldown } = await import('rolldown')
  await (await rolldown({ input: 'tools/teacher/mine.ts', logLevel: 'silent' })).write({ file: BUNDLE, format: 'esm' })
  const games = readdirSync('.shots/teacher').filter((f) => /^games-/.test(f)).flatMap((f) => JSON.parse(readFileSync(`.shots/teacher/${f}`, 'utf8')))
  const jobs = games.flatMap((moves) => Array.from({ length: Math.max(0, moves.length - 8) }, (_, i) => [moves, i + 8])).sort(() => Math.random() - 0.5)
  const results = await Promise.all(Array.from({ length: workers }, (_, i) => new Promise((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { jobs: jobs.filter((_, j) => j % workers === i), seconds } })
    w.once('message', done).once('error', fail)
  })))
  const store = '.shots/teacher/found.json'
  const found = [...(existsSync(store) ? JSON.parse(readFileSync(store, 'utf8')) : []), ...results.flatMap((r) => r.found)]
  // the same stones are there to be caught for several moves: of each such thing the first will do
  const seen = new Set()
  const once = found.sort((a, b) => a.b.length + a.w.length - b.b.length - b.w.length).filter((f) => {
    const key = [f.game, f.kind, f.ok].join(' ')
    return !seen.has(key) && seen.add(key)
  })
  writeFileSync(store, JSON.stringify(once))
  const count = {}
  for (const f of once) count[f.kind] = (count[f.kind] ?? 0) + 1
  console.log(`${games.length} games, ${results.reduce((n, r) => n + r.looked, 0)} of ${jobs.length} positions on ${workers} cores`, count)
} else {
  const { mine } = await import(new URL(`../../${BUNDLE}`, import.meta.url))
  const until = performance.now() + workerData.seconds * 1000
  const found = []
  let looked = 0
  for (const [moves, ply] of workerData.jobs) {
    if (performance.now() > until) break
    looked++
    for (const f of mine(moves, ply)) found.push({ ...f, game: moves.slice(0, 12).join('') })
  }
  parentPort.postMessage({ found, looked })
}
