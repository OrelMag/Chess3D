/**
 * Reading ahead at go, for a computer that may take longer over a move, and for a suggested move. No DOM.
 *
 * One look of the network costs about half a second on the processor, whatever the size of the board, so for the
 * ranks, which should play like people of the rank and not far above it, what fits is one step: play each
 * move the network thinks likely, the likeliest first, ask the network about the position it leaves, and keep the
 * one that leaves the mover best placed. It still plays the moves people of the rank play, but no longer the one
 * of them that loses a group outright.
 */
import { Go } from './go'
import { passes, type Reading } from './engine/kata'

/** How long the computer may think over a move: at once, as a person of the rank plays by feel, or reading ahead */
export type Thinking = 'instinct' | 'short' | 'long' | 'longest'
export const THINKING: Record<Thinking, { name: string; seconds: number }> = {
  instinct: { name: 'At once', seconds: 0 },
  short: { name: '5 seconds', seconds: 5 },
  long: { name: '15 seconds', seconds: 15 },
  longest: { name: '30 seconds', seconds: 30 },
}
export const isThinking = (s: string): s is Thinking => Object.hasOwn(THINKING, s)

/** The moves of a reading worth a look: those the network gives at least a twentieth of the best one's chance */
export function candidates(r: Reading, most = 40): { move: number; p: number }[] {
  const best = r.moves[0]?.p ?? 0
  return r.moves.filter((m): m is { move: number; p: number } => m.move !== 'pass' && m.p >= best * 0.05).slice(0, most)
}

/** A copy of a game in play, to try moves on without touching the one on the table. */
export const copyGame = (g: Go) => Go.restore({ settings: g.settings, moves: [...g.moves], dead: [], counting: false, result: null })

/** A move tried, and how the mover stands after it: winning chances and points ahead. */
export interface Tried {
  move: number
  p: number
  win: number
  lead: number
  /** the network's reading of the position the move leaves, for the other side, who is then to move */
  after: Reading
}

/**
 * How good a move looks once played, for the side that played it. Chances first; in a game already decided they
 * barely move, and the points tell. A little goes to the moves people would play, so that one look's noise does not
 * pick a move nobody would choose over a natural one that is as good.
 */
export const worth = (t: Pick<Tried, 'win' | 'lead' | 'p'>, bestP: number) => t.win + 0.005 * t.lead + 0.03 * (t.p / bestP)

/**
 * Looks one move ahead from `g`, whose reading is `root`: tries the likely moves, the likeliest first, while
 * `more()` allows (always at least two, when there are two), and returns the best and every move tried.
 * Passing is not read: when the reading says to pass, it passes, as `choose` does.
 */
export async function lookAhead(
  g: Go,
  root: Reading,
  think: (g: Go) => Promise<Reading>,
  more: (tried: number) => boolean,
): Promise<{ move: number | 'pass'; tried: Tried[] }> {
  if (passes(g, root)) return { move: 'pass', tried: [] }
  const pool = candidates(root)
  if (!pool.length) return { move: 'pass', tried: [] }
  const tried: Tried[] = []
  for (const c of pool) {
    if (tried.length >= 2 && !more(tried.length)) break
    const next = copyGame(g)
    if (!next.play(c.move)) continue
    const after = await think(next)
    tried.push({ move: c.move, p: c.p, win: 1 - after.win, lead: -after.lead, after })
  }
  if (!tried.length) return { move: pool[0].move, tried }
  const best = tried.reduce((a, b) => (worth(b, pool[0].p) > worth(a, pool[0].p) ? b : a))
  return { move: best.move, tried }
}

// ---- reading deep, for a professional ---------------------------------------------
/*
 * On a graphics card a look costs a twentieth of a second, and a professional's few likely moves leave the network
 * time to read deep, as KataGo does: a tree of positions, grown one look at a time down the line that looks best
 * so far, or that has been looked at least for how likely it is (PUCT, as AlphaGo and KataGo choose). Each new
 * position's worth is the network's opinion of it, carried back up the line, so that a move is judged by the
 * replies it meets and the replies to those. On the processor, a few seconds give only a few looks, and the tree
 * stays shallow: it then plays much as the professional's first thought.
 */

/** A position reached in the reading, and what was found below it, for the side that moved into it. */
interface Node {
  visits: number
  /** summed worth, from -1 to 1, for the side that played the move leading here */
  worth: number
  /** the moves from here, the network's chance of each, and where each leads once looked at; empty until looked at */
  edges: { move: number | 'pass'; p: number; node?: Node }[]
  /** the game ends here, both sides having passed: this worth, every time */
  end?: number
  /** the lead this position was read with, for ending a game by passing in it */
  lead?: number
  /** summed winning chances and points ahead, for the same side as `worth` */
  wins: number
  points: number
}

/** how much a little more exploring is worth against what has been found; KataGo uses about the same */
const EXPLORE = 1.1
/** a move not yet looked at is taken to be this much worse than the position, more so as more are looked at */
const UNSEEN = 0.2

/**
 * What a reading is worth to the side to move, from -1 to 1. Chances first; a little for points, so that a game
 * won or lost beyond doubt is still played for points, as professionals do, not given away or thrown about.
 */
