/**
 * The library: every game finished on this device, and those left unfinished for another. What is kept of a game, how
 * it is described in the list, and the files it can be taken away in. No DOM; `shelf.ts` stores the entries.
 */
import { Game, type Color, type SavedGame } from './game'
import { Go, type SavedGo, type Stone } from './go'
import type { GoReview } from './goreview'
import type { Review } from './review'

interface Common {
  /** the same as `entry` in the game's settings, so that a game finished or reviewed later finds its place again */
  id: string
  /** when it ended, or was left, in milliseconds since 1970 */
  when: number
  /** half-moves made */
  moves: number
  names: Record<Color, string>
  /** the side played by the one person here, or null when nobody is "you" */
  you: Color | null
  /** the last position: the men as FEN writes them, or a digit for each point of the go board */
  board: string
  opening?: string
}
export type ChessEntry = Common & { game: 'chess'; saved: SavedGame; review?: Review | null }
export type GoEntry = Common & { game: 'go'; saved: SavedGo; review?: GoReview | null }
export type Entry = ChessEntry | GoEntry

/** moves a game must have to be worth keeping: finished, and left unfinished */
const FEWEST = { over: 2, left: 6 }
/** Whether a game belongs in the library, once it is over or, with `leaving`, when another takes its place. */
export function worthKeeping(g: Game | Go, leaving = false): boolean {
  const made = g instanceof Game ? g.ply : g.moves.length
  const { settings } = g
  if ('puzzle' in settings && settings.puzzle) return false
  // an opening practised is a game only once it is played on
  if ('training' in settings && settings.training) return false
  if ('endgame' in settings && settings.endgame) return false
  if ('course' in settings && settings.course) return false
  if ('problem' in settings && settings.problem) return false
  if (g.result) return made >= FEWEST.over
  // a friend cannot be asked back into an online game from here
  return leaving && made >= FEWEST.left && !settings.online
}
/** What two tabs may differ in: a game as it was kept, or as it stands. */
export interface Stand {
  settings: object & { entry?: string }
  moves: readonly string[]
  result: unknown
}
/**
 * How the game here stands to one that another tab has kept in its place, as all tabs keep theirs in the same one: `behind`
 * where that is the same game and further on, `ahead` where it holds nothing that is not here, `apart` where both went on
 * from one game, each its own way, and else `other`.
 */
export function besides(here: Stand, there: Stand): 'behind' | 'ahead' | 'apart' | 'other' {
  const within = (a: readonly string[], b: readonly string[]) => a.length <= b.length && a.every((m, i) => m === b[i])
  const terms = ({ entry: _, ...s }: Stand['settings']) => JSON.stringify(s)
  const [mine, theirs] = [here.settings.entry, there.settings.entry]
  // a game is numbered once it is worth keeping: before that, one played on in the other tab has its number only there
  const same = mine ? mine === theirs : here.moves.length > 0 && within(here.moves, there.moves) && terms(here.settings) === terms(there.settings)
  if (!same) return 'other'
  if (within(there.moves, here.moves) && (here.result || !there.result)) return 'ahead'
  return within(here.moves, there.moves) && !here.result ? 'behind' : 'apart'
}
export const newEntryId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

