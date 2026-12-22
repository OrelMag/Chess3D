import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { BOOKS, CHESS_COURSE, chessStage, GO_BOOKS, GO_COURSE, goFollow, goStage, goWanted } from '../src/course'
import { endingOf } from '../src/game'
import { Go } from '../src/go'

describe('lessons at chess', () => {
  it.each(Object.values(BOOKS).flatMap((b) => b.steps()).map((s) => [s.title, s] as const))('%s: can be done, and not by any move', (_, s) => {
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
        // the answer is a legal one, and the only thing that can go wrong here is a slip of the pen
        made.push(c.move({ from: turn.reply!.slice(0, 2), to: turn.reply!.slice(2, 4) }))
        expect(chessStage(s, made)).toBe('yours')
      }
    }
  })
  it('points at squares of the board, and mates where it says so', () => {
    for (const { steps } of Object.values(BOOKS))
      for (const s of steps()) {
        for (const { arrows = [], squares = [] } of [s.show ?? {}, s.after ?? {}]) {
          for (const a of arrows) expect(a, s.title).toMatch(/^[a-h][1-8]-[a-h][1-8]$/)
          for (const q of squares) expect(q, s.title).toMatch(/^[a-h][1-8]$/)
          expect(arrows.length, s.title).toBeLessThanOrEqual(4)
        }
        const c = new Chess(s.fen)
        s.turns.forEach((t) => {
          c.move(c.moves({ verbose: true }).find(t.ok)!)
          if (t.reply) c.move({ from: t.reply.slice(0, 2), to: t.reply.slice(2, 4) })
        })
        expect(c.isCheckmate(), s.title).toBe(/^(Checkmate|Mate)\b/.test(s.done))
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
describe('lessons on tactics and shape at go', () => {
  const steps = [...GO_BOOKS.gotactics.steps(), ...GO_BOOKS.gostrategy.steps()]
  const played = (title: string) => play(steps.find((s) => s.title === title)!)
  /** goes through a lesson by the moves shown in it; what each of them took */
  function play(s: (typeof steps)[number]) {
    const g = new Go({ size: s.size ?? 9, scoring: 'area', komi: 7, setup: { b: s.b, w: s.w }, first: 'b' })
    const took: number[] = []
    const koAt: number[] = []
    for (let i = 0; goStage(s, g.moves) !== 'done'; i++) {
      expect(goStage(s, g.moves), s.title).toBe('yours')
      const m = goWanted(s, g.moves.length)!.find((p) => g.legal(g.parse(p)!))
      expect(m, `${s.title}, move ${i + 1}`).toBeTruthy()
      g.play(m!)
      took.push(g.captured.length)
      const reply = s.then?.[i]?.reply
      if (reply) {
        expect(goStage(s, g.moves), s.title).toBe('reply')
        expect(g.play(reply), `${s.title}: ${reply}`).toBe(true)
        if (g.koPoint >= 0) koAt.push(i)
      }
    }
    return { g, took, koAt }
  }
  it.each(steps.map((s) => [s.title, s] as const))('%s: can be done to the end, on a sound board', (_, s) => {
    expect(new Set([...s.b, ...s.w]).size).toBe(s.b.length + s.w.length)
    const g = new Go({ size: s.size ?? 9, scoring: 'area', komi: 7, setup: { b: s.b, w: s.w }, first: 'b' })
    // no stone stands without a liberty, and what is outlined or asked for is on the board
    for (const p of [...s.b, ...s.w]) expect(g.chainAt(g.board, g.parse(p)!).liberties, p).toBeGreaterThan(0)
    for (const p of [...(s.show ?? []), ...(s.ok ?? []), ...(s.then ?? []).flatMap((t) => [t.reply, ...t.ok])]) expect(g.parse(p), p).not.toBeNull()
    play(s)
  })
  it('takes what the lessons say', () => {
    expect(played('The ladder').took.at(-1)).toBe(8)
    expect(played('The net').took.at(-1)).toBe(3)
    expect(played('The snapback').took).toEqual([0, 3])
    expect(played('A race').took.at(-1)).toBe(3)
    expect(played('Double atari').took.at(-1)).toBe(1)
    const breaker = played('The ladder breaker').g
    expect(breaker.chainAt(breaker.board, breaker.parse('B5')!).liberties).toBe(3)
    expect(played('A threat for the ko')).toMatchObject({ took: [1, 0, 0, 1], koAt: [1] })
  })
  it('goes on by the rules after the lesson, and takes what it says', () => {
    const took: Record<string, number> = { 'From which side?': 3, 'Life without eyes': 4, 'Mend your cut': 1 }
    const going = steps.filter((s) => s.follow)
    expect(going.length).toBeGreaterThan(7)
    for (const s of going) {
      const { g } = play(s)
      expect(goFollow(s, g.moves), s.title).toBe(s.follow)
      for (const m of s.follow!.moves) expect(g.play(m), `${s.title}: ${m}`).toBe(true)
      expect(g.captured.length, s.title).toBe(took[s.title] ?? 0)
    }
    // another way of doing it is not followed by moves that may not fit
    expect(goFollow(steps.find((s) => s.title === 'Mend your cut')!, ['E4'])).toBeNull()
  })
  it('knows the seki it speaks of: whoever plays inside is taken', () => {
    const s = steps.find((s) => s.title === 'Life without eyes')!
    const g = new Go({ size: 9, scoring: 'area', komi: 7, setup: { b: s.b, w: s.w }, first: 'b' })
    g.play('C2')
    g.play('C1')
    expect(g.captured.length).toBe(5)
    expect(goStage(s, ['C2'])).toBe('wrong')
  })
})
