import { describe, expect, it } from 'vitest'
import { CAPTURE_LEVELS, captureMove, CROSSCUT, type CaptureLevel } from '../src/capturego'
import { Go, type GoSettings } from '../src/go'
import { goFacts, openRegions, stillOpen } from '../src/gorules'
import { readGroup } from '../src/goread'
import { coachLast } from '../src/goreview'
import type { Reading } from '../src/engine/kata'

const board = (b: string[], w: string[], more: Partial<GoSettings> = {}) => new Go({ size: 9, scoring: 'area', komi: 7.5, setup: { b, w }, first: 'b', ...more })
/** numbers that look drawn at random but are the same every time */
const dice = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646

describe('capture go', () => {
  it('ends with the first capture, and goes on when that is taken back', () => {
    const g = board(['D5', 'F5', 'E6'], ['E5'], { capture: 1, komi: 0 })
    expect(g.play('pass')).toBe(false)
    g.play('E4')
    expect(g.result).toEqual({ winner: 'b', reason: 'capture' })
    expect(Go.restore(g.save()).result).toEqual(g.result)
    expect(g.sgf()).toContain('RE[B+]')
    expect(g.play('A1')).toBe(false)
    g.undo()
    expect([g.result, g.moves.length, g.at(g.parse('E5')!), g.taken.b]).toEqual([null, 0, 'w', 0])
    expect(g.play('A1')).toBe(true)
  })
  it('needs five where five are asked for', () => {
    const g = board(['D5', 'F5', 'E6'], ['E5'], { capture: 5, komi: 0 })
    g.play('E4')
    expect([g.result, g.taken.b]).toEqual([null, 1])
  })
  it('takes what wins, and saves a stone in atari', () => {
    for (const level of Object.keys(CAPTURE_LEVELS) as CaptureLevel[]) {
      const g = board(['D5', 'F5', 'E6'], ['E5'], { capture: 1, komi: 0 })
      expect(g.name(captureMove(g, level, dice(7)))).toBe('E4')
    }
    const g = board(['E5'], ['D5', 'F5', 'E6'], { capture: 1, komi: 0 })
    expect(g.name(captureMove(g, 'steady', dice(7)))).toBe('E4')
  })
  it('plays whole games by the rules, and the sharp one beats the gentle one', () => {
    let sharp = 0
    for (let i = 0; i < 6; i++) {
      const g = board(CROSSCUT.b, CROSSCUT.w, { capture: 1, komi: 0 })
      const strong = i % 2 ? 'b' : 'w'
      const random = dice(11 + i)
      while (!g.result) expect(g.play(captureMove(g, g.turn === strong ? 'sharp' : 'gentle', random))).toBe(true)
      if (g.result.winner === strong) sharp++
    }
    expect(sharp).toBeGreaterThanOrEqual(5)
    // a third of a second here, and many times that on the publishing server
  }, 40_000)
})

