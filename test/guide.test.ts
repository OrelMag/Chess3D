import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { Go, type GoSize, type Scoring, type Stone } from '../src/go'

/**
 * The diagrams of the guide to go (public/go.html) say things: this stone has two liberties, Black 15 takes eight.
 * A wrong diagram teaches the wrong thing, so each one's data-check is played out here by the rules themselves.
 */
const page = readFileSync(new URL('../public/go.html', import.meta.url), 'utf8')

interface Diagram {
  rows: string[][]
  edges: string
  first: Stone
  also: string
  check: string
  caption: string
}
const attr = (tag: string, name: string) => new RegExp(`data-${name}="([^"]*)"`).exec(tag)?.[1] ?? ''
const diagrams: Diagram[] = [...page.matchAll(/<figure class="go"([^>]*)>\s*<pre>([\s\S]*?)<\/pre>[\s\S]*?<figcaption>([\s\S]*?)<\/figcaption>/g)].map((m) => ({
  rows: m[2]
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => l.split(/\s+/)),
  edges: attr(m[1], 'edges'),
  first: (attr(m[1], 'first') || 'b') as Stone,
  also: attr(m[1], 'also'),
  check: attr(m[1], 'check'),
  caption: m[3].replace(/<[^>]+>/g, ''),
}))

/** The diagram on a board of its own size when it shows every edge, otherwise in the matching corner or side of a 19×19 board. */
function setUp(d: Diagram, scoring: Scoring) {
  const h = d.rows.length
  const w = d.rows[0].length
  const full = ['t', 'b', 'l', 'r'].every((e) => d.edges.includes(e))
  const size = (full ? w : 19) as GoSize
  const x0 = full || d.edges.includes('l') ? 0 : d.edges.includes('r') ? size - w : Math.floor((size - w) / 2)
  const yBottom = full || d.edges.includes('b') ? 0 : d.edges.includes('t') ? size - h : Math.floor((size - h) / 2)
  // the grid's top row is the far side of the board; the rows are numbered from Black's edge
  const at = (i: number, j: number) => ({ x: x0 + i, y: yBottom + (h - 1 - j) })
  const setup = { b: [] as string[], w: [] as string[] }
  const labels = new Map<string, { x: number; y: number }>()
  const moves = new Map<number, { x: number; y: number }>()
  const marked: Record<string, { x: number; y: number }[]> = { X: [], O: [], x: [], o: [] }
  const stars: { x: number; y: number }[] = []
  const probe = new Go({ size, scoring, komi: 0 })
  const name = (p: { x: number; y: number }) => probe.name(probe.point(p.x, p.y))
  d.rows.forEach((row, j) => {
    expect(row.length, `every row of a diagram is as long: ${d.caption}`).toBe(w)
    row.forEach((t, i) => {
      const p = at(i, j)
      if (t === 'X' || t === 'x') setup.b.push(name(p))
      if (t === 'O' || t === 'o') setup.w.push(name(p))
      if (t in marked) marked[t].push(p)
      if (t === '*') stars.push(p)
      if (/^[a-h]$/.test(t)) labels.set(t, p)
      if (/^\d+$/.test(t)) moves.set(Number(t), p)
      expect(/^([.+*XOxo]|[a-h]|\d+)$/.test(t), `the point ${t} means something`).toBe(true)
    })
  })
  const go = new Go({ size, scoring, komi: 0, setup, first: d.first })
  const order = new Map<number, string>()
  for (const [n, p] of moves) order.set(n, name(p))
  for (const pair of d.also.split(',').filter(Boolean)) {
    const [n, then] = pair.split('=')
    order.set(Number(n), then === 'pass' ? 'pass' : order.get(Number(then))!)
  }
  const numbers = [...order.keys()].sort((a, b) => a - b)
  expect(numbers, `the moves are numbered from 1 without gaps: ${d.caption}`).toEqual(numbers.map((_, i) => i + 1))
  return { go, order: numbers.map((n) => order.get(n)!), labels, marked, stars }
}

for (const scoring of ['area', 'territory'] as Scoring[])
  describe(`the guide's diagrams, ${scoring} counting`, () => {
    it('finds the diagrams', () => expect(diagrams.length).toBeGreaterThan(15))
    for (const d of diagrams)
      it(d.caption, () => {
        const { go, order, labels, marked, stars } = setUp(d, scoring)
        const point = (p: { x: number; y: number }) => go.point(p.x, p.y)
        // every diagram is a position that could happen: no chain on it without a liberty
        for (let p = 0; p < go.board.length; p++) if (go.board[p]) expect(go.chainAt(go.board, p).liberties, `the stone at ${go.name(p)} has a liberty`).toBeGreaterThan(0)
        // a chain named by a move number or by its first stone of a kind (X, O, x, o, or X2 for the second X)
        const chainOf = (ref: string) => {
          if (/^\d+$/.test(ref)) return go.parse(order[Number(ref) - 1])!
          const m = /^([XOxo])(\d*)$/.exec(ref)!
          return point(marked[m[1]][Number(m[2] || 1) - 1])
        }
        const checks = d.check.split(';').map((c) => c.trim().split(/\s+/)).filter((c) => c[0])
        // a stone's liberties, and those marked with *, are counted before the moves; a move's after them
        for (const [what, ref, n] of checks) {
          if (what === 'libs' && !/^\d+$/.test(ref)) expect(go.chainAt(go.board, chainOf(ref)).liberties, `${ref} has ${n} liberties`).toBe(Number(n))
          if (what === 'stars') {
            const p = chainOf(ref)
            const libs = new Set<number>()
            for (const s of go.chainAt(go.board, p).stones) for (const q of go.around(s)) if (!go.board[q]) libs.add(q)
            expect([...libs].sort((a, b) => a - b)).toEqual(stars.map(point).sort((a, b) => a - b))
          }
        }
        const tookAt: number[] = []
        order.forEach((m, i) => {
          expect(go.play(m), `move ${i + 1} at ${m} is legal`).toBe(true)
          tookAt.push(go.captured.length)
        })
        for (const [what, a, b, c] of checks) {
          if (what === 'took') expect(tookAt[Number(a) - 1], `move ${a} takes ${b}`).toBe(Number(b))
          if (what === 'libs' && /^\d+$/.test(a)) expect(go.chainAt(go.board, chainOf(a)).liberties, `${a} has ${b} liberties`).toBe(Number(b))
          if (what === 'gone') for (const p of marked[a]) expect(go.board[point(p)], `the marked stones are gone`).toBe(0)
          if (what === 'illegal') expect(go.why(point(labels.get(a)!))).toBe(b)
          if (what === 'legal') expect(go.why(point(labels.get(a)!))).toBeNull()
          if (what === 'ko') expect(go.why(go.captured[0])).toBe('ko')
          if (what === 'count' && a === scoring) {
            go.play('pass')
            go.play('pass')
            for (const p of [...marked.x, ...marked.o]) if (!go.dead.has(point(p))) go.toggleDead(point(p))
            const s = go.score()
            expect([s.b.total, s.w.total], `${a} counts ${b} to ${c}`).toEqual([Number(b), Number(c)])
          }
        }
      })
  })
