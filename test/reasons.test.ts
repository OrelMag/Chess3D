import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { forkOf, gainOf, goodOf, movesOf, pinOf, whyFault } from '../src/reasons'

const move = (fen: string, uci: string) => movesOf(fen, [uci])[0]
const START = new Chess().fen()
const after = (...sans: string[]) => {
  const c = new Chess()
  for (const s of sans) c.move(s)
  return c.fen()
}

describe('what a move is good for', () => {
  it.each([
    ['a share of the centre', START, 'e2e4', /share of the centre/],
    ['a knight brought out', START, 'g1f3', /brings a knight into play/],
    ['nothing to say of a quiet pawn move', START, 'a2a3', null],
    ['a man nobody defends', '4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1', 'd1d5', /takes the knight on d5, which nobody defends/],
    ['a dearer man', '4k3/8/4p3/3q4/8/8/8/3RK3 w - - 0 1', 'd1d5', /queen on d5, which is worth more/],
    ['a fork', '4k3/8/8/3N4/8/8/8/4K2r w - - 0 1'.replace('2r', '3'), 'd5c7', null],
    ['a royal fork', 'r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1', 'd5c7', /attacks the king and the rook on a8 at once/],
    ['a pin', '4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1', 'f1b5', /pins the knight on c6 to the king/],
    ['a man saved', '4k3/8/8/3n4/8/8/8/3RK3 b - - 0 1', 'd5f6', /knight on d5 out of danger/],
    ['mate', '6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1', 'a1a8', /checkmate/],
    ['castling', '4k3/pppppppp/8/8/8/8/PPPPPPPP/4K2R w K - 0 1', 'e1g1', /king to safety/],
    ['a passed pawn', '4k3/8/8/8/3P4/8/8/4K3 w - - 0 20', 'd4d5', /passed pawn/],
  ] as [string, string, string, RegExp | null][])('%s', (_, fen, uci, said) => {
    const got = goodOf(move(fen, uci))
    if (said) expect(got).toMatch(said)
    else expect(got).toBeNull()
  })
  it('defending a man', () => {
    // Black's queen looks at the pawn on e4, and a knight comes to guard it
    expect(goodOf(move('4k3/4q3/8/8/4P3/8/8/1N2K3 w - - 0 20', 'b1c3'))).toMatch(/defends the pawn on e4/)
  })
  it('is no fork where the forking man is taken', () => {
    expect(forkOf(move('r2qk3/8/8/3N4/8/8/8/4K3 w - - 0 1', 'd5c7'))).toEqual([])
    expect(pinOf(move('4k3/3p4/2n5/8/8/8/8/4KB2 w - - 0 1', 'f1b5'))).toBeNull()
  })
})

describe('what a line wins', () => {
  it('waits until the exchange is over', () => {
    const fen = after('e4', 'd5', 'Nc3')
    // a pawn for a pawn, then nothing more
    const even = movesOf(fen, ['d5e4', 'c3e4', 'g8f6', 'e4f6', 'e7f6', 'd2d4', 'f8d6', 'g1f3'])
    expect(gainOf(even, 'b')?.net).toBe(0)
  })
  it('counts a man won for good', () => {
    const fen = '4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1'
    expect(gainOf(movesOf(fen, ['d1d5', 'e8e7', 'e1e2', 'e7e6']), 'w')).toMatchObject({ net: 3, won: ['n'], lost: [] })
  })
})

