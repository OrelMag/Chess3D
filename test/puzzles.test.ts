import { describe, expect, it } from 'vitest'
import { parsePuzzles, pickPuzzle, stageOf, type Puzzle } from '../src/puzzles'

// a row of the Lichess collection: Black takes on g3, White wins the queen
const [won] = parsePuzzles('00008\tr6k/pp2r2p/4Rp1Q/3p4/8/1N1P2R1/PqP2bPP/7K b - - 0 24\tf2g3 e6e7 b2b1 b3c1 b1c1 h6c1\t1866\t0\n')
// two moves mate here, the queen's and the rook's
const mates: Puzzle = { id: 'm', fen: '6k1/1p3ppp/8/8/8/8/5PPP/R2Q2K1 b - - 0 1', line: ['b7b6', 'd1d8'], rating: 700, mate: 1 }

describe('puzzles', () => {
  it('reads the collection', () => {
    expect(won).toMatchObject({ id: '00008', rating: 1866, mate: 0 })
    expect(won.line).toHaveLength(6)
  })
  it('follows the line: the opponent first, the solver last', () => {
    expect(stageOf(won, [])).toBe('reply')
    expect(stageOf(won, ['f2g3'])).toBe('yours')
    expect(stageOf(won, ['f2g3', 'e6e7'])).toBe('reply')
    expect(stageOf(won, ['f2g3', 'e6e7', 'b2b1'])).toBe('yours')
    expect(stageOf(won, ['f2g3', 'e6e7', 'b2b1', 'b3c1', 'b1c1', 'h6c1'])).toBe('solved')
  })
  it('knows a wrong move', () => {
    expect(stageOf(won, ['f2g3', 'h6h7'])).toBe('wrong')
  })
  it('takes any mate', () => {
    expect(stageOf(mates, ['b7b6', 'd1d8'])).toBe('solved')
    expect(stageOf(mates, ['b7b6', 'a1a8'])).toBe('solved')
    expect(stageOf(mates, ['b7b6', 'd1d7'])).toBe('wrong')
  })
  it('picks near the rating, and something new', () => {
    const all: Puzzle[] = [600, 1000, 1010, 1500].map((rating, i) => ({ ...mates, id: String(i), rating }))
    expect(pickPuzzle(all, 1000, new Set(), () => 0).id).toBe('1')
    expect(pickPuzzle(all, 1000, new Set(['1']), () => 0).id).toBe('2')
    // all of them seen: the nearest one again rather than none
    expect(pickPuzzle(all, 1000, new Set(['0', '1', '2', '3']), () => 0.99).id).toBe('2')
    expect(pickPuzzle(all, 2600, new Set(), () => 0).id).toBe('3')
  })
})
