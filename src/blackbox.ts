/**
 * The recorder of the site's test (`sitetest.ts`): what the page's thread, the go network's worker and WebGL were doing
 * up to the moment an iPhone ended the page, read back by the page that comes after. The phone keeps no report of
 * these deaths and there is no Mac to look into it, so this is the only witness.
 *
 * The page, the network's worker and a small worker of the recorder's own (`blackbox.worker.ts`) share a few numbers
 * (`SLOT` in `flight.ts`), where the site is isolated and memory can be shared; the recorder's worker writes them to a
 * file. So a page whose thread stands still is told apart from one ended while it ran, and a network that was asked
 * and never answered from one at rest.
 */
import { FILE, readFlight, SLOT, SLOTS, watchCollector, type Flight } from './flight'

const KEY = 'staunton.flight'
/** when this page began, by the clock */
const born = Date.now() - performance.now()

let last: Promise<{ flight: Flight; back: { ms: number; how: string } } | null> | undefined
/** The flight the page before this one left, read once, before a new one is written over it. */
export const lastFlight = () =>
  (last ??= (async () => {
    let text: string | null = null
    try {
      const folder = await navigator.storage.getDirectory()
      text = await (await (await folder.getFileHandle(FILE)).getFile()).text()
    } catch {
      // no file was kept
    }
    let kept: string | null = null
    try {
      kept = localStorage.getItem(KEY)
    } catch {
      // nothing kept by the page either
    }
    const both = [readFlight(text), readFlight(kept)].filter((f) => !!f)
    // whichever is the later run's
    const flight = both.sort((a, b) => b.base - a.base)[0]
    if (!flight) return null
    const how = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type ?? 'unknown'
    return { flight, back: { ms: Math.max(0, born - (flight.base + flight.at)), how } }
  })())

export interface Box {
  /** what the network's worker is given, to write its part itself; nothing where memory cannot be shared */
  shared: { buffer: SharedArrayBuffer; base: number } | null
  /** the time now into a place, or a number */
  mark(slot: number, value?: number): void
  /** the WebGL context to ask a question of each second */
  watch(gl: WebGLRenderingContext | WebGL2RenderingContext | null): void
  stop(): void
}

/** Begins recording the run that began at `run`. */
export async function record(run: number): Promise<Box> {
  // the page before may have left one, which is read before the file is written anew
  await lastFlight()
  const base = Date.now()
  const able = typeof SharedArrayBuffer !== 'undefined' && crossOriginIsolated
  const buffer = able ? new SharedArrayBuffer(SLOTS * 4) : null
  const slots = new Int32Array(buffer ?? new ArrayBuffer(SLOTS * 4))
  const since = () => Date.now() - base + 1
  const worker = new Worker(new URL('./blackbox.worker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = ({ data }: MessageEvent<string>) => {
    try {
      localStorage.setItem(KEY, data)
    } catch {
      // nothing is kept then
    }
  }
  worker.postMessage({ run, base, loaded: Math.round(base - born), buffer })
  let ticked = performance.now()
  const ticking = setInterval(() => {
    const now = performance.now()
    slots[SLOT.gap] = Math.max(slots[SLOT.gap], Math.round(now - ticked))
    ticked = now
    slots[SLOT.beat] = since()
    if (!buffer) worker.postMessage({ slots: Array.from(slots) })
  }, 100)
  const collecting = watchCollector(() => {
    slots[SLOT.pageGc] = since()
    slots[SLOT.pageGcs]++
  })
  let going = true
  const frame = () => {
    if (!going) return
    slots[SLOT.frames]++
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
  let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null
  // a question WebGL must answer before the page goes on: how long that takes is how far behind the graphics are, and
  // a page ended inside it was waiting for them
  const asking = setInterval(() => {
    if (!gl || gl.isContextLost()) return
    const began = performance.now()
    slots[SLOT.inside] = 1
    gl.getError()
    slots[SLOT.inside] = 0
    const ms = Math.round(performance.now() - began)
    slots[SLOT.gl] = ms
    slots[SLOT.asked]++
    slots[SLOT.glMost] = Math.max(slots[SLOT.glMost], ms)
  }, 1000)
  const hidden = () => {
    if (document.hidden) slots[SLOT.hidden] = since()
  }
  document.addEventListener('visibilitychange', hidden)
  return {
    shared: buffer ? { buffer, base } : null,
    mark: (slot, value) => (slots[slot] = value ?? since()),
    watch: (context) => (gl = context),
    stop() {
      going = false
      clearInterval(ticking)
      clearInterval(asking)
      clearInterval(collecting)
      document.removeEventListener('visibilitychange', hidden)
      // its last writing stays, and says a run that ended well ended
      setTimeout(() => worker.terminate(), 300)
    },
  }
}
