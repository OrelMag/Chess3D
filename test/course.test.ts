import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { CHESS_COURSE, chessStage, GO_COURSE, goStage } from '../src/course'
import { endingOf } from '../src/game'
import { Go } from '../src/go'

describe('first lessons at chess', () => {
  it.each(CHESS_COURSE.map((s) => [s.title, s] as const))('%s: can be done, and not by any move', (_, s) => {
    const c = new Chess(s.fen)
    const made = []
    for (const [i, turn] of s.turns.entries()) {
      const all = c.moves({ verbose: true })
      const right = all.filter(turn.ok)
      expect(right.length).toBeGreaterThan(0)
      expect(right.length).toBeLessThan(all.length)
      // nobody is told that a checkmate was the wrong move
      expect(all.filter((m) => m.san.endsWith('#') && !turn.ok(m))).toEqual([])
      made.push(c.move(right[0]))
      const last = i === s.turns.length - 1
      expect(chessStage(s, made)).toBe(last ? 'done' : 'reply')
      // the position ends the game only where it is checkmate
      const end = endingOf(c)
      if (end) expect(end.reason).toBe('checkmate')
      if (!last) {
        made.push(c.move({ from: turn.reply!.slice(0, 2), to: turn.reply!.slice(2, 4) }))
        expect(chessStage(s, made)).toBe('yours')
      }
    }
  })
  it('knows the stalemate it warns of', () => {
    const s = CHESS_COURSE.find((s) => s.title.startsWith('Stalemate'))!
    const c = new Chess(s.fen)
    const m = c.move('Qc7')
    expect(c.isStalemate()).toBe(true)
    expect(chessStage(s, [m])).toBe('wrong')
  })
})
describe('first lessons at go', () => {
  const taken: Record<string, number> = { 'Taking a stone': 1, 'Stones that are connected': 2, 'At the edge': 1, 'Where one may not play': 2, Ko: 1 }
  it.each(GO_COURSE.map((s) => [s.title, s] as const))('%s: can be done, and does what it says', (_, s) => {
    const g = new Go({ size: 9, scoring: 'area', komi: 7, setup: { b: s.b, w: s.w }, first: 'b' })
    expect(goStage(s, [])).toBe('yours')
    expect(g.play(s.ok?.[0] ?? 'E5')).toBeTruthy()
    expect(goStage(s, g.moves)).toBe('done')
    expect(g.taken.b).toBe(taken[s.title] ?? 0)
    if (s.title === 'Ko') expect(g.why(g.parse('D5')!)).toBe('ko')
    if (s.title === 'The end of the game') {
      g.play('pass')
      g.play('pass')
      expect(g.score()).toMatchObject({ b: { territory: 36 }, w: { territory: 27 } })
    }
  })
  it('refuses another move', () => expect(goStage(GO_COURSE[1], ['A1'])).toBe('wrong'))
})