export function chessEntry(g: Game, review: Review | null, opening: string | null, when = Date.now()): ChessEntry {
  return {
    id: g.settings.entry!,
    game: 'chess',
    when,
    moves: g.ply,
    names: { w: g.nameOf('w'), b: g.nameOf('b') },
    you: g.personal && !g.settings.puzzle ? g.settings.player : null,
    board: g.chess.fen().split(' ')[0],
    ...(opening ? { opening } : {}),
    saved: g.save(),
    review,
  }
}
export function goEntry(g: Go, review: GoReview | null, opening: string | null, when = Date.now()): GoEntry {
  const { names, computer, online } = g.settings
  const you: Stone | null = online ? online.me : computer?.b && !computer.w ? 'w' : computer?.w && !computer.b ? 'b' : null
  const name = (c: Stone) => names?.[c] ?? (c === you ? 'You' : c === 'b' ? 'Black' : 'White')
  return {
    id: g.settings.entry!,
    game: 'go',
    when,
    moves: g.moves.length,
    names: { w: name('w'), b: name('b') },
    you,
    board: [...g.board].join(''),
    ...(opening ? { opening } : {}),
    saved: g.save(),
    review,
  }
}
/** An entry put in place of an earlier one for the same game: what only the earlier one knew is not lost. */
export function renewed(old: Entry | undefined, now: Entry): Entry {
  if (!old || old.game !== now.game) return now
  const same = JSON.stringify([old.saved.moves, old.saved.result]) === JSON.stringify([now.saved.moves, now.saved.result])
  const review = now.review ?? (same ? old.review : null)
  // a game opened again to look at keeps its day, and whose game it was
  return { ...now, review, when: same ? old.when : now.when, you: old.you ?? now.you, names: same ? old.names : now.names } as Entry
}

// ---- describing ------------------------------------------------------------------
export type Outcome = 'won' | 'lost' | 'draw' | 'open' | 'over'
export interface Described {
  title: string
  outcome: Outcome
  /** the outcome in a word or two */
  said: string
  detail: string
}
const SIDE: Record<Color, string> = { w: 'White', b: 'Black' }
export function describe(e: Entry): Described {
  const r = e.saved.result as { winner: Color | null; reason: string; margin?: number } | null
  const plain = e.names.w === SIDE.w && e.names.b === SIDE.b
  const title = e.you ? `${e.names[e.you === 'w' ? 'b' : 'w']}` : plain ? 'Two players' : e.game === 'go' ? `${e.names.b} – ${e.names.w}` : `${e.names.w} – ${e.names.b}`
  const outcome: Outcome = !r ? 'open' : r.winner === null ? 'draw' : !e.you ? 'over' : r.winner === e.you ? 'won' : 'lost'
  const said = { open: 'Unfinished', draw: 'Draw', won: 'You won', lost: 'You lost', over: r?.winner ? `${SIDE[r.winner]} won` : '' }[outcome]
  const how =
    !r || r.reason === 'unrecorded' || (r.reason === 'points' && !r.winner)
      ? ''
      : r.reason === 'points'
        ? `by ${r.margin} point${r.margin === 1 ? '' : 's'}`
        : r.reason === 'time'
          ? 'on time'
          : `by ${r.reason}`
  const count = e.game === 'chess' ? Math.ceil(e.moves / 2) : e.moves
  const board = e.game === 'go' ? `${e.saved.settings.size}×${e.saved.settings.size}` : ''
  return { title, outcome, said, detail: [how, `${count} move${count === 1 ? '' : 's'}`, board, e.opening].filter(Boolean).join(' · ') }
}
/** Newest first; of one game only, or of both. */
export const listed = (all: readonly Entry[], game: 'all' | Entry['game'] = 'all') => all.filter((e) => game === 'all' || e.game === game).sort((a, b) => b.when - a.when)

// ---- opening again ---------------------------------------------------------------
/** The settings to open an entry with: a game against a friend online is only looked at, by nobody in particular. */
export function forOpening(e: ChessEntry): SavedGame
export function forOpening(e: GoEntry): SavedGo
export function forOpening(e: Entry): SavedGame | SavedGo {
  if (!e.saved.settings.online) return e.saved
  if (e.game === 'go') return { ...e.saved, settings: { ...e.saved.settings, online: undefined } }
  return { ...e.saved, settings: { ...e.saved.settings, online: undefined, local: true, record: { White: e.names.w, Black: e.names.b } } }
}

// ---- files -----------------------------------------------------------------------
/** All chess games in one PGN file, or all go games in one SGF file, as both kinds of file allow. */
export function exported(all: readonly Entry[], game: Entry['game']): string {
  return listed(all, game)
    .map((e) => (e.game === 'chess' ? Game.restore(e.saved).pgn(new Date(e.when)) : Go.restore(e.saved).sgf()))
    .join(game === 'chess' ? '\n\n' : '\n')
}
