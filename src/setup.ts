/** Reads a position (FEN) or a game (PGN) that was pasted or opened. No DOM, no pixels. */
import { Chess, DEFAULT_POSITION, validateFen, type Color, type Square } from 'chess.js'
import { endingOf, type Result } from './game.ts'

export interface Setup {
  /** where the game began, when that is not the usual position */
  start?: string
  /** moves already made, as from and to squares */
  moves: string[]
  /** set when the game is over */
  result: Result | null
  /** what the file says about the game: players, event, date */
  record?: Record<string, string>
  turn: Color
  /** how many games the text holds; the first one is read */
  games: number
}

const RANKS = /^[1-8pnbrqk]+(\/[1-8pnbrqk]+){7}$/i

/** Brings a position into order, or says in plain words why nobody can play it. */
export function cleanFen(text: string): string {
  const [men, turn = 'w', castling = '-', passant = '-', half = '0', full = '1'] = text.trim().split(/\s+/)
  if (!RANKS.test(men)) throw new Error('This is not a complete position.')
  const of = (color: Color) => {
    const all = men.replace(color === 'w' ? /[^A-Z]/g : /[^a-z]/g, '').toLowerCase()
    return { all, count: (type: string) => all.split(type).length - 1 }
  }
  for (const [color, name] of [['w', 'White'], ['b', 'Black']] as const) {
    const { all, count } = of(color)
    if (count('k') !== 1) throw new Error(`${name} needs exactly one king.`)
    const promoted = [['q', 1], ['r', 2], ['b', 2], ['n', 2]].reduce((n, [type, usual]) => n + Math.max(0, count(type as string) - (usual as number)), 0)
    if (all.length > 16 || count('p') + promoted > 8) throw new Error(`${name} has more pieces than a game can give.`)
  }
  if (/p/i.test(men.split('/')[0] + men.split('/')[7])) throw new Error('A pawn cannot stand on the first or last rank.')

  const bare = `${men} ${turn} - - ${/^\d+$/.test(half) ? half : 0} ${/^[1-9]\d*$/.test(full) ? full : 1}`
  if (!validateFen(bare).ok) throw new Error('This is not a complete position.')
  const chess = new Chess(bare)
  const on = (square: string, type: string, color: Color) => {
    const p = chess.get(square as Square)
    return p?.type === type && p.color === color
  }
  // chess.js believes whatever the text says, and would castle with a rook that is not there
  const rights = [...'KQkq'].filter((c) => {
    const [color, rank]: [Color, number] = c < 'a' ? ['w', 1] : ['b', 8]
    return castling.includes(c) && on(`e${rank}`, 'k', color) && on(`${/k/i.test(c) ? 'h' : 'a'}${rank}`, 'r', color)
  })
  const [file, rank] = passant
  const ahead = turn === 'w' ? ['6', '5', '7'] : ['3', '4', '2']
  const passed =
    /^[a-h]$/.test(file) && rank === ahead[0] && on(file + ahead[1], 'p', turn === 'w' ? 'b' : 'w') && !chess.get(passant as Square) && !chess.get((file + ahead[2]) as Square)
  const fields = bare.split(' ')
  fields[2] = rights.join('') || '-'
  fields[3] = passed ? passant : '-'
  const fen = fields.join(' ')
  const waiting: Color = turn === 'w' ? 'b' : 'w'
  if (chess.isAttacked(chess.findPiece({ type: 'k', color: waiting })[0], turn as Color))
    throw new Error(`${waiting === 'w' ? 'White' : 'Black'} is in check, but it is not their move.`)
  return fen
}

/** What the file knows about the end, for a game that stopped before the board decided it. */
function recorded(score: string, termination = ''): Result | null {
  const winner = ({ '1-0': 'w', '0-1': 'b', '1/2-1/2': null } as Record<string, Color | null>)[score]
  if (winner === undefined) return null
  return { winner, reason: /\btime\b/i.test(termination) ? 'time' : /resign/i.test(termination) ? 'resignation' : /agree/i.test(termination) ? 'agreement' : 'unrecorded' }
}

