/**
 * Names for the moves of go as players name them: what a stone does (takes, puts in atari, cuts), the shape it makes
 * with the stones around it (hane, one-space jump, tiger's mouth), or the point it takes in an empty corner. And the
 * well-known ways to begin: formations along a side, and a few sequences in a corner. Where nothing fits, there is no
 * name: a wrong one teaches worse than none. No DOM.
 */
import type { Go, Stone } from './go'
import { ladders } from './engine/kata'

export interface GoName {
  name: string
  /** what players call it in Japanese, the words go is talked about in everywhere */
  term?: string
}

const named = (name: string, term?: string): GoName => (term ? { name, term } : { name })
const COUNT = ['no', 'a', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
const DIRECTIONS = [[1, 0], [0, 1], [-1, 0], [0, -1]]
const DIAGONALS = [[1, 1], [1, -1], [-1, 1], [-1, -1]]

/** The points of an empty corner, by their distances from its two edges. */
const CORNER: Record<string, GoName> = {
  '3,3': named('3-3 point', 'san-san'),
  '3,4': named('3-4 point', 'komoku'),
  '4,4': named('Star point', 'hoshi'),
  '3,5': named('3-5 point', 'mokuhazushi'),
  '4,5': named('4-5 point', 'takamoku'),
  '5,5': named('5-5 point', 'go-no-go'),
}
/** A second stone beside the only one in a corner, by how far apart they are: as an approach, or as an enclosure of one's own. */
const BESIDE: Record<string, [string, string]> = {
  '1,2': ['Small knight’s', 'keima'],
  '0,2': ['One-space', 'ikken'],
  '1,3': ['Large knight’s', 'ogeima'],
  '0,3': ['Two-space', 'niken'],
}

/** The name of move `i` (from 0) of a game, or null where it has none. */
export function nameGoMove(g: Go, i: number): GoName | null {
  const move = g.moves[i]
  if (!move) return null
  if (move === 'pass') return named('Pass')
  const n = g.size
  const p = g.parse(move)!
  const before = g.positionAt(i).board
  const after = g.positionAt(i + 1).board
  const me = after[p]
  const them = 3 - me
  const [px, py] = g.xy(p)
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < n && y < n
  /** what lay at an offset from the stone before it was played; -1 off the board */
  const at = (dx: number, dy: number) => (inside(px + dx, py + dy) ? before[g.point(px + dx, py + dy)] : -1)
  /** which line from the nearest edge a point is on, from 1 */
  const line = (x: number, y: number) => Math.min(x, y, n - 1 - x, n - 1 - y) + 1
  const mine = line(px, py)
  const chain = g.chainAt(after, p)
  const around = g.around(p)
  /** the chains of one colour beside the stone, each once, as they were before it */
  const beside = (colour: number) => {
    const seen = new Set<number>()
    return around.flatMap((q) => {
      if (before[q] !== colour || seen.has(q)) return []
      const c = g.chainAt(before, q)
      c.stones.forEach((s) => seen.add(s))
      return [c]
    })
  }

  // ---- what it does ------------------------------------------------------
  const captured = [...before.keys()].filter((q) => before[q] === them && !after[q])
  if (captured.length) {
    // the stone given up a move ago is what let these be taken
    if (captured.length > 1 && i > 0 && g.positionAt(i - 1).board[p] === me) return named('Snapback', 'uttegaeshi')
    if (captured.length === 1 && chain.stones.length === 1 && chain.liberties === 1) return named('Takes the ko', 'ko')
    return named(captured.length === 1 ? 'Takes a stone' : `Takes ${COUNT[captured.length] ?? captured.length} stones`)
  }
  const own = beside(me)
  const cornered = own.some((c) => c.liberties === 1)
  if (chain.liberties === 2 && cornered && own.length === 1 && ladders(after, n).laddered.has(p)) return named('Runs in a ladder', 'shicho')
  const hit = beside(them).filter((c) => c.liberties === 2 && g.chainAt(after, c.stones[0]).liberties === 1)
  if (hit.length > 1) return named('Double atari', 'ryo-atari')
  if (hit.length) {
    const [s] = hit[0].stones
    if (ladders(after, n).laddered.has(s) && runs(g, after, s)) return named('Ladder', 'shicho')
    return named('Atari')
  }
  if (chain.stones.length === 1 && chain.liberties === 1) return named('Throw-in', 'horikomi')
  if (cornered && chain.liberties > 1) return own.length > 1 ? named('Connection', 'tsugi') : named('Extends out of atari', 'nobi')

  // ---- the opening's points ------------------------------------------------
  const near = (reach: number, colour?: number) => {
    for (let dx = -reach; dx <= reach; dx++) for (let dy = -reach; dy <= reach; dy++) if (at(dx, dy) > 0 && (!colour || at(dx, dy) === colour)) return true
    return false
  }
  if (px === (n - 1) / 2 && py === px && !near(1)) return named('Centre point', 'tengen')
  if (n >= 13) {
    const reach = n === 19 ? 7 : 6
    const [left, low] = [px < n / 2, py < n / 2]
    const corner = (x: number, y: number) => [left ? x + 1 : n - x, low ? y + 1 : n - y]
    const [cx, cy] = corner(px, py)
    if (cx <= reach && cy <= reach) {
      const there: { x: number; y: number; own: boolean }[] = []
      for (let q = 0; q < before.length; q++) {
        const [x, y] = corner(...g.xy(q))
        if (before[q] && x <= reach && y <= reach) there.push({ x, y, own: before[q] === me })
      }
      const key = (a: number, b: number) => [a, b].sort((x, y) => x - y).join()
      if (!there.length) {
        const point = CORNER[key(cx, cy)]
        if (point) return point
      } else if (cx === 3 && cy === 3 && there.every((s) => !s.own) && there.some((s) => s.x === 4 && s.y === 4)) return named('3-3 invasion', 'san-san')
      else if (there.length === 1) {
        const [s] = there
        const pair = BESIDE[key(Math.abs(s.x - cx), Math.abs(s.y - cy))]
        // beside the usual corner points only, and not further into the corner than they are
        if (pair && CORNER[key(s.x, s.y)] && Math.max(cx, cy) > Math.max(s.x, s.y) && mine >= 3)
          return s.own ? named(`${pair[0]} enclosure`, `${pair[1]} shimari`) : named(`${pair[0]} approach`, `${pair[1]} kakari`)
      }
    }
    if (n === 19 && mine === 4 && (px === 9 || py === 9) && !near(3)) return named('Side star point', 'hoshi')
  }

  // ---- in contact ------------------------------------------------------------
  for (const [dx, dy] of DIAGONALS) if (at(dx, dy) === me && at(dx, 0) === them && at(0, dy) === them) return named('Cut', 'kiri')
  if (own.length > 1) return named('Connection', 'tsugi')
  for (const [dx, dy] of DIAGONALS) {
    const square = [at(dx, 0), at(0, dy), at(dx, dy)]
    if (square.filter((s) => s === me).length === 2 && square.includes(0)) return named('Empty triangle', 'akisankaku')
  }
  for (const [dx, dy] of DIRECTIONS)
    for (const side of [1, -1]) {
      const [sx, sy] = [dy * side, dx * side]
      if (at(sx, sy) === me && at(2 * dx, 2 * dy) === me && at(2 * dx + sx, 2 * dy + sy) === me && at(dx, dy) === 0 && at(dx + sx, dy + sy) === 0) return named('Bamboo joint', 'takefu')
    }
  const joined = DIRECTIONS.some(([dx, dy]) => at(dx, dy) === me)
  if (!joined)
    for (const [dx, dy] of DIRECTIONS) {
      // an empty point the stone closes on a third side, where whoever cuts would be in atari
      if (at(dx, dy) !== 0) continue
      const three = DIRECTIONS.map(([ex, ey]) => (ex === -dx && ey === -dy ? 0 : at(dx + ex, dy + ey)))
      if (three.filter((s) => s === me).length === 2 && !three.includes(-1)) return named('Tiger’s mouth', 'kaketsugi')
    }
  if (!joined)
    for (const [dx, dy] of DIAGONALS)
      if (at(dx, dy) === me && [at(dx, 0), at(0, dy)].sort().join() === [0, them].join()) return named('Hane', 'hane')
  if (joined) {
    // straight down towards the edge, from the stone above it
    const down = DIRECTIONS.some(([dx, dy]) => at(dx, dy) === me && line(px + dx, py + dy) === mine + 1)
    return mine <= 2 && down ? named('Descent', 'sagari') : named('Stretch', 'nobi')
  }
  const touching = DIRECTIONS.some(([dx, dy]) => at(dx, dy) === them)
  if (touching && !near(1, me)) return named('Attachment', 'tsuke')

  // ---- at a distance -----------------------------------------------------------
  if (!near(2, me)) {
    for (const [dx, dy] of DIAGONALS) {
      const theirs = at(dx, dy) === them && line(px + dx, py + dy)
      if ((theirs === 3 || theirs === 4) && mine === theirs + 1 && !at(dx, 0) && !at(0, dy)) return named('Shoulder hit', 'katatsuki')
    }
    for (const [dx, dy] of DIRECTIONS)
      if (at(2 * dx, 2 * dy) === them && !at(dx, dy) && line(px + 2 * dx, py + 2 * dy) >= 3 && line(px + 2 * dx, py + 2 * dy) === mine - 2) return named('Cap', 'boshi')
  }
  /** nothing stands in the rectangle between the stone and one at this offset */
  const clear = (dx: number, dy: number) => {
    for (let x = Math.min(0, dx); x <= Math.max(0, dx); x++)
      for (let y = Math.min(0, dy); y <= Math.max(0, dy); y++) if ((x || y) && (x !== dx || y !== dy) && at(x, y)) return false
    return true
  }
  /** offsets of one's own stones that lie so far apart, whichever way round */
  const apart = (a: number, b: number) =>
    [[a, b], [b, a]].flatMap(([x, y]) => [[x, y], [-x, y], [x, -y], [-x, -y]]).filter(([x, y]) => at(x, y) === me && clear(x, y))
  /** whether an offset runs along the nearest edge */
  const along = (dx: number, dy: number) => (Math.min(px, n - 1 - px) < Math.min(py, n - 1 - py) ? !dx : !dy) && line(px + dx, py + dy) === mine
  if (apart(1, 1).length) return named('Diagonal move', 'kosumi')
  if (apart(2, 0).length) return named('One-space jump', 'ikken tobi')
  const slide = (offsets: number[][]) => mine === 2 && offsets.some(([dx, dy]) => line(px + dx, py + dy) >= 3)
  if (apart(2, 1).length) return slide(apart(2, 1)) ? named('Slide', 'suberi') : named('Small knight’s move', 'keima')
  if (apart(3, 0).length) return mine >= 3 && mine <= 4 && apart(3, 0).some(([dx, dy]) => along(dx, dy)) ? named('Two-space extension', 'niken biraki') : named('Two-space jump', 'niken tobi')
  if (apart(3, 1).length) return slide(apart(3, 1)) ? named('Slide', 'suberi') : named('Large knight’s move', 'ogeima')
  if (mine === 3 || mine === 4) for (const [far, name] of [[4, 'Three'], [5, 'Four']] as const) if (apart(far, 0).some(([dx, dy]) => along(dx, dy))) return named(`${name}-space extension`, 'hiraki')
  return null
}
/** Whether the chain at `s`, in atari, gets two liberties by running: only then does it run in a ladder. */
function runs(g: Go, board: Int8Array, s: number): boolean {
  const way = g.chainAt(board, s).stones.flatMap((q) => g.around(q)).find((q) => !board[q])
  if (way === undefined) return false
  const next = board.slice()
  next[way] = board[s]
  return g.chainAt(next, s).liberties === 2
}

// ---- ways to begin -------------------------------------------------------------
/** Formations along one side of a 19-line board: each stone's distance from that side, and from one end of it. */
export const FORMATIONS: { name: string; stones: [number, number][] }[] = [
  { name: 'Sanrensei', stones: [[4, 4], [4, 10], [4, 16]] },
  { name: 'Low Chinese opening', stones: [[4, 16], [4, 3], [3, 9]] },
  { name: 'High Chinese opening', stones: [[4, 16], [4, 3], [4, 9]] },
  { name: 'Nirensei', stones: [[4, 4], [4, 16]] },
]
/** Sequences in a corner: distances from its two edges, the sides playing in turn. */
export const SEQUENCES: { name: string; moves: [number, number][] }[] = [
  { name: 'Star point: approach, slide and 3-3', moves: [[4, 4], [6, 3], [3, 6], [4, 2], [3, 3]] },
  { name: '3-4 point: attach and draw back', moves: [[3, 4], [5, 4], [5, 3], [6, 3], [4, 3]] },
  { name: '3-4 point: avalanche', moves: [[3, 4], [5, 4], [5, 3], [4, 4], [4, 3], [3, 5]] },
]
/** the moves a game counts as beginning, for its formations */
const BEGINNING = 30

/** What has been played so far in the first `upto` moves, as an opening is named; the latest to be completed. */
export function nameGoOpening(g: Go, upto = g.moves.length): string | null {
  if (g.size !== 19 || g.settings.setup || upto > BEGINNING) return null
  const n = 19
  const played = g.moves.slice(0, upto).map((m, i) => ({ colour: g.colourOf(i), at: m === 'pass' ? null : g.xy(g.parse(m)!) }))
  let found: { name: string; at: number; size: number } | null = null
  const find = (name: string, at: number, size: number) => {
    // the one completed last, and of two completed by the same stone the larger
    if (!found || at > found.at || (at === found.at && size > found.size)) found = { name, at, size }
  }
  for (const c of ['b', 'w'] as Stone[]) {
    const when = new Map<string, number>()
    played.forEach((m, i) => m.colour === c && m.at && when.set(m.at.join(), i))
    for (const f of FORMATIONS)
      for (let side = 0; side < 8; side++) {
        const times = f.stones.map(([off, along]) => when.get(turned(off - 1, along - 1, n, side).join()) ?? Infinity)
        const last = Math.max(...times)
        if (last < Infinity) find(f.name, last, f.stones.length)
      }
  }
  for (let turn = 0; turn < 8; turn++) {
    // the moves of this corner, in order, whatever was played elsewhere meanwhile
    const back = new Map<string, [number, number]>()
    for (let x = 0; x < 9; x++) for (let y = 0; y < 9; y++) back.set(turned(x, y, n, turn).join(), [x + 1, y + 1])
    const here = played.flatMap((m, i) => {
      const at = m.at && back.get(m.at.join())
      return at ? [{ at, colour: m.colour, i }] : []
    })
    for (const s of SEQUENCES) {
      if (here.length < s.moves.length) continue
      if (s.moves.every(([x, y], k) => here[k].at[0] === x && here[k].at[1] === y && here[k].colour === (k % 2 ? here[1].colour : here[0].colour)) && here[0].colour !== here[1].colour)
        find(s.name, here[s.moves.length - 1].i, s.moves.length)
    }
  }
  return (found as { name: string } | null)?.name ?? null
}
/** One of the eight ways a board can lie. */
export function turned(x: number, y: number, n: number, way: number): [number, number] {
  if (way & 1) x = n - 1 - x
  if (way & 2) y = n - 1 - y
  return way & 4 ? [y, x] : [x, y]
}
