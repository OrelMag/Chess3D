import { describe, expect, it } from 'vitest'
import { Go, type GoSize } from '../src/go'
import { FORMATIONS, nameGoMove, nameGoOpening, SEQUENCES, turned } from '../src/gonames'

/**
 * The name of the last of these moves, which must be the same whichever way round the board lies and whichever side
 * plays them. A stone set down by neither side's turn is written `b:D4` or `w:D4`, and stands from the start.
 */
function name(size: GoSize, line: string): string | null {
  const words = line.split(/\s+/)
  const setup = { b: [] as string[], w: [] as string[] }
  const moves: string[] = []
  for (const w of words) /^[bw]:/.test(w) ? setup[w[0] as 'b' | 'w'].push(w.slice(2)) : moves.push(w)
  const plain = new Go({ size, scoring: 'area', komi: 7.5 })
  const seen = new Set<string | null>()
  for (let way = 0; way < 8; way++)
    for (const swapped of [false, true]) {
      const turn = (m: string) => (m === 'pass' ? m : plain.name(plain.point(...turned(...plain.xy(plain.parse(m)!), size, way))))
      const [b, w] = swapped ? [setup.w, setup.b] : [setup.b, setup.w]
      const g = new Go({ size, scoring: 'area', komi: 7.5, setup: { b: b.map(turn), w: w.map(turn) }, ...(swapped ? { first: 'w' as const } : {}) })
      for (const m of moves) expect(g.play(turn(m)), `${m} in ${line}`).toBe(true)
      seen.add(nameGoMove(g, g.moves.length - 1)?.name ?? null)
    }
  expect([...seen], line).toHaveLength(1)
  return [...seen][0]
}

describe('names of go moves', () => {
  const cases: [what: string, size: GoSize, line: string, want: string | null][] = [
    ['a pass', 9, 'pass', 'Pass'],
    ['the centre', 19, 'K10', 'Centre point'],
    ['corner points', 19, 'Q16', 'Star point'],
    ['corner points', 19, 'R16', '3-4 point'],
    ['corner points', 19, 'R17', '3-3 point'],
    ['corner points', 19, 'R15', '3-5 point'],
    ['corner points', 13, 'K10', 'Star point'],
    ['an approach', 19, 'Q16 O17', 'Small knight’s approach'],
    ['a high approach', 19, 'R16 P16', 'One-space approach'],
    ['an enclosure', 19, 'R16 D4 P17', 'Small knight’s enclosure'],
    ['an invasion', 19, 'Q16 R17', '3-3 invasion'],
    ['a side star', 19, 'Q10', 'Side star point'],
    ['taking', 9, 'b:D5 b:E4 b:F5 w:E5 E6', 'Takes a stone'],
    ['taking two', 9, 'b:D5 b:D6 b:E4 b:F5 b:F6 w:E5 w:E6 E7', 'Takes two stones'],
    ['a ko', 9, 'b:D5 b:C4 b:D3 w:E5 w:F4 w:E3 E4 D4', 'Takes the ko'],
    ['a snapback', 9, 'b:B2 b:C3 b:D3 b:E2 b:E1 w:B1 w:C2 w:D2 C1 D1 C1', 'Snapback'],
    ['a cut', 9, 'b:E5 w:D5 w:E4 w:C5 w:E3 D4', 'Cut'],
    ['a hane', 9, 'b:E5 w:E6 w:F7 D6', 'Hane'],
    ['a stretch', 9, 'b:E5 w:E6 w:D6 F5', 'Stretch'],
    ['a descent', 19, 'b:K3 w:L3 w:L4 K2', 'Descent'],
    ['an attachment', 19, 'w:K4 K5', 'Attachment'],
    ['an empty triangle', 9, 'b:E5 b:E6 D5', 'Empty triangle'],
    ['a bamboo joint', 9, 'b:D4 b:E4 b:D6 E6', 'Bamboo joint'],
    ['a tiger’s mouth', 9, 'b:D5 b:E6 F5', 'Tiger’s mouth'],
    ['a diagonal move', 19, 'b:K10 L11', 'Diagonal move'],
    ['a jump', 19, 'b:K4 K6', 'One-space jump'],
    ['a knight’s move', 19, 'b:K10 L12', 'Small knight’s move'],
    ['a large knight’s move', 19, 'b:K10 L13', 'Large knight’s move'],
    ['a slide', 19, 'b:K3 M2', 'Slide'],
    ['an extension', 19, 'b:K3 N3', 'Two-space extension'],
    ['a shoulder hit', 19, 'w:K3 L4', 'Shoulder hit'],
    ['a cap', 19, 'w:K4 K6', 'Cap'],
    ['nothing known', 19, 'b:K10 C8', null],
  ]
  for (const [what, size, line, want] of cases)
    it(`${what}: ${want}`, () => expect(name(size, line)).toBe(want))

  it('tells atari, double atari and a ladder apart', () => {
    // the white pair runs to the edge and is safe there: friends stand in the way
    expect(name(9, 'b:D5 b:F5 w:E5 w:D3 w:F3 w:E2 E6')).toBe('Atari')
    // two single stones, each left with one liberty by the same black stone
    expect(name(9, 'b:C5 b:D6 b:E3 b:F4 w:D5 w:E4 E5')).toBe('Double atari')
    // from E4 the two white stones are chased across the board; from D5 they get away
    expect(name(19, 'b:B4 b:C3 b:D3 b:C5 w:C4 w:D4 E4')).toBe('Ladder')
    expect(name(19, 'b:B4 b:C3 b:D3 b:C5 w:C4 w:D4 D5')).toBe('Atari')
    // a friend in the way breaks it
    expect(name(19, 'b:B4 b:C3 b:D3 b:C5 w:C4 w:D4 w:Q16 w:P16 w:Q15 E4')).toBe('Atari')
  })

  it('runs out of atari, or into a ladder', () => {
    expect(name(19, 'w:D5 w:C4 w:D3 b:D4 w:Q10 E4')).toBe('Extends out of atari')
    expect(name(19, 'b:B4 b:C3 b:D3 b:C5 w:C4 A19 D4')).toBe('Runs in a ladder')
  })

  it('names every move or none, without failing, over whole games of random moves', () => {
    let seed = 5
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (const size of [9, 13, 19] as GoSize[]) {
      const g = new Go({ size, scoring: 'territory', komi: 6.5 })
      for (let t = 0; t < 400; t++) g.play(Math.floor(rnd() * size * size))
      for (let i = 0; i < g.moves.length; i++) expect(nameGoMove(g, i)?.name ?? 'none').toBeTruthy()
    }
  })
})