export const value = (win: number, lead: number) => 2 * win - 1 + 0.15 * (2 / Math.PI) * Math.atan(lead / 10)

/** The moves of a reading worth a place in the tree: all but those the network gives next to no chance. */
function edgesOf(r: Reading): Node['edges'] {
  const best = r.moves[0]?.p ?? 0
  return r.moves.filter((m) => m.p >= best * 0.001).slice(0, 60).map((m) => ({ move: m.move, p: m.p }))
}

/** The move to go down from `node`: the best found so far, unless another has been looked at too little for its chance. */
function descend(node: Node): Node['edges'][number] {
  const mine = node.visits ? -node.worth / node.visits : 0
  let seen = 0
  for (const e of node.edges) if (e.node?.visits) seen += e.p
  const unseen = mine - UNSEEN * Math.sqrt(seen)
  const root = Math.sqrt(node.visits)
  let pick = node.edges[0]
  let top = -Infinity
  for (const e of node.edges) {
    const n = e.node?.visits ?? 0
    const q = n ? e.node!.worth / n : unseen
    const score = q + (EXPLORE * e.p * root) / (1 + n)
    if (score > top) (top = score), (pick = e)
  }
  return pick
}

/** A tree of positions read, and the game it begins from, as its moves. A search grows it, so it can be read further. */
export interface Tree {
  moves: readonly string[]
  top: Node
  /**
   * What the network said of each position read, by the stones and the side to move: the same position is often reached
   * by other orders of the same moves, and is then not asked about again. The network is told the last moves too, and
   * would answer a little differently, but by less than one look is worth.
   */
  known: Map<string, Known>
}
type Known = { edges: { move: number | 'pass'; p: number }[]; win: number; lead: number }
/** positions remembered, at some 3 KB each */
const REMEMBERED = 4000
const keyOf = (g: Go) => `${g.turn}${g.koPoint}${g.moves.at(-1) === 'pass' ? 'p' : ''}${String.fromCharCode(...g.board)}`
/** A new tree, from the reading of the position `g` stands at. */
export const plant = (g: Go, root: Reading): Tree => ({
  moves: [...g.moves],
  top: { visits: 1, worth: -value(root.win, root.lead), edges: edgesOf(root), lead: root.lead, wins: 1 - root.win, points: -root.lead },
  known: new Map(),
})
/**
 * The part of a tree that begins where the game now stands: what was read below the moves played since. Null when the
 * game went where nothing was read, or back.
 */
export function follow(tree: Tree, g: Go): Tree | null {
  if (g.moves.length < tree.moves.length || tree.moves.some((m, i) => g.moves[i] !== m)) return null
  let node: Node | undefined = tree.top
  for (const name of g.moves.slice(tree.moves.length)) {
    const move = name === 'pass' ? 'pass' : g.parse(name)
    node = node.edges.find((e) => e.move === move)?.node
    if (!node) return null
  }
  return node.edges.length && node.visits ? { moves: [...g.moves], top: node, known: tree.known } : null
}
/** How many looks a tree holds already. */
export const readSoFar = (tree: Tree) => tree.top.visits

/** What came of a reading: the move, how many positions were looked at, and the visits of each move tried. */
export interface Searched {
  move: number | 'pass'
  looks: number
  /** about the side to move's winning chances after the move, as the reading found them */
  win: number
  /** the side to move's winning chances and points ahead, over everything read from here */
  chances: number
  lead: number
  moves: { move: number | 'pass'; visits: number; worth: number }[]
}

/**
 * Reads ahead from `g`, whose reading is `root` (not needed when there is a `tree`), a look at a time while `more(looks)` allows, and returns the move
 * the reading went down most. In the first moves of a game a move read nearly as much may be played instead, so that
 * two games do not open the same way. The game given is not touched. `tree` is what was read of this position before,
 * which is read further, and holds what this reading finds. `left` is about how many looks there is still time for: past
 * the opening the reading ends once no other move could be looked at as often as the first in that time.
 */
