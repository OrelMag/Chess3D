import { describe, expect, it } from 'vitest'
import { READY, readFlight, SLOT, SLOTS, tell, type Flight } from '../src/flight'

const flight = (set: Partial<Record<keyof typeof SLOT, number>>): Flight => {
  const slots = new Array<number>(SLOTS).fill(0)
  for (const [k, v] of Object.entries(set)) slots[SLOT[k as keyof typeof SLOT]] = v
  return { run: 5, base: 1000, loaded: 2000, at: 15000, shared: true, file: true, slots, ownGap: 120, rows: [[16, 58, 3, 60, 40]] }
}

describe('the recorder of the site test', () => {
  it('tells a page whose thread stood still from one ended while it ran', () => {
    const still = tell(flight({ beat: 3001, inside: 1, gap: 200, net: READY, begun: 64, done: 63, begunAt: 2901, doneAt: 2801 }))
    expect(still).toContain("the page's thread last ticked 12.0 s before that, inside a question to WebGL")
    expect(still).toContain('63 looks answered, the next asked 12.1 s before the end and never answered')
    const running = tell(flight({ beat: 14951, gap: 200, net: READY, begun: 63, done: 63, doneAt: 14901, gl: 4, glMost: 30, asked: 12 }), { ms: 2100, how: 'reload' })
    expect(running).toContain('last wrote 17.0 s after loading, the page back 2.1 s later (reload)')
    expect(running).toContain("the page's thread last ticked 0.1 s before that, its longest standstill 0.2 s")
    expect(running).toContain('the last 0.1 s before the end, none waiting')
    expect(running).toContain('WebGL answered 12 questions, the last in 4 ms, at most 30 ms')
    expect(running).toContain('16: 58 3 60 40')
  })
  it('says what was lost, and when', () => {
    const lost = tell(flight({ beat: 14951, net: 3, glLost: 9001, gpuLost: 9501 }))
    expect(lost).toContain('the network still starting (3 steps done)')
    expect(lost).toContain('WebGL lost 11.0 s after loading')
    expect(lost).toContain("the network's device lost 11.5 s after loading")
  })
  it('reads a file padded with spaces, and nothing from a damaged one', () => {
    const f = flight({ beat: 1 })
    expect(readFlight(JSON.stringify(f) + ' '.repeat(50))).toEqual(f)
    expect(readFlight('{"run":1')).toBeNull()
    expect(readFlight('')).toBeNull()
    expect(readFlight('{"run":"x"}')).toBeNull()
  })
})
