import { describe, expect, it } from 'vitest'
import { arrow, toggled } from '../src/sketch'

describe('arrows and rings over the board', () => {
  it('draws a shape once, and takes it away when it is drawn again', () => {
    const one = toggled([], { from: 12, to: 28 })
    const two = toggled(one, { from: 28, to: 12 })
    expect(two).toHaveLength(2)
    expect(toggled(two, { from: 12, to: 28 })).toEqual([{ from: 28, to: 12 }])
    expect(one).toHaveLength(1)
  })
  it('points an arrow from the middle of one place to the middle of the other', () => {
    // b1 to c3
    const points = arrow({ from: 1, to: 18 }, 8)
    const tip = points[3]
    expect(Math.hypot(tip[0] - 2, tip[1] - 2)).toBeLessThan(0.07)
    // the two edges of the shaft lie on either side of where it begins
    const tail = [(points[0][0] + points[6][0]) / 2, (points[0][1] + points[6][1]) / 2]
    expect(Math.hypot(tail[0] - 1, tail[1] - 0)).toBeCloseTo(0.3)
  })
  it('is drawn the same way on a go board', () => {
    expect(arrow({ from: 0, to: 18 }, 19)[3][0]).toBeCloseTo(18.06)
  })
})
