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
 * `&jspi` takes onnxruntime's build for browsers whose WebAssembly can wait by itself (JSPI): 18 MB in place of 29, as
 * its code is not rewritten to be suspended. Without JSPI in the browser the run ends at once and says so.
 *
 * `&cpu` keeps the network on the processor, as an iPhone has it unless the player chooses the card. With `&noscene`,
 * `&spin` draws a triangle in WebGL beside the network and `&light` a light go board, at every frame, and `&real` the
 * site's own board drawn lightly, turning half of the time (`scene/light.ts`); `&drawn` is a board without WebGL (`scene/drawn.ts`).
 *
 * `&idle=worker` and `&idle=page` load no network at all: a WebGPU device is asked for, in a worker or on the page's
 * thread, and left idle beside the scene (`idledevice.ts`); `&heavy` gives it buffers and programs as onnxruntime's,
 * `&busy` keeps those running, and `&litter` has it drop them all, as onnxruntime leaves things for the collector. `&churn=worker`
 * and `&churn=page` make that thread's collector run at once after the one look of `&rest`. `&rest` has the network read one position and then stand by, and `&letgo` then has it
 * let go of all it holds on the card.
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
import { lastFlight, record } from './blackbox'
import { churn, READY, SLOT, tell } from './flight'
import { batch, batchLength, batchMinutes, batchOver, CHESS_SECONDS, chessFirst, chessShown, endBatch, keepBatch, nextRun, onCard, runSeconds, summary, testFlags, turns } from './testbatch'
import type { Drawn } from './scene/light'
import { Pack } from './scene/pack'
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
  /** `&cycle` and `&game`: turns taken, where the 3D scene is, and the longest it took to go and to come back */
  cycles?: number
  /** the frames drawn by `&spin`, `&light` or `&real` */
  frames?: number
  scene?: string
  goingMs?: number
  comingMs?: number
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
  /** what the page noticed, with the seconds since it loaded: the card lost, the service worker changed, a long standstill */
  events?: string[]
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

