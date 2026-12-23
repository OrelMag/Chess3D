/**
 * Why a move of go is good or costly, for a player who learns: each position is played on by strong players' eyes after
 * the move and after the other choice (another point, or playing elsewhere), and what ends up in other hands is the
 * reason. A look at a glance finds many reasons that do not hold: only one that is still there at the end of both
 * lines is told, and otherwise nothing is. No DOM.
 */
import { Go, otherStone, type GoSettings, type Stone } from './go'
import type { Reading } from './engine/kata'
import { explain, explainLast, judgeGo, NAME, type GoLabel } from './goreview'

/** How far a line is played on. Twenty moves was what the reasons were checked with; under a dozen settles little. */
export const PLIES = { most: 20, least: 12 }
/** How long a player who moves at once may be kept waiting, in milliseconds: for three lines, none of them ready. */
const PATIENCE = 6000
const LINES = 3
/** How many moves a line may have where a look takes `ms`, or 0 where that is too few to say anything. */
export const pliesFor = (ms: number) => {
  const n = Math.min(PLIES.most, Math.floor(PATIENCE / LINES / Math.max(1, ms)))
  return n < PLIES.least ? 0 : n
}

/** A position played on. Leads and shares of points are Black's: White's are the same with the sign turned. */
export interface Line {
  /** the points' names, in the order they are played */
  moves: string[]
  first: { lead: number; win: number; own: Float32Array }
  last: { lead: number; own: Float32Array }
}
export interface GoWhy {
  colour: Stone
  move: string
  label: GoLabel
  /** a good move, or one that cost something */
  good: boolean
  /** what changes hands; null for a costly move of which only the cost is sure */
  kind: 'own stones' | 'their stones' | 'area' | null
  /** the points the reason is about, and whose they end up */
  points: number[]
  owner: Stone
  /** what follows a costly move; after a good one, what would have followed elsewhere */
  line: string[]
  /** who begins that line */
  begins: Stone
  /** the better move, for a costly one */
  better: string | null
  said: string
}

const blacks = (go: Go, r: Reading) => {
  const s = go.turn === 'b' ? 1 : -1
  return { lead: s * r.lead, win: go.turn === 'b' ? r.win : 1 - r.win, own: r.ownership.map((x) => s * x) }
}

/** The largest connected part of the board that is the mover's in one world and not in the other. */
function between(go: Go, colour: Stone, better: Line, worse: Line): { kind: keyof typeof ASK; points: number[] } | null {
  const s = colour === 'b' ? 1 : -1
  const lost = better.first.own.map((x, p) => s * (x - worse.first.own[p]))
  const seen = new Set<number>()
  let best: { points: number[]; sum: number } | null = null
  for (let p = 0; p < lost.length; p++) {
    if (seen.has(p) || lost[p] < 0.6) continue
    const points = [p]
    seen.add(p)
    for (let i = 0; i < points.length; i++)
      for (const q of go.around(points[i]))
        if (!seen.has(q) && lost[q] >= 0.6) {
          seen.add(q)
          points.push(q)
        }
    const sum = points.reduce((a, q) => a + lost[q], 0)
    if (!best || sum > best.sum) best = { points, sum }
  }
  if (!best || best.sum < 3) return null
  const own = best.points.filter((p) => go.at(p) === colour)
  const theirs = best.points.filter((p) => go.at(p) === otherStone(colour))
  const kind = own.length >= 2 && own.length >= theirs.length ? 'own stones' : theirs.length >= 2 ? 'their stones' : 'area'
  const claimed = kind === 'own stones' ? own : kind === 'their stones' ? theirs : best.points.filter((p) => !go.at(p))
  // the test itself: played on, these points are the mover's in the one line and the other side's in the other
  const points = claimed.filter((p) => s * better.last.own[p] > 0.2 && s * worse.last.own[p] < -0.2)
  return points.length >= (kind === 'area' ? 3 : 2) ? { kind, points } : null
}

/** The point of a part that lies nearest its middle, to name it by. */
function middle(go: Go, points: number[]): string {
  const at = points.map((p) => go.xy(p))
  const [mx, my] = [0, 1].map((k) => at.reduce((s, q) => s + q[k], 0) / at.length)
  const far = (q: number[]) => (q[0] - mx) ** 2 + (q[1] - my) ** 2
  return go.name(points[at.reduce((b, q, i) => (far(q) < far(at[b]) ? i : b), 0)])
}

const percent = (x: number) => `${Math.round(x * 100)}%`
/** What to ask oneself next time. */
const ASK = {
  'own stones': 'Ask each turn: which of my stones are in danger?',
  'their stones': 'Ask each turn: which of their stones are weak?',
  area: 'Ask each turn: must I answer, or is there something bigger?',
}

/** The sentences, to the player. The better move is not named: finding it is the player's. */
function tell(go: Go, w: Omit<GoWhy, 'said'>, cost: { lost: number; before: number; after: number }): string {
  const them = NAME[otherStone(w.colour)]
  const n = w.points.length
  const at = n ? middle(go, w.points) : ''
  const out: string[] = []
  if (!w.good) {
    const chances = percent(cost.before) === percent(cost.after) ? '' : `your chances are ${percent(cost.after)}, and ${percent(cost.before)} with the best move`
    const lost = Math.round(cost.lost)
    out.push(lost >= 1 ? `This cost about ${lost} point${lost === 1 ? '' : 's'}${chances ? `: ${chances}` : ''}.` : `${chances[0].toUpperCase()}${chances.slice(1)}.`)
    if (w.kind === 'own stones') out.push(`It leaves your ${n} stones around ${at} likely to be taken.`)
    else if (w.kind === 'their stones') out.push(`${them}’s ${n} stones around ${at} could have been taken, and now likely live.`)
    else if (w.kind) out.push(`It lets ${them} have the area around ${at}.`)
  } else if (w.kind === 'own stones') out.push(`It keeps your ${n} stones around ${at} safe. Had you played elsewhere, ${them} would likely take them.`)
  else if (w.kind === 'their stones') out.push(`It leaves ${them}’s ${n} stones around ${at} likely to be taken. Had you played elsewhere, they would likely live.`)
  else out.push(`It makes the area around ${at} likely yours. Had you played elsewhere, it would likely be ${them}’s.`)
  if (w.kind) out.push(ASK[w.kind])
  return out.join(' ')
}

