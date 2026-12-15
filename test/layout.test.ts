import { describe, expect, it } from 'vitest'
import { CLOCK_REACH, CLOCK_X } from '../src/scene/clock'
import { BOARD, DESIGNS, traySpot } from '../src/scene/layout'

const widest = Math.max(...Object.values(DESIGNS).flatMap((d) => Object.values(d.size).map((s) => s.r)))

describe('captured men beside the clock', () => {
  const spots = Array.from({ length: 15 }, (_, n) => traySpot('w', n, false, CLOCK_REACH))
  it('keep clear of the clock and stay alongside the board', () => {
    for (const [x, z] of spots) {
      expect(Math.abs(z) - widest).toBeGreaterThan(CLOCK_REACH - 0.31)
      expect(Math.abs(z) + widest).toBeLessThan(BOARD / 2)
      expect(x).toBeLessThan(-BOARD / 2)
    }
  })
  it('stand first at the end of the player who took them', () => {
    // White's men are taken by Black, who sits at -z
    expect(spots[0][1]).toBeLessThan(spots[1][1])
    expect(spots[0][1]).toBeLessThan(0)
    expect(spots[3][1]).toBeGreaterThan(0)
  })
  it('never share a place', () => {
    const keys = new Set(spots.map(([x, z]) => `${x.toFixed(2)},${z.toFixed(2)}`))
    expect(keys.size).toBe(spots.length)
  })
  it('the clock stands clear of the board', () => {
    expect(CLOCK_X).toBeGreaterThan(BOARD / 2)
  })
  it('leave the other side as it was', () => {
    expect(traySpot('b', 0, false, 0)).toEqual(traySpot('b', 0, false))
  })
})
