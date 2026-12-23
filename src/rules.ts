/**
 * The rules aide: why a move is not allowed, how the man in question moves, and what the rules say about the position
 * on the board now. No DOM.
 */
import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js'

export const MAN: Record<PieceSymbol, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
const SIDE: Record<Color, string> = { w: 'White', b: 'Black' }
const other = (c: Color): Color => (c === 'w' ? 'b' : 'w')
const file = (s: string) => s.charCodeAt(0) - 97
const rank = (s: string) => Number(s[1]) - 1
const square = (f: number, r: number) => `${String.fromCharCode(97 + f)}${r + 1}` as Square

/** How each man moves, and what else there is to know of it. */
export const MOVES: Record<PieceSymbol, { how: string; more: string; worth: string }> = {
  p: { how: 'One square straight ahead, or two from where it began. It takes one square diagonally ahead, never straight.', more: 'On the last rank it becomes a queen, rook, bishop or knight at once. It never goes back.', worth: 'Worth 1' },
  n: { how: 'Two squares straight and one to the side, like the letter L.', more: 'It is the only man that jumps over others, and it changes the colour of its square with every move.', worth: 'Worth 3' },
  b: { how: 'Diagonally, as far as the way is free.', more: 'It stays on one colour of square for the whole game.', worth: 'Worth 3' },
  r: { how: 'Along ranks and files, as far as the way is free.', more: 'It also takes part in castling.', worth: 'Worth 5' },
  q: { how: 'As a rook and as a bishop: straight or diagonally, as far as the way is free.', more: 'The strongest man there is.', worth: 'Worth 9' },
  k: { how: 'One square in any direction, never onto a square the other side attacks.', more: 'Once in a game he may castle: two squares towards a rook, which then hops over him.', worth: 'Beyond price' },
}

/** The squares between two on one line, or null when they share none. */
function between(from: string, to: string): Square[] | null {
  const [df, dr] = [file(to) - file(from), rank(to) - rank(from)]
  if (df && dr && Math.abs(df) !== Math.abs(dr)) return null
  const n = Math.max(Math.abs(df), Math.abs(dr))
  return Array.from({ length: Math.max(0, n - 1) }, (_, i) => square(file(from) + Math.sign(df) * (i + 1), rank(from) + Math.sign(dr) * (i + 1)))
}
const named = (c: Chess, s: Square) => {
  const p = c.get(s)!
  return `${SIDE[p.color].toLowerCase()} ${MAN[p.type]} on ${s}`
}
const kingOf = (c: Chess, side: Color) => c.findPiece({ type: 'k', color: side })[0]

/** Whether the king and a rook still have the right to castle, and if not now, why. Null when castling that way is allowed. */
export function castlingTrouble(c: Chess, side: Color, long: boolean): string | null {
  const r = side === 'w' ? 0 : 7
  const king = square(4, r)
  const rights = c.getCastlingRights(side)
  if (!(long ? rights.q : rights.k)) return kingOf(c, side) !== king ? 'the king has moved' : 'the king or that rook has moved before'
  const way = (long ? [1, 2, 3] : [5, 6]).map((f) => square(f, r))
  const blocked = way.find((s) => c.get(s))
  if (blocked) return `the ${named(c, blocked)} is in the way`
  if (c.isAttacked(king, other(side))) return 'the king is in check'
  const crossed = (long ? [3, 2] : [5, 6]).map((f) => square(f, r)).find((s) => c.isAttacked(s, other(side)))
  return crossed ? `the king would ${file(crossed) === (long ? 2 : 6) ? 'end on' : 'cross'} ${crossed}, which is attacked` : null
}