describe('go openings', () => {
  const play = (moves: string[]) => {
    const g = new Go({ size: 19, scoring: 'area', komi: 7.5 })
    for (const m of moves) expect(g.play(m), m).toBe(true)
    return g
  }
  it('knows the Chinese openings and sanrensei by their moves', () => {
    expect(nameGoOpening(play(['Q16', 'D4', 'Q3', 'D16', 'R9']))).toBe('Low Chinese opening')
    expect(nameGoOpening(play(['Q16', 'D4', 'Q3', 'D16', 'Q9']))).toBe('High Chinese opening')
    expect(nameGoOpening(play(['Q16', 'D3', 'Q4', 'D17']))).toBe('Nirensei')
    expect(nameGoOpening(play(['Q16', 'D3', 'Q4', 'D17', 'Q10']))).toBe('Sanrensei')
    expect(nameGoOpening(play(['Q16', 'D3', 'R4']))).toBeNull()
  })
  it('finds each corner sequence in every corner, with moves elsewhere in between', () => {
    const g = new Go({ size: 19, scoring: 'area', komi: 7.5 })
    for (const s of SEQUENCES)
      for (let way = 0; way < 8; way++) {
        const at = (x: number, y: number) => g.name(g.point(...turned(x - 1, y - 1, 19, way)))
        const line = s.moves.map(([x, y]) => at(x, y))
        expect(nameGoOpening(play(line)), `${s.name} ${way}`).toBe(s.name)
        expect(nameGoOpening(play(line.slice(0, -1)))).toBeNull()
        // both sides play once in the opposite corner first
        expect(nameGoOpening(play([at(17, 16), at(16, 13), ...line])), `${s.name} ${way}, later`).toBe(s.name)
      }
    expect(FORMATIONS.length).toBe(4)
  })
})
