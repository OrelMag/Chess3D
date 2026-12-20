/**
 * Whether the go network may run on the graphics card. The page decides, and tells the worker; the worker can still
 * refuse a card that answers wrongly or slowly.
 *
 * Not on iPhones and iPads: Safari there has WebGPU, but starting the network on it, beside the 3D scene, ran the
 * page out of memory and Safari reloaded it. Nor on a device where it was begun and never finished, which is how
 * such a crash looks from the page that comes back.
 */

const KEY = 'staunton.kataGpu'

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

const remembered = () => {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}
const remember = (value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, value)
  } catch {
    // a browser that keeps nothing tries the card each time
  }
}

/** Whether the network should run on the graphics card on this device. Page only. */
export async function useGraphics(): Promise<boolean> {
  // begun and never finished: the page died starting it
  if (remembered() === 'trying') remember('crashed')
  if (appleMobile() || remembered() === 'crashed' || remembered() === 'refused') return false
  return hasGraphics()
}
/** The network is being started on the card: until `graphicsDone`, a page that dies here is remembered. */
export function graphicsStarting() {
  remember('trying')
  // a page closed or left in the meantime did not crash
  addEventListener('pagehide', () => remembered() === 'trying' && remember(null), { once: true })
}
/** It ran there, or the worker refused the card (wrong or slow), or the start failed for another reason (null). */
export const graphicsDone = (ran: boolean | null) => remember(ran === null ? null : ran ? 'ok' : 'refused')