/** Finds the reasons in one game. Lines are kept, so that those worked out while the player thinks are there at once. */
export class WhyReader {
  private lines = new Map<string, Promise<Line>>()
  /** the first choice in the position last asked about */
  private choice: { key: string; best: Promise<string> } | null = null
  private stopped = false
  constructor(
    readonly settings: GoSettings,
    private think: (go: Go) => Promise<Reading>,
    /** how far lines go: a device's speed is only known once the network has run */
    private plies: () => number,
  ) {}

  /** The game was left: a line under way ends at its next look. */
  stop() {
    this.stopped = true
  }

  private at(moves: readonly string[]): Go {
    const go = new Go(this.settings)
    for (const m of moves) if (!go.play(m)) throw new Error(`${m} could not be played`)
    return go
  }

  private line(moves: readonly string[]): Promise<Line> {
    const key = moves.join(' ')
    const known = this.lines.get(key)
    if (known) return known
    const made = this.playOn(this.at(moves))
    this.lines.set(key, made)
    made.catch(() => this.lines.delete(key))
    // a move, its rival and elsewhere, for the last few turns
    if (this.lines.size > 9) this.lines.delete(this.lines.keys().next().value!)
    return made
  }

  private async playOn(go: Go): Promise<Line> {
    let r = await this.think(go)
    const first = blacks(go, r)
    const moves: string[] = []
    const plies = this.plies()
    while (moves.length < plies && r.moves[0].move !== 'pass') {
      if (this.stopped) throw new Error('The game was left')
      go.play(r.moves[0].move)
      moves.push(go.moves.at(-1)!)
      r = await this.think(go)
    }
    return { moves, first, last: blacks(go, r) }
  }

  private best(go: Go): Promise<string> {
    const key = go.moves.join(' ')
    if (this.choice?.key === key) return this.choice.best
    const best = this.think(go).then(({ moves: [{ move }] }) => (move === 'pass' ? 'pass' : go.name(move)))
    this.choice = { key, best }
    best.catch(() => (this.choice = null))
    return best
  }

  /** Works out ahead, while the player thinks, what the next move will be measured against. */
  async prepare(moves: readonly string[]): Promise<void> {
    if (!this.plies()) return
    const best = await this.best(this.at(moves))
    if (best === 'pass') return
    await this.line([...moves, best])
    if (moves.at(-1) !== 'pass') await this.line([...moves, 'pass'])
  }

  /** What there is to say of the last of `moves`: its cost, and the reason where one holds. Null where nothing is sure. */
  async why(moves: readonly string[]): Promise<GoWhy | null> {
    const move = moves.at(-1)
    // without a line to check them with, no reason is sure
    if (!move || move === 'pass' || !this.plies()) return null
    const earlier = moves.slice(0, -1)
    const go = this.at(earlier)
    const colour = go.turn
    const s = colour === 'b' ? 1 : -1
    const best = await this.best(go)
    if (best === 'pass') return null
    const played = await this.line(moves)
    const chances = (l: Line) => (colour === 'b' ? l.first.win : 1 - l.first.win)
    if (move !== best) {
      const rival = await this.line([...earlier, best])
      const cost = { lost: s * (rival.first.lead - played.first.lead), before: chances(rival), after: chances(played) }
      const label = judgeGo(cost.lost, cost.before - cost.after)
      if (label !== 'good') {
        // the better move has to be better at the end of the lines too
        if (label === 'inaccuracy' || s * (rival.last.lead - played.last.lead) < 1) return null
        const found = between(go, colour, rival, played) ?? { kind: null, points: [] }
        const w = { ...found, colour, move, label, good: false, owner: otherStone(colour), line: played.moves, begins: otherStone(colour), better: best }
        let said = tell(go, w, cost)
        // no part of the board to speak of: what can be seen on it, such as stones in atari, but not what a glance expects
        if (!w.kind) await explainLast(this.settings, moves, this.think, (f) => (said = explain({ ...f, label, lost: cost.lost, before: cost.before, after: cost.after, swing: null }, false)))
        return { ...w, said }
      }
    }
    // after a pass, playing elsewhere would end the game
    if (earlier.at(-1) === 'pass') return null
    const away = await this.line([...earlier, 'pass'])
    const found = between(go, colour, played, away)
    if (!found) return null
    const w = { ...found, colour, move, label: move === best ? ('best' as const) : ('good' as const), good: true, owner: colour, line: away.moves, begins: otherStone(colour), better: null }
    return { ...w, said: tell(go, w, { lost: 0, before: 0, after: 0 }) }
  }
}

/** A line as numbers for the board, up to the first point played twice: a number can only stand once. */
export function numbered(go: Go, w: GoWhy, most = 9): { text: string; p: number; as: Stone }[] {
  const out: { text: string; p: number; as: Stone }[] = []
  for (const [i, m] of w.line.slice(0, most).entries()) {
    const p = go.parse(m)
    if (p === null || out.some((o) => o.p === p)) break
    out.push({ text: String(i + 1), p, as: i % 2 ? otherStone(w.begins) : w.begins })
  }
  return out
}
