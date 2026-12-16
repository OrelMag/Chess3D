import { describe, expect, it } from 'vitest'
import { Vector3 } from 'three'
import { MM } from '../src/scene/layout'
import { bowlInside, bowlScale, inBowl, STONE, stonesInSet } from '../src/scene/pile'
import { SIZES } from '../src/go'

describe('the stones in a bowl', () => {
  it('holds one stone for every point, Black the one more', () => {
    expect(stonesInSet(19)).toEqual({ b: 181, w: 180 })
    expect(stonesInSet(13)).toEqual({ b: 85, w: 84 })
    expect(stonesInSet(9)).toEqual({ b: 41, w: 40 })
  })

  for (const size of SIZES)
    for (const c of ['b', 'w'] as const)
      it(`fits a full set of ${c === 'b' ? 'black' : 'white'} stones for ${size} lines inside its bowl, below the lip`, () => {
        const stones = inBowl(c, size, 1000)
        expect(stones.length).toBe(stonesInSet(size)[c])
        const { wall, lip } = bowlInside(bowlScale(size))
        const { d, h } = STONE[c]
        let top = 0
        for (const m of stones) {
          const at = new Vector3().setFromMatrixPosition(m)
          const r = Math.hypot(at.x, at.z) / MM
          const y = at.y / MM
          top = Math.max(top, y + h / MM)
          // the rim, halfway up the stone, clears the sides where they lean in
          expect(r + d / MM / 2).toBeLessThanOrEqual(wall(y + h / MM / 2) + 0.01)
        }
        expect(top).toBeLessThan(lip - 1)
      })

  it('takes stones off the top: fewer stones are the first of the full heap', () => {
    const all = inBowl('b', 19, 181)
    const some = inBowl('b', 19, 41)
    expect(some.length).toBe(41)
    some.forEach((m, i) => expect(m.equals(all[i])).toBe(true))
    expect(inBowl('w', 9, -3).length).toBe(0)
  })
})
