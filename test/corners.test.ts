import { describe, expect, it } from 'vitest'
import { CORNERS, cornerKey, cornerProblem, pickCorner, type CornerSide } from '../src/corners'
import { Go } from '../src/go'
import type { Branch } from '../src/goproblems'
import { standing } from '../src/goproblems'

const lines = (k: Branch[]): Branch[][] => k.flatMap((b) => (b.k ? lines(b.k).map((l) => [b, ...l]) : [[b]]))
describe('corner sequences', () => {
  it.each(CORNERS.flatMap((c) => (['hold', 'visit'] as CornerSide[]).map((s) => [`${c.name}, ${s}`, c.id, s] as const)))('%s: every line can be played in every corner and ends well', (_, id, side) => {
    for (let way = 0; way < 8; way++) {
      const p = cornerProblem(id, side, way)!
      for (const line of lines(p.k)) {
        const g = new Go({ size: 19, scoring: 'territory', komi: 0, setup: { b: p.b, w: p.w }, first: 'b' })
        for (const b of line) {
          expect(g.play(b.m), `${b.m} in ${line.map((x) => x.m)}`).toBeTruthy()
          expect(b.c).toBeTruthy()
        }
        expect(standing(p, line.map((b) => b.m)).stage).toBe('solved')
      }
    }
  })
  it('lies in all four corners, both ways round', () => {
    const at = new Set(Array.from({ length: 8 }, (_, way) => cornerProblem('diagonal', 'visit', way)!.w[0]))
    expect(at).toEqual(new Set(['D3', 'Q3', 'D17', 'Q17', 'C4', 'R4', 'C16', 'R16']))
  })
  it('sets those not found yet, and not the same twice', () => {
    const known = new Set(CORNERS.flatMap((c) => [cornerKey(c.id, 'hold'), cornerKey(c.id, 'visit')]).filter((k) => k !== 'corner-kick-visit'))
    expect(pickCorner('any', 'either', known)).toMatchObject({ id: 'kick', side: 'visit' })
    expect(pickCorner('kick', 'either', new Set(), 'corner-kick-visit')).toMatchObject({ id: 'kick', side: 'hold' })
    expect(pickCorner('kick', 'hold', new Set(), 'corner-kick-hold', () => 0.99)).toEqual({ id: 'kick', side: 'hold', way: 7 })
  })
})
