/**
 * The recorder's own thread (`blackbox.ts`). Ten times a second it writes what the shared memory holds into a file,
 * with a row for each of the last seconds. It asks nothing of the page's thread once the file is open: in WebKit a
 * worker's messages, its IndexedDB and its fetches all pass through that thread, and would stop with it, while a file
 * opened for a worker alone is written from here.
 */
import { FILE, ROWS, SLOT, SLOTS, type Flight } from './flight'

/** one writing, always whole: the file is not shortened first, as a page ended between the two would leave it empty */
const SIZE = 8192

interface Opening {
  run: number
  base: number
  loaded: number
  buffer: SharedArrayBuffer | null
}
let slots: Int32Array<ArrayBufferLike> = new Int32Array(SLOTS)

self.onmessage = async ({ data }: MessageEvent<Opening | { slots: number[] }>) => {
  // without shared memory the page sends copies, for as long as its thread runs
  if ('slots' in data) return void slots.set(data.slots)
  const { run, base, loaded, buffer } = data
  if (buffer) slots = new Int32Array(buffer)
  let file: { write(b: Uint8Array, o: { at: number }): number } | null = null
  try {
    const folder = await navigator.storage.getDirectory()
    // only a worker may open a file so, and the page's types do not know it
    const handle = (await folder.getFileHandle(FILE, { create: true })) as unknown as { createSyncAccessHandle(): Promise<NonNullable<typeof file>> }
    file = await handle.createSyncAccessHandle()
  } catch {
    // a private window, or an old browser: the page keeps it instead, while its thread runs
  }
  const page = new Uint8Array(SIZE)
  const encoder = new TextEncoder()
  const rows: number[][] = []
  let ticked = Date.now()
  let ownGap = 0
  let second = -1
  let frames = 0
  let posted = 0
  setInterval(() => {
    const now = Date.now()
    ownGap = Math.max(ownGap, now - ticked)
    ticked = now
    const s = Array.from(slots)
    const at = now - base
    const sec = Math.floor((at + loaded) / 1000)
    if (sec !== second) {
      second = sec
      rows.push([sec, s[SLOT.frames] - frames, s[SLOT.gl], s[SLOT.done], s[SLOT.beat] ? Math.max(0, at - (s[SLOT.beat] - 1)) : -1])
      frames = s[SLOT.frames]
      if (rows.length > ROWS) rows.shift()
    }
    const text = JSON.stringify({ run, base, loaded, at, shared: !!buffer, file: !!file, slots: s, ownGap, rows } satisfies Flight)
    if (file) {
      page.fill(32)
      encoder.encodeInto(text, page)
      file.write(page, { at: 0 })
    } else if (now - posted > 500) {
      posted = now
      postMessage(text)
    }
  }, 100)
}
