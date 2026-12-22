import { describe, expect, it } from 'vitest'
import { Go, readSgf } from '../src/go'
import { GO_TIMES, GoClock, isGoClock, isGoTime, type GoTime } from '../src/goclock'

/** A clock whose time is told by hand. */
function set(time: GoTime) {
  let t = 1000
  const c = new GoClock(time, null, () => t)
  return { c, wait: (s: number) => (t += s * 1000) }
}
const BYO: GoTime = { main: 60, periods: 3, period: 20 }

describe('the go clock', () => {
  it('runs main time, then byo-yomi, whose periods come back whole after a move in time', () => {
    const { c, wait } = set(BYO)
    c.run('b')
    wait(50)
    expect(c.show('b')).toEqual({ ms: 10_000, periods: null })
    wait(15)
    expect(c.show('b')).toEqual({ ms: 15_000, periods: 3 })
    c.moved('b')
    expect(c.show('b')).toEqual({ ms: 20_000, periods: 3 })
    expect(c.show('w')).toEqual({ ms: 60_000, periods: null })
  })
  it('costs a period to use one up, and the game to use the last', () => {
    const { c, wait } = set(BYO)
    c.run('w')
    wait(60 + 45)
    expect(c.show('w')).toEqual({ ms: 15_000, periods: 1 })
    expect(c.fallen).toBeNull()
    c.moved('w')
    c.run('b')
    wait(5)
    c.moved('b')
    c.run('w')
    wait(19.9)
    expect(c.fallen).toBeNull()
    wait(0.6)
    expect(c.fallen).toBe('w')
    expect(c.overdue).toBeCloseTo(500)
  })
  it('counts a long absence at once, however rarely it is asked', () => {
    const { c, wait } = set(BYO)
    c.run('b')
    wait(1000)
    expect(c.fallen).toBe('b')
  })
  it('adds the increment after a move, and none to a side out of time', () => {
    const { c, wait } = set({ main: 30, increment: 10 })
    c.run('b')
    wait(12)
    c.moved('b')
    expect(c.show('b')).toEqual({ ms: 28_000, periods: null })
    c.run('b')
    wait(29)
    c.moved('b')
    expect(c.fallen).toBe('b')
  })
  it('stands still when nobody’s time runs, and gives nothing for a move made then', () => {
    const { c, wait } = set({ main: 30, increment: 10 })
    c.run(null)
    wait(100)
    c.moved('b')
    expect(c.show('b').ms).toBe(30_000)
    c.run('b')
    wait(5)
    c.run(null)
    wait(100)
    c.run('b')
    expect(c.show('b').ms).toBe(25_000)
  })
  it('never lets the computer plan for more than it has', () => {
    for (const { time } of Object.values(GO_TIMES)) {
      if (!time) continue
      const { c, wait } = set(time)
      c.run('b')
      for (let i = 0; i < 400; i++) {
        const spare = c.spare('b')
        wait(spare)
        c.moved('b')
        expect(c.fallen, `${JSON.stringify(time)} after ${i} moves`).toBeNull()
        c.run('b')
      }
    }
  })
  it('knows a time and a clock from something else', () => {
    for (const { time } of Object.values(GO_TIMES)) if (time) expect(isGoTime(time)).toBe(true)
    for (const bad of [null, 3, {}, { main: -1, increment: 1 }, { main: 60 }, { main: 60, periods: 0, period: 10 }, { main: 60, periods: 2.5, period: 10 }, { main: Infinity, increment: 1 }]) expect(isGoTime(bad)).toBe(false)
    expect(isGoClock(new GoClock(BYO).save())).toBe(true)
    for (const bad of [null, {}, { b: { main: 1, periods: 1, period: 1 } }, { b: { main: NaN, periods: 1, period: 1 }, w: { main: 1, periods: 1, period: 1 } }]) expect(isGoClock(bad)).toBe(false)
  })
})

describe('a timed game of go', () => {
  const timed = () => new Go({ size: 9, scoring: 'area', komi: 7.5, time: BYO })
  it('is kept with its clock, and ends when a flag falls', () => {
    const g = timed()
    g.play('E5')
    g.clock!.set({ b: { main: 0, periods: 2, period: 7000 }, w: { main: 1234, periods: 3, period: 20_000 } })
    const again = Go.restore(JSON.parse(JSON.stringify(g.save())))
    expect(again.clock!.show('b')).toEqual({ ms: 7000, periods: 2 })
    again.flag('w')
    expect(again.result).toEqual({ winner: 'b', reason: 'time' })
    expect(again.counting).toBe(false)
    // there is no time left to play on with
    expect(again.undo()).toBe(false)
    const over = Go.restore(JSON.parse(JSON.stringify(again.save())))
    expect(over.result?.reason).toBe('time')
    expect(over.counting).toBe(false)
  })
  it('is written and read as SGF, a win on time as well', () => {
    const g = timed()
    g.play('E5')
    g.flag('w')
    expect(g.sgf()).toContain('TM[60]OT[3x20 byo-yomi]')
    expect(g.sgf()).toContain('RE[B+T]')
    expect(readSgf(g.sgf()).result).toEqual({ winner: 'b', reason: 'time' })
  })
  it('has no clock without a time', () => expect(new Go({ size: 9, scoring: 'area', komi: 7.5 }).clock).toBeNull())
})
