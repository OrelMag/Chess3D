/**
 * Why a chess move is good or costly, in a sentence, from what stands on the board and from the engine's line. Only what
 * can be pointed at is said: a man left to be taken, a fork, a pin, a mate. Where nothing can be, there is no reason
 * rather than a doubtful one. No DOM.
 */
import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js'
import { isMate, mateIn } from './engine/stockfish.ts'
import { inDanger, MAN, PRICE, winsOn } from './rules.ts'

const other = (c: Color): Color => (c === 'w' ? 'b' : 'w')
const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight']
const listed = (a: string[]) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a.at(-1)}` : a[0])
const theMan = (c: Chess, s: Square) => (c.get(s)!.type === 'k' ? 'the king' : `the ${MAN[c.get(s)!.type]} on ${s}`)

/** The moves of an engine's line from a position, as far as they can be played. */
export function movesOf(fen: string, line: readonly string[]): Move[] {
  const c = new Chess(fen)
  const out: Move[] = []
  try {
    for (const m of line) out.push(c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }))
  } catch {
    // a line that stops fitting is used up to there
  }
  return out
}

/** What a side has gained once a line has come to rest: worth in pawns, the men it took and those it lost, and the moves it took. */
interface Gain {
  net: number
  won: PieceSymbol[]
  lost: PieceSymbol[]
  /** it made a queen, and the other side did not */
  queen: boolean
  line: Move[]
}
/** how many half-moves of a line are believed */
const FAR = 9
/**
 * What a line wins for a side, at the last point where nothing is taken for two moves running and no man stands to be
 * taken at once. The end of the line must not have given it back. Null when it never rests.
 */
export function gainOf(moves: readonly Move[], side: Color): Gain | null {
  const line = moves.slice(0, FAR)
  const won: PieceSymbol[] = []
  const lost: PieceSymbol[] = []
  let net = 0
  let rest: Gain | null = null
  /** half-moves up to the last man taken or pawn promoted: what comes after proves nothing more */
  let told = 1
  let queens = 0
  for (const [i, m] of line.entries()) {
    const sign = m.color === side ? 1 : -1
    if (m.captured) {
      net += sign * PRICE[m.captured]
      ;(m.color === side ? won : lost).push(m.captured)
    }
    if (m.captured || m.promotion) told = i + 1
    if (m.promotion) queens += sign
    if (m.promotion) net += sign * (PRICE[m.promotion] - 1)
    const quiet = !line.slice(i + 1, i + 3).some((n) => n.captured || n.promotion)
    // the men that went by turns in the last moves of a line may not all have gone yet
    const settled = i + 2 < line.length || !inDanger(new Chess(m.after)).some((s) => new Chess(m.after).get(s)!.color !== new Chess(m.after).turn())
    if (quiet && settled) rest = { net, won: [...won], lost: [...lost], queen: queens > 0, line: line.slice(0, told) }
  }
  return rest && { ...rest, net: Math.min(rest.net, net) }
}
const pawnsOf = (c: Chess, side: Color) => c.board().flat().reduce((n, p) => n + (p && p.type !== 'k' ? PRICE[p.type] * (p.color === side ? 1 : -1) : 0), 0)
/**
 * Whether what a line wins is sure enough to be told. A search five plies deeper no longer found one such gain in three,
 * those of a pawn and those won late in the line above all. Of a move's own praise less is believed (`far`, in half-moves,
 * for more than a pawn) than of a chance missed. The engine's own score for the side has to allow for the gain too.
 * A line without a score is one known to be right, such as a puzzle's.
 */
function sure(g: Gain, line: readonly Move[], side: Color, score: number | null, far: number): boolean {
  if (score === null) return true
  const after = pawnsOf(new Chess(line[0].before), side) + g.net
  return Math.max(-15, Math.min(15, score / 100)) - after >= -1.5 && g.line.length <= (g.net > 1.4 ? far : far / 2)
}
/** "a knight", "two pawns", "a rook for a knight" */
function spoils({ won, lost, queen }: Gain): string {
  if (queen) return 'a new queen'
  const left = [...lost]
  // men of the same kind on both sides cancel out
  const mine = won.filter((p) => {
    const i = left.findIndex((q) => PRICE[q] === PRICE[p])
    if (i < 0) return true
    left.splice(i, 1)
    return false
  })
  const count = (men: PieceSymbol[]) =>
    listed(
      (['q', 'r', 'b', 'n', 'p'] as const).flatMap((t) => {
        const n = men.filter((p) => p === t).length
        return n ? [n === 1 ? `a ${MAN[t]}` : `${NUMBER[n]} ${MAN[t]}s`] : []
      }),
    )
  return `${count(mine)}${left.length ? ` for ${count(left)}` : ''}`
}
const san = (line: readonly Move[]) => line.map((m) => m.san).join(' ')

/** The men a move attacks at once that cannot all be saved: two or more, the king among them or each worth taking. */
export function forkOf(m: Move): Square[] {
  const c = new Chess(m.after)
  // whoever forks and is taken for it has not forked
  if (winsOn(c, m.to) > 0) return []
  const mine = PRICE[c.get(m.to)!.type]
  const hit = c
    .board()
    .flat()
    .filter((p) => p && p.color !== m.color && c.attackers(p.square, m.color).includes(m.to))
    .filter((p) => p!.type === 'k' || PRICE[p!.type] > mine || (p!.type !== 'p' && !c.isAttacked(p!.square, p!.color)))
    .map((p) => p!.square)
  return hit.length > 1 ? hit.sort((a, b) => PRICE[c.get(b)!.type] - PRICE[c.get(a)!.type]) : []
}
/** The mate that the side not to move would give at once if it could, or null. A king in check has no time to be threatened. */
export function mateLooming(fen: string): string | null {
  const c = new Chess(fen)
  if (c.inCheck()) return null
  const [men, turn, castling] = fen.split(' ')
  try {
    return new Chess(`${men} ${turn === 'w' ? 'b' : 'w'} ${castling} - 0 1`).moves().find((m) => m.endsWith('#')) ?? null
  } catch {
    return null
  }
}
/** The man a move pins to its king, or null: the first two men on the mover's line are that man and the king. */
export function pinOf(m: Move): Square | null {
  const c = new Chess(m.after)
  const type = c.get(m.to)!.type
  const [f, r] = [m.to.charCodeAt(0) - 97, Number(m.to[1]) - 1]
  const ways = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].filter(([x, y]) => (type === 'q' ? true : type === 'r' ? !x || !y : type === 'b' ? !!x && !!y : false))
  for (const [x, y] of ways) {
    let first: Square | null = null
    for (let i = 1; i < 8; i++) {
      const [ff, rr] = [f + x * i, r + y * i]
      if (ff < 0 || ff > 7 || rr < 0 || rr > 7) break
      const s = `${String.fromCharCode(97 + ff)}${rr + 1}` as Square
      const p = c.get(s)
      if (!p) continue
      if (p.color === m.color) break
      if (!first) {
        // a pinned pawn is seldom news
        if (p.type === 'k' || p.type === 'p') break
        first = s
      } else {
        if (p.type === 'k') return first
        break
      }
    }
  }
  return null
}

/**
 * What a move is good for, as a sentence that begins with "It"; null when nothing plain can be said. `line` is what the
 * engine expects from the move on, the move itself first, and `score` its judgement for the side that moves.
 */
export function goodOf(m: Move, line: readonly Move[] = [], score: number | null = null, last?: Move): string | null {
  const before = new Chess(m.before)
  const after = new Chess(m.after)
  const them = other(m.color)
  if (after.isCheckmate()) return 'It is checkmate.'
  if (score !== null && isMate(score) && score > 0) return `It forces mate in ${mateIn(score)}.`
  if (m.promotion) return `It makes a ${MAN[m.promotion]}.`
  if (m.captured) {
    const at = m.isEnPassant() ? null : m.to
    const free = PRICE[m.captured] - winsOn(after, m.to)
    if (free >= 1) {
      const guarded = at && before.isAttacked(at, them)
      return `It takes the ${MAN[m.captured]}${at ? ` on ${at}` : ' in passing'}${guarded ? (PRICE[m.captured] > PRICE[m.piece] ? ', which is worth more than the man that takes it' : ' at a gain') : ', which nobody defends'}.`
    }
    if (last?.captured && last.to === m.to) return `It takes back on ${m.to}.`
  }
  const fork = forkOf(m)
  if (fork.length) return `It attacks ${listed(fork.map((s) => theMan(after, s)))} at once.`
  const gain = line.length ? gainOf(line, m.color) : null
  if (gain && gain.net >= 1 && gain.line.length > 1 && sure(gain, line, m.color, score, 4)) return `It ${gain.queen ? 'makes a queen' : `wins ${spoils(gain)}`}: ${san(gain.line)}.`
  // a man offered is good for more than what it threatens next, and what that is cannot be seen from here
  if (winsOn(after, m.to) > 0) return null
  const checkers = after.inCheck() ? after.attackers(after.findPiece({ type: 'k', color: them })[0], m.color) : []
  if (checkers.length && !checkers.includes(m.to)) return `It opens the way for a check from ${theMan(after, checkers[0])}.`
  const pinned = pinOf(m)
  if (pinned) return `It pins ${theMan(after, pinned)} to the king.`
  const [risk, still] = [inDanger(before), inDanger(after)]
  if (risk.includes(m.from) && !still.includes(m.to)) return `It brings ${m.captured ? `the ${MAN[m.piece]}` : `the ${MAN[m.piece]} on ${m.from}`} out of danger.`
  const saved = risk.filter((s) => s !== m.from && before.get(s)!.color === m.color && !still.includes(s) && after.get(s))
  if (saved.length) {
    const s = saved.sort((a, b) => PRICE[before.get(b)!.type] - PRICE[before.get(a)!.type])[0]
    if (after.attackers(s, m.color).includes(m.to)) return `It defends ${theMan(after, s)}, which could have been taken.`
    if (after.attackers(s, them).length < before.attackers(s, them).length) return `It shields ${theMan(after, s)}, which could have been taken.`
  }
  const threat = still.filter((s) => after.get(s)!.color === them && !risk.includes(s) && after.attackers(s, m.color).includes(m.to))
  if (threat.length) return `It threatens to take ${theMan(after, threat[0])}.`
  if (m.isKingsideCastle() || m.isQueensideCastle()) return 'It brings the king to safety and a rook into play.'
  const early = before.moveNumber() <= 12
  const home = m.color === 'w' ? '1' : '8'
  if (early && (m.piece === 'n' || m.piece === 'b') && m.from[1] === home && m.to[1] !== home) return `It brings a ${MAN[m.piece]} into play.`
  if (early && m.piece === 'p' && 'de'.includes(m.to[0]) && '45'.includes(m.to[1])) return 'It takes a share of the centre.'
  const pawns = after.findPiece({ type: 'p', color: 'w' }).concat(after.findPiece({ type: 'p', color: 'b' }))
  if (m.piece === 'r' && m.from[0] !== m.to[0] && !pawns.some((s) => s[0] === m.to[0])) return `It puts the rook on the open ${m.to[0]}-file.`
  if (m.piece === 'p') {
    const ahead = after.findPiece({ type: 'p', color: them }).some((s) => Math.abs(s.charCodeAt(0) - m.to.charCodeAt(0)) <= 1 && (m.color === 'w' ? s[1] > m.to[1] : s[1] < m.to[1]))
    if (!ahead) return 'It takes a passed pawn, which no pawn can stop, a step further.'
  }
  return null
}

/** What was wrong with a move, and what the better one does; either may have nothing plain to say. */
export interface Why {
  /** without giving the better move away */
  told: string | null
  better: string | null
}
/** What the engine saw: the line it expects from a position, and the score for the side that made the move in question. */
export interface Seen {
  line: readonly string[]
  score: number
}
/** Why a move was a fault. `before` begins with the better move; `after` with the answer to the one played. */
export function whyFault(m: Move, before: Seen, after: Seen, last?: Move): Why {
  const best = movesOf(m.before, before.line)
  const answer = movesOf(m.after, after.line)
  const better = best.length ? goodOf(best[0], best, before.score, last) : null
  return { told: costOf(m, before, best, after, answer), better }
}
function costOf(m: Move, before: Seen, best: Move[], after: Seen, answer: Move[]): string | null {
  const them = other(m.color)
  const reply = answer[0]
  if (reply && isMate(after.score) && after.score < 0) {
    const n = -mateIn(after.score)
    return n === 1 ? `It allows mate at once: ${reply.san}.` : `It allows mate in ${n}, beginning with ${reply.san}.`
  }
  if (isMate(before.score) && before.score > 0 && !(isMate(after.score) && after.score > 0)) return 'It lets a forced mate go.'
  // what the move itself took is set against what the answer takes
  const lost = reply ? gainOf([m, ...answer], them) : null
  if (reply && lost && lost.net >= 1) {
    const board = new Chess(m.after)
    if (reply.captured && winsOn(board, reply.to) > 0) {
      // the pawn just moved, though nothing stands where the other one goes
      if (reply.isEnPassant()) return `The pawn can be taken in passing: ${reply.san}.`
      const there = theMan(board, reply.to)
      if (reply.to === m.to) return `The ${MAN[m.promotion ?? m.piece]} can be taken there: ${reply.san}.`
      const was = new Chess(m.before)
      if (inDanger(was).includes(reply.to)) return `It leaves ${there} to be taken: ${reply.san}.`
      if (was.attackers(reply.to, m.color).includes(m.from)) return `The ${MAN[m.piece]} was guarding ${there}, which can now be taken: ${reply.san}.`
      return `It lets ${there} be taken: ${reply.san}.`
    }
    const fork = forkOf(reply)
    if (fork.length) return `It allows ${reply.san}, which attacks ${listed(fork.map((s) => theMan(new Chess(reply.after), s)))} at once.`
    // what is lost only later in the line was not lost one time in four when looked at further: the answer is told below
    if (lost.queen) return `It lets a pawn become a queen: ${san(lost.line.slice(1))}.`
  }
  const missed = gainOf(best, m.color)
  const kept = gainOf([m, ...answer], m.color)
  if (missed && missed.net >= 1 && missed.net - (kept?.net ?? 0) >= 1 && sure(missed, best, m.color, before.score, 6)) return `It misses a chance to ${missed.queen ? 'make a queen' : `win ${spoils(missed)}`}.`
  if (reply) {
    const pinned = pinOf(reply)
    if (pinned && new Chess(m.before).get(pinned) && !winsOn(new Chess(reply.after), reply.to)) return `It allows ${reply.san}, which pins ${theMan(new Chess(reply.after), pinned)} to the king.`
    const does = threatOf(reply)
    return `The best answer is ${reply.san}${does ? `, which ${does}` : ''}.`
  }
  return null
}
/** What an answer does at once that can be seen on the board, where nothing surer can be said of a costly move; or null. */
function threatOf(m: Move): string | null {
  const [before, after] = [new Chess(m.before), new Chess(m.after)]
  // a man that can be taken there threatens nothing plain
  if (m.promotion || winsOn(after, m.to) > 0) return null
  const them = other(m.color)
  if (after.inCheck()) return null
  const [risk, still] = [inDanger(before), inDanger(after)]
  const threat = still.filter((s) => after.get(s)!.color === them && !risk.includes(s) && after.attackers(s, m.color).includes(m.to))
  return threat.length ? `threatens to take ${theMan(after, threat[0])}` : null
}
