/**
 * Everything the player would miss, in one file: the library with its reviews, and what has been learnt. Restoring adds
 * to what is here and never takes away. The file comes from outside, so nothing in it is believed unseen. No DOM.
 */
import { Game, type SavedGame } from './game'
import { Go, type SavedGo } from './go'
import type { GoReview } from './goreview'
import type { Mastery } from './ideas'
import type { Progress } from './lessons'
import type { Entry } from './library'
import type { Review } from './review'
import { readChessTeaching, type ChessTeaching } from './chessteacher'
import { readTeaching, type Teaching } from './teacher'
import type { Trained } from './training'

const APP = 'grand-strategy'
const VERSION = 1

/** what is learnt and solved, as the preferences hold it; how the board looks is each device's own affair */
export const LISTS = ['seen', 'learnt', 'goSolved'] as const
export const STEPS = ['chessCourse', 'tacticsCourse', 'strategyCourse', 'goCourse', 'goTacticsCourse', 'goStrategyCourse'] as const
export type Learning = Record<(typeof LISTS)[number], string[]> & Record<(typeof STEPS)[number], number>
/** puzzles remembered as seen */
export const SEEN = 1500

export interface Backup {
  games: Entry[]
  lessons: Progress
  openings: Trained
  endgames: Trained
  /** how often in a row the coach saw each idea found, which says when it stops asking */
  ideas: Record<'chess' | 'go', Mastery<string>>
  /** what the go teacher knows of the player */
  teacher: Teaching | null
  /** and the chess teacher */
  chessTeacher: ChessTeaching | null
  learning: Learning
}
export interface ReadBackup extends Backup {
  /** games in the file that could not be read */
  unread: number
}

export function packBackup(b: Backup, when = Date.now()): string {
  const learning = Object.fromEntries([...LISTS, ...STEPS].map((k) => [k, b.learning[k]]))
  return JSON.stringify({ app: APP, version: VERSION, when, games: b.games, lessons: b.lessons, openings: b.openings, endgames: b.endgames, ideas: b.ideas, teacher: b.teacher, chessTeacher: b.chessTeacher, learning })
}

// ---- reading one -----------------------------------------------------------------
type Loose = Record<string, unknown>
const isObject = (x: unknown): x is Loose => typeof x === 'object' && x !== null && !Array.isArray(x)
const isNumber = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const isText = (x: unknown): x is string => typeof x === 'string'
const isCount = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0
const isList = <T>(x: unknown, of: (y: unknown) => y is T): x is T[] => Array.isArray(x) && x.every(of)
const isSide = (x: unknown): x is 'w' | 'b' => x === 'w' || x === 'b'
/** the entries of an object that pass, with no way to the object's own prototype */
const sift = <T>(x: unknown, ok: (y: unknown) => y is T): Record<string, T> =>
  Object.fromEntries(Object.entries(isObject(x) ? x : {}).filter((e): e is [string, T] => e[0] !== '__proto__' && ok(e[1])))

const isKnown = (x: unknown): x is Progress[string] => isObject(x) && isCount(x.runs) && (x.due === null || isNumber(x.due))
const isTrained = (x: unknown): x is Trained[string] => isObject(x) && isCount(x.times) && isCount(x.clean)
const isResult = (x: unknown) => x === null || (isObject(x) && isText(x.reason) && (x.winner === null || isSide(x.winner)))

/** A review that does not fit its game is left out: the game can be gone over again. */
function reviewOf(e: Loose, moves: number): Review | GoReview | null {
  const r = e.review
  if (!isObject(r)) return null
  if (e.game === 'go') {
    const move = (m: unknown): m is Loose =>
      isObject(m) && isSide(m.colour) && isText(m.move) && isText(m.label) && isText(m.why) && isNumber(m.lost) && isNumber(m.before) && isNumber(m.after) && (m.better === null || isText(m.better))
    return isList(r.white, isNumber) && r.white.length === moves + 1 && isList(r.moves, move) && r.moves.length === moves ? (r as unknown as GoReview) : null
  }
  const fault = (f: unknown): f is Loose =>
    isObject(f) && isCount(f.ply) && f.ply >= 1 && f.ply <= moves && isSide(f.by) && isText(f.san) && isText(f.uci) && isText(f.fen) && isText(f.verdict) && isObject(f.better) && isText(f.better.uci) && isText(f.better.san) && (f.why === undefined || (isObject(f.why) && [f.why.told, f.why.better].every((w) => w === null || isText(w))))
  return isList(r.scores, isNumber) && r.scores.length === moves + 1 && isList(r.labels, isText) && r.labels.length === moves && isList(r.faults, fault) ? (r as unknown as Review) : null
}
/** A game of the file, played through by the rules; null when it does not hold. */
function entryOf(e: unknown): Entry | null {
  if (!isObject(e) || !isText(e.id) || !e.id || !isNumber(e.when) || !isObject(e.names) || !isText(e.names.w) || !isText(e.names.b)) return null
  if (e.you !== null && !isSide(e.you)) return null
  const s = e.saved
  if (!isObject(s) || !isObject(s.settings) || !isList(s.moves, isText) || !isResult(s.result)) return null
  const common = { id: e.id, when: e.when, names: { w: e.names.w, b: e.names.b }, you: e.you, ...(isText(e.opening) ? { opening: e.opening } : {}) }
  // the clocks as they stood: a game restored starts them again
  const saved = { ...s, clock: s.clock ?? null, settings: { ...s.settings, entry: e.id } }
  try {
    if (e.game === 'chess') {
      const { elo, playerElo, player } = s.settings
      if (!isNumber(elo) || !isNumber(playerElo) || !isSide(player)) return null
      if (saved.clock !== null && !(isObject(s.clock) && isNumber(s.clock.w) && isNumber(s.clock.b))) return null
      const g = Game.restore({ ...saved, clock: saved.clock && { ...(saved.clock as object) } } as unknown as SavedGame)
      return { ...common, game: 'chess', moves: g.ply, board: g.chess.fen().split(' ')[0], saved: { ...g.save(), clock: saved.clock as SavedGame['clock'] }, review: reviewOf(e, g.ply) as Review | null }
    }
    if (e.game === 'go') {
      if (!isList(s.dead, isText) || (s.settings.scoring !== 'area' && s.settings.scoring !== 'territory') || !isNumber(s.settings.komi)) return null
      const g = Go.restore(saved as unknown as SavedGo)
      return { ...common, game: 'go', moves: g.moves.length, board: [...g.board].join(''), saved: g.save(), review: reviewOf(e, g.moves.length) as GoReview | null }
    }
  } catch {
    // a move the rules refuse, or settings nobody can play by
  }
  return null
}

