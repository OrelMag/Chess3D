/**
 * `#site-test`: the go network reads on the card position after position, as the professional does, beside the site
 * itself, with the go board on the table. On an iPhone the network alone (gpu-test.html) read 1807 positions while
 * a game in the site was reloaded after 17; this finds which part of the site runs Safari out of memory.
 *
 * `#site-test&lost`: the 3D scene's graphics context is given up first, so that none of the scene's memory on the
 * card is left. A page that still dies then runs out of its ordinary memory, not the card's.
 *
 * `#site-test&bare`: as `lost`, and the canvases the boards and woods are painted in, and any bitmaps, are emptied too,
 * the hidden chess board's among them: a canvas keeps its pixels whether the graphics context is there or not.
 *
 * `&late` waits a minute after the page loads before the network starts (`&late=20` twenty seconds), `&settle` until
 * the scene's still picture has settled, and `&slow` waits 0.3 s between looks: they
 * tell whether the page dies at a number of looks or at a time after it loads.
 *
 * `&game` reads at a game's pace: 100 looks, then 3 s in which the scene is drawn again, as between the moves of a game,
 * where the stage lets go of its memory on the card for each reading and takes it back after.
 *
 * `&count` counts the bind groups onnxruntime has made and the collector not yet taken, the buffers it holds on the
 * card, and its own memory (`Counts` in `kata.worker.ts`), and `&nonudge` leaves out the
 * nudges of the collector every 4 looks that an iPhone's card is given (`NUDGE` in `goai.ts`). `&capture` has the
 * network's steps on the card captured at the first look and replayed after (`Captured` in `kata.worker.ts`), so that
 * no bind groups are made after it.
 *
 * It starts only when asked, as Safari loads a page that died at the same address, and keeps its count at every look
 * (`staunton.siteTest`). Start turns the card on and loads the page again, so that the network is started once in it,
 * as a second start had Safari reload the page. The saved go game is not restored meanwhile (`main.ts`), so the test's
 * looks are the network's only ones; it is not touched either.
 */
import { firstThought, PRO } from './engine/kata'
import type { GoPlayer } from './engine/goai'
import type { Counts } from './engine/kata.worker'
import { Go } from './go'
import type { Stones, Table } from './scene/table'
import { Texture, type Material, type Object3D } from 'three'

const KEY = 'staunton.siteTest'
/** set by Start for the page loaded next, which runs the test; gone at once, so that a crash does not run it again */
const RUN = 'staunton.siteTestRun'
const ENOUGH = 3000

interface Run {
  lost: boolean
  bare?: boolean
  late?: boolean
  /** seconds from the page's loading to the network's first look being asked for */
  startedAt?: number
  /** whether the still picture had settled when the network was first asked, and when the scene was first put away */
  settledAtStart?: boolean
  firstStowed?: number
  settle?: boolean
  slow?: boolean
  game?: boolean
  nudge?: boolean
  /** the collector nudged once the network had started */
  collect?: boolean
  /** asked for graph capture, and whether the network has it */
  capture?: boolean
  captured?: boolean
  /** why the card was not used */
  refused?: string
  /** the average time a look took, as the page waits for it, over the looks after the first 10 */
  avgMs?: number
  timed?: number
  /** what the network's worker held after the last look, and the most of each seen */
  counts?: Counts
  peak?: Counts
  /** the counts at the 10th look, to show what grew after the start */
  early?: Counts
  /** the files fetched once the run had begun */
  fetched?: string
  looks: number
  began: number
  at: number
  gpu: boolean
  done: boolean
  ms: number
  /** networks started in the page, and the most looks asked for at once */
  starts?: number
  most?: number
  /** milliseconds from the page's loading to the last look */
  sinceLoad?: number
  /** the last beat of a clock that ticks every quarter second, to tell whether the page went on after the last look */
  beat?: number
  /** set when the page was left as a page is (a reload or a new address), which a page killed by Safari never is */
  left?: string
  /** the engines' files the page fetched: a second onnxruntime or Stockfish beside the go network */
  engines?: string
  /** what asked for Maia during the test, which is refused it */
  maiaAsked?: string
}

/** written by the site just before it loads the page again itself, saying why (`main.ts`) */
export const RELOAD = 'staunton.reloadReason'

