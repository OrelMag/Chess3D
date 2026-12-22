/**
 * How strong the player is, worked out from the games in the library against opponents of a known rating, and how
 * that has changed. No DOM.
 */
import { ENGINE_LEVEL } from './engine/levels'
import type { ChessEntry, Entry } from './library'
import { accuracy } from './review'

export interface Played {
  when: number
  /** the opponent's rating */
  against: number
  /** 1 for a win, a half for a draw, 0 for a loss */
  score: number
  /** 0 to 100, once the game has been gone over */
  accuracy: number | null
}
/**
 * The games that say something of the player's strength, the oldest first: finished, against Maia, from the usual
 * position. Everyone loses to the engine itself, and against friends and in positions of one's own the odds are unknown.
 */
export const ratedGames = (all: readonly Entry[]): Played[] =>
  all
    .filter((e): e is ChessEntry => e.game === 'chess')
    .filter(({ you, saved: { settings: s, result } }) => !!you && !!result && result.reason !== 'unrecorded' && !s.local && !s.watch && !s.online && !s.start && !s.given && s.elo < ENGINE_LEVEL)
    .sort((a, b) => a.when - b.when)
    .map((e) => {
      const { winner } = e.saved.result!
      const own = e.review ? accuracy(e.review.scores, 'w')[e.you!] : null
      return { when: e.when, against: e.saved.settings.elo, score: winner === null ? 0.5 : winner === e.you ? 1 : 0, accuracy: own }
    })

/** games it takes before a rating is worth showing */
export const ENOUGH = 3
/** a game counts half as much once this many others have been played since */
const HALF = 15
const [LOWEST, HIGHEST, STEP] = [200, 3000, 10]
/** how far from their opponents' level players are taken to be, before any result is known */
const DOUBT = 350

/** The rating that explains the results best, and how far off it may well be (one standard deviation). */
export function estimate(games: readonly Played[]): { rating: number; spread: number } | null {
  if (!games.length) return null
  const about = games.reduce((s, g) => s + g.against, 0) / games.length
  const logs: number[] = []
  for (let r = LOWEST; r <= HIGHEST; r += STEP) {
    let log = -((r - about) ** 2) / (2 * DOUBT ** 2)
    games.forEach((g, i) => {
      const wins = 1 / (1 + 10 ** ((g.against - r) / 400))
      log += 0.5 ** ((games.length - 1 - i) / HALF) * (g.score * Math.log(wins) + (1 - g.score) * Math.log(1 - wins))
    })
    logs.push(log)
  }
  const top = Math.max(...logs)
  const share = logs.map((l) => Math.exp(l - top))
  const total = share.reduce((s, x) => s + x, 0)
  const mean = (f: (r: number) => number) => share.reduce((s, x, i) => s + x * f(LOWEST + i * STEP), 0) / total
  const rating = mean((r) => r)
  return { rating: Math.round(rating), spread: Math.round(Math.sqrt(mean((r) => (r - rating) ** 2))) }
}

export interface Progress {
  rating: number
  spread: number
  /** the rating after each game, from the first that was enough */
  run: { after: number; rating: number; game: Played }[]
  won: number
  drawn: number
  lost: number
  /** the mean of the last ten games gone over, and of the ten before them */
  accuracy: { now: number; before: number | null } | null
}
/** What the library says of the player, or null while there are too few games. */
export function progressOf(all: readonly Entry[]): Progress | null {
  const games = ratedGames(all)
  if (games.length < ENOUGH) return null
  const run = games.slice(ENOUGH - 1).map((game, i) => ({ after: i + ENOUGH, rating: estimate(games.slice(0, i + ENOUGH))!.rating, game }))
  const seen = games.flatMap((g) => (g.accuracy === null ? [] : [g.accuracy]))
  const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length
  const count = (score: number) => games.filter((g) => g.score === score).length
  return {
    ...estimate(games)!,
    run,
    won: count(1),
    drawn: count(0.5),
    lost: count(0),
    accuracy: seen.length ? { now: mean(seen.slice(-10)), before: seen.length >= 13 ? mean(seen.slice(-20, -10)) : null } : null,
  }
}
