/**
 * Whether the go network may run on the graphics card. The page decides, and tells the worker; the worker can still
 * refuse a card that answers wrongly or slowly.
 *
 * Settings › Graphics card for go chooses. It is on at first, except on iPhones and iPads: Safari there has WebGPU, but
 * the network on it, beside the 3D scene, once ran the page out of memory (the card holds some 200 MB more than the
 * processor) and Safari reloaded it. There it is the player's to try. A page that dies while the card runs is how
 * such a crash looks from the page that comes back: the card is left, the setting turned off, and the player told.
 */

const KEY = 'staunton.kataGpu'
const CHOICE = 'staunton.kataGpuChoice'

/** Whether the browser has a real graphics card for WebGPU: one drawn in software is slower than WebAssembly. */
export async function hasGraphics(gpu = (navigator as unknown as { gpu?: GpuLike }).gpu): Promise<boolean> {
  const adapter = await gpu?.requestAdapter().catch(() => null)
  return !!adapter && !adapter.isFallbackAdapter && !adapter.info?.isFallbackAdapter
}
interface GpuLike {
  requestAdapter(): Promise<{ isFallbackAdapter?: boolean; info?: { isFallbackAdapter?: boolean } } | null>
}

/** An iPhone or iPad; an iPad's Safari calls itself a Mac, and is told apart by its touch screen. */
export const appleMobile = (ua = navigator.userAgent, touch = navigator.maxTouchPoints) =>
  /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1)

const remembered = (key = KEY) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
const remember = (value: string | null, key = KEY) => {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    // a browser that keeps nothing tries the card each time
  }
}

/**
 * This tab, as the mark names it: a tab Safari loads again after a crash keeps its session, while another tab of the
 * site, open meanwhile, has its own and must not take a card running in this one for a crash.
 */
const TAB = (() => {
  try {
    let id = sessionStorage.getItem('staunton.tab')
    if (!id) sessionStorage.setItem('staunton.tab', (id = Math.random().toString(36).slice(2)))
    return id
  } catch {
    return 'tab'
  }
})()
/**
 * The worker refused the card, wrong or slow. Named anew on 22 December 2026: for nine minutes that day a fault of the
 * site's own marked every card `refused`, and those are tried again.
 */
const REFUSED = 'refused-2'
const TRYING = `trying ${TAB}`
/** The mark found by a page that comes back: the page before it, in this tab, died while the card ran. */
const discover = () => {
  if (inUse || remembered() !== TRYING) return
  // with the live board there, it is the board that goes, and the card stays
  const board = remembered(BOARD) === 'live'
  if (board) {
    remember('fell', BOARD)
    // now, as the photographs' page counts anew
    const doing = story()
    remember(`after ${Number(remembered(LOOKS)) || 0} positions read there${doing ? `, ${doing}` : ''}`, FALL)
  }
  remember(board ? 'ok' : 'crashed')
}

/**
 * The 3D go board stood beside the network on this device (`live`), or did when the browser ended the page (`fell`): go is
 * then shown from photographs, the card still on, until the player turns the card on again. Named anew on 27 December
 * 2026, when the build of onnxruntime that had ended those pages gave way to another: earlier falls say nothing of it.
 */
const BOARD = 'staunton.goBoard-2'
let live = false
/** Set once by a page that shows go in 3D with the network on the card. */
export const showingLive = () => (live = true)
/** how far that page had got, and what it was doing */
const FALL = 'staunton.goBoardFell'
export const liveBoardFall = () => (liveBoardFell() ? remembered(FALL) : null)
export const liveBoardFell = () => (discover(), remembered(BOARD) === 'fell')

/** Whether the player wants the card, as Settings shows it: off after a crash, until turned on again. */
export function graphicsWanted() {
  discover()
  if (remembered() === 'crashed') return false
  const choice = remembered(CHOICE)
  return choice ? choice === 'on' : !appleMobile()
}
/** Whether the card was left because the page died on it. */
export const graphicsCrashed = () => (discover(), remembered() === 'crashed')
/** The player's choice. Turning it on tries the card again, whatever happened before. */
export function chooseGraphics(on: boolean) {
  remember(on ? 'on' : 'off', CHOICE)
  if (!on) return
  remember(null)
  remember(null, BOARD)
}