const keep = (r: Run) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(r))
  } catch {
    // nothing kept: a crash will not be remembered
  }
}
/** What the network's worker held at the last look, the most of it, and at the 10th look. */
const held = (c: Counts, peak: Counts, early?: Counts) => {
  const mb = (n: number) => `${Math.round(n)} MB`
  return (
    `bind groups not yet collected: ${c.bindGroups} (at most ${peak.bindGroups}); ` +
    `buffers on the card: ${c.buffers}, ${mb(c.bufferMB)} (at most ${peak.buffers}, ${mb(peak.bufferMB)})` +
    (early ? `, ${early.buffers}, ${mb(early.bufferMB)} at the 10th look` : '') +
    `; onnxruntime's memory: ${mb(c.wasmMB)}` +
    (early ? `, ${mb(early.wasmMB)} at the 10th look` : '')
  )
}
const describe = (r: Run) =>
  `${r.looks} positions on 19×19 ${r.gpu ? 'on the graphics card' : 'on the processor'}, ${r.bare ? 'the 3D scene and its canvases given up' : r.lost ? 'the 3D scene given up' : 'the 3D scene as in a game'}${r.settle ? ', the network started once the picture had settled' : r.late ? ', the network started late' : ''}${r.startedAt !== undefined ? ` (${r.startedAt.toFixed(1)} s after the page loaded)` : ''}${r.settledAtStart === undefined ? '' : r.settledAtStart ? ', the picture settled by then' : ', the picture not yet settled then'}${r.firstStowed !== undefined ? `, the scene first put away ${r.firstStowed.toFixed(1)} s after loading` : ''}${r.slow ? ', 0.3 s between looks' : ''}${r.game ? ', at a game’s pace (the scene drawn again every 100 looks)' : ''}${r.nudge ? ', the collector nudged every 4 looks' : r.nudge === false ? ', the collector not nudged' : ''}${r.capture ? (r.captured ? ', the steps captured and replayed' : ', the steps not captured, though asked') : ''}${r.collect ? ', the collector nudged once the network had started' : ''}, ` +
  `${Math.round((r.at - r.began) / 1000)} s, last look ${Math.round(r.ms)} ms` +
  (r.avgMs ? `, ${r.avgMs.toFixed(1)} ms a look on average after the first 10` : '') +
  (r.starts ? `, ${r.starts} start${r.starts === 1 ? '' : 's'} of the network, at most ${r.most} look${r.most === 1 ? '' : 's'} asked at once` : '') +
  (r.sinceLoad !== undefined ? `, last look ${(r.sinceLoad / 1000).toFixed(1)} s after the page loaded` : '') +
  (r.beat ? `, the page still running ${(Math.max(0, r.beat - r.at) / 1000).toFixed(1)} s after it` : '') +
  (r.left ? `, the page left by ${r.left}` : r.done ? '' : ', the page never left as a page is (so Safari ended it)') +
  (r.engines !== undefined ? `; engines: ${r.engines || 'none'}` : '') +
  (r.counts ? `; ${held(r.counts, r.peak ?? r.counts, r.early)}` : '') +
  (r.fetched !== undefined ? `; fetched during the run: ${r.fetched || 'nothing'}` : '') +
  (r.maiaAsked ? `; Maia asked for (and refused) by ${r.maiaAsked}` : '')

/**
 * `#site-test&batch`: a series of short runs from one press of Start, each in a page of its own. A page Safari ends is
 * loaded again at the same address, which counts that run as a crash and goes on with the next; should Safari give up
 * and show an error instead, opening the link again goes on too. The first two kinds died within 30 s in every run
 * before the boards were painted in the page's memory.
 */
const BATCH = 'staunton.siteTestBatch'
const SERIES = ['&capture&nonudge&slow', '&nonudge', '']
const NAMES: Record<string, string> = { '&capture&nonudge&slow': 'captured, slow', '&nonudge': 'not nudged', '': 'as the site plays' }
/** how long each run goes on after its page loads (`&batch=20` for less) */
const BATCH_SECONDS = Number(/&batch=(\d+)/.exec(location.hash)?.[1] ?? 50)
interface Batch {
  at: number
  running: boolean
  /** Start was pressed, so a page loaded again goes on by itself */
  begun?: boolean
  results: string[]
}
const readBatch = (): Batch | null => {
  try {
    return JSON.parse(localStorage.getItem(BATCH) ?? 'null') as Batch | null
  } catch {
    return null
  }
}
const keepBatch = (b: Batch) => {
  try {
    localStorage.setItem(BATCH, JSON.stringify(b))
  } catch {
    // the series cannot go on without it
  }
}
const ORDER = [...SERIES, ...SERIES]

