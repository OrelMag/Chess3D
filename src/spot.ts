/**
 * What there is to practise or to have seen in a position of go, proved by `Chase`: stones to take, to save, to catch in a
 * ladder, a net, a snapback or against the edge, two at once, and races. The exercises of the go teacher were found with it
 * (`tools/teacher`), and so are the chances of a game played with the teacher. No DOM.
 */
import { Chase, type Way } from './chase'

/** in the order in which they are learnt */
export const KINDS = ['take', 'inside', 'save', 'side', 'double', 'ladder', 'net', 'snapback', 'race'] as const
export type Kind = (typeof KINDS)[number]
export interface Spotted {
  kind: Kind
  /** the stones it is about */
  target: number[]
  /** the moves that do it, the best first */
  ok: number[]
  /** what follows the first move, White first */
  line: number[]
}

/**
 * What Black, to move, finds on a board where no ko is open: all of it, or only what is of these kinds.
 */
export function spot(board: Int8Array, size: number, only: readonly Kind[] = KINDS): Spotted[] {
  const neighbours = (p: number) => [p % size ? p - 1 : -1, p % size < size - 1 ? p + 1 : -1, p - size, p + size].filter((q) => q >= 0 && q < size * size)
  const c = new Chase(board, size, 12_000, 150_000)
  const out: Spotted[] = []
  const add = (kind: Kind, target: number[], ok: number[], line: number[] = []) => only.includes(kind) && out.push({ kind, target, ok, line })
  const chains = (v: number) => {
    const seen = new Set<number>()
    const all: { stones: number[]; libs: number[] }[] = []
    for (const [p, x] of board.entries()) {
      if (x !== v || seen.has(p)) continue
      const ch = c.chain(p)
      for (const s of ch.stones) seen.add(s)
      all.push(ch)
    }
    return all
  }
  const [mine, theirs] = [chains(1), chains(2)]
  const atari = { mine: mine.filter((x) => x.libs.length === 1), theirs: theirs.filter((x) => x.libs.length === 1) }
  /** a line in which stones come back again and again is about a ko */
  const plain = (line: number[]) => new Set(line).size >= line.length - 1

  if (atari.theirs.length === 1 && !atari.mine.length && atari.theirs[0].stones.length <= 5) {
    const { stones, libs } = atari.theirs[0]
    const back = c.play(libs[0], 1)
    if (back) {
      c.undo(libs[0], 1, back)
      add(neighbours(libs[0]).every((q) => board[q]) ? 'inside' : 'take', stones, libs)
    }
  }
  if (only.includes('save') && atari.mine.length === 1 && !atari.theirs.length && atari.mine[0].stones.length <= 5) {
    const { stones } = atari.mine[0]
    const saves = c.saves(stones[0], c.near(stones[0], 2), 15)
    // worth saving: it stands free afterwards
    if (saves.length === 1 && !c.spent) add('save', stones, saves)
  }
  // with stones in atari on the board, everything else can wait
  if (atari.mine.length || atari.theirs.length) return out

  const empties = [...board.keys()].filter((p) => !board[p])
  const doubles = !only.includes('double') ? [] : empties.flatMap((m) => {
    const back = c.play(m, 1)
    if (!back) return []
    const hit = theirs.filter((t) => c.chain(t.stones[0]).libs.length === 1)
    const safe = c.chain(m).libs.length > 1
    // whatever White does, one of the two is taken
    const won = hit.length === 2 && safe && !back.taken.length && replies(c, hit).every((r) => {
      const b2 = r < 0 ? null : c.play(r, 2)
      if (r >= 0 && !b2) return true
      const gone = hit.some((t) => c.board[t.stones[0]] === 2 && c.caught(t.stones[0], 'attacker', 3).plies <= 3)
      if (b2) c.undo(r, 2, b2)
      return gone
    })
    c.undo(m, 1, back)
    return won ? [{ m, hit }] : []
  })
  if (doubles.length === 1 && !c.spent) add('double', doubles[0].hit.flatMap((t) => t.stones), [doubles[0].m])

  if (only.every((k) => k === 'double' || k === 'take' || k === 'inside' || k === 'save')) return out
  for (const t of theirs) {
    if (t.libs.length > 3 || t.stones.length > 6) continue
    const p = t.stones[0]
    if (c.caught(p, 'attacker', 17).plies === Infinity) continue
    // dead as they stand: nothing to find
    if (c.caught(p, 'owner', 10).plies < Infinity) continue
    const all = c.catches(p, c.near(p, 2), 17)
    // whether another move does it too is not known then
    if (c.spent) return out
    if (!all.length) continue
    const { move, way } = all.sort((a, b) => a.way.plies - b.way.plies)[0]
    // a net is often cast from more than one point; everything else has the one move
    if (all.length > 1) {
      if (all.length <= 3 && way.plies >= 4 && plain([move, ...way.line]) && all.every((x) => !t.libs.includes(x.move))) add('net', t.stones, all.map((x) => x.move), way.line)
      continue
    }
    if (isSnapback(c, move, way)) {
      add('snapback', t.stones, [move], way.line)
      continue
    }
    if (!plain([move, ...way.line])) continue
    const touches = t.libs.includes(move)
    if (!touches) {
      if (way.plies >= 4) add('net', t.stones, [move], way.line)
    } else if (t.libs.length === 2) {
      if (way.plies >= 8) add('ladder', t.stones, [move], way.line)
      else if (way.plies >= 2) add('side', t.stones, [move], way.line)
    } else {
      // a race: Black's own stones beside them are as short
      const beside = mine.find((m) => m.stones.some((s) => neighbours(s).some((q) => t.stones.includes(q))) && m.stones.length >= 2 && m.libs.length <= 3 && c.caught(m.stones[0], 'attacker', 11).plies < Infinity)
      if (beside) add('race', t.stones, [move], way.line)
    }
  }
  return out
}
/** what White may try against two stones in atari: to run with either, to take what holds them, or nothing */
function replies(c: Chase, hit: { stones: number[] }[]) {
  return [-1, ...new Set(hit.flatMap((t) => [...c.chain(t.stones[0]).libs, ...c.near(t.stones[0], 1)]))]
}
function isSnapback(c: Chase, move: number, way: Way) {
  // Black's stone is taken and Black plays there again, taking more than one
  const at = way.line.indexOf(move)
  if (at < 1 || at % 2 !== 1) return false
  const undo: (() => void)[] = []
  let taken = 0
  for (const [i, m] of [move, ...way.line.slice(0, at + 1)].entries()) {
    const back = c.play(m, i % 2 ? 2 : 1)
    if (!back) break
    undo.push(() => c.undo(m, i % 2 ? 2 : 1, back))
    taken = i === at + 1 ? back.taken.length : 0
  }
  for (const u of undo.reverse()) u()
  return taken >= 2
}
