/**
 * What the teachers of chess (`chessteacher.ts`) and go (`teacher.ts`) have in common: a session is the tasks on one idea,
 * how each went stands with it, and an idea comes back after ever longer gaps, as mistakes do (`lessons.ts`). No DOM.
 */
import { answered, type Progress } from './lessons'

/** how a task went: found at the first try, after a miss or with help, or left out */
export type How = 'clean' | 'helped' | 'skipped'
export interface Step {
  kind: string
  /** the idea an exercise comes back from, when it is another than the session's */
  from?: string
  how?: How
}
export interface SessionOf<T extends Step> {
  id: string
  topic: string
  /** gone through before, so that its lessons are not told again */
  again: boolean
  tasks: T[]
  /** the task under way; past the last one, the session is over */
  at: number
  /** what is known has been brought up to date with it */
  settled?: boolean
}
/** What a teacher keeps of the player. */
export interface Kept<T extends Step, Stage extends string> {
  stage: Stage
  /** by topic: how often it went well in a row, and when it comes back */
  known: Progress
  /** exercises of late, not to be set again so soon */
  used: string[]
  session: SessionOf<T> | null
}
/** What the dialog tells of a topic, at either game. */
export interface TopicOf<Stage extends string> {
  id: string
  stage: Stage
  name: string
  /** what it is about, before it begins */
  about: string
  /** the sentence to take away */
  keep: string
  /** the lessons on it, by book and title */
  lessons: [string, string][]
}
export type Stages<Stage extends string> = Record<Stage, { name: string; about: string }>

/** The idea to go on with, and whether it comes back: what is due and what is new by turns, so that neither waits for ever. */
export function nextIn<S extends string, P extends TopicOf<S>>(topics: readonly P[], stages: Stages<S>, t: Kept<Step, S>, now: number): { topic: P; again: boolean } {
  const order = Object.keys(stages)
  const due = (x: P) => t.known[x.id]?.due ?? Infinity
  const back = topics.filter((x) => due(x) <= now).sort((a, b) => due(a) - due(b))[0]
  const fresh = topics.find((x) => order.indexOf(x.stage) >= order.indexOf(t.stage) && !t.known[x.id])
  if (back && (!fresh || !t.session?.again)) return { topic: back, again: true }
  if (fresh) return { topic: fresh, again: false }
  // all is learnt, and nothing due: what comes back soonest
  return { topic: [...topics].sort((a, b) => due(a) - due(b))[0], again: true }
}

export const pick = <T>(all: readonly T[], random: () => number) => all[Math.min(all.length - 1, Math.floor(random() * all.length))]
/** `n` of these keys, those not set of late first, in the order they are listed in: the easier ones come first. They join `avoid`. */
export function some(keys: readonly string[], n: number, avoid: Set<string>, random: () => number): string[] {
  const fresh = keys.filter((k) => !avoid.has(k))
  const from = fresh.length >= n ? fresh : keys
  // from the easier end, but not the same each time
  const near = from.length <= 6 ? from : from.slice(0, Math.max(n, Math.ceil(from.length / 2)))
  const took = new Set<string>()
  while (took.size < Math.min(n, near.length)) took.add(pick(near.filter((k) => !took.has(k)), random))
  for (const k of took) avoid.add(k)
  return keys.filter((k) => took.has(k))
}
export const newId = (random: () => number) => Math.floor(random() * 2 ** 40).toString(36)

/** The task that a game on the table is, by its mark, or null when it is of no session under way. */
export const markOf = (s: SessionOf<Step>) => `${s.id}/${s.at}`
export const taskOf = <T extends Step>(s: SessionOf<T> | null | undefined, mark: string | undefined): T | null => (s && mark && mark === markOf(s) ? (s.tasks[s.at] ?? null) : null)

