import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Maia } from '../src/engine/maia'

const workers: { ended: boolean; onerror: ((e: { message: string }) => void) | null }[] = []
beforeEach(() => {
  vi.useFakeTimers()
  workers.length = 0
  vi.stubGlobal('location', { href: 'http://localhost/' })
  vi.stubGlobal('Worker', class {
    ended = false
    onerror = null
    constructor() {
      workers.push(this)
    }
    postMessage() {}
    terminate() {
      this.ended = true
    }
  })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('Maia let go in the pause between two tries stays away, and called back meanwhile comes only once', async () => {
  const maia = new Maia()
  void maia.load().catch(() => undefined)
  workers[0].onerror!({ message: 'no connection' })
  await vi.advanceTimersByTimeAsync(100)
  // go begins, and is left for chess again
  maia.unload()
  void maia.load().catch(() => undefined)
  await vi.advanceTimersByTimeAsync(10_000)
  expect(workers.filter((w) => !w.ended).length).toBe(1)
  maia.unload()
  await vi.advanceTimersByTimeAsync(10_000)
  expect(workers.filter((w) => !w.ended).length).toBe(0)
  expect(maia.state).toBe('idle')
})
