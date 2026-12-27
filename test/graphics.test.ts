import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1'
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15'
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0 Safari/537.36'

/** A page: the module fresh, as a page loaded again has it, over the storage that outlives it. */
const page = async () => {
  vi.resetModules()
  return import('../src/engine/graphics')
}

describe('where the go network runs', () => {
  const store = new Map<string, string>()
  let session = new Map<string, string>()
  const storage = (m: () => Map<string, string>) => ({ getItem: (k: string) => m().get(k) ?? null, setItem: (k: string, v: string) => m().set(k, v), removeItem: (k: string) => m().delete(k) })
  const listeners = new Map<string, () => void>()
  const doc = { hidden: false, addEventListener: (k: string, f: () => void) => listeners.set(k, f) }
  const device = (ua: string, touch: number, fallback = false) =>
    vi.stubGlobal('navigator', { userAgent: ua, maxTouchPoints: touch, gpu: { requestAdapter: async () => ({ info: { isFallbackAdapter: fallback } }) } })
  beforeEach(() => {
    store.clear()
    listeners.clear()
    doc.hidden = false
    session = new Map()
    vi.stubGlobal('localStorage', storage(() => store))
    // the tab's own, kept when the tab loads the page again
    vi.stubGlobal('sessionStorage', storage(() => session))
    vi.stubGlobal('document', doc)
    vi.stubGlobal('addEventListener', (k: string, f: () => void) => listeners.set(k, f))
    device(WINDOWS, 0)
  })
  afterEach(() => vi.unstubAllGlobals())

  it('knows an iPhone, and an iPad that calls itself a Mac by its touch screen', async () => {
    const { appleMobile } = await page()
    expect(appleMobile(IPHONE, 5)).toBe(true)
    expect(appleMobile(IPAD, 5)).toBe(true)
    expect(appleMobile(IPAD, 0)).toBe(false) // a Mac
    expect(appleMobile(WINDOWS, 10)).toBe(false)
  })
  it('uses a real graphics card on a computer; on an iPhone only once the player chooses it', async () => {
    let g = await page()
    expect(await g.useGraphics()).toBe(true)
    device(IPHONE, 5)
    g = await page()
    expect(g.graphicsWanted()).toBe(false)
    expect(await g.useGraphics()).toBe(false)
    g.chooseGraphics(true)
    expect(await g.useGraphics()).toBe(true)
  })
  it('does not count a software card', async () => {
    device(WINDOWS, 0, true)
    expect(await (await page()).useGraphics()).toBe(false)
  })
  it('leaves the card where starting it never finished, until the player turns it on again', async () => {
    let g = await page()
    g.graphicsStarting()
    // the page died here; the one that comes back finds the mark
    g = await page()
    expect(await g.useGraphics()).toBe(false)
    expect(g.graphicsCrashed()).toBe(true)
    expect(g.graphicsWanted()).toBe(false)
    g.chooseGraphics(true)
    expect(g.graphicsCrashed()).toBe(false)
    expect(await g.useGraphics()).toBe(true)
  })
  it('on a computer, the card once running is not watched, so a browser closed by force is no crash', async () => {
    let g = await page()
    g.graphicsStarting()
    g.graphicsDone(true)
    g = await page()
    expect(await g.useGraphics()).toBe(true)
  })
  it('on an iPhone, watches the card the whole time it runs, but not while the page is away', async () => {
    device(IPHONE, 5)
    const g = await page()
    g.chooseGraphics(true)
    g.graphicsStarting()
    g.graphicsDone(true)
    // put in the background: iOS may drop it there, which is no crash
    doc.hidden = true
    listeners.get('visibilitychange')!()
    expect(await (await page()).useGraphics()).toBe(true)
    // back in front, and the page dies during play
    doc.hidden = false
    listeners.get('visibilitychange')!()
    const back = await page()
    expect(back.graphicsCrashed()).toBe(true)
    expect(back.graphicsWanted()).toBe(false)
    expect(await back.useGraphics()).toBe(false)
  })
  it('takes no page dropped in the background for a crash, its network started or ready only there', async () => {
    device(IPHONE, 5)
    let g = await page()
    g.chooseGraphics(true)
    g.showingLive()
    // the player goes to another app during the download
    doc.hidden = true
    g.graphicsStarting()
    expect((await page()).liveBoardFell()).toBe(false)
    g = await page()
    g.showingLive()
    doc.hidden = false
    g.graphicsStarting()
    doc.hidden = true
    listeners.get('visibilitychange')!()
    g.graphicsDone(true)
    expect((await page()).liveBoardFell()).toBe(false)
    // back in front it is watched again
    doc.hidden = false
    listeners.get('visibilitychange')!()
    expect((await page()).liveBoardFell()).toBe(true)
  })
  it('tells how far the page that died had read on the card', async () => {
    device(IPHONE, 5)
    const g = await page()
    g.chooseGraphics(true)
    g.graphicsStarting()
    g.graphicsDone(true)
    g.graphicsPhase('while it read')
    for (let i = 0; i < 250; i++) g.graphicsLooked()
    const back = await page()
    // kept at every look, with what the page was doing and how long before the page came back
    expect(back.crashedAfter()).toBe(250)
    expect(back.crashedDoing()).toMatch(/^while it read(, \d+\.\d s into it)?$/)
    back.chooseGraphics(true)
    expect(back.crashedAfter()).toBe(null)
    expect(back.crashedDoing()).toBe(null)
  })
  it('gives up the live board first and the card only after it, until the player turns it on again', async () => {
    device(IPHONE, 5)
    let g = await page()
    g.chooseGraphics(true)
    g.showingLive()
    g.graphicsStarting()
    g.graphicsDone(true)
    g.graphicsPhase('while it read')
    for (let i = 0; i < 12; i++) g.graphicsLooked()
    // the page died beside the live board: photographs take its place, and the card stays
    g = await page()
    expect(g.liveBoardFell()).toBe(true)
    expect(g.liveBoardFall()).toMatch(/^after 12 positions read there, while it read/)
    expect(g.graphicsCrashed()).toBe(false)
    expect(await g.useGraphics()).toBe(true)
    // it dies with the photographs too, whose count is another
    g.graphicsStarting()
    g.graphicsDone(true)
    expect(g.liveBoardFall()).toMatch(/^after 12 /)
    g = await page()
    expect(g.graphicsCrashed()).toBe(true)
    expect(await g.useGraphics()).toBe(false)
    g.chooseGraphics(true)
    expect(g.liveBoardFell()).toBe(false)
    expect(await g.useGraphics()).toBe(true)
  })
  it('takes a card running in another tab of the site for no crash', async () => {
    device(IPHONE, 5)
    const g = await page()
    g.chooseGraphics(true)
    g.graphicsStarting()
    g.graphicsDone(true)
    session = new Map()
    const other = await page()
    expect(other.graphicsCrashed()).toBe(false)
    expect(await other.useGraphics()).toBe(true)
  })
  it('leaves a card the worker refused, and takes no move to the processor for a crash', async () => {
    let g = await page()
    g.graphicsStarting()
    g.graphicsDone(false)
    expect(await g.useGraphics()).toBe(false)
    device(IPHONE, 5)
    store.clear()
    g = await page()
    g.chooseGraphics(true)
    g.graphicsStarting()
    g.graphicsDone(true)
    g.graphicsLeft()
    g = await page()
    expect(g.graphicsCrashed()).toBe(false)
  })
})
