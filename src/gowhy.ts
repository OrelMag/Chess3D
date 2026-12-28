/**
 * Why a move of go is good or costly, for a player who learns: each position is played on by strong players' eyes after
 * the move and after the other choice (another point, or playing elsewhere), and what ends up in other hands is the
 * reason. A look at a glance finds many reasons that do not hold: only one that is still there at the end of both
 * lines is told, and otherwise nothing is. No DOM.
 */
import { Go, otherStone, type GoSettings, type GoSize, type Stone } from './go'
import type { Reading } from './engine/kata'
import type { Idea } from './goideas'
import { explain, explainLast, judgeGo, NAME, type GoLabel } from './goreview'

/** How far a line is played on. Twenty moves was what the reasons were checked with; under a dozen settles little. */
export const PLIES = { most: 20, least: 12 }
/** How far a stronger network plays on to confirm a reason, and the slowest look (in milliseconds) with which it is asked: two such lines, some four seconds. */
export const CONFIRM = 30
export const CONFIRM_LOOK = 65
/** How long a player who moves at once may be kept waiting, in milliseconds: for three lines, none of them ready. */
const PATIENCE = 6000
const LINES = 3
/** How many moves a line may have where a look takes `ms`, or 0 where that is too few to say anything. */
export const pliesFor = (ms: number) => {
  const n = Math.min(PLIES.most, Math.floor(PATIENCE / LINES / Math.max(1, ms)))
  return n < PLIES.least ? 0 : n
}

import { proverbFor, type ProverbId } from './proverbs'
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
  /** for a costly one: the points it cost, and how much of the winning chances */
  lost?: number
  fell?: number
  said: string
}
/**
 * Whether a costly move is worth stopping the game for. On a large board a game is long and mostly played once it is
 * decided, where the coach stopped at one move in five: there it stops for the chances, or for a big loss.
 */
export const worthStop = (size: GoSize, lost: number, fell: number) => size === 9 || fell >= 0.05 || lost >= 10

/** A move the player only asks about, beside the one strong players would make. */
export interface Trial {
  colour: Stone
  move: string
  label: GoLabel
  said: string
  /** what would follow it, the other side first */
  line: string[]
  /** the better move, where this one is not as good, and what would follow that */
  better: string | null
  betterLine: string[]
  /** the reason, with the points it is about, where one is sure */
  why: GoWhy | null
  /** the lines are still to be played on, when they are asked for (`playedOut`) */
  brief?: boolean
}
/** Of a move that was not made. */
const supposed = (said: string) => said.replace(/^This (cost|lowered)/, (_, w) => `It would ${w === 'cost' ? 'cost' : 'lower'}`).replace(/your chances are/i, (m) => (m[0] === 'Y' ? 'Your chances would be' : 'your chances would be'))

/** What to ask the player before a move that matters: the question, and a hint for who asks for one. */
export interface GoQuestion {
  colour: Stone
  best: string
  idea: Idea
  /** the empty points it is about, to be marked with the hint */
  points: number[]
  text: string
  hint: string
  /** a proverb that points to the move without naming its place, where one fits */
  proverb?: ProverbId
}
/** Strong players mostly agree on the move, and few of the player's level would find it. */
const SURE = 0.35
export const RARE = 0.25
/** How many moves the opening lasts, for the questions about it. */
const OPENING: Record<GoSize, number> = { 9: 12, 13: 24, 19: 40 }
/** How much nearer the stones one move must be than another to call it so: on a large board a line more or less is nothing. */
const APART: Record<GoSize, number> = { 9: 1, 13: 2, 19: 3 }

const blacks = (go: Go, r: Reading) => {
  const s = go.turn === 'b' ? 1 : -1
  return { lead: s * r.lead, win: go.turn === 'b' ? r.win : 1 - r.win, own: r.ownership.map((x) => s * x) }
}

type Changed = { kind: keyof typeof ASK; points: number[] }
/** How few points are a reason: two stones, or three empty points. */
const FEWEST = { 'own stones': 2, 'their stones': 2, area: 3 }

/**
 * The connected parts of the board that are the mover's in one world and not in the other, the largest first, and of
 * each the points that pass the test: played on, they are the mover's in the one line and the other side's in the other.
 * They are looked for at the first look; `wide`, at the end of the lines, where more is settled and more is chance, so
 * that what is found so has to be confirmed.
 */
