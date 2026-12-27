/**
 * `#site-test&batch`: a series of short runs of the site's test (`sitetest.ts`) from one press of Start, each in a page
 * of its own and each with one suspect taken away. A page Safari ends is loaded again at the same address, which counts
 * that run as a crash and goes on with the next; should Safari give up and show an error instead, opening the link
 * again goes on too. Read by `main.ts` before the scene is made, as some runs do without it. No DOM but the storage.
 */
import { lastFlight } from './blackbox'
import { chooseGraphics } from './engine/graphics'
import { tell } from './flight'

const KEY = 'staunton.siteTestTwelfth'
/**
 * The twelfth series. In the eleventh the recorder (`blackbox.ts`) showed every page ended from outside while all of
 * it ran, 10 to 12 s after the network's first look, and the whole scene each time within 2 s of being drawn again
 * after its 100 looks, which also took some 10 s. This tells the two apart, and tries the collector: the whole scene
 * as before; with a reading of 400 looks, so that no turn comes in the first 40 s; and with the worker's collector
 * nudged every 4 looks, which made deaths rarer once. Dying mid-reading at the same age, the second says it is a
 * clock from the network's start; living until its turn, that it is the scene coming back.
 */
type Kind = [flags: string, name: string, seconds: number, hop: number]
const WHOLE: Kind = ['&capture&nonudge&game', 'The whole 3D scene, turn after 100 looks', 50, 0]
const LONG: Kind = ['&capture&nonudge&game=400', 'The whole 3D scene, turn after 400 looks', 75, 0]
const NUDGED: Kind = ['&capture&game', 'The whole 3D scene, the collector nudged', 50, 0]
const ORDER = [WHOLE, LONG, NUDGED, LONG, NUDGED, WHOLE, NUDGED, WHOLE, LONG]
/** how long the chess scene stands, in seconds */
export const CHESS_SECONDS = 6
/** the turns a run took, for its line in the result */
export const turns = (r: { cycles?: number; goingMs?: number; comingMs?: number; scene?: string; frames?: number } | null) =>
  `${r?.frames !== undefined ? `${r.frames} frames drawn, ` : ''}${r?.cycles ? `${r.cycles} turns, ` : ''}${r?.goingMs ? `gone in ${r.goingMs} ms, ` : ''}${r?.comingMs ? `back in ${r.comingMs} ms, ` : ''}`

export interface Batch {
  at: number
  running: boolean
  /** Start was pressed, so a page loaded again goes on by itself */
  begun?: boolean
  results: string[]
  /** the chess scene that comes before this run has been shown */
  chess?: boolean
}
const read = (key: string) => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}
export const keepBatch = (b: Batch) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(b))
  } catch {
    // the series cannot go on without it
  }
}
export const endBatch = () => localStorage.removeItem(KEY)
/** seconds for every run instead of its own, to try the series out (`&batch=20`) */
const BRIEF = Number(/&batch=(\d+)/.exec(location.hash)?.[1] ?? 0)
const seconds = (k: Kind) => BRIEF || k[2]
export const batch: Batch | null = /^#site-test.*&batch\b/.test(location.hash) ? ((read(KEY) as Batch | null) ?? { at: 0, running: false, results: [] }) : null
export const batchLength = ORDER.length
/** how long the series takes, the pages' loading included */
export const batchMinutes = Math.ceil(ORDER.reduce((n, k) => n + seconds(k) + (k[3] ? CHESS_SECONDS + 4 : 2), 0) / 60)
/** how long this run goes on after its page loads */
export const runSeconds = () => (batch && ORDER[batch.at] ? seconds(ORDER[batch.at]) : Infinity)

const cpu = (at: number) => ORDER[at]?.[0].includes('&cpu')
/** said only where it is not what the run asked for */
export const onCard = (gpu: boolean | undefined, at: number) => (!!gpu === !cpu(at) ? '' : gpu ? ', ON the card' : ', NOT on the card')

/** what a run that never said it had finished had come to, from the count it kept at every look */
if (batch?.running) {
  const died = read('staunton.siteTest') as { looks?: number; startedAt?: number; began?: number; gpu?: boolean; events?: string[]; beat?: number; cycles?: number; goingMs?: number; comingMs?: number; scene?: string; frames?: number } | null
  // by the clock that ticks every quarter second: a page may die before its first look, or long after its last
  const age = died?.began ? `${((Math.max(died.beat ?? 0, died.began) - died.began) / 1000 + (died.startedAt ?? 0)).toFixed(1)} s after loading` : 'as the page loaded'
  batch.results.push(
    `CRASHED after ${died?.looks ?? '?'} positions, ${age}, ${turns(died)}${died?.scene ? `the scene ${died.scene}, ` : ''}`.replace(/, $/, '') +
      `${died?.looks ? onCard(died.gpu, batch.at) : ''}${died?.events?.length ? ` [${died.events.join('; ')}]` : ''}`,
  )
  // what the recorder had written at the end, once it is read
  const line = batch.results.length - 1
  void lastFlight().then((f) => {
    if (!f || f.flight.run !== died?.began) return
    batch.results[line] += `\n   ${tell(f.flight, f.back)}`
    keepBatch(batch)
  })
  batch.at++
  batch.running = false
  batch.chess = false
  keepBatch(batch)
}
export const batchOver = !!batch && batch.at >= ORDER.length
// before the page asks whether it may use the card (`main.ts`), so that a run on the processor is as a visitor has it
if (batch?.begun && !batchOver) chooseGraphics(!cpu(batch.at))
/**
 * The page of the next run, in a process of its own: by way of `hop.html`, as from the photographs to the game, for a
 * reload keeps the process and with it what the run before left in memory. Only an isolated page changes process so.
 */
export const nextRun = () => {
  if (batch && !batchOver) {
    // a run just finished, or was cut short: its successor begins with chess
    batch.chess = false
    keepBatch(batch)
  }
  leave(200)
}
/** Whether this page is the chess scene that comes before a run. */
export const chessFirst = () => !!batch && !batchOver && !batch.chess && ORDER[batch.at][3] > 0
/** From the chess scene to the run itself, as a game goes. */
export const chessShown = () => {
  batch!.chess = true
  keepBatch(batch!)
  leave(ORDER[batch!.at][3])
}
const leave = (wait: number) => {
  localStorage.setItem('staunton.hopWait', String(wait))
  if (crossOriginIsolated) location.replace(`hop.html${location.search}${location.hash}`)
  else location.reload()
}
/** the flags of the test this page runs: those of the address, or of the series' next run */
export const testFlags = batch ? `#site-test${batchOver || (!batch.chess && ORDER[batch.at][3]) ? '' : ORDER[batch.at][0]}` : location.hash
export const summary = () => (batch?.results ?? []).map((l, i) => `${i + 1}. ${ORDER[i][1]}: ${l}`).join('\n')