describe('what was wrong with a move', () => {
  const fault = (fen: string, played: string, best: string[], answer: string[], scores: [number, number] = [0, -300]) =>
    whyFault(move(fen, played), { line: best, score: scores[0] }, { line: answer, score: scores[1] })
  it('a man put where it is taken', () => {
    const fen = after('e4', 'e5', 'Nf3', 'Nc6')
    const w = fault(fen, 'f3g5', ['f1b5'], ['d8g5', 'd2d4', 'g5g6', 'd4d5'])
    expect(w.told).toBe('The knight can be taken there: Qxg5.')
    expect(w.better).toMatch(/brings a bishop into play|pins/)
  })
  it('a man left standing', () => {
    const fen = '4k3/pp6/8/8/3n4/8/PP6/3RK3 b - - 0 20'
    expect(fault(fen, 'a7a6', ['d4c6'], ['d1d4', 'e8e7', 'e1e2', 'e7e6']).told).toBe('It leaves the knight on d4 to be taken: Rxd4.')
  })
  it('a pawn that can be taken in passing, where nothing stands', () => {
    const fen = '4k3/8/8/8/3p4/8/4P1PP/K7 w - - 0 1'
    expect(fault(fen, 'e2e4', ['e2e3'], ['d4e3', 'h2h4', 'e3e2', 'g2g4']).told).toBe('The pawn can be taken in passing: dxe3.')
  })
  it('mate allowed, and mate let go', () => {
    const fen = after('f3', 'e5')
    expect(fault(fen, 'g2g4', ['e2e4'], ['d8h4'], [-50, -99999]).told).toBe('It allows mate at once: Qh4#.')
    expect(fault('6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1', 'e1e2', ['a1a8'], ['g7g6'], [99999, 500])).toEqual({ told: 'It lets a forced mate go.', better: 'It is checkmate.' })
  })
  it('a fork allowed', () => {
    const fen = 'r3k3/7p/8/3N4/8/8/7P/4K3 b - - 0 20'
    expect(fault(fen, 'h7h6', ['e8d7'], ['d5c7', 'e8d7', 'c7a8', 'd7c8', 'e1e2', 'c8b8']).told).toMatch(/allows Nc7\+, which attacks the king and the rook on a8/)
  })
  it('a win missed, without giving it away', () => {
    const fen = '4k3/8/8/3n4/8/8/8/3RK3 w - - 0 20'
    const w = fault(fen, 'e1e2', ['d1d5', 'e8e7', 'e1e2', 'e7e6'], ['d5f6', 'd1d4', 'e8e7'], [500, 100])
    expect(w).toEqual({ told: 'It misses a chance to win a knight.', better: 'It takes the knight on d5, which nobody defends.' })
  })
  it('a pawn let through', () => {
    const w = fault('8/8/8/3KPk2/p7/1pP5/1P6/8 w - - 0 45', 'd5d6', ['c3c4'], ['a4a3', 'e5e6', 'a3b2', 'e6e7', 'b2b1q', 'e7e8q', 'b1e4', 'e8e4'].slice(0, 5))
    expect(w.told).toMatch(/lets a pawn become a queen/)
  })
  it('names the best answer where nothing plain is wrong', () => {
    expect(fault(START, 'a2a3', ['e2e4', 'e7e5', 'g1f3'], ['d7d5', 'd2d4', 'g8f6'], [30, -20])).toEqual({ told: 'The best answer is d5.', better: 'It takes a share of the centre.' })
    // and what it threatens, where that is seen on the board
    expect(fault('4k3/8/2p5/8/8/2n5/8/R3K3 b - - 0 20', 'c6c5', ['c3e4'], ['a1a3', 'c3d5'], [0, -100]).told).toBe('The best answer is Ra3, which threatens to take the knight on c3.')
  })
  it('claims what is won later in a line only where that is sure', () => {
    const says = (man: string, score: number | null, ...slow: string[]) => {
      const line = movesOf(`4k3/7${man}/8/8/8/${slow.length ? '8/8/4K1N1' : '5N2/8/4K3'} w - - 0 20`, [...slow, 'f3g5', slow.length ? 'd8c8' : 'e8d8', 'g5h7', 'c8b7', 'e1e2', 'b7c7'])
      return goodOf(line[0], line, score) ?? 'nothing'
    }
    // a knight won three moves on is not, unless the line is known to be right
    expect([says('n', 300, 'g1f3', 'e8d8'), says('n', null, 'g1f3', 'e8d8')]).toEqual(['nothing', 'It wins a knight: Nf3 Kd8 Ng5 Kc8 Nxh7.'])
    // the next move but one is soon enough, but not where the engine's own score does not allow for it, nor for a pawn
    expect(says('n', 300)).toBe('It wins a knight: Ng5 Kd8 Nxh7.')
    expect([says('n', 0), says('p', 300)].filter((w) => /wins/.test(w))).toEqual([])
  })
})
