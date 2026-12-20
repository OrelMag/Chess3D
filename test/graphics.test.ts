import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { appleMobile, graphicsDone, graphicsStarting, useGraphics } from '../src/engine/graphics'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1'
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15'
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0 Safari/537.36'

describe('where the go network runs', () => {
  it('knows an iPhone, and an iPad that calls itself a Mac by its touch screen', () => {
    expect(appleMobile(IPHONE, 5)).toBe(true)
    expect(appleMobile(IPAD, 5)).toBe(true)
    expect(appleMobile(IPAD, 0)).toBe(false) // a Mac
    expect(appleMobile(WINDOWS, 10)).toBe(false)
  })

  const store = new Map<string, string>()
  beforeEach(() => {
    store.clear()
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) })
    vi.stubGlobal('navigator', { userAgent: WINDOWS, maxTouchPoints: 0, gpu: { requestAdapter: async () => ({ info: { isFallbackAdapter: false } }) } })
    vi.stubGlobal('addEventListener', () => {})
  })
  afterEach(() => vi.unstubAllGlobals())

  it('uses a real graphics card on a computer, never on an iPhone', async () => {
    expect(await useGraphics()).toBe(true)
    vi.stubGlobal('navigator', { userAgent: IPHONE, maxTouchPoints: 5, gpu: { requestAdapter: async () => ({}) } })
    expect(await useGraphics()).toBe(false)
  })
  it('leaves the card for good on a device where starting it never finished', async () => {
    graphicsStarting()
    // the page died here; the one that comes back finds the mark
    expect(await useGraphics()).toBe(false)
    expect(await useGraphics()).toBe(false)
  })
  it('keeps the card once it ran, and leaves it once the worker refused it', async () => {
    graphicsStarting()
    graphicsDone(true)
    expect(await useGraphics()).toBe(true)
    graphicsStarting()
    graphicsDone(false)
    expect(await useGraphics()).toBe(false)
  })
  it('does not count a software card', async () => {
    vi.stubGlobal('navigator', { userAgent: WINDOWS, maxTouchPoints: 0, gpu: { requestAdapter: async () => ({ info: { isFallbackAdapter: true } }) } })
    expect(await useGraphics()).toBe(false)
  })
})