export function siteTest(o: { table: Table | null; goPlayer: GoPlayer; stones: Stones; chooseGraphics: (on: boolean) => void; maia: () => string }) {
  const batching = /&batch\b/.test(location.hash)
  const batch = batching ? (readBatch() ?? { at: 0, running: false, results: [] }) : null
  if (batch?.running) {
    // the run before this page never said that it had finished
    let died: Run | null = null
    try {
      died = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Run | null
    } catch {
      // counted as a crash all the same
    }
    batch.results.push(`CRASHED after ${died?.looks ?? '?'} positions, ${((died?.sinceLoad ?? 0) / 1000).toFixed(1)} s after loading${died?.gpu ? '' : ', NOT on the card'}`)
    batch.at++
    batch.running = false
    keepBatch(batch)
  }
  const over = !!batch && batch.at >= ORDER.length
  const flags = batch ? '#site-test' + (ORDER[batch.at] ?? '') : location.hash
  const bare = /(^#|&)bare\b/.test(flags)
  const lost = bare || /(^#|&)lost\b/.test(flags)
  const lateMatch = /(?:^#|&)late(?:=(\d+))?\b/.exec(flags)
  const late = !!lateMatch
  const lateSeconds = Number(lateMatch?.[1] ?? 60)
  const settle = /(^#|&)settle\b/.test(flags)
  const slow = /(^#|&)slow\b/.test(flags)
  const game = /(^#|&)game\b/.test(flags)
  if (/(^#|&)nonudge\b/.test(flags)) o.goPlayer.nudge = 0
  const nudge = o.goPlayer.nudge > 0
  const capture = /(^#|&)capture\b/.test(flags)
  o.goPlayer.capture = capture
  const collect = /(^#|&)collect\b/.test(flags)
  o.goPlayer.collect = collect
  o.goPlayer.count = /(^#|&)count\b/.test(flags)
  // a dialog of its own, shown over the site's, which are closed: the page opens New game at first, over everything
  const box = document.createElement('dialog')
  box.id = 'site-test'
  box.style.cssText =
    'margin:12px auto auto;max-width:520px;padding:14px 16px;border:0;border-radius:10px;background:#1d1510ee;color:#f2e6d3;font:16px/1.5 system-ui,sans-serif'
  const last = (() => {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Run | null
    } catch {
      return null
    }
  })()
  let reason: string | null = null
  try {
    reason = localStorage.getItem(RELOAD)
    localStorage.removeItem(RELOAD)
  } catch {
    // no reason kept
  }
  if (last && !last.done && reason && !last.left) last.left = `the site: ${reason}`
  const before = last ? `<p style="margin:0 0 10px">Last run ${last.done ? 'finished' : 'was cut short, most likely by the page being reloaded'}: ${describe(last)}.</p>` : ''
  box.innerHTML = `${before}<p style="margin:0 0 10px">The go network reads on the graphics card beside the site, ${bare ? 'with the 3D scene and its canvases given up first' : lost ? 'with the 3D scene given up first' : 'with the 3D scene as in a game'}${settle ? ', starting once the picture has settled' : late ? `, starting ${lateSeconds} s after the page loads` : ''}${slow ? ', waiting 0.3 s between looks' : ''}${game ? ', at a game’s pace: 100 looks, then the scene drawn again for 3 s' : ''}${nudge ? ', nudging the collector every 4 looks' : ', not nudging the collector'}${capture ? ', its steps captured once and replayed' : ''}${collect ? ', the collector nudged once it has started' : ''}.</p><button style="font:inherit;padding:8px 16px;border:0;border-radius:8px;background:#dcae62;color:#17100c">Start</button> <span></span>`
  const summary = () => batch!.results.map((l, i) => `${i + 1}. ${NAMES[ORDER[i]]}: ${l}`).join('\n')
  if (batch) {
    const done = batch.results.length ? `<pre style="white-space:pre-wrap;font:14px/1.5 system-ui;margin:0 0 10px">${summary()}</pre>` : ''
    box.innerHTML = `<p style="margin:0 0 10px">${over ? 'The series is finished.' : `${ORDER.length} short runs of the go network on the graphics card, about ${Math.ceil((ORDER.length * (BATCH_SECONDS + 8)) / 60)} minutes. Before you start, turn off the phone’s own lock: Settings › Display & Brightness › Auto-Lock › Never. Keep this page open. If Safari shows an error, open the link again.`}</p>${done}<button style="font:inherit;padding:8px 16px;border:0;border-radius:8px;background:#dcae62;color:#17100c">${over ? 'Copy the result' : 'Start'}</button> <span></span>`
  }
  document.body.append(box)
  let run = false
  try {
    run = sessionStorage.getItem(RUN) === '1'
    sessionStorage.removeItem(RUN)
  } catch {
    // Start then asks again
  }
  const show = () => {
    for (const d of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) if (d !== box) d.close()
    if (!box.open) box.showModal()
  }
  show()
  // New game opens some time after the page is ready, and a note may open later: the test stays on top
  setInterval(show, 300)
  const state = box.querySelector('span')!
  const button = box.querySelector('button')!
  if (o.table) {
    if (/&nohold\b/.test(flags)) o.table.stage.yields.hold = false
    if (/&nothrift\b/.test(flags)) o.table.stage.yields.thrift = false
    o.table.playGo(19, o.stones)
    o.table.stage.disturb()
  }
  if (over) {
    button.onclick = () => {
      void navigator.clipboard.writeText(`${navigator.userAgent}\n${summary()}`).then(() => (state.textContent = 'Copied'))
      // the next visit begins a new series
      localStorage.removeItem(BATCH)
    }
    return
  }
  button.onclick = () => {
    o.chooseGraphics(true)
    try {
      sessionStorage.setItem(RUN, '1')
    } catch {
      // nothing to carry over: the test runs in this page
      return void begin()
    }
    try {
      // what asks for Maia in the page loaded next, as it loads included, is what the run shows
      localStorage.removeItem('staunton.siteTestMaia')
      localStorage.setItem(RELOAD, 'Start')
    } catch {
      // no reason kept
    }
    location.reload()
  }
  // `&lab`: begins by itself and tells the server how it goes, for a machine with nobody at it (`tools/webkit`)
  const lab = /&lab\b/.test(flags)
  if (lab) {
    o.chooseGraphics(true)
    o.goPlayer.patient = true
  }
  if (run || lab || batch?.begun) void begin()
  async function begin() {
    if (batch) {
      // a crash turns the card off, as for any player
      o.chooseGraphics(true)
      batch.running = true
      // Safari keeps the screen on only for a page that was tapped, and each run is a new page: any tap does it
      const light = document.createElement('p')
      light.style.cssText = 'margin:10px 0 0'
      light.textContent = 'Tap anywhere to keep the screen on during this run.'
      box.append(light)
      const awake = () =>
        void navigator.wakeLock?.request('screen').then(
          () => (light.textContent = 'The screen is kept on during this run.'),
          () => undefined,
        )
      awake()
      addEventListener('click', awake)
      // a phone that locks, or a page put behind another, is stopped by iOS: that run is no crash, and is done again
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          batch.running = false
          keepBatch(batch)
        } else location.reload()
      })
      // Start itself, pressed again after such a pause, finds the run it left
      batch.begun = true
    }
    // the box stays on top all through the run, so that nothing else is pressed
    button.remove()
    const from = performance.now()
    if (late)
      while (performance.now() < lateSeconds * 1000) {
        state.textContent = `The network starts in ${Math.ceil(lateSeconds - performance.now() / 1000)} s…`
        await new Promise((done) => setTimeout(done, 250))
      }
    // a held stage does not average, and it holds once the network starts: this waits before that, two minutes at most
    if (settle)
      while (o.table && !o.table.stage.settled && performance.now() < 120_000) {
        state.textContent = `The network starts once the picture has settled (${Math.round(performance.now() / 1000)} s)…`
        await new Promise((done) => setTimeout(done, 250))
      }
    if (lost && o.table) {
      // after a moment, so that the go board has been drawn and its pictures made, as in a game
      await new Promise((done) => setTimeout(done, 1500))
      o.table.stage.renderer.forceContextLoss()
      if (bare) empty(o.table)
    }
    const r: Run = { lost, bare, late, settle, slow, game, nudge, capture, collect, startedAt: performance.now() / 1000, settledAtStart: o.table?.stage.settled, looks: 0, began: Date.now(), at: Date.now(), gpu: false, done: false, ms: 0 }
    keep(r)
    // hidden before the network began: not a run yet
    if (batch) {
      batch.running = !document.hidden
      keepBatch(batch)
    }
    let g = new Go({ size: 19, scoring: 'area', komi: 7.5 })
    const ticking = setInterval(() => {
      r.beat = Date.now()
      keep(r)
      if (lab) navigator.sendBeacon('report', JSON.stringify(r))
    }, 250)
    addEventListener('pagehide', () => {
      if (r.done) return
      r.left = 'the browser, as a page is left or reloaded'
      keep(r)
    })
    const engines = () =>
      [...new Set(performance.getEntriesByType('resource').map((e) => e.name.split('/').pop()!.split('?')[0]).filter((n) => /worker|stockfish|maia|ort-wasm|\.onnx$|\.wasm$/i.test(n)))].join(', ')
    try {
      while (r.looks < ENOUGH && !(batch && performance.now() > BATCH_SECONDS * 1000)) {
        const t = performance.now()
        const reading = await o.goPlayer.think(g, PRO)
        r.ms = performance.now() - t
        r.looks++
        // the first looks include the network's warming up
        if (r.looks > 10) {
          r.timed = (r.timed ?? 0) + 1
          r.avgMs = (r.avgMs ?? 0) + (r.ms - (r.avgMs ?? 0)) / r.timed
        }
        r.at = Date.now()
        r.gpu = o.goPlayer.gpu
        r.refused = o.goPlayer.refused
        if (o.table?.stage.firstStowed !== undefined) r.firstStowed = o.table.stage.firstStowed / 1000
        r.captured = o.goPlayer.captured
        r.starts = o.goPlayer.starts
        r.most = o.goPlayer.mostAsked
        const c = o.goPlayer.counts
        if (c) {
          r.counts = c
          const m = r.peak ?? c
          r.peak = { bindGroups: Math.max(m.bindGroups, c.bindGroups), buffers: Math.max(m.buffers, c.buffers), bufferMB: Math.max(m.bufferMB, c.bufferMB), wasmMB: Math.max(m.wasmMB, c.wasmMB) }
          if (r.looks === 10) r.early = c
        }
        r.sinceLoad = Math.round(performance.now())
        r.engines = [engines(), `Maia ${o.maia()}`].filter(Boolean).join(', ')
        r.fetched = [...new Set(performance.getEntriesByType('resource').filter((e) => e.startTime > from).map((e) => e.name.split('/').pop()!.split('?')[0]))].slice(0, 12).join(', ')
        r.maiaAsked = (() => {
          try {
            return localStorage.getItem('staunton.siteTestMaia') ?? undefined
          } catch {
            return undefined
          }
        })()
        keep(r)
        state.textContent = `${r.looks} positions ${r.gpu ? 'on the graphics card' : 'on the processor'}, ${Math.round(r.ms)} ms a look`
        const move = firstThought(g, reading)
        if (!g.play(move) || g.moves.length > 400 || (g.moves.at(-1) === 'pass' && g.moves.at(-2) === 'pass')) g = new Go({ size: 19, scoring: 'area', komi: 7.5 })
        if (slow) await new Promise((done) => setTimeout(done, 300))
        // the stage is let go 0.4 s after the last look of a reading, and drawn again from scratch
        if (game && o.table && r.looks % 100 === 0) {
          o.table.stage.disturb()
          await new Promise((done) => setTimeout(done, 3000))
        }
      }
      state.textContent = `Finished: ${describe(r)}.`
    } catch (e) {
      state.textContent = `Failed after ${r.looks} positions: ${e instanceof Error ? e.message : e}`
    }
    clearInterval(ticking)
    const failed = /^Failed/.test(state.textContent ?? '')
    r.done = true
    keep(r)
    if (batch?.running) {
      batch.results.push(`${failed ? state.textContent : `${r.looks} positions in ${BATCH_SECONDS} s, no crash`}, ${(r.avgMs ?? r.ms).toFixed(0)} ms a look${r.gpu ? '' : ', NOT on the card'}`)
      batch.at++
      batch.running = false
      keepBatch(batch)
      location.reload()
    }
  }
}

/** Empties every canvas and bitmap a material in the scene draws from, hidden things' included. */
function empty(table: Table) {
  table.stage.scene.traverse((o) => {
    const m = (o as Object3D & { material?: Material | Material[] }).material
    for (const material of m ? (Array.isArray(m) ? m : [m]) : []) {
      const uniforms = (material as Material & { uniforms?: Record<string, { value: unknown }> }).uniforms ?? {}
      const slots = [...Object.values(material), ...Object.values(uniforms).map((u) => u?.value)]
      for (const t of slots) {
        if (!(t instanceof Texture)) continue
        const image = t.image as unknown
        if (image instanceof HTMLCanvasElement) image.width = image.height = 0
        if (typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap) image.close()
      }
    }
  })
}