// a quotation mark inside a tag is written \" and a backslash \\, which chess.js neither reads nor writes: they stand as these meanwhile
const QUOTE = '\ue000'
const BACKSLASH = '\ue001'
const TAG = /^[ \t]*\[\w+\s+"(?:[^"\\\n]|\\.)*"\s*\]/gm
const hidden = (text: string) => text.replace(TAG, (tag) => tag.replace(/\\(["\\])/g, (_, c) => (c === '"' ? QUOTE : BACKSLASH)))
const shown = (value: string) => value.replaceAll(QUOTE, '"').replaceAll(BACKSLASH, '\\')

/** what the moves stand between: tags and remarks, in which nothing is changed */
const ASIDE = /(^[ \t]*\[\w+\s+"[^"\n]*"\s*\]|\{[^}]*\}|;[^\n]*)/m
/** Moves written as in books and on some sites, in the letters and signs chess.js knows. What only judges a move or a position is left out. */
const plainly = (moves: string) =>
  moves
    .replace(/[♔-♟]\s?[\ufe0e\ufe0f]?/g, (man) => ['K', 'Q', 'R', 'B', 'N', ''][(man.charCodeAt(0) - 0x2654) % 6])
    // dashes of every length, in castling, in e2–e4 and in a result
    .replace(/[‐-―−]/g, '-')
    .replace(/½-½|(?<=\s)(?:½|1\/2)(?=\s|$)/g, '1/2-1/2')
    .replace(/\b[0o]-[0o](-[0o])?(?![-\w])/g, (castled) => castled.replace(/[0o]/g, 'O'))
    .replace(/(?<=[a-h][36])\s*\(?e\.?\s?p\b\.?\)?/gi, '')
    .replace(/(?<=[a-h][1-8](?:=?[QRBN])?)\s*(?:(?:dis|dbl|db)\.?\s*ch\b\.?|ch\b\.?|mate\b|\+\+)/gi, '+')
    // signs for who stands better, a novelty, a diagram
    .replace(/\+[/-]?[-=]|[-=]\/?\+|[±∓⩲⩱∞⇆→↑□⌓⊕⟳]|(?<=\s)(?:=|N|D|[!?]{1,2})(?=\s|$)|(?<=[a-h][1-8][+#]?)=(?![QRBN])/g, ' ')
    // 1 e4 e5 2 Nf3
    .replace(/(^|\s)(\d{1,3})\s+(?=[a-hKQRBNO])/g, '$1$2. ')

function readGame(text: string): Setup {
  const games = text.split(/\n\s*\n(?=\[Event\s)/)
  let read = new Chess()
  let written = hidden(games[0])
  try {
    try {
      read.loadPgn(written)
    } catch {
      written = written.split(ASIDE).map((part, i) => (i % 2 ? part : plainly(part))).join('')
      read = new Chess()
      read.loadPgn(written)
    }
  } catch (e) {
    const wrong = /Invalid move in PGN: (\S+)/.exec((e as Error).message)?.[1]
    throw new Error(wrong && /\d\s*\./.test(written) ? `“${wrong}” is not a legal move here.` : 'This is neither a position (FEN) nor a game (PGN).')
  }
  const { Result: score, SetUp: _, FEN: from, ...tags } = read.getHeaders()
  if (tags.Variant && !/^(standard|chess|from position)$/i.test(tags.Variant)) throw new Error(`This is a game of ${tags.Variant}. Only ordinary chess can be played here.`)
  const start = from ? cleanFen(from) : DEFAULT_POSITION
  const chess = new Chess(start)
  for (const san of read.history()) {
    try {
      chess.move(san)
    } catch {
      throw new Error(`“${san}” is not a legal move here.`)
    }
  }
  const moves = chess.history({ verbose: true }).map((m) => m.lan)
  if (!moves.length && start === DEFAULT_POSITION) throw new Error('There are no moves in this game.')
  const result = endingOf(chess) ?? recorded(score, tags.Termination)
  if (result && !moves.length) throw new Error('This game is over, and has no moves to look at.')
  const record = Object.fromEntries(Object.entries(tags).filter(([, v]) => v && !/^[?.]+$/.test(v)).map(([k, v]) => [k, shown(v)]))
  return { start: start === DEFAULT_POSITION ? undefined : start, moves, result, record, turn: chess.turn(), games: games.length }
}

/** Throws an error whose message can be shown to the player. */
export function readSetup(text: string): Setup {
  text = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n').trim()
  if (!RANKS.test(text.split(/\s/)[0])) return readGame(text)
  const fen = cleanFen(text)
  const chess = new Chess(fen)
  if (endingOf(chess)) throw new Error('The game is already over in this position.')
  return { start: fen === DEFAULT_POSITION ? undefined : fen, moves: [], result: null, turn: chess.turn(), games: 1 }
}

/** One line about what was read. A score holds together where the line breaks. */
export function describeSetup({ start, moves, result, record, turn, games }: Setup): string {
  const first = games > 1 ? `The first of ${games} games. ` : ''
  const players = record?.White && record.Black ? `${record.White} – ${record.Black}, ` : ''
  const count = Math.ceil(moves.length / 2)
  const length = `${count} ${count === 1 ? 'move' : 'moves'}`
  if (result) return `${first}${players}${result.winner === null ? '½\u2060–\u2060½' : result.winner === 'w' ? '1\u2060–\u20600' : '0\u2060–\u20601'}, ${length}. This game is finished: step through it or have it reviewed.`
  const next = `${turn === 'w' ? 'White' : 'Black'} to move`
  return first + (moves.length ? `${next} after ${length}.` : start ? `${next}.` : 'The usual starting position.')
}