/**
 * Whether the card is likely to be used, said at once, before the browser is asked for it: on an iPhone or iPad the
 * page then draws go flat, with no 3D scene.
 */
export const graphicsLikely = () => graphicsWanted() && remembered() !== REFUSED && 'gpu' in navigator
/**
 * Set by a page with the 3D scene on an iPhone or iPad where the network cannot stand beside it (`besideScene` in
 * `main.ts`): the card is not used there whatever the setting says, as iOS ends the page (docs/iphone-gpu.md).
 */
let barred = false
export const barGraphics = (on: boolean) => (barred = on)
export const graphicsBarred = () => barred

/** Whether the network should run on the graphics card on this device. Page only. */
export async function useGraphics(): Promise<boolean> {
  if (barred || !graphicsWanted() || remembered() === REFUSED) return false
  return hasGraphics()
}

/**
 * Whether the mark stays while the card runs, not only while it starts. On a phone memory runs out in play too, and
 * Safari reloads; on a computer a browser closed by force, or a laptop gone flat, would be taken for a crash.
 */
const watchful = () => appleMobile()
let inUse = false
let listening = false
/** A page in the background keeps no mark: iOS may drop it there, which is no crash. Shown again, it is marked anew. */
const mark = () => (document.hidden ? 'ok' : TRYING)
/** The network is being started on the card: until `graphicsDone`, and on a phone until the page leaves, a page that dies here is remembered. */
export function graphicsStarting() {
  inUse = true
  remember(mark())
  // a page without the live board leaves what is known of it
  if (live) remember('live', BOARD)
  else if (remembered(BOARD) === 'live') remember(null, BOARD)
  if (!looked) remember('0', LOOKS)
  graphicsPhase('while the network was being started there')
  if (listening) return
  listening = true
  // a page closed, left or put in the background did not crash, though iOS may drop it there and load it again later
  const away = () => inUse && remember('ok')
  addEventListener('pagehide', away)
  document.addEventListener('visibilitychange', () => (document.hidden ? away() : inUse && remember(TRYING)))
}
/** It ran there (true), or the worker refused the card, wrong or slow (false), or the start failed for another reason (null). */
export function graphicsDone(ran: boolean | null) {
  inUse = ran === true && watchful()
  remember(ran === null ? null : ran ? (inUse ? mark() : 'ok') : REFUSED)
}
/**
 * The positions read on the card since this page began, kept as it goes on a phone: a page that dies there tells
 * the next one how far it got, which says whether the card's memory grew look by look or ran out at once.
 */
const LOOKS = 'staunton.kataGpuLooks'
let looked = 0
export function graphicsLooked() {
  if (!inUse) return
  looked++
  // at every look, as a look takes far longer than the writing: the note then says exactly how far it got
  remember(String(looked), LOOKS)
}
/** How many positions the page that died had read on the card; null if it is not known. */
export const crashedAfter = () => (graphicsCrashed() ? Number(remembered(LOOKS)) || null : null)

/**
 * What the page was doing on a phone while the card ran, with when it began: a page that dies says so to the next
 * one, which comes up at once, so the time since then says how far into it Safari ended the page. It tells a page
 * that runs out of memory as it reads from one that does as the scene is drawn again after a reading.
 */
const PHASE = 'staunton.kataGpuPhase'
export function graphicsPhase(what: string) {
  if (inUse) remember(`${Date.now()} ${what}`, PHASE)
}
/** What the page that died was doing, and how many seconds into it; null if it is not known. */
export const crashedDoing = () => (graphicsCrashed() ? story() : null)
function story(): string | null {
  const [, at, what] = /^(\d+) (.*)$/.exec(remembered(PHASE) ?? '') ?? []
  if (!what) return null
  const seconds = (performance.timeOrigin - Number(at)) / 1000
  return seconds >= 0 && seconds < 120 ? `${what}, ${seconds.toFixed(1)} s into it` : what
}

/** The card failed during play and the network moved to the processor, or was let go: nothing crashed. */
export function graphicsLeft() {
  if (!inUse) return
  inUse = false
  remember('ok')
}