export async function search(
  g: Go,
  root: Reading | null,
  think: (g: Go) => Promise<Reading>,
  more: (looks: number) => boolean,
  random = Math.random,
  tree = plant(g, root!),
  left: () => number = () => Infinity,
): Promise<Searched> {
  const go = copyGame(g)
  const { top, known } = tree
  const settled = () => {
    const time = left()
    if (time === Infinity || g.moves.length < g.size) return false
    let first = 0
    let second = 0
    for (const { node } of top.edges) {
      const n = node?.visits ?? 0
      if (n > first) (second = first), (first = n)
      else if (n > second) second = n
    }
    return first > second + time
  }
  let looks = 0
  // lines that end in two passes cost no look; once nothing else is left to read, the reading is over
  let idle = 0
  while (top.edges.length && more(looks) && idle < 200 && !settled()) {
    const line: Node[] = [top]
    let node = top
    let played = 0
    // what the line comes to, for the side that made its last move
    let found: { worth: number; win: number; lead: number }
    const mean = (n: Node) => ({ worth: n.worth / Math.max(1, n.visits), win: n.visits ? n.wins / n.visits : 0.5, lead: n.points / Math.max(1, n.visits) })
    for (;;) {
      const e = descend(node)
      // a pass after a pass ends the game, counted as the network sees the board
      if (e.move === 'pass' && go.moves.at(-1) === 'pass') {
        const lead = node.lead ?? 0
        e.node ??= { visits: 0, worth: 0, wins: 0, points: 0, edges: [], end: Math.sign(lead) + 0.15 * (2 / Math.PI) * Math.atan(lead / 10) }
        line.push(e.node)
        found = { worth: e.node.end!, win: lead > 0 ? 1 : lead < 0 ? 0 : 0.5, lead }
        idle++
        break
      }
      // the same line always reaches the same position, so a move read there is legal there again; were it not, the
      // move is dropped from the tree rather than taking back one that was never played
      if (!go.play(e.move)) {
        node.edges.splice(node.edges.indexOf(e), 1)
        found = mean(node)
        idle++
        break
      }
      played++
      if (!e.node) {
        const key = keyOf(go)
        let r = known.get(key)
        if (r) idle++
        else {
          const { win, lead, ...rest } = await think(go)
          looks++
          idle = 0
          if (known.size >= REMEMBERED) known.delete(known.keys().next().value!)
          known.set(key, (r = { win, lead, edges: edgesOf({ win, lead, ...rest }) }))
        }
        // the edges grow with the tree, so each node has its own
        e.node = { visits: 0, worth: 0, wins: 0, points: 0, edges: r.edges.map(({ move, p }) => ({ move, p })), lead: r.lead }
        line.push(e.node)
        // the new position's worth to the side that moved into it
        found = { worth: -value(r.win, r.lead), win: 1 - r.win, lead: -r.lead }
        break
      }
      node = e.node
      line.push(node)
      if (!node.edges.length) {
        found = mean(node)
        break
      }
    }
    // carried back up the line, for each side in turn
    for (let i = line.length - 1, f = found; i >= 0; i--, f = { worth: -f.worth, win: 1 - f.win, lead: -f.lead }) {
      line[i].visits++
      line[i].worth += f.worth
      line[i].wins += f.win
      line[i].points += f.lead
    }
    for (; played; played--) go.undo()
  }
  const over = { chances: 1 - top.wins / top.visits, lead: -top.points / top.visits }
  const tried = top.edges
    .filter((e) => e.node?.visits)
    .map((e) => ({ move: e.move, visits: e.node!.visits, worth: e.node!.worth / e.node!.visits }))
    // a tie goes to the move the network likes better, which the edges are in order of: with only a few looks,
    // as on a phone's processor, one look's worth is too noisy to overrule it
    .sort((a, b) => b.visits - a.visits)
  if (!tried.length) return { move: top.edges[0]?.move ?? 'pass', looks, win: (1 - top.worth / top.visits) / 2, ...over, moves: [] }
  let best = tried[0]
  if (g.moves.length < g.size) {
    const close = tried.filter((t) => t.move !== 'pass' && t.visits >= best.visits * 0.7)
    let x = random() * close.reduce((s, t) => s + t.visits, 0)
    best = close.find((t) => (x -= t.visits) <= 0) ?? best
  }
  return { move: best.move, looks, win: (best.worth + 1) / 2, ...over, moves: tried }
}

/**
 * A reading of the position `g` stands at that has been thought through: `looks` positions deep, with the move it came
 * to first, and the chances and the points as it found them. Whose each point is stays as at the first look.
 */
export async function readThrough(g: Go, think: (g: Go) => Promise<Reading>, looks: number, more: () => boolean = () => true, tree?: Tree, root?: Reading): Promise<Reading> {
  root ??= await think(g)
  tree ??= plant(g, root)
  const from = tree
  // no chance in it, in the opening either: the same game should get the same review
  const s = await search(g, root, think, () => readSoFar(from) <= looks && more(), () => 0, tree)
  const first = root.moves.find((m) => m.move === s.move)
  return { ...root, win: s.chances, lead: s.lead, moves: first ? [first, ...root.moves.filter((m) => m !== first)] : root.moves }
}

/**
 * Readings of the positions around a move, one after another, for a review: what was read before the move is also what
 * may follow it, so each begins with what the last few found, and one asked for again is only read further.
 */
export function closeReader(think: (g: Go) => Promise<Reading>, more: () => boolean = () => true): (g: Go, looks: number) => Promise<Reading> {
  const trees: { tree: Tree; root: Reading }[] = []
  return async (g, looks) => {
    const key = g.moves.join(' ')
    let at = trees.find((t) => t.tree.moves.join(' ') === key)
    if (!at) {
      const root = await think(g)
      let tree: Tree | null = null
      for (const t of trees) tree ??= follow(t.tree, g)
      at = { tree: tree ?? plant(g, root), root }
      // the position before a move, the two after it, and the same for the move before
      if (trees.unshift(at) > 6) trees.pop()
    }
    return readThrough(g, think, looks, more, at.tree, at.root)
  }
}
