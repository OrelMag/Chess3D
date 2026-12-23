import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { castlingTrouble, factsOf, inDanger, whyNot, whyNotTyped, whyStuck } from '../src/rules'

const at = (fen: string) => new Chess(fen)
const start = () => new Chess()

describe('why a move is not allowed', () => {
  it.each([
    [undefined, 'e2', 'e4', null],
    [undefined, 'e7', 'e5', /White’s move/],
    [undefined, 'a1', 'a4', /white pawn on a2 is in the way/],
    [undefined, 'a1', 'a2', /Your own pawn stands on a2/],
    [undefined, 'b1', 'b3', /does not move like that.*letter L/],
    [undefined, 'e2', 'e5', /does not move like that/],
    [undefined, 'e2', 'd3', /only when it takes/],
    [undefined, 'c1', 'e3', /pawn on d2 is in the way/],
    [undefined, 'e1', 'g1', /cannot castle that way: the white bishop on f1 is in the way/],
    ['4k3/8/8/8/4p3/4P3/8/4K3 w - - 0 1', 'e3', 'e4', /cannot take straight ahead/],
    ['4k3/8/8/8/8/4P3/8/4K3 w - - 0 1', 'e3', 'e5', /only from where it began/],
    ['4k3/8/8/8/4P3/8/8/4K3 w - - 0 1', 'e4', 'e3', /only go forward/],
    ['4r1k1/8/8/8/8/8/4N3/4K3 w - - 0 1', 'e2', 'c3', /in check from the black rook on e8.*knight is pinned/],
    ['4r1k1/8/8/8/8/8/8/N3K3 w - - 0 1', 'a1', 'b3', /king is in check from the black rook on e8/],
    ['3r2k1/8/8/8/8/8/8/4K3 w - - 0 1', 'e1', 'd1', /may not go to d1: the black rook on d8 attacks it/],
    // the king steps back along the line of the check: he is still on it
    ['4r1k1/8/8/8/8/8/4K3/8 w - - 0 1', 'e2', 'e1', /black rook on e8 attacks it/],
  ])('%s %s-%s', (fen, from, to, said) => {
    const why = whyNot(fen ? at(fen) : start(), from, to)
    if (said === null) expect(why).toBeNull()
    else expect(why).toMatch(said)
  })
  it('has something to say about every refused move of a man whose turn it is', () => {
    for (const fen of [start().fen(), 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3']) {
      const c = at(fen)
      const legal = new Set(c.moves({ verbose: true }).map((m) => m.from + m.to))
      for (const p of c.board().flat().filter((p) => p?.color === c.turn()))
        for (let i = 0; i < 64; i++) {
          const to = `${'abcdefgh'[i % 8]}${Math.floor(i / 8) + 1}`
          if (to === p!.square) continue
          expect(whyNot(c, p!.square, to) === null, `${fen} ${p!.square}${to}`).toBe(legal.has(p!.square + to))
        }
    }
  })
})
describe('a man without a move, and typed moves', () => {
  it('says what holds a man', () => {
    expect(whyStuck(start(), 'a1')).toMatch(/blocked on every side/)
    expect(whyStuck(start(), 'e1')).toMatch(/nowhere to go/)
    expect(whyStuck(start(), 'b1')).toBeNull()
    expect(whyStuck(start(), 'e7')).toBeNull()
    expect(whyStuck(start(), 'e4')).toBeNull()
    expect(whyStuck(at('4r1k1/8/8/8/8/8/4N3/4K3 w - - 0 1'), 'e2')).toMatch(/pinned/)
  })
  it.each([
    ['Nb3', /No knight of yours can go to b3/],
    ['Nd2', /Your own pawn stands on d2/],
    ['e2e5', /does not move like that/],
    ['Ra3', /pawn on a2 is in the way/],
    ['O-O', /bishop on f1 is in the way/],
    ['exd3', /only when it takes/],
    ['hello', null],
  ])('%s', (text, said) => {
    const why = whyNotTyped(start(), text)
    if (said) expect(why).toMatch(said)
    else expect(why).toBeNull()
  })
})
describe('what the rules say of the position', () => {
  const titles = (c: Chess) => factsOf(c, c.history({ verbose: true })).map((f) => f.title)
  it('explains why one cannot castle', () => {
    const c = at('4k3/8/8/8/8/5r2/8/R3K2R w KQ - 0 1')
    expect(castlingTrouble(c, 'w', false)).toMatch(/cross f1, which is attacked/)
    expect(castlingTrouble(c, 'w', true)).toBeNull()
    expect(castlingTrouble(at('4k3/8/8/8/8/8/8/R3K2R w Q - 0 1'), 'w', false)).toMatch(/moved before/)
    expect(castlingTrouble(at('4k3/8/8/8/8/8/4r3/R3K2R w KQ - 0 1'), 'w', false)).toMatch(/in check/)
  })
  it('names check, en passant, promotion, repetition and the fifty moves', () => {
    expect(factsOf(at('4r1k1/8/8/8/8/8/8/R3K3 w - - 0 1'), [])[0]).toMatchObject({ title: 'Check', text: expect.stringMatching(/rook on e8. White has to move the king\.$/) })
    expect(titles(at('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1'))).toContain('In passing')
    expect(titles(at('7k/P7/8/8/8/8/8/4K3 w - - 0 1'))).toContain('Promotion')
    expect(factsOf(at('4k3/8/8/8/8/8/8/R3K3 w - - 84 60'), []).find((f) => f.title === 'Fifty moves')!.text).toMatch(/^42 moves/)
    const c = start()
    for (const m of ['Nf3', 'Nf6', 'Ng1', 'Ng8']) c.move(m)
    expect(titles(c)).toContain('Repetition')
    expect(titles(start())).toEqual(['Castling'])
  })
  it('says how the game ended', () => {
    expect(titles(at('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'))).toEqual(['Stalemate'])
    expect(titles(at('7k/6Q1/6K1/8/8/8/8/8 b - - 0 1'))).toEqual(['Checkmate'])
  })
})

describe('a typed move that is allowed but not clear', () => {
  it.each([
    ['4k3/8/8/8/8/5N2/8/1N2K3 w - - 0 1', 'Nd2', 'More than one knight can go to d2: type Nfd2 or Nbd2.'],
    ['7k/4P3/8/8/8/8/8/4K3 w - - 0 1', 'e8', /^Say what the pawn becomes: .*e8=Q/],
    ['7k/4P3/8/8/8/8/7P/4K3 w - - 0 1', 'e7e8', /^Say what the pawn becomes: .*e8=N/],
    ['4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1', 'd5', 'Type that move as exd5.'],
  ])('%s %s', (fen, text, said) => expect(whyNotTyped(at(fen), text)).toMatch(said))
})

describe('men in danger', () => {
  it.each([
    ['nothing at the start', undefined, []],
    ['a loose man, whoever is to move', '4k3/8/8/3n4/8/8/8/3RK3 b - - 0 1', ['d5']],
    ['the same, for the side that takes', '4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1', ['d5']],
    ['not one that is defended against a dearer man', '4k3/8/4p3/3n4/8/8/8/3RK3 w - - 0 1', []],
    ['a dearer man attacked by a pawn, though defended', '4k3/8/4p3/3n4/4P3/8/8/4K3 w - - 0 1', ['d5']],
    ['one attacked twice and defended once', '4k3/8/4p3/3n4/8/8/3R4/3RK3 w - - 0 1', []],
    ['a pawn attacked twice by rooks and defended once by a rook', '3rk3/8/8/3p4/8/8/3R4/3RK3 w - - 0 1', ['d5']],
    ['not when the taker is pinned', '4r1k1/8/8/3p4/4N3/2N5/8/4K3 w - - 0 1', ['d5', 'e4']],
    ['nor to the king when it is defended', '4k3/4Q3/3B4/8/8/8/8/4K3 b - - 0 1', []],
  ] as [string, string | undefined, string[]][])('%s', (_, fen, men) => expect(inDanger(new Chess(fen)).sort()).toEqual(men))
  it('leaves the game as it was', () => {
    const c = new Chess('4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1')
    const before = c.fen()
    inDanger(c)
    expect(c.fen()).toBe(before)
  })
})