/** Why the man on `from` may not go to `to`, in a sentence or two; null when it may, or when there is nothing to say. */
export function whyNot(c: Chess, from: string, to: string): string | null {
  const p = c.get(from as Square)
  if (!p || from === to) return null
  const me = c.turn()
  if (p.color !== me) return `It is ${SIDE[me]}’s move, and that is a ${SIDE[p.color].toLowerCase()} ${MAN[p.type]}.`
  if (c.moves({ square: from as Square, verbose: true }).some((m) => m.to === to)) return null
  const there = c.get(to as Square)
  const man = `The ${MAN[p.type]}`
  const [df, dr] = [file(to) - file(from), rank(to) - rank(from)]
  const ahead = me === 'w' ? 1 : -1
  if (there?.color === me && !(p.type === 'k' && Math.abs(df) > 1)) return `Your own ${MAN[there.type]} stands on ${to}. Only the other side’s men can be taken.`

  if (p.type === 'k' && !dr && Math.abs(df) >= 2 && rank(from) === (me === 'w' ? 0 : 7) && file(from) === 4) {
    const trouble = castlingTrouble(c, me, df < 0)
    return trouble ? `You cannot castle that way: ${trouble}.` : `To castle, move the king two squares, to ${square(df < 0 ? 2 : 6, rank(from))}.`
  }
  const way = between(from, to)
  let shape = false
  if (p.type === 'n') shape = Math.abs(df * dr) === 2
  else if (p.type === 'k') shape = Math.max(Math.abs(df), Math.abs(dr)) === 1
  else if (p.type === 'b') shape = !!way && !!df && !!dr
  else if (p.type === 'r') shape = !!way && (!df || !dr)
  else if (p.type === 'q') shape = !!way
  else {
    if (Math.sign(dr) === -ahead) return 'Pawns only go forward.'
    if (!df && there) return `A pawn cannot take straight ahead, and the ${named(c, to as Square)} is in its way. It takes one square diagonally.`
    if (!df && dr === 2 * ahead && rank(from) !== (me === 'w' ? 1 : 6)) return 'A pawn may go two squares only from where it began.'
    if (Math.abs(df) === 1 && dr === ahead && !there) return 'A pawn goes diagonally only when it takes something there.'
    shape = !df && (dr === ahead || dr === 2 * ahead)
  }
  if (!shape) return `${man} does not move like that. ${MOVES[p.type].how}`
  const blocked = p.type === 'n' ? undefined : way?.find((s) => c.get(s))
  if (blocked) return `The ${named(c, blocked)} is in the way. ${p.type === 'p' ? 'A pawn' : man} cannot jump.`

  // it moves like that, and the way is free: so the king is what forbids it
  const king = kingOf(c, me)
  if (p.type === 'k') return `The king may not go to ${to}: ${attackers(c, from, to, me)} attacks it.`
  if (c.isAttacked(king, other(me))) return `Your king is in check from the ${c.attackers(king, other(me)).map((s) => named(c, s)).join(' and the ')}. You have to deal with that first.`
  return `That would leave your king in check from ${attackers(c, from, to, me)}: your ${MAN[p.type]} is pinned.`
}
const SQUARES = Array.from({ length: 64 }, (_, i) => square(i % 8, i >> 3))
/** Why a man of the side to move has no move at all; null when it has one, or is not theirs. */
export function whyStuck(c: Chess, from: string): string | null {
  const p = c.get(from as Square)
  if (p?.color !== c.turn() || c.moves({ square: from as Square, verbose: true }).length) return null
  const said = SQUARES.map((to) => whyNot(c, from, to))
  const king = said.find((s) => s && /pinned|^Your king is in check/.test(s))
  if (king) return king
  return p.type === 'k' ? 'The king has nowhere to go: every square beside him is taken or attacked.' : `The ${MAN[p.type]} cannot move yet: ${p.type === 'n' ? 'every square it could jump to is taken by your own men' : 'its way is blocked on every side'}.`
}
/** What a move that is allowed still has to say, when men on `from` can go to `to`: which of them, or what the pawn becomes. */
function unclear(c: Chess, from: string[], to: string): string | null {
  const moves = c.moves({ verbose: true }).filter((m) => from.includes(m.from) && m.to === to)
  if (!moves.length) return null
  const names = moves.map((m) => m.san.replace(/[+#]/g, ''))
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} or ${names.at(-1)}` : names[0]
  if (moves[0].promotion) return `Say what the pawn becomes: ${list}.`
  return moves.length > 1 ? `More than one ${MAN[moves[0].piece]} can go to ${to}: type ${list}.` : `Type that move as ${list}.`
}
/** Why a move written as Nf3, e2e4 or O-O is not allowed; null when it cannot be read. */
export function whyNotTyped(c: Chess, text: string): string | null {
  const r = c.turn() === 'w' ? '1' : '8'
  if (/^[O0o]-?[O0o](-?[O0o])?[+#]?$/.test(text)) return whyNot(c, `e${r}`, `${/^[O0o]-?[O0o]-?[O0o]/.test(text) ? 'c' : 'g'}${r}`) ?? 'You cannot castle: the king has left his square.'
  const squares = /^([a-h][1-8])-?([a-h][1-8])[qrbn]?$/i.exec(text)
  if (squares) return whyNot(c, squares[1].toLowerCase(), squares[2].toLowerCase()) ?? unclear(c, [squares[1].toLowerCase()], squares[2].toLowerCase())
  const m = /^([NBRQK])?([a-h])?([1-8])?x?([a-h][1-8])(=?[QRBN])?[+#]?$/.exec(text)
  if (!m) return null
  const type = (m[1]?.toLowerCase() ?? 'p') as PieceSymbol
  const men = c.findPiece({ type, color: c.turn() }).filter((s) => (!m[2] || s[0] === m[2]) && (!m[3] || s[1] === m[3]))
  if (!men.length) return `You have no such ${MAN[type]}.`
  const open = unclear(c, men, m[4])
  if (open) return open
  // what holds back the man that could nearly go there says more than how the others move; a pawn is meant to stay on its file
  const said = men.map((s) => whyNot(c, s, m[4])).filter((s): s is string => !!s)
  return said.find((s) => !/does not move like that|only go forward|goes diagonally only/.test(s)) ?? (men.length === 1 ? said[0] : `No ${MAN[type]} of yours can go to ${m[4]}. ${MOVES[type].how}`) ?? null
}
/** Which man would attack the king once `from` has gone to `to`. */
function attackers(c: Chess, from: string, to: string, me: Color): string {
  const after = new Chess(c.fen(), { skipValidation: true })
  const p = after.remove(from as Square)!
  after.remove(to as Square)
  after.put(p, to as Square)
  const by = after.attackers(kingOf(after, me), other(me))[0]
  return by ? `the ${named(after, by)}` : 'the other side'
}

export interface Fact {
  title: string
  text: string
  /** it bears on this very move */
  urgent?: boolean
}
/** What the rules say about the position now, what matters most first. */
export function factsOf(c: Chess, history: readonly Move[]): Fact[] {
  const me = c.turn()
  const king = kingOf(c, me)
  const facts: Fact[] = []
  const moves = c.moves({ verbose: true })
  if (c.isCheckmate()) return [{ title: 'Checkmate', text: `${SIDE[me]}’s king is attacked and has no way out. ${SIDE[other(me)]} has won.`, urgent: true }]
  if (c.isStalemate()) return [{ title: 'Stalemate', text: `${SIDE[me]} has no move and is not in check: a draw.`, urgent: true }]
  if (c.isInsufficientMaterial()) return [{ title: 'A draw', text: 'Neither side has enough men left to give checkmate.', urgent: true }]
  if (c.inCheck()) {
    const by = c.attackers(king, other(me))
    const ways = [
      moves.some((m) => m.piece === 'k') && 'move the king',
      moves.some((m) => m.piece !== 'k' && !m.captured) && 'put something in between',
      moves.some((m) => m.piece !== 'k' && m.captured) && 'take the attacker',
    ].filter(Boolean) as string[]
    const said = ways.length > 1 ? `${ways.slice(0, -1).join(', ')} or ${ways.at(-1)}` : ways[0]
    facts.push({ title: 'Check', text: `${SIDE[me]}’s king is attacked by the ${by.map((s) => named(c, s)).join(' and the ')}. ${SIDE[me]} has to ${said}.`, urgent: true })
  }
  const passing = moves.find((m) => m.isEnPassant())
  if (passing) facts.push({ title: 'In passing', text: `The pawn on ${passing.from} may take the one that has just gone two squares, by moving to ${passing.to}. Only now, not later.`, urgent: true })
  const promotes = moves.find((m) => m.promotion)
  if (promotes) facts.push({ title: 'Promotion', text: `The pawn on ${promotes.from} can become a queen, rook, bishop or knight.`, urgent: true })
  const sides = ([false, true] as const).map((long) => ({ long, trouble: castlingTrouble(c, me, long) }))
  const can = sides.filter((s) => !s.trouble)
  const rights = c.getCastlingRights(me)
  if (can.length) facts.push({ title: 'Castling', text: `${SIDE[me]} can castle ${can.map((s) => (s.long ? 'on the queen’s side' : 'on the king’s side')).join(' or ')}: move the king two squares that way.` })
  else if (rights.k || rights.q) facts.push({ title: 'Castling', text: `${SIDE[me]} may still castle, but not now: ${sides.find((s) => (s.long ? rights.q : rights.k))!.trouble}.` })
  else facts.push({ title: 'Castling', text: `${SIDE[me]} can no longer castle: ${sides[0].trouble}.` })
  const quiet = Number(c.fen().split(' ')[4])
  if (quiet >= 40) facts.push({ title: 'Fifty moves', text: `${Math.floor(quiet / 2)} moves have gone by without a pawn moving or anything taken. At fifty the game is a draw.` })
  const key = (fen: string) => fen.split(' ').slice(0, 4).join(' ')
  const now = key(c.fen())
  if (history.length && history.filter((m) => key(m.after) === now).length + (key(history[0].before) === now ? 1 : 0) === 2)
    facts.push({ title: 'Repetition', text: 'This position has come up twice. The third time, the game is a draw.' })
  return facts
}

// ---- men in danger ---------------------------------------------------------------
export const PRICE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }
/** What the side to move wins by taking on a square, when each side takes back with its cheapest man or stops. */
export function winsOn(c: Chess, at: Square): number {
  const takes = c.moves({ verbose: true }).filter((m) => m.to === at && m.captured)
  if (!takes.length) return 0
  const cheapest = takes.reduce((a, b) => (PRICE[b.piece] < PRICE[a.piece] ? b : a))
  c.move(cheapest)
  const won = PRICE[cheapest.captured!] - winsOn(c, at)
  c.undo()
  return Math.max(0, won)
}
/**
 * The men of both sides that the other side can take at a gain: with nobody to take back, or for one worth less. Those
 * of the side to move are judged as if it did nothing about them.
 */
export function inDanger(c: Chess): Square[] {
  const [men, turn, castling, , ...counts] = c.fen().split(' ')
  return (['w', 'b'] as const).flatMap((taker) => {
    const board = new Chess(taker === turn ? c.fen() : [men, taker, castling, '-', ...counts].join(' '), { skipValidation: true })
    // one look at all moves finds the men that can be taken at all, and most cannot
    const taken = new Set(board.moves({ verbose: true }).flatMap((m) => (m.captured && !m.isEnPassant() ? [m.to] : [])))
    return [...taken].filter((s) => board.get(s)?.type !== 'k' && winsOn(board, s) > 0)
  })
}