function changes(go: Go, colour: Stone, better: Line, worse: Line, wide = false): { sum: number; found: Changed | null }[] {
  const s = colour === 'b' ? 1 : -1
  const least = wide ? 1 : 0.6
  const lost = better.first.own.map((x, p) => {
    const early = s * (x - worse.first.own[p])
    return !wide ? early : early > 0.15 ? s * (better.last.own[p] - worse.last.own[p]) : 0
  })
  const seen = new Set<number>()
  const parts: { points: number[]; sum: number }[] = []
  for (let p = 0; p < lost.length; p++) {
    if (seen.has(p) || lost[p] < least) continue
    const points = [p]
    seen.add(p)
    for (let i = 0; i < points.length; i++)
      for (const q of go.around(points[i]))
        if (!seen.has(q) && lost[q] >= least) {
          seen.add(q)
          points.push(q)
        }
    const sum = points.reduce((a, q) => a + lost[q], 0)
    if (sum >= 3) parts.push({ points, sum })
  }
  return parts
    .sort((a, b) => b.sum - a.sum)
    .map(({ points: all, sum }) => {
      const own = all.filter((p) => go.at(p) === colour)
      const theirs = all.filter((p) => go.at(p) === otherStone(colour))
      const kind = own.length >= 2 && own.length >= theirs.length ? 'own stones' : theirs.length >= 2 ? 'their stones' : 'area'
      const claimed = kind === 'own stones' ? own : kind === 'their stones' ? theirs : all.filter((p) => !go.at(p))
      const points = claimed.filter((p) => s * better.last.own[p] > 0.2 && s * worse.last.own[p] < -0.2)
      return { sum, found: points.length >= FEWEST[kind] ? { kind, points } : null }
    })
}
/** The largest part that changes hands, or null where it does not pass the test. */
const between = (go: Go, colour: Stone, better: Line, worse: Line): Changed | null => changes(go, colour, better, worse)[0]?.found ?? null

/** The point of a part that lies nearest its middle, to name it by. */
function middle(go: Go, points: number[]): string {
  const at = points.map((p) => go.xy(p))
  const [mx, my] = [0, 1].map((k) => at.reduce((s, q) => s + q[k], 0) / at.length)
  const far = (q: number[]) => (q[0] - mx) ** 2 + (q[1] - my) ** 2
  return go.name(points[at.reduce((b, q, i) => (far(q) < far(at[b]) ? i : b), 0)])
}

const apart = (go: Go, p: number, q: number) => {
  const [[ax, ay], [bx, by]] = [go.xy(p), go.xy(q)]
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by))
}
/** How much of a line the board shows. */
const SHOWN = 9
/**
 * Whether play comes to these points: on a large board some stones far from it all may change hands by the way, and
 * are not what a move cost.
 */
