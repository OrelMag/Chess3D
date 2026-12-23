/**
 * What a player saw and missed in a guided game, at chess (`chessideas.ts`) and at go (`goideas.ts`): the notes of one
 * game, the list made of them, and when the coach may stop asking about an idea. No DOM.
 */

/** How a move was found: alone, once asked, with the hint, or shown; or not at all. */
export type How = 'alone' | 'asked' | 'hint' | 'shown' | 'missed'
export interface Seen<Idea extends string> {
  /** the moves before it, as one string: a mistake taken back is still what the player saw first */
  before: string
  idea: Idea
  how: How
  /** few of the player's level would have found it: only such a one tells whether help is still needed */
  hard?: boolean
}
export interface Learnt<Idea extends string> {
  seen: Seen<Idea>[]
  /** the game has been added to what is known of the player */
  settled?: boolean
}

/** Adds what became of a position, unless it was met before: the first try is the one that says something. */
export function note<Idea extends string>(l: Learnt<Idea>, s: Seen<Idea>): void {
  if (!l.seen.some((o) => o.before === s.before)) l.seen.push(s)
}
const count = (before: string) => (before ? before.split(' ').length : 0)
/** Those met on the way to the game as it stands: not those of a line taken back further. */
const kept = <Idea extends string>(l: Learnt<Idea>, moves: readonly string[]) => l.seen.filter((s) => s.before === moves.slice(0, count(s.before)).join(' '))

export interface Told<Idea extends string> {
  idea: Idea
  /** found without help beyond the question */
  found: number
  helped: number
  /** the positions it was missed in, as the number of moves before them */
  missed: number[]
}
/** The ideas of a game, those missed most first. */
export function toldIn<Idea extends string>(ideas: Record<Idea, unknown>, l: Learnt<Idea>, moves: readonly string[]): Told<Idea>[] {
  const out = new Map<Idea, Told<Idea>>()
  for (const s of kept(l, moves)) {
    // from another version of the page
    if (!Object.hasOwn(ideas, s.idea)) continue
    const t = out.get(s.idea) ?? { idea: s.idea, found: 0, helped: 0, missed: [] }
    out.set(s.idea, t)
    if (s.how === 'missed') t.missed.push(count(s.before))
    else if (s.how === 'hint' || s.how === 'shown') t.helped++
    else t.found++
  }
  return [...out.values()].sort((a, b) => b.missed.length - a.missed.length || b.helped - a.helped || b.found - a.found)
}

/** Games in a row in which the player found an idea unaided. */
export type Mastery<Idea extends string> = Partial<Record<Idea, number>>
/** After so many the coach asks about it no more, until it is missed again. */
export const ENOUGH = 3
export const asksAbout = <Idea extends string>(m: Mastery<Idea>, idea: Idea) => (m[idea] ?? 0) < ENOUGH
/**
 * What is known of the player after a game. A game counts once for an idea, however often it came up. `after` says what
 * is left of what was known once it was missed: nothing, unless a game has its own rule.
 */
export function settleIn<Idea extends string>(
  ideas: Record<Idea, unknown>,
  m: Mastery<Idea>,
  l: Learnt<Idea>,
  moves: readonly string[],
  after: (known: number, found: number, missed: number) => number = () => 0,
): Mastery<Idea> {
  const out = { ...m }
  for (const idea of Object.keys(ideas) as Idea[]) {
    const mine = kept(l, moves).filter((s) => s.idea === idea)
    const missed = mine.filter((s) => s.how === 'missed' || s.how === 'shown').length
    const found = mine.filter((s) => s.hard && (s.how === 'alone' || s.how === 'asked')).length
    if (missed) out[idea] = after(m[idea] ?? 0, found, missed)
    else if (found) out[idea] = Math.min(ENOUGH, (m[idea] ?? 0) + 1)
  }
  return out
}