/** Reads a backup, or says in a sentence why it cannot be. */
export function readBackup(text: string): ReadBackup {
  let all: unknown
  try {
    all = JSON.parse(text)
  } catch {
    all = null
  }
  if (!isObject(all) || all.app !== APP || !Array.isArray(all.games)) throw new Error('This file is not a backup made here.')
  if (!isCount(all.version) || all.version > VERSION) throw new Error('This backup was made by a newer version of the site. Reload the page and try again.')
  const games = all.games.map(entryOf).filter((e) => e !== null)
  const l = isObject(all.learning) ? all.learning : {}
  // none in a backup made before they were kept
  const ideas = isObject(all.ideas) ? all.ideas : {}
  const learning = Object.fromEntries([
    ...LISTS.map((k) => [k, Array.isArray(l[k]) ? l[k].filter(isText) : []]),
    ...STEPS.map((k) => [k, isCount(l[k]) ? l[k] : 0]),
  ]) as Learning
  return { games, unread: all.games.length - games.length, lessons: sift(all.lessons, isKnown), openings: sift(all.openings, isTrained), endgames: sift(all.endgames, isTrained), ideas: { chess: sift(ideas.chess, isCount), go: sift(ideas.go, isCount) }, teacher: readTeaching(all.teacher), chessTeacher: readChessTeaching(all.chessTeacher), learning }
}

// ---- putting it back ---------------------------------------------------------------
const played = (e: Entry) => JSON.stringify([e.saved.moves, e.saved.result])
/** whether `b` is the game `a` gone further */
const further = (a: Entry, b: Entry) => !a.saved.result && b.saved.moves.length >= a.saved.moves.length && a.saved.moves.every((m, i) => m === b.saved.moves[i])
/** The same game under a place of its own; the same place each time, so restoring twice adds it once. */
const beside = (e: Entry): Entry => ({ ...e, id: `${e.id}-b`, saved: { ...e.saved, settings: { ...e.saved.settings, entry: `${e.id}-b` } } }) as Entry

/**
 * The entries to write so that the library holds the file's games too. A game gone further in the file takes the place of
 * the shorter one; one that went on differently is put beside it. The game on the table is never replaced, as it will be
 * written down again as it stands there.
 */
export function gamesToAdd(here: readonly Entry[], file: readonly Entry[], onTable?: Entry): Entry[] {
  const now = new Map(here.map((e) => [e.id, e]))
  if (onTable) now.set(onTable.id, onTable)
  const add = new Map<string, Entry>()
  for (let e of file) {
    let old = now.get(e.id)
    if (old && (old.game !== e.game || (played(old) !== played(e) && !further(e, old) && (old === onTable || !further(old, e))))) {
      e = beside(e)
      old = now.get(e.id)
    }
    // here already, as far or further: only a review can be news
    if (old && (played(old) === played(e) ? old.review || !e.review : !further(old, e))) continue
    const next = old && played(old) === played(e) ? ({ ...old, review: e.review } as Entry) : e
    now.set(e.id, next)
    add.set(e.id, next)
  }
  return [...add.values()]
}
/** What was practised on both devices, or before and after the backup: the larger counts. */
export const mergeTrained = (here: Trained, file: Trained): Trained => ({
  ...file,
  ...Object.fromEntries(Object.entries(here).map(([id, t]) => [id, file[id] ? { times: Math.max(t.times, file[id].times), clean: Math.max(t.clean, file[id].clean) } : t])),
})
/** What is known here of a lesson stands: on the device the backup was made on, it is the newer. */
export const mergeLessons = (here: Progress, file: Progress): Progress => ({ ...file, ...here })
/** As with lessons, what is known here of an idea stands: a miss since the backup has set it back. */
export const mergeIdeas = (here: Mastery<string>, file: Mastery<string>): Mastery<string> => ({ ...file, ...here })
export function mergeLearning(here: Learning, file: Learning): Learning {
  const both = (k: (typeof LISTS)[number]) => [...new Set([...file[k], ...here[k]])]
  return {
    ...(Object.fromEntries(STEPS.map((k) => [k, Math.max(here[k], file[k])])) as Record<(typeof STEPS)[number], number>),
    seen: both('seen').slice(-SEEN),
    learnt: both('learnt'),
    goSolved: both('goSolved'),
  }
}