describe('reading a group', () => {
  const ladder = [['B6', 'A5', 'A4'], ['B5']] as const
  it('counts liberties', () => {
    const g = board(['E5', 'E6'], [])
    const r = readGroup(g, g.parse('E5')!)!
    expect(r.liberties.map((p) => g.name(p)).sort()).toEqual(['D5', 'D6', 'E4', 'E7', 'F5', 'F6'])
    expect(r.text).toBe('Black’s 2 stones have 6 liberties.')
    expect(readGroup(g, g.parse('A1')!)).toBeNull()
  })
  it('writes a ladder out to the capture', () => {
    const g = board([...ladder[0]], [...ladder[1]])
    const r = readGroup(g, g.parse('B5')!)!
    expect(r.text).toMatch(/Black can catch it in a ladder from C5/)
    expect(r.first).toBe('b')
    for (const p of r.line) expect(g.play(p)).toBe(true)
    expect(g.taken.b).toBeGreaterThanOrEqual(6)
  })
  it('sees the ladder breaker, and where it gets out', () => {
    const g = board([...ladder[0]], [...ladder[1], 'E2'])
    const r = readGroup(g, g.parse('B5')!)!
    expect(r.text).toMatch(/A ladder does not work/)
    for (const p of r.line) expect(g.play(p)).toBe(true)
    expect(g.chainAt(g.board, g.parse('B5')!).liberties).toBeGreaterThanOrEqual(3)
  })
  it('speaks of atari by whose turn it is, and keeps ladders back where asked', () => {
    const taken = board(['D5', 'F5', 'E6'], ['E5'])
    expect(readGroup(taken, taken.parse('E5')!)!.text).toMatch(/atari\. Black can take it now/)
    const mine = board(['E5'], ['D5', 'F5', 'E6'])
    expect(readGroup(mine, mine.parse('E5')!)!.text).toMatch(/still get out, by E4/)
    const g = board([...ladder[0]], [...ladder[1]])
    expect(readGroup(g, g.parse('B5')!, false)).toMatchObject({ line: [], text: 'The white stone at B5 has 2 liberties.' })
  })
  it('does not call a ladder broken when it only stopped reading', () => {
    const g = new Go({ size: 19, scoring: 'area', komi: 7.5, setup: { b: ['B18', 'A17', 'A16'], w: ['B17'] }, first: 'b' })
    expect(readGroup(g, g.parse('B17')!)!.text).toMatch(/can catch it in a ladder|too long to read/)
  })
})

describe('what the rules say at go', () => {
  const titles = (g: Go) => goFacts(g).map((f) => f.title)
  it('names atari, ko and points without liberties', () => {
    const g = board(['C5', 'D6', 'D4'], ['D5', 'E6', 'E4', 'F5'])
    expect(goFacts(g)[0]).toMatchObject({ title: 'Atari', text: expect.stringMatching(/White has stones.*D5\. Black can take them now/) })
    g.play('E5')
    expect(goFacts(g).find((f) => f.title === 'Ko')!.text).toMatch(/White may not play at D5/)
    const eye = board(['H9'], ['A2', 'B1', 'B2'])
    expect(goFacts(eye).find((f) => f.title === 'No liberties')!.text).toMatch(/Black may not play at A1/)
  })
  it('tells open borders from closed ones', () => {
    const rows = [1, 2, 3, 4, 5, 6, 7, 8, 9]
    const b = rows.map((y) => `E${y}`)
    const w = rows.map((y) => `F${y}`)
    const closed = board(b, w)
    closed.play('A1')
    expect(stillOpen(closed)).toBeNull()
    expect(goFacts(closed).find((f) => f.title === 'Borders')!.text).toMatch(/All closed.*Black has 45 and White 43\.5/)
    const gap = board(b, w.filter((p) => p !== 'F1').map((p) => p.replace('F', 'G')).concat('F9'))
    expect(openRegions(gap).length).toBe(1)
    expect(stillOpen(gap)).toBeTruthy()
    expect(stillOpen(board(['D4'], ['F6']))).toMatch(/early to end/)
    expect(titles(board([], []))).toEqual(['This game'])
  })
})

it('the coach says what went wrong without the answer', async () => {
  const look = (win: number, lead: number, move: number, own: number): Reading => ({ win, lead, moves: [{ move, p: 0.9 }], ownership: new Float32Array(81).fill(own) }) as unknown as Reading
  const g = board(['E5'], ['D5', 'F5', 'E6'])
  // before the move, after it, and after the better one
  const looks = [look(0.6, 2, g.parse('E4')!, 0), look(0.9, 12, 0, 0), look(0.4, -2, 0, 0)]
  const { m, said } = await coachLast(g.settings, ['A1'], async () => looks.shift()!)
  expect(m).toMatchObject({ label: 'blunder', better: 'E4' })
  expect(said).toMatch(/cost about 14 points.*Black's 1 stone at E5 is in atari/)
  expect(said).not.toContain('E4')
})
