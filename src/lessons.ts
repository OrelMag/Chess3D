/**
 * Learning from one's mistakes: the positions a reviewed game went wrong in, set again as exercises, and when each
 * should come back. A position solved at the first try returns after ever longer gaps and is then let go; one missed
 * starts over. No DOM.
 */
import { Game } from './game'
import type { Settings } from './game'
import type { GoSettings } from './go'
import type { ChessEntry, Entry, GoEntry } from './library'
import { describe } from './library'

export type LessonVerdict = 'mistake' | 'blunder' | 'miss'
export interface Lesson {
  /** the game's place in the library, and the half-move that went wrong */
  id: string
  entry: string
  game: Entry['game']
  /** half-moves made once the wrong move is on the board */
  ply: number
  /** the wrong move as players write it, and the better one as the game takes it (UCI, or a point) */
  played: string
  better: string
  verdict: LessonVerdict
  /** who the game was against, and when */
  against: string
  when: number
}
const isWorthIt = (v: string): v is LessonVerdict => v === 'mistake' || v === 'blunder' || v === 'miss'

/** The exercises in a game: the player's own mistakes, not inaccuracies, once it has been reviewed. */
export function lessonsOf(e: Entry): Lesson[] {
  if (!e.review || !e.you) return []
  const common = { entry: e.id, against: describe(e).title, when: e.when }
  if (e.game === 'chess')
    return e.review.faults
      // the move before is shown first, so there must be one
      .filter((f) => f.by === e.you && isWorthIt(f.verdict) && f.ply > 1)
      .map((f) => ({ ...common, id: `${e.id}:${f.ply}`, game: 'chess', ply: f.ply, played: f.san, better: f.better.uci, verdict: f.verdict as LessonVerdict }))
  return e.review.moves.flatMap((m, i): Lesson[] =>
    m.colour === e.you && isWorthIt(m.label) && m.better && m.better !== 'pass'
      ? [{ ...common, id: `${e.id}:${i + 1}`, game: 'go', ply: i + 1, played: m.move, better: m.better, verdict: m.label }]
      : [],
  )
}

// ---- when they come back -----------------------------------------------------------
const DAY = 86_400_000
/** days until a lesson returns, after so many first tries in a row that found the move */
const GAPS = [1, 4, 14, 45]
/** one that was missed comes back the same day, but not at once */
const SOON = 10 * 60_000
export interface Known {
  /** first tries in a row that found it */
  runs: number
  /** when it is to come back; null once it is learnt */
  due: number | null
}
export type Progress = Record<string, Known>
export function answered(p: Progress, id: string, firstTry: boolean, now: number): Progress {
  const runs = firstTry ? (p[id]?.runs ?? 0) + 1 : 0
  const due = !firstTry ? now + SOON : runs > GAPS.length ? null : now + GAPS[runs - 1] * DAY
  return { ...p, [id]: { runs, due } }
}
const WEIGHT: Record<LessonVerdict, number> = { blunder: 0, miss: 1, mistake: 2 }
/** What is to be practised now: those that are to come back first, longest overdue first, then new ones, the worst of the latest games first. */
export function dueLessons(all: readonly Lesson[], p: Progress, now: number): Lesson[] {
  const back = all.filter((l) => p[l.id]?.due != null && p[l.id].due! <= now).sort((a, b) => p[a.id].due! - p[b.id].due!)
  const fresh = all.filter((l) => !p[l.id]).sort((a, b) => WEIGHT[a.verdict] - WEIGHT[b.verdict] || b.when - a.when || a.ply - b.ply)
  return [...back, ...fresh]
}
/** Progress on lessons whose games are still in the library; the rest is forgotten with them. */
export const trimmed = (p: Progress, all: readonly Lesson[]): Progress => {
  const ids = new Set(all.map((l) => l.id))
  return Object.fromEntries(Object.entries(p).filter(([id]) => ids.has(id)))
}

// ---- on the board --------------------------------------------------------------
/** A chess lesson as a puzzle: from the position before the opponent's last move, which is played first. */
export function chessLesson(e: ChessEntry, l: Lesson): Settings {
  const before = Game.restore(e.saved).history[l.ply - 2]
  const { elo } = e.saved.settings
  return {
    elo,
    playerElo: elo,
    player: e.you!,
    time: null,
    start: before.before,
    puzzle: { id: l.id, rating: elo, line: [before.lan, l.better], mate: 0, lesson: { played: l.played, against: l.against, when: l.when } },
  }
}
/** A go lesson: the game as it stood before the wrong move, with nobody to answer. */
export function goLesson(e: GoEntry, l: Lesson): { settings: GoSettings; moves: string[] } {
  const { size, scoring, komi, setup, first, handicap } = e.saved.settings
  return {
    settings: {
      size,
      scoring,
      komi,
      ...(setup ? { setup } : {}),
      ...(first ? { first } : {}),
      ...(handicap ? { handicap } : {}),
      problem: { id: l.id, lesson: { at: l.ply - 1, me: e.you!, played: l.played, better: l.better, against: l.against, when: l.when } },
    },
    moves: e.saved.moves.slice(0, l.ply - 1),
  }
}
