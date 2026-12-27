import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GoPlayer } from '../src/engine/goai'

/** The network's worker, answering when the test says so. */
class FakeWorker {
  static all: FakeWorker[] = []
  onmessage: ((e: { data: unknown }) => void) | null = null
  onerror: unknown = null
  ended = false
  asked: { type: string }[] = []
  constructor() {
    FakeWorker.all.push(this)
  }
  postMessage(m: { type: string }) {
    this.asked.push(m)
  }
  terminate() {
    this.ended = true
  }
  say(data: unknown) {
    if (!this.ended) this.onmessage?.({ data })
  }
  ready() {
    this.say({ type: 'starting' })
    this.say({ type: 'ready', gpu: false, captured: false, threads: 1, ms: 50 })
  }
}
const alive = () => FakeWorker.all.filter((w) => !w.ended)

describe('the go network’s worker', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    FakeWorker.all = []
    vi.stubGlobal('Worker', FakeWorker)
    vi.stubGlobal('crossOriginIsolated', false)
    vi.stubGlobal('location', { href: 'http://localhost/' })
    vi.stubGlobal('navigator', { userAgent: '', maxTouchPoints: 0 })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })
  it('started anew in mid-start: one worker, those who waited get it, and nothing ends it a minute later', async () => {
    const player = new GoPlayer()
    let there = false
    void player.load().then(() => (there = true))
    FakeWorker.all[0].say({ type: 'starting' })
    player.restart()
    await vi.advanceTimersByTimeAsync(0)
    expect(alive().length).toBe(1)
    alive()[0].ready()
    await vi.advanceTimersByTimeAsync(0)
    expect(there).toBe(true)
    const worker = alive()[0]
    await vi.advanceTimersByTimeAsync(180_000)
    expect(alive()).toEqual([worker])
    expect(player.state).toBe('ready')
  })
})