export function siteTest(o: { table: Table | null; goPlayer: GoPlayer; stones: Stones; chooseGraphics: (on: boolean) => void; maia: () => string }) {
  const flags = testFlags
  const bare = /(^#|&)bare\b/.test(flags)
  const lost = bare || /(^#|&)lost\b/.test(flags)
  const lateMatch = /(?:^#|&)late(?:=(\d+))?\b/.exec(flags)
  const late = !!lateMatch
  const lateSeconds = Number(lateMatch?.[1] ?? 60)
  const settle = /(^#|&)settle\b/.test(flags)
  const slow = /(^#|&)slow\b/.test(flags)
  const gameMatch = /(?:^#|&)game(?:=(\d+))?\b/.exec(flags)
  const game = !!gameMatch
  /** looks in a reading, before the scene is drawn again */
  const perTurn = Number(gameMatch?.[1] ?? 100)
  const cpu = /&cpu\b/.test(flags)
  if (/(^#|&)nonudge\b/.test(flags)) o.goPlayer.nudge = 0
  const nudge = o.goPlayer.nudge > 0
  const capture = /(^#|&)capture\b/.test(flags)
  o.goPlayer.capture = capture
  const collect = /(^#|&)collect\b/.test(flags)
  o.goPlayer.collect = collect
  const jspi = /(^#|&)jspi\b/.test(flags)
  o.goPlayer.jspi = jspi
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
  if (batch) {
    const done = batch.results.length ? `<pre style="white-space:pre-wrap;font:14px/1.5 system-ui;margin:0 0 10px">${summary()}</pre>` : ''
    box.innerHTML = `<p style="margin:0 0 10px">${batchOver ? 'The series is finished.' : `${batchLength} runs of the go network, about ${batchMinutes} minutes. Before you start, turn off the phone’s own lock: Settings › Display & Brightness › Auto-Lock › Never. Keep this page open. If the browser shows an error, open the link again.`}</p>${done}<button style="font:inherit;padding:8px 16px;border:0;border-radius:8px;background:#dcae62;color:#17100c">${batchOver ? 'Copy the result' : 'Start'}</button> <span></span>`
  }
  document.body.append(box)
  // what the recorder had written when that run was cut short
  if (last && !last.done && !batch)
    void lastFlight().then((f) => {
      if (f?.flight.run !== last.began) return
      const p = document.createElement('p')
      p.style.cssText = 'margin:0 0 10px;font-size:14px'
      p.textContent = tell(f.flight, f.back)
      box.prepend(p)
    })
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
  const chess = chessFirst()
  if (o.table && !chess) {
    if (/&nohold\b/.test(flags)) o.table.stage.yields.hold = false
    if (/&nothrift\b/.test(flags)) o.table.stage.yields.thrift = false
    o.table.playGo(19, o.stones)
    o.table.stage.disturb()
  }
  if (batchOver) {
    // a crash in the last run would leave the player's own setting turned off
    o.chooseGraphics(true)
    button.onclick = () => {
      void navigator.clipboard.writeText(`${navigator.userAgent}\n${summary()}`).then(() => (state.textContent = 'Copied'))
      // the next visit begins a new series
      endBatch()
    }
    return
  }
  button.onclick = () => {
    if (batch) {
      // kept with the series and not in the tab's own storage, which need not follow the tab into another process
      batch.begun = true
      keepBatch(batch)
      return nextRun()
    }
    o.chooseGraphics(!cpu)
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
    o.chooseGraphics(!cpu)
    o.goPlayer.patient = true
  }
  // `&nosw`: the service worker is let go and the page loaded again without it; the site brings it back at the next visit
  const worked = 'staunton.siteTestLetGo'
  const tries = Number(sessionStorage.getItem(worked) ?? 0)
  if (/(^#|&)nosw\b/.test(flags) && (run || batch?.begun) && navigator.serviceWorker?.controller && tries < 3) {
    sessionStorage.setItem(worked, String(tries + 1))
    if (run) sessionStorage.setItem(RUN, '1')
    void navigator.serviceWorker
      .getRegistrations()
      .then((all) => Promise.all(all.map((g) => g.unregister())))
      .finally(() => location.reload())
    return
  }
  if (chess && batch?.begun) {
    // the whole scene, as before a game begun from chess
    button.remove()
    state.textContent = 'The chess board first…'
    setTimeout(() => {
      o.table?.stage.pack()
      chessShown()
    }, CHESS_SECONDS * 1000)
    return
  }
  if (run || lab || batch?.begun) void begin()
  async function begin() {
    if (batch) {
      // a crash turns the card off, as for any player
      o.chooseGraphics(!cpu)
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
          batch!.running = false
          keepBatch(batch!)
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
    // `&stow`: the scene put away for good, on the processor too; `&empty`: its painted canvases and bitmaps emptied as
    // well; `&small`: and the picture on the page shrunk to nothing; `&gone`: and every shape, shader and light let go.
    // three makes all of it again from what the page keeps, so a scene so put away can come back. The lab measures what each gives back
    const parts = ['stow', 'empty', 'small', 'gone'].filter((k) => new RegExp(`&${k}\\b`).test(flags))
    if (o.table && parts.length) {
      await new Promise((done) => setTimeout(done, 1500))
      const { stage } = o.table
      stage.hold(true)
      stage.yields.hold = stage.yields.thrift = false
      await new Promise((done) => setTimeout(done, 500))
      if (parts.includes('empty')) empty(o.table)
      if (parts.includes('small')) stage.renderer.domElement.width = stage.renderer.domElement.height = 1
      if (parts.includes('gone')) {
        stage.scene.traverse((x) => {
          const { geometry, material } = x as Object3D & { geometry?: { dispose(): void }; material?: Material | Material[] }
          geometry?.dispose()
          for (const m of material ? [material].flat() : []) m.dispose()
        })
        stage.scene.environment?.dispose()
        stage.renderer.getContext().flush()
      }
    }
    const r: Run = { lost, bare, late, settle, slow, game, nudge, capture, collect, startedAt: performance.now() / 1000, settledAtStart: o.table?.stage.settled, looks: 0, began: Date.now(), at: Date.now(), gpu: false, done: false, ms: 0 }
    keep(r)
    // from before the network starts, which the recorder's worker tells of too
    const flight = await record(r.began)
    o.goPlayer.box = flight.shared
    // drawing before the network starts, as a board would be
    let drawing: Drawn | null = null
    if (/&(spin|light|real|first|drawn)\b/.test(flags)) {
      const { LightBoard, RealBoard, spin } = await import('./scene/light')
      drawing = /&drawn\b/.test(flags) ? new (await import('./scene/light')).HandBoard() : /&first\b/.test(flags) ? await (await import('./scene/first')).FirstBoard.open() : /&real\b/.test(flags) ? await RealBoard.open('blue') : /&light\b/.test(flags) ? new LightBoard() : spin()
      r.frames = 0
      keep(r)
    }
    const drawnOn = drawing && !/&drawn\b/.test(flags) ? drawing.canvas : null
    flight.watch(drawnOn ? (drawnOn.getContext('webgl2') ?? drawnOn.getContext('webgl')) : drawing ? null : (o.table?.stage.renderer.getContext() ?? null))
    if (/&calm\b/.test(flags)) await new Promise((done) => setTimeout(done, 5000))
    // hidden before the network began: not a run yet
    if (batch) {
      batch.running = !document.hidden
      keepBatch(batch)
    }
    let g = new Go({ size: 19, scoring: 'area', komi: 7.5 })
    // written at once, as the page may have only a moment left: Safari's graphics process dying first shows as both lost
    const note = (what: string) => {
      r.events = [...(r.events ?? []), `${(performance.now() / 1000).toFixed(1)} s ${what}`].slice(-12)
      keep(r)
    }
    ;(drawing?.canvas ?? o.table?.stage.renderer.domElement)?.addEventListener('webglcontextlost', () => {
      flight.mark(SLOT.glLost)
      note('WebGL lost')
    })
    o.goPlayer.onlost = (why) => note(`WebGPU lost (${why})`)
    if (/\/hop\.html/.test(document.referrer)) note('in a process of its own')
    const sw = navigator.serviceWorker
    note(sw?.controller ? 'with a service worker' : 'no service worker')
    sw?.addEventListener('controllerchange', () => note('service worker took over'))
    void sw?.getRegistration().then((g) => g?.addEventListener('updatefound', () => note('service worker updating')))
    // `&cycle`: as a game would have it, the scene taken down for a reading of 60 looks and set up again for 4 s after it
    const pack = o.table && /(^#|&)cycle\b/.test(flags) ? new Pack(o.table) : null
    const turn = async (what: 'going away' | 'coming back', doing: () => Promise<void>) => {
      r.scene = what
      keep(r)
      const began = performance.now()
      await doing()
      r[what === 'going away' ? 'goingMs' : 'comingMs'] = Math.max(r[what === 'going away' ? 'goingMs' : 'comingMs'] ?? 0, Math.round(performance.now() - began))
      r.scene = what === 'going away' ? 'away' : 'back'
      keep(r)
    }
    if (pack) {
      o.table!.stage.yields.hold = o.table!.stage.yields.thrift = false
      await new Promise((done) => setTimeout(done, 1500))
      await turn('going away', () => pack.away())
    }
    let turned = performance.now()
    let told = turned
    let recent = 0
    let since = 0
    let drawn = false
    let ticked = performance.now()
    const ticking = setInterval(() => {
      const now = performance.now()
      if (now - ticked > 1500) note(`stood still ${((now - ticked) / 1000).toFixed(1)} s`)
      ticked = now
      if (parts.length && o.table && !o.table.stage.away && !drawn) {
        drawn = true
        note('the scene was drawn again')
      }
      r.beat = Date.now()
      if (drawing) r.frames = drawing.frames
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
    // `&idle`: no network, only a WebGPU device that does nothing; `&rest`: the network, at rest after one look
    const idle = /&idle=(worker|page)\b/.exec(flags)?.[1]
    const rest = /&rest\b/.test(flags)
    const standBy = async () => {
      while (performance.now() < Math.min(runSeconds(), 600) * 1000) {
        await new Promise((done) => setTimeout(done, 250))
        state.textContent = `${r.looks} positions, standing by ${Math.round(performance.now() / 1000)} s after loading`
      }
    }
    try {
      if (jspi) {
        // onnxruntime would only fail to start, and the run go on on the processor
        if (!('Suspending' in WebAssembly)) throw new Error('this browser has no JSPI')
        note('onnxruntime’s JSPI build')
      }
      if (idle) {
        const how = /&litter\b/.test(flags) ? 'heavy litter' : /&busy\b/.test(flags) ? 'busy' : /&heavy\b/.test(flags) ? 'heavy' : ''
        const said =
          idle === 'page'
            ? await (await import('./idledevice')).idleDevice(how)
            : await new Promise<string>((done) => {
                const w = new Worker(new URL('./idle.worker.ts', import.meta.url), { type: 'module' })
                w.onmessage = ({ data }: MessageEvent<string>) => done(data)
                w.postMessage(how)
              })
        note(`${said}, ${idle === 'page' ? 'on the page’s thread' : 'in a worker'}`)
        flight.mark(SLOT.net, READY)
        await standBy()
      }
      while (!idle && (batch || r.looks < ENOUGH) && performance.now() < runSeconds() * 1000) {
        const t = performance.now()
        const reading = await o.goPlayer.think(g, PRO)
        r.ms = performance.now() - t
        r.looks++
        if (!flight.shared) flight.mark(SLOT.done, r.looks)
        // how the looks slow as the phone grows warm, and how far a long run got
        recent += r.ms
        since++
        if (performance.now() - told > 120_000) {
          note(`${r.looks} positions, lately ${Math.round(recent / since)} ms a look`)
          told = performance.now()
          recent = since = 0
        }
        // the first looks include the network's warming up
        if (r.looks > 10) {
          r.timed = (r.timed ?? 0) + 1
          r.avgMs = (r.avgMs ?? 0) + (r.ms - (r.avgMs ?? 0)) / r.timed
        }
        r.at = Date.now()
        r.gpu = o.goPlayer.gpu
        if (o.goPlayer.refused && !r.refused) note(`the card refused: ${o.goPlayer.refused}`)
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
        drawing?.show(g)
        if (rest) {
          note('the network at rest')
          // `&churn=worker`, `&churn=page`: that thread's collector made to run thoroughly, at once
          const churned = /&churn=(worker|page)\b/.exec(flags)?.[1]
          if (churned) {
            if (churned === 'worker') o.goPlayer.churn()
            else await churn()
            note(`the ${churned}’s collector made to run`)
          }
          // `&letgo`: the network lets go of all it holds on the card, and onnxruntime ends its device with that
          if (/&letgo\b/.test(flags)) {
            await new Promise((done) => setTimeout(done, 1500))
            o.goPlayer.letGo()
            note('the network let go of what it held')
          }
          await standBy()
          break
        }
        if (slow) await new Promise((done) => setTimeout(done, 300))
        // the stage is let go 0.4 s after the last look of a reading, and drawn again from scratch
        if (pack && r.looks % 60 === 0) {
          await turn('coming back', () => pack.back())
          o.table!.goban.show({ size: 19, board: g.board, last: g.last, dead: new Set(), owner: null, taken: g.taken }, performance.now(), true, true)
          r.cycles = (r.cycles ?? 0) + 1
          await new Promise((done) => setTimeout(done, 4000))
          await turn('going away', () => pack.away())
        }
        // the processor reads some ten times fewer positions, so there a turn is a matter of seconds
        if (game && (cpu ? performance.now() - turned > 8000 : r.looks % perTurn === 0)) {
          flight.mark(SLOT.turn)
          r.cycles = (r.cycles ?? 0) + 1
          if (cpu) o.table?.goban.show({ size: 19, board: g.board, last: g.last, dead: new Set(), owner: null, taken: g.taken }, performance.now(), true, true)
          o.table?.stage.disturb()
          await new Promise((done) => setTimeout(done, 3000))
          turned = performance.now()
        }
      }
      state.textContent = `Finished: ${describe(r)}.`
    } catch (e) {
      state.textContent = `Failed after ${r.looks} positions: ${e instanceof Error ? e.message : e}`
    }
    clearInterval(ticking)
    flight.stop()
    const failed = /^Failed/.test(state.textContent ?? '')
    r.done = true
    keep(r)
    if (batch?.running) {
      batch.results.push(`${failed ? state.textContent : `${r.looks} positions in ${runSeconds()} s, no crash`}, ${turns(r)}${(r.avgMs ?? r.ms).toFixed(0)} ms a look${r.looks ? onCard(r.gpu, batch.at) : ''}${r.events?.length ? ` [${r.events.join('; ')}]` : ''}`)
      batch.at++
      batch.running = false
      keepBatch(batch)
      nextRun()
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
