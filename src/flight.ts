/**
 * What the recorder of the site's test keeps (`blackbox.ts`), and how it is told. On an iPhone a page beside the go
 * network on the card is ended without a word, and all the page could say so far was its own last tick: not whether it
 * stood still before the end, nor whether the network's worker or the graphics had stopped answering first. No DOM.
 */

/**
 * The places in the memory that the page, the network's worker and the recorder share. Times are milliseconds since the
 * recorder began, plus one, so that 0 is never.
 */
export const SLOT = {
  /** the page's own thread: its last tick, what it was inside (`INSIDE`), and its longest standstill */
  beat: 0,
  inside: 1,
  gap: 2,
  /** frames the browser gave the page */
  frames: 3,
  /** how long WebGL took to answer a question, last and at most, in milliseconds, and how many were asked */
  gl: 4,
  glMost: 5,
  asked: 14,
  /** the network's worker: looks asked of it and answered, and when the last of each was */
  begun: 6,
  done: 7,
  begunAt: 8,
  doneAt: 9,
  /** the steps of starting the network that are done; `READY` once it is */
  net: 10,
  /** when WebGL's context, the network's device and the page's place in front were lost */
  glLost: 11,
  gpuLost: 12,
  hidden: 13,
  /** when the scene was last asked to be drawn again, between readings */
  turn: 15,
  /** the garbage collectors of the page and of the network's worker: when each was last seen to run, and how often */
  pageGc: 16,
  pageGcs: 17,
  workerGc: 18,
  workerGcs: 19,
} as const
export const SLOTS = 24
export const READY = 100
/** what the page's thread was inside when it last said */
export const INSIDE = ['', 'a question to WebGL'] as const
/** the recorder's file, in the browser's own folder for the site */
export const FILE = 'staunton-flight.json'
/** seconds kept, one row each */
export const ROWS = 14

export interface Flight {
  /** the run it belongs to: when the run began, as the test keeps it */
  run: number
  /** when the recorder began, by the clock, and how old the page was then, in milliseconds */
  base: number
  loaded: number
  /** its last writing, in milliseconds since it began */
  at: number
  /** the worker writes into the shared memory itself, so its part does not wait for the page's thread */
  shared: boolean
  /** kept in a file by the recorder itself, which needs nothing of the page's thread */
  file: boolean
  slots: number[]
  /** the recorder's own longest standstill */
  ownGap: number
  /** a row a second: the second after loading, frames, WebGL's answer in ms, looks answered, the page thread's silence in ms */
  rows: number[][]
}

/**
 * Notes each run of a garbage collector that is seen: something is thrown away every 300 ms, and the collector says
 * when it took it. Runs less than 50 ms apart count as one.
 */
export function watchCollector(seen: () => void) {
  let last = 0
  const registry = new FinalizationRegistry(() => {
    const now = Date.now()
    if (now - last > 50) seen()
    last = now
  })
  return setInterval(() => registry.register({}, 0), 300)
}

/**
 * Has a garbage collector run, thoroughly and at once: a few million small things made and dropped, in rounds, with a
 * moment between them for the collector to take its turn. Some 2 s. The test asks whether a page that dies some 9 s
 * after the network was started dies at the first thorough collection after it.
 */
export async function churn(rounds = 12) {
  for (let i = 0; i < rounds; i++) {
    let junk: { n: number }[][] | null = []
    for (let j = 0; j < 20; j++) junk.push(Array.from({ length: 20_000 }, (_, n) => ({ n })))
    junk = null
    await new Promise((done) => setTimeout(done, 120))
  }
}

/** A flight read back, or nothing where it is not one. */
export function readFlight(text: string | null | undefined): Flight | null {
  try {
    const f = JSON.parse((text ?? '').trim() || 'null') as Flight | null
    return f && typeof f.run === 'number' && typeof f.at === 'number' && Array.isArray(f.slots) && Array.isArray(f.rows) ? f : null
  } catch {
    return null
  }
}

/** What the recorder had written when the page ended. `back`: how long after it the page loaded again, and how. */
export function tell(f: Flight, back?: { ms: number; how: string }): string {
  const s = f.slots
  const sec = (ms: number) => (ms / 1000).toFixed(1)
  /** a time kept in the memory, as seconds before the recorder's last writing */
  const before = (slot: number) => sec(Math.max(0, f.at - (s[slot] - 1)))
  const after = (slot: number) => sec(s[slot] - 1 + f.loaded)
  const parts = [
    `Recorder: last wrote ${sec(f.at + f.loaded)} s after loading${back ? `, the page back ${sec(back.ms)} s later (${back.how})` : ''}`,
    s[SLOT.beat]
      ? `the page's thread last ticked ${before(SLOT.beat)} s before that${INSIDE[s[SLOT.inside]] ? `, inside ${INSIDE[s[SLOT.inside]]}` : ''}, its longest standstill ${sec(s[SLOT.gap])} s`
      : `the page's thread never ticked`,
    s[SLOT.net] < READY
      ? `the network still starting (${s[SLOT.net]} steps done)`
      : s[SLOT.begun] > s[SLOT.done]
        ? `the network: ${s[SLOT.done]} looks answered, the next asked ${before(SLOT.begunAt)} s before the end and never answered`
        : `the network: ${s[SLOT.done]} looks answered, the last ${s[SLOT.doneAt] ? before(SLOT.doneAt) : '?'} s before the end, none waiting`,
    s[SLOT.asked] ? `WebGL answered ${s[SLOT.asked]} questions, the last in ${s[SLOT.gl]} ms, at most ${s[SLOT.glMost]} ms` : 'WebGL not asked',
    s[SLOT.turn] ? `the scene asked to be drawn again ${before(SLOT.turn)} s before the end` : '',
    `the page's collector seen ${s[SLOT.pageGcs] ?? 0} times${s[SLOT.pageGc] ? `, last ${before(SLOT.pageGc)} s before the end` : ''}, the worker's ${s[SLOT.workerGcs] ?? 0} times${s[SLOT.workerGc] ? `, last ${before(SLOT.workerGc)} s before the end` : ''}`,
    s[SLOT.glLost] ? `WebGL lost ${after(SLOT.glLost)} s after loading` : '',
    s[SLOT.gpuLost] ? `the network's device lost ${after(SLOT.gpuLost)} s after loading` : '',
    s[SLOT.hidden] ? `the page hidden ${after(SLOT.hidden)} s after loading` : '',
    `the recorder's own longest standstill ${sec(f.ownGap)} s`,
    `${f.file ? 'kept in a file' : 'kept by the page, as no file could be had'}${f.shared ? '' : ', the looks counted by the page, as memory is not shared'}`,
  ]
  const rows = f.rows.map(([at, frames, gl, looks, silent]) => `${at}: ${frames} ${gl} ${looks} ${silent}`).join(' | ')
  return `${parts.filter(Boolean).join('; ')}. Last seconds (second: frames, WebGL ms, looks, page thread silent ms): ${rows || 'none'}`
}
