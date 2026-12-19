import { readFileSync } from 'node:fs'
import { Chess, DEFAULT_POSITION, type Color, type Square } from 'chess.js'
import { describe, expect, it } from 'vitest'

/**
 * The diagrams of the guide to chess (public/chess.html) say things: the bishop goes to these squares, Qxf7 mates,
 * the fork wins a rook. Each one's data-check is played out here by chess.js, so the page cannot teach a wrong move.
 */
const page = readFileSync(new URL('../public/chess.html', import.meta.url), 'utf8')
const attr = (tag: string, name: string) => new RegExp(`data-${name}="([^"]*)"`).exec(tag)?.[1] ?? ''
const diagrams = [...page.matchAll(/<figure class="board"([^>]*)>\s*<pre>([\s\S]*?)<\/pre>[\s\S]*?<figcaption>([\s\S]*?)<\/figcaption>/g)].map((m) => ({
  rows: m[2]
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => l.split(/\s+/)),
  turn: (attr(m[1], 'turn') || 'w') as Color,
  moves: attr(m[1], 'moves').split(/\s+/).filter(Boolean),
  marks: attr(m[1], 'marks').split(/\s+/).filter(Boolean),
  arrows: attr(m[1], 'arrows').split(/\s+/).filter(Boolean),
  check: attr(m[1], 'check'),
  caption: m[3].replace(/<[^>]+>/g, ''),
}))

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const material = (c: Chess, side: Color) => c.board().flat().reduce((n, p) => n + (p ? (p.color === side ? 1 : -1) * VALUE[p.type] : 0), 0)

describe("the chess guide's diagrams", () => {
  it('finds the diagrams', () => expect(diagrams.length).toBeGreaterThan(15))
  for (const d of diagrams)
    it(d.caption, () => {
      expect(d.rows.length).toBe(8)
      const dots: string[] = []
      const ranks = d.rows.map((row, j) => {
        expect(row.length).toBe(8)
        let out = ''
        let empty = 0
        row.forEach((t, f) => {
          expect(/^[KQRBNPkqrbnp.*]$/.test(t), `the square ${t} means something`).toBe(true)
          if (t === '*') dots.push('abcdefgh'[f] + (8 - j))
          if (t === '.' || t === '*') return void empty++
          out += (empty || '') + t
          empty = 0
        })
        return out + (empty || '')
      })
      const at = (sq: string) => d.rows[8 - Number(sq[1])]['abcdefgh'.indexOf(sq[0])]
      // castling is allowed wherever king and rook still stand at home
      const castle = (at('e1') === 'K' ? (at('h1') === 'R' ? 'K' : '') + (at('a1') === 'R' ? 'Q' : '') : '') + (at('e8') === 'k' ? (at('h8') === 'r' ? 'k' : '') + (at('a8') === 'r' ? 'q' : '') : '')
      const fen = `${ranks.join('/')} ${d.turn} ${castle || '-'} - 0 1`
      const c = new Chess(fen)
      const first = c.turn()
      const before = material(c, first)
      const checks = d.check.split(';').map((x) => x.trim().split(/\s+/)).filter((x) => x[0])
      for (const [what, ...args] of checks) {
        if (what === 'start') expect(fen.split(' ')[0]).toBe(DEFAULT_POSITION.split(' ')[0])
        if (what === 'moves') {
          const reach = new Set(args.flatMap((s) => c.moves({ square: s as Square, verbose: true }).map((m) => m.to)))
          expect([...reach].sort()).toEqual([...dots, ...d.marks].sort())
        }
        if (what === 'illegal') expect(() => new Chess(fen).move(args[0]), `${args[0]} is not allowed`).toThrow()
        if (what === 'legal') expect(new Chess(fen).move(args[0]).san).toBe(args[0])
      }
      for (const san of d.moves) {
        expect(c.move(san).san, `${san} is a legal move, written as chess.js writes it`).toBe(san)
        expect(d.caption, `the caption names ${san}`).toContain(san)
      }
      for (const a of d.arrows) expect(/^[a-h][1-8]-[a-h][1-8]$/.test(a), `the arrow ${a}`).toBe(true)
      for (const [what, n] of checks) {
        if (what === 'mate') expect(c.isCheckmate()).toBe(true)
        if (what === 'stalemate') expect(c.isStalemate()).toBe(true)
        if (what === 'check') expect(c.inCheck() && !c.isCheckmate()).toBe(true)
        if (what === 'gain') {
          expect(material(c, first) - before, `the first side wins ${n}`).toBe(Number(n))
          // and keeps it: the man that took last cannot be taken back
          const last = c.history({ verbose: true }).at(-1)!.to
          expect(c.moves({ verbose: true }).filter((m) => m.to === last).map((m) => m.san), 'nothing takes back').toEqual([])
        }
        if (what === 'castled') expect([c.get('g1')?.type, c.get('f1')?.type]).toEqual(['k', 'r'])
        if (what === 'ep') expect([c.history({ verbose: true }).at(-1)?.flags, c.get('d5')]).toEqual(['e', undefined])
      }
    })
})