const reached = (go: Go, points: number[], moves: string[]) => moves.some((m) => m !== 'pass' && points.some((p) => apart(go, p, go.parse(m)!) <= 2))
/** The question for a position, from what the better move wins over the one the level would play; null where there is nothing sure to ask. */
function question(go: Go, best: number, usual: number, found: ReturnType<typeof between>): { idea: Idea; text: string } | null {
  const them = NAME[otherStone(go.turn)]
  if (found?.kind === 'own stones') return { idea: 'own stones', text: 'Some of your stones are in danger. Which, and how do you help them?' }
  if (found?.kind === 'their stones') return { idea: 'their stones', text: `Some of ${them}’s stones are weak. Which, and where do you play against them?` }
  if (go.last >= 0 && apart(go, usual, go.last) <= 2 && apart(go, best, go.last) > 3) return { idea: 'answer', text: `Must you answer ${them}’s last move, or is there something bigger?` }
  if (found) return { idea: 'area', text: 'A part of the board is still open to both. Where, and who gets there first?' }
  if (go.moves.length >= OPENING[go.size]) return null
  // the opening, where nothing changes hands yet: what sets the two moves apart on the board
  const height = (p: number) => Math.min(...go.xy(p).flatMap((v) => [v, go.size - 1 - v])) + 1
  if (height(usual) <= 2 && height(best) >= 3) return { idea: 'height', text: 'Low stones gain little this early. Where does one stand higher?' }
  const room = (p: number) => Math.min(...[...go.board.keys()].filter((q) => go.board[q]).map((q) => apart(go, p, q)))
  const nearer = room(usual) - room(best)
  if (nearer <= -APART[go.size]) return { idea: 'room', text: 'Where is there more room, further from the stones?' }
  // on 9×9 every move is near the stones; elsewhere the better one has to be, for them to meet there
  if (nearer >= APART[go.size] && (go.size === 9 || room(best) <= 2)) return { idea: 'contact', text: 'This is no time to play far away. Where do the stones meet?' }
  return null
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
    // in a game all but decided the network may see them a little better after a move that lost points
    const chances = Math.round(cost.before * 100) <= Math.round(cost.after * 100) ? '' : `your chances are ${percent(cost.after)}, and ${percent(cost.before)} with the best move`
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

/** The same from a look before the move, one after it and one after the better move, for devices too slow to play lines on. */
export async function weighQuickly(settings: GoSettings, moves: readonly string[], think: (go: Go) => Promise<Reading>): Promise<Trial> {
  let said = ''
  const m = await explainLast(settings, moves, think, (f) => (said = explain(f, false)))
  const better = m.label === 'best' || m.label === 'good' ? null : m.better
  return { colour: m.colour, move: m.move, label: m.label, said: supposed(said), line: [], better, betterLine: [], why: null, brief: true }
}
/** How strong players would go on after these moves, for a few more. */
export async function playedOut(settings: GoSettings, moves: readonly string[], think: (go: Go) => Promise<Reading>, most = 6): Promise<string[]> {
  const go = new Go(settings)
  for (const m of moves) if (!go.play(m)) throw new Error(`${m} could not be played`)
  const line: string[] = []
  while (line.length < most && !go.counting && !go.result) {
    const { move } = (await think(go)).moves[0]
    if (move === 'pass' || !go.play(move)) break
    line.push(go.moves.at(-1)!)
  }
  return line
}

/** Finds the reasons in one game. Lines are kept, so that those worked out while the player thinks are there at once. */
export class WhyReader {
  private lines = new Map<string, Promise<Line>>()
  /** the first choice in the position last asked about */
  private choice: { key: string; best: Promise<string>; sure: number } | null = null
  private stopped = false
  constructor(
    readonly settings: GoSettings,
    private think: (go: Go) => Promise<Reading>,
    /** how far lines go: a device's speed is only known once the network has run */
    private plies: () => number,
    /** a stronger network to confirm a reason with, where the device has one that is fast enough */
    private judge: () => ((go: Go) => Promise<Reading>) | null = () => null,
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
    // a move, its rivals and elsewhere, for the last few turns
    if (this.lines.size > 12) this.lines.delete(this.lines.keys().next().value!)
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

  /** Of the points a reason is about, those that still change hands when the stronger network plays both choices on; null where most do not. */
  private async confirmed(judge: (go: Go) => Promise<Reading>, colour: Stone, better: readonly string[], worse: readonly string[], found: Changed): Promise<Changed | null> {
    const ends: Float32Array[] = []
    for (const moves of [better, worse]) {
      const go = this.at(moves)
      let r = await judge(go)
      for (let i = 0; i < CONFIRM && r.moves[0].move !== 'pass'; i++) {
        if (this.stopped) throw new Error('The game was left')
        go.play(r.moves[0].move)
        r = await judge(go)
      }
      ends.push(blacks(go, r).own)
    }
    const s = colour === 'b' ? 1 : -1
    const points = found.points.filter((p) => s * ends[0][p] > 0.2 && s * ends[1][p] < -0.2)
    return points.length >= Math.max(FEWEST[found.kind], found.points.length / 2) ? { ...found, points } : null
  }

  private best(go: Go): Promise<string> {
    const key = go.moves.join(' ')
    if (this.choice?.key === key) return this.choice.best
    const choice: { key: string; sure: number; best: Promise<string> } = { key, sure: 0, best: this.think(go).then(({ moves: [{ move, p }] }) => ((choice.sure = p), move === 'pass' ? 'pass' : go.name(move))) }
    this.choice = choice
    choice.best.catch(() => (this.choice = null))
    return choice.best
  }

  /** Works out ahead, while the player thinks, what the next move will be measured against. */
  async prepare(moves: readonly string[]): Promise<void> {
    if (!this.plies()) return
    const best = await this.best(this.at(moves))
    if (best === 'pass') return
    await this.line([...moves, best])
    if (moves.at(-1) !== 'pass') await this.line([...moves, 'pass'])
  }

  /** What to ask before the next move, seen beside the eyes of the player's own level; null where the move matters little or is easily found. */
  async ask(moves: readonly string[], level: (go: Go) => Promise<Reading>): Promise<GoQuestion | null> {
    if (!this.plies() || moves.at(-1) === 'pass') return null
    const go = this.at(moves)
    const best = await this.best(go)
    if (best === 'pass' || this.choice!.sure < SURE) return null
    const point = go.parse(best)!
    const r = await level(go)
    const usual = r.moves[0].move
    if (usual === 'pass' || usual === point || (r.moves.find((m) => m.move === point)?.p ?? 0) >= RARE) return null
    const [good, other] = [await this.line([...moves, best]), await this.line([...moves, go.name(usual)])]
    const s = go.turn === 'b' ? 1 : -1
    const chances = (l: Line) => (go.turn === 'b' ? l.first.win : 1 - l.first.win)
    const [won, points, later] = [chances(good) - chances(other), s * (good.first.lead - other.first.lead), s * (good.last.lead - other.last.lead)]
    if (judgeGo(points, won) === 'good' || later < 1) return null
    // of the questions that KataGo found to be about less than a point, each was about fewer points or chances than this
    if (won < 0.1 && Math.min(points, later) < 3) return null
    // as for a costly move: not about stones that play never comes near
    const changed = between(go, go.turn, good, other)
    const found = changed && reached(go, changed.points, [best, go.name(usual), ...other.moves.slice(0, SHOWN)]) ? changed : null
    const asked = question(go, point, usual, found)
    if (!asked) return null
    const hint = found ? `Look around ${middle(go, found.points)}.` : `Strong players would play somewhere on the ${best[0]} line.`
    const proverb = proverbFor({ go, move: go.name(usual), best, reply: other.moves[0], kind: found?.kind ?? null, points: found?.points, hint: true })?.id
    return { colour: go.turn, best, points: found?.points.filter((p) => !go.board[p]) ?? [], ...asked, hint, ...(proverb ? { proverb } : {}) }
  }

  /** Whether the last of `moves` was as good as strong players' first choice, or nearly: on a large board several often are. */
  async sound(moves: readonly string[]): Promise<boolean> {
    if (!moves.length || moves.at(-1) === 'pass' || !this.plies()) return false
    const earlier = moves.slice(0, -1)
    const go = this.at(earlier)
    const best = await this.best(go)
    if (best === moves.at(-1)) return true
    if (best === 'pass') return false
    const [rival, played] = [await this.line([...earlier, best]), await this.line(moves)]
    const s = go.turn === 'b' ? 1 : -1
    return judgeGo(s * (rival.first.lead - played.first.lead), s * (rival.first.win - played.first.win)) === 'good'
  }

  /** Weighs the last of `moves`, which the player only thinks of, against the best move there. Something is said of every move. */
  async weigh(moves: readonly string[]): Promise<Trial> {
    const move = moves.at(-1)!
    // too slow to play lines on: what a few looks tell
    if (!this.plies()) return weighQuickly(this.settings, moves, this.think)
    const earlier = moves.slice(0, -1)
    const go = this.at(earlier)
    const colour = go.turn
    const s = colour === 'b' ? 1 : -1
    const best = await this.best(go)
    const why = await this.why(moves)
    const played = await this.line(moves)
    const trial = { colour, move, line: played.moves, better: null, betterLine: [] as string[], why }
    // the coach's advice for every turn has no place in an answer
    const reason = why ? why.said.replace(/ ?Ask each turn:.*$/, '') : ''
    if (move === best) return { ...trial, label: 'best', said: `Strong players would play here too. ${reason}`.trim() }
    if (best === 'pass') return { ...trial, label: 'good', said: 'Strong players would pass: there is nothing left to win.' }
    const rival = await this.line([...earlier, best])
    const chances = (l: Line) => (colour === 'b' ? l.first.win : 1 - l.first.win)
    const cost = { lost: s * (rival.first.lead - played.first.lead), before: chances(rival), after: chances(played) }
    const label = judgeGo(cost.lost, cost.before - cost.after)
    if (why && !why.good) return { ...trial, label, said: supposed(reason), better: best, betterLine: rival.moves }
    if (label === 'good') return { ...trial, label, said: `As good as strong players’ first choice, or nearly. ${reason}`.trim() }
    const other = { better: best, betterLine: rival.moves }
    if (s * (rival.last.lead - played.last.lead) < 1) return { ...trial, ...other, why: null, label: 'good', said: 'At first sight a little worse than the best move, but played on, the two come out about the same.' }
    return { ...trial, ...other, why: null, label, said: supposed(tell(go, { kind: null, points: [], colour, move, label, good: false, owner: otherStone(colour), line: [], begins: otherStone(colour), better: best }, cost)) }
  }

  /** What there is to say of the last of `moves`: its cost, and the reason where one holds. Null where nothing is sure. */
  async why(moves: readonly string[]): Promise<GoWhy | null> {
    const move = moves.at(-1)
    // without a line to check them with, no reason is sure
    if (!move || !this.plies()) return null
    const earlier = moves.slice(0, -1)
    // a second pass ends the game: nothing is played on after it
    if (move === 'pass' && earlier.at(-1) === 'pass') return null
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
        const near = (c: Changed | null): c is Changed => !!c && reached(go, c.points, [move, best, ...played.moves.slice(0, SHOWN)])
        const judge = this.judge()
        let changed: Changed | null = null
        if (judge) {
          // on the larger boards more is looked for where it can be confirmed: on 9×9 what it found held less often. A network that fails leaves only the cost
          const wide = changes(go, colour, rival, played, go.size > 9).map((c) => c.found).find(near)
          if (wide) changed = await this.confirmed(judge, colour, [...earlier, best], moves, wide).catch(() => null)
        } else {
          const c = between(go, colour, rival, played)
          if (near(c)) changed = c
        }
        const found = changed ?? { kind: null, points: [] }
        const w = { ...found, colour, move, label, good: false, owner: otherStone(colour), line: played.moves, begins: otherStone(colour), better: best, lost: cost.lost, fell: cost.before - cost.after }
        let said = tell(go, w, cost)
        // no part of the board to speak of: what can be seen on it, such as stones in atari, but not what a glance expects
        if (!w.kind) await explainLast(this.settings, moves, this.think, (f) => (said = explain({ ...f, label, lost: cost.lost, before: cost.before, after: cost.after, swing: null }, false)))
        return { ...w, said }
      }
    }
    // a pass is playing elsewhere itself; after one, playing elsewhere would end the game
    if (move === 'pass' || earlier.at(-1) === 'pass') return null
    const away = await this.line([...earlier, 'pass'])
    const seen = between(go, colour, played, away)
    const judge = seen && this.judge()
    // one in seven is not so when the stronger network plays on
    const found = judge ? await this.confirmed(judge, colour, moves, [...earlier, 'pass'], seen).catch(() => null) : seen
    if (!found) return null
    const w = { ...found, colour, move, label: move === best ? ('best' as const) : ('good' as const), good: true, owner: colour, line: away.moves, begins: otherStone(colour), better: null }
    return { ...w, said: tell(go, w, { lost: 0, before: 0, after: 0 }) }
  }
}

/** A line as numbers for the board, up to the first point played twice: a number can only stand once. */
export function numbered(go: Go, w: Pick<GoWhy, 'line' | 'begins'>, most = SHOWN): { text: string; p: number; as: Stone }[] {
  const out: { text: string; p: number; as: Stone }[] = []
  for (const [i, m] of w.line.slice(0, most).entries()) {
    const p = go.parse(m)
    if (p === null || out.some((o) => o.p === p)) break
    out.push({ text: String(i + 1), p, as: i % 2 ? otherStone(w.begins) : w.begins })
  }
  return out
}