/** How the task under way went. The first word on it stands, but one left out may be done after all. */
export function noted<T extends Step>(s: SessionOf<T>, how: How): SessionOf<T> {
  const tasks = s.tasks.map((t, i) => (i === s.at && (!t.how || t.how === 'skipped') ? { ...t, how } : t))
  return { ...s, tasks }
}
/** On to the next task; one that was not done has been left out. */
export const onward = <T extends Step>(s: SessionOf<T>): SessionOf<T> => ({ ...noted(s, 'skipped'), at: Math.min(s.tasks.length, s.at + 1) })
export const over = (s: SessionOf<Step>) => s.at >= s.tasks.length

const isExercise = (t: Step) => t.kind !== 'lesson' && t.kind !== 'game'
/** The exercises on the session's own idea: how many there were, and how many went well at the first try. */
export function tally(s: SessionOf<Step>): { of: number; clean: number } {
  const own = s.tasks.filter((t) => isExercise(t) && !t.from)
  return { of: own.length, clean: own.filter((t) => t.how === 'clean').length }
}
/** Whether an idea sits: two exercises in three at the first try. */
export const sits = (s: SessionOf<Step>) => {
  const { of, clean } = tally(s)
  return clean * 3 >= of * 2
}
/** whether any exercise on the session's own idea was tried */
export const tried = (s: SessionOf<Step>) => s.tasks.some((x) => isExercise(x) && !x.from && !!x.how && x.how !== 'skipped')
/** What is known once a session is over. One whose exercises were all left out says nothing. */
export function settledIn<T extends Step, K extends Kept<T, string>>(t: K, now: number, key: (task: T) => string): K {
  const s = t.session
  if (!s || s.settled || !over(s)) return t
  let known = tried(s) ? answered(t.known, s.topic, sits(s), now) : t.known
  // an older idea that was missed comes back
  for (const x of s.tasks) if (x.from && x.how === 'helped') known = answered(known, x.from, false, now)
  const used = [...t.used, ...s.tasks.map(key).filter(Boolean)].slice(-60)
  return { ...t, known, used, session: { ...s, settled: true } }
}

// ---- what is kept ----------------------------------------------------------------
type Loose = Record<string, unknown>
export const isObject = (x: unknown): x is Loose => typeof x === 'object' && x !== null && !Array.isArray(x)
/** What was kept, with whatever does not hold left out. `stands` says whether this version of the page can set a task. */
export function readKept<T extends Step>(x: Loose, isTopic: (id: string) => boolean, stands: (task: Loose) => boolean): Omit<Kept<T, string>, 'stage'> {
  const known = Object.fromEntries(
    Object.entries(isObject(x.known) ? x.known : {}).filter(([id, k]) => isTopic(id) && isObject(k) && Number.isInteger(k.runs) && (k.runs as number) >= 0 && (k.due === null || Number.isFinite(k.due))),
  ) as Progress
  const fits = (t: unknown) => isObject(t) && (t.how === undefined || t.how === 'clean' || t.how === 'helped' || t.how === 'skipped') && (t.from === undefined || (typeof t.from === 'string' && isTopic(t.from))) && stands(t)
  const s = x.session
  const whole = isObject(s) && typeof s.id === 'string' && typeof s.topic === 'string' && isTopic(s.topic) && Array.isArray(s.tasks) && s.tasks.length > 0 && s.tasks.every(fits) && Number.isInteger(s.at) && (s.at as number) >= 0 && (s.at as number) <= s.tasks.length
  return {
    known,
    used: Array.isArray(x.used) ? x.used.filter((u) => typeof u === 'string').slice(-60) : [],
    session: whole ? { ...(s as unknown as SessionOf<T>), again: !!s.again } : null,
  }
}
/** What was learnt on two devices: what is known here of an idea stands, as with lessons, and the session here goes on. */
export const mergeKept = <K extends Kept<Step, string>>(here: K | null, file: K | null): K | null => (here && file ? { ...here, known: { ...file.known, ...here.known } } : (here ?? (file && { ...file, session: null })))
