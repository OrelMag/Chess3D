/**
 * What a player learns in a guided game of go: which ideas each position the coach was sure of turned on, whether the
 * player saw them, the lesson that fits those missed, and when the coach may stop asking about one. No DOM.
 */
import type { GoBookName } from './course'

/** What a position turns on: the three reasons of `gowhy.ts`, and what its other questions are about. */
export type Idea = 'own stones' | 'their stones' | 'area' | 'answer' | 'height' | 'room' | 'contact'
export const IDEAS: Record<Idea, { name: string; book: GoBookName; lesson: string }> = {
  'own stones': { name: 'Your stones in danger', book: 'gostrategy', lesson: 'Out into the open' },
  'their stones': { name: 'Their weak stones', book: 'gotactics', lesson: 'The net' },
  area: { name: 'Areas still open', book: 'gostrategy', lesson: 'A base at the side' },
  answer: { name: 'Answering, or playing elsewhere', book: 'gostrategy', lesson: 'Sente' },
  height: { name: 'The third and fourth lines', book: 'gostrategy', lesson: 'Corners first' },
  room: { name: 'Room to spread out', book: 'gostrategy', lesson: 'Corners first' },
  contact: { name: 'Where the stones meet', book: 'gostrategy', lesson: 'Cut' },
}

/** How a move was found: alone, once asked, with the hint, or shown; or not at all. */
export type How = 'alone' | 'asked' | 'hint' | 'shown' | 'missed'
export interface Seen {
  /** the moves before it, as one string: a mistake taken back is still what the player saw first */
  before: string
  idea: Idea
  how: How
  /** few of the player's level would have found it: only such a one tells whether help is still needed */
  hard?: boolean
}
export interface Learnt {
  seen: Seen[]
  /** the game has been added to what is known of the player */
  settled?: boolean
}

/** Adds what became of a position, unless it was met before: the first try is the one that says something. */
export function note(l: Learnt, s: Seen): void {
  if (!l.seen.some((o) => o.before === s.before)) l.seen.push(s)
}
const count = (before: string) => (before ? before.split(' ').length : 0)
/** Those met on the way to the game as it stands: not those of a line taken back further. */
const kept = (l: Learnt, moves: readonly string[]) => l.seen.filter((s) => s.before === moves.slice(0, count(s.before)).join(' '))

export interface Told {
  idea: Idea
  /** found without help beyond the question */
  found: number
  helped: number
  /** the positions it was missed in, as the number of moves before them */
  missed: number[]
}
/** The ideas of a game, those missed most first. */
export function told(l: Learnt, moves: readonly string[]): Told[] {
  const out = new Map<Idea, Told>()
  for (const s of kept(l, moves)) {
    // from another version of the page
    if (!Object.hasOwn(IDEAS, s.idea)) continue
    const t = out.get(s.idea) ?? { idea: s.idea, found: 0, helped: 0, missed: [] }
    out.set(s.idea, t)
    if (s.how === 'missed') t.missed.push(count(s.before))
    else if (s.how === 'hint' || s.how === 'shown') t.helped++
    else t.found++
  }
  return [...out.values()].sort((a, b) => b.missed.length - a.missed.length || b.helped - a.helped || b.found - a.found)
}

/** Games in a row in which the player found an idea unaided. */
export type Mastery = Partial<Record<Idea, number>>
/** After so many the coach asks about it no more, until it is missed again. */
export const ENOUGH = 3
export const asksAbout = (m: Mastery, idea: Idea) => (m[idea] ?? 0) < ENOUGH
/** What is known of the player after a game. A game counts once for an idea, however often it came up. */
export function settle(m: Mastery, l: Learnt, moves: readonly string[]): Mastery {
  const out = { ...m }
  for (const idea of Object.keys(IDEAS) as Idea[]) {
    const mine = kept(l, moves).filter((s) => s.idea === idea)
    if (mine.some((s) => s.how === 'missed' || s.how === 'shown')) out[idea] = 0
    else if (mine.some((s) => s.hard && (s.how === 'alone' || s.how === 'asked'))) out[idea] = Math.min(ENOUGH, (m[idea] ?? 0) + 1)
  }
  return out
}
