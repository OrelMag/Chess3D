import { describe, expect, it } from 'vitest'
import { Go } from '../src/go'
import { endgameKomi, endgameProblem, givenUp, GO_ENDGAMES, openPoints, Solver } from '../src/goendgames'
import { solution, standing, type Branch } from '../src/goproblems'

/** A board from its rows, the top one first: X black, O white. */
const lay = (...rows: string[]) => {
  const n = rows.length
  const b = new Uint8Array(n * n)
  rows.forEach((r, i) => [...r.replace(/ /g, '')].forEach((c, x) => (b[(n - 1 - i) * n + x] = c === 'X' ? 1 : c === 'O' ? 2 : 0)))
  return b
}

describe('reading a finished border out', () => {
  // the border runs down the middle and only its lowest point is open
  const dame = lay('.X.O.', '.XXO.', '.XXO.', '.XXO.', '.X.O.')
  it('finds what is open', () => {
    expect(openPoints(dame, 5)).toEqual([2, 22])
  })
  it('counts the last neutral points by turns', () => {
    const s = new Solver(dame)
    // two points left, one for each, whoever begins
    expect(s.value(dame, 1)).toBe(s.count(dame))
    expect(s.value(dame, 1)).toBe(s.value(dame, 2))
    const one = dame.slice()
    one[22] = 1
    expect(s.value(one, 1)).toBe(s.count(one) + 1)
    expect(s.value(one, 2)).toBe(s.count(one) - 1)
  })
  it('agrees with playing every move out, without a memory or any cutting', () => {
    const n = 5
    const libs = (b: Uint8Array, p: number) => {
      const chain = [p]
      const free = new Set<number>()
      for (let i = 0; i < chain.length; i++)
        for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const [xx, yy] = [(chain[i] % n) + x, Math.floor(chain[i] / n) + y]
          if (xx < 0 || yy < 0 || xx >= n || yy >= n) continue
          const q = yy * n + xx
          if (!b[q]) free.add(q)
          else if (b[q] === b[p] && !chain.includes(q)) chain.push(q)
        }
      return free.size
    }
    const way: string[] = []
    const plain = (s: Solver, b: Uint8Array, side: 1 | 2, passed: boolean): number => {
      way.push(String(b))
      const all = [passed ? s.count(b) : plain(s, b, (3 - side) as 1 | 2, true)]
      for (const p of s.worth(b)) {
        const next = s.after(b, p, side)
        const took = !!next && next.some((v, q) => !v && b[q])
        if (next && (took || libs(next, p) > 1) && !way.includes(String(next))) all.push(plain(s, next, (3 - side) as 1 | 2, false))
      }
      way.pop()
      return side === 1 ? Math.max(...all) : Math.min(...all)
    }
    for (const board of [lay('.X.O.', 'XXXOO', '.XXO.', 'XX.OO', '.X.O.'), lay('.X.O.', '.XXO.', 'XX.OO', '.X.O.', '.XXO.'), lay('.X..O', '.XXOO', '.XXO.', '.XOO.', '.X..O')])
      for (const side of [1, 2] as const) expect(new Solver(board).value(board, side)).toBe(plain(new Solver(board), board, side, false))
  })
  it('knows a ko, and that a plain border holds together', () => {
    const ko = lay('.XO.O', 'X.XOO', '.XOO.', 'XX.OO', 'XX.O.')
    expect(new Solver(ko).ko(ko, 16, 2)).toBe(true)
    expect(Solver.holds(dame, dame, 1, 2)).toBe(true)
  })
})

describe('the endgames to practise', () => {
  const begin = (e: (typeof GO_ENDGAMES)[number]) => new Go({ size: 9, scoring: 'area', komi: endgameKomi(e), setup: { b: e.b, w: e.w } })
  it('are there, each under its own number and none twice', () => {
    expect(GO_ENDGAMES.length).toBeGreaterThan(15)
    expect(GO_ENDGAMES.map((e) => e.id)).toEqual(GO_ENDGAMES.map((_, i) => String(i + 1)))
    expect(new Set(GO_ENDGAMES.map((e) => [...e.b, '/', ...e.w].join())).size).toBe(GO_ENDGAMES.length)
  })
  it.each(GO_ENDGAMES.map((e) => [e.id, e] as const))('%s: any right play wins by half a point, as the rules count it', (_, e) => {
    const p = endgameProblem(e)
    let ends = 0
    // both sides' right moves, two ways at every turn and never more than a few hundred ends
    const walk = (g: Go, k: readonly Branch[]) => {
      for (const b of k.slice(0, 2)) {
        if (ends > 60) return
        expect(g.play(b.m), `${b.m} after ${g.moves.join(' ')}`).toBe(true)
        if (b.ok) {
          ends++
          const s = g.score()
          expect(s.b.total - s.w.total, g.moves.join(' ')).toBe(0.5)
        } else walk(g, b.k ?? [])
        g.undo()
      }
    }
    walk(begin(e), p.k)
    expect(ends).toBeGreaterThan(0)
    expect(standing(p, solution(p)).stage).toBe('solved')
  })
  it('prices a wrong move', () => {
    const e = GO_ENDGAMES[0]
    const g = begin(e)
    const right = endgameProblem(e).k.map((b) => b.m)
    const before = g.board
    const wrong = [...before.keys()].find((q) => g.legal(q) && !right.includes(g.name(q)))!
    g.play(wrong)
    expect(givenUp(e, before, g.board)).toBeGreaterThan(0)
  })
})
