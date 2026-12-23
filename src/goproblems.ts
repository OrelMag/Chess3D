/**
 * Problems of go: a position, and a tree of what may follow, with the answers to wrong moves as well as the solutions.
 * Which problem to set, where one stands after the moves made in it, and its solution. No DOM.
 * The collection, `public/goproblems.json`, is made by `tools/goproblems/build.mjs`.
 */
export interface Branch {
  /** the move: a point such as D4, or pass */
  m: string
  /** what the authors say of the position after it */
  c?: string
  /** letters they put on the board there, by letter; a key that begins with △ is a triangle */
  l?: Record<string, string>
  /** the problem is solved here: 1 as the authors would have it, 2 in another way that works too */
  ok?: 1 | 2
  /** what may follow, the main line first */
  k?: Branch[]
}
export type GoLevel = 'easy' | 'intermediate' | 'hard'
export const GO_LEVELS: Record<GoLevel, string> = { easy: 'Easy', intermediate: 'Intermediate', hard: 'Hard' }
export interface GoProblem {
  id: string
  level: GoLevel
  /** the stones on the board; Black moves first and is the solver */
  b: string[]
  w: string[]
  /** what is asked, beyond "Black to play" */
  ask?: string
  l?: Record<string, string>
  k: Branch[]
}

/**
 * Where a problem stands: `yours` or `reply` when Black or White is to move, `solved`, `failed` where a line ends
 * without success, and `unknown` when Black's last move is not in the tree.
 */
export type GoStage = 'yours' | 'reply' | 'solved' | 'failed' | 'unknown'
export interface Standing {
  stage: GoStage
  /** the last branch taken, or null at the start */
  at: Branch | null
  /** what may follow */
  next: Branch[]
  /** the solution can still be reached from here */
  winning: boolean
}
const wins = new WeakMap<Branch, boolean>()
/** Whether the authors' solution lies on this branch. */
export function leadsHome(b: Branch): boolean {
  let known = wins.get(b)
  if (known === undefined) wins.set(b, (known = b.ok === 1 || (b.k ?? []).some(leadsHome)))
  return known
}
/** Whether any success does. */
const works = (b: Branch): boolean => !!b.ok || (b.k ?? []).some(works)
export function standing(p: GoProblem, moves: readonly string[]): Standing {
  let at: Branch | null = null
  let next = p.k
  for (const m of moves) {
    const taken = next.find((b) => b.m === m)
    if (!taken) return { stage: 'unknown', at, next: [], winning: false }
    at = taken
    next = taken.k ?? []
  }
  const stage = at?.ok ? 'solved' : !next.length ? 'failed' : moves.length % 2 ? 'reply' : 'yours'
  return { stage, at, next, winning: at ? works(at) : true }
}

/** The moves that solve the problem from the start, against White's main answers. */
export function solution(p: GoProblem): string[] {
  const line: string[] = []
  for (let next: Branch[] | undefined = p.k; next?.length; ) {
    // White answers as in the main line, unless that one has no solution written down
    const b: Branch | undefined = next.find(leadsHome)
    if (!b) break
    line.push(b.m)
    if (b.ok) break
    next = b.k
  }
  return line
}

/** A problem of this level, one not solved yet while there is one, and not the one just set. */
export function pickGoProblem(all: readonly GoProblem[], level: GoLevel, solved: ReadonlySet<string>, last?: string, random = Math.random): GoProblem {
  const these = all.filter((p) => p.level === level && p.id !== last)
  const fresh = these.filter((p) => !solved.has(p.id))
  const from = fresh.length ? fresh : these
  return from[Math.floor(random() * from.length)]
}

/** The part of the board a problem is about: the middle of its stones and moves, and how many lines they span. */
export function region(p: GoProblem, parse: (name: string) => [number, number] | null, deep = 2): { x: number; y: number; span: number } {
  /** the moves of the lines, but no deeper than this: what is played far on may lie far off */
  const moves = (k: readonly Branch[], deep: number): string[] => (deep ? k.flatMap((b) => [b.m, ...moves(b.k ?? [], deep - 1)]) : [])
  const points = [...p.b, ...p.w, ...moves(p.k, deep)].flatMap((n) => {
    const at = parse(n)
    return at ? [at] : []
  })
  const [xs, ys] = [points.map((q) => q[0]), points.map((q) => q[1])]
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, span: Math.max(x1 - x0, y1 - y0) + 1 }
}

/** The move wanted next: the authors' own, or another that works; none once the problem can no longer be solved. */
export const wanted = (next: readonly Branch[]): Branch | undefined => next.find(leadsHome) ?? next.find(works)
/**
 * A hint: three points, one of them the move that is wanted. The others are wrong tries the authors wrote down, and then
 * the nearest of `near`, the points one may play on, closest first. In the order of their names, which gives nothing away.
 */
export function hintPoints(next: readonly Branch[], near: readonly string[]): string[] {
  const right = wanted(next)
  if (!right || right.m === 'pass') return []
  const wrong = next.filter((b) => !works(b) && b.m !== 'pass').map((b) => b.m)
  const others = [...new Set([...wrong, ...near.filter((m) => !next.some((b) => b.m === m))])]
  return [right.m, ...others.slice(0, 2)].sort()
}
