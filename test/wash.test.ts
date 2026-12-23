import { expect, it } from 'vitest'
import { tintAt } from '../src/scene/wash'

it('tints the board by whose it is, softly between them and not at all where it is open', () => {
  // 9×9: Black's on the left, White's on the right, the middle column nobody's
  const leaning = Array.from({ length: 81 }, (_, p) => (p % 9 < 4 ? 1 : p % 9 > 4 ? -1 : 0))
  expect(tintAt(leaning, 9, 0, 0)).toBe(1)
  expect(tintAt(leaning, 9, 8, 8)).toBe(-1)
  expect(tintAt(leaning, 9, 4, 4)).toBeCloseTo(0)
  const between = tintAt(leaning, 9, 3.5, 2)
  expect(between).toBeGreaterThan(0.1)
  expect(between).toBeLessThan(0.9)
  // half a space beyond the edge is as the edge
  expect(tintAt(leaning, 9, -0.5, 3)).toBe(1)
})
