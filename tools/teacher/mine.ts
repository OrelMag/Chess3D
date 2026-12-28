/** The exercises that `spot` finds in a game and in positions close to its own. Run by `mine.mjs`. */
import { Chase } from '../../src/chase'
import { Go, type GoSize } from '../../src/go'
import { spot, type Kind } from '../../src/spot'

export interface Found {
  kind: Kind
  b: string[]
  w: string[]
  target: string[]
  ok: string[]
  line: string[]
}
const SIZE: GoSize = 9
const neighbours = (p: number) => [p % SIZE ? p - 1 : -1, p % SIZE < SIZE - 1 ? p + 1 : -1, p - SIZE, p + SIZE].filter((q) => q >= 0 && q < SIZE * SIZE)
function found(g: Go, board: Int8Array): Found[] {
  const names = (ps: number[]) => ps.map((p) => g.name(p))
  const on = (v: number) => names([...board.keys()].filter((p) => board[p] === v))
  return spot(board, SIZE).map((s) => ({ kind: s.kind, b: on(1), w: on(2), target: names(s.target), ok: names(s.ok), line: names(s.line) }))
}
/**
 * What is to be found in a game after so many moves, and in positions close to it: the other side to move, a stone fewer,
 * a stone more. Games alone hold few nets and snapbacks, and one stone often makes or breaks one.
 */
export function mine(moves: string[], ply: number, variants = 20, random = Math.random): Found[] {
  const g = new Go({ size: SIZE, scoring: 'area', komi: 7.5 })
  for (const m of moves.slice(0, ply)) g.play(m)
  // a stone may only just have been taken there
  if (g.koPoint >= 0 || g.closed.length) return []
  const own = Int8Array.from(g.board, (v) => (v && g.turn === 'w' ? 3 - v : v))
  const out = found(g, own)
  for (let i = 0; i < variants; i++) {
    const board = i % 2 ? own.map((v) => (v ? 3 - v : 0)) : own.slice()
    if (i > 1) {
      const p = Math.floor(random() * board.length)
      // a stone beside others, or one of those there
      if (board[p]) board[p] = 0
      else if (neighbours(p).some((q) => board[q])) board[p] = random() < 0.5 ? 1 : 2
      else continue
    }
    const c = new Chase(board, SIZE)
    // snapbacks and nets want stones short of liberties: some of White's are pressed closer
    if (i > 7) {
      const whites = [...board.keys()].filter((p) => board[p] === 2 && c.chain(p).stones.length > 1)
      if (!whites.length) continue
      const libs = c.chain(whites[Math.floor(random() * whites.length)]).libs
      const p = libs[Math.floor(random() * libs.length)]
      if (libs.length > 2) (c.board[p] = board[p] = 1)
    }
    if ([...board.keys()].every((p) => !board[p] || c.chain(p).libs.length)) out.push(...found(g, board))
  }
  return out
}
/**
 * How an exercise is played: White's answers, each with Black's next move, for as long as only one move will do, and
 * then how it goes on, White first. A second good move would leave the answers written down here.
 */
export function played(f: Found, most = 4): { then: string[]; rest: string[] } {
  const g = new Go({ size: SIZE, scoring: 'area', komi: 0, setup: { b: f.b, w: f.w } })
  const c = new Chase(g.board, SIZE)
  const p = g.parse(f.target[0])!
  const then: string[] = []
  if (f.ok.length === 1 && c.play(g.parse(f.ok[0])!, 1))
    for (let i = 0; i + 1 < f.line.length && then.length < 2 * most; i += 2) {
      if (!c.play(g.parse(f.line[i])!, 2) || c.board[p] !== 2) break
      const all = c.catches(p, c.near(p, 2), 17)
      const ways = all.map((x) => g.name(x.move))
      if (!ways.includes(f.line[i + 1])) break
      // several will do: any of them ends the exercise
      then.push(f.line[i], [f.line[i + 1], ...ways.filter((m) => m !== f.line[i + 1])].join('/'))
      if (ways.length > 1) break
      c.play(all[0].move, 1)
    }
  // what goes on is shown for as long as the rules allow it: a side with no move left ends it
  const on = new Go({ size: SIZE, scoring: 'area', komi: 0, setup: { b: f.b, w: f.w } })
  for (const m of [f.ok[0], ...then.map((t) => t.split('/')[0])]) on.play(m)
  const rest: string[] = []
  for (const m of f.line.slice(then.length)) {
    if (!on.play(m)) break
    rest.push(m)
  }
  return { then, rest }
}
