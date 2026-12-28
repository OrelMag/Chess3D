/**
 * The go teacher: what there is to learn, in three stages, and the sessions made of it. A session is one idea: its lessons
 * on the board, exercises on it, something from before, and a game to use it in. What went well comes back after ever longer
 * gaps, as mistakes do (`lessons.ts`). In `main.ts` a game of go bears the task it is (`settings.taught`), and the lessons,
 * problems and games there run as they always do. No DOM.
 */
import type { CaptureLevel } from './capturego'
import { cornerKey, CORNERS, pickCorner, type CornerSide } from './corners'
import { GO_BOOKS, isGoBook, type GoBookName, type GoStep } from './course'
import { RANKS } from './engine/kata'
import { Go, LETTERS, type GoSize, type Stone } from './go'
import { endgameKey, goEndgameBy, pickGoEndgame } from './goendgames'
import { turned } from './gonames'
import { answered, type Progress } from './lessons'
import { KINDS, spot, type Kind } from './spot'
import { DRILLS, LIFE } from './teacherlist'

export type Stage = 'first' | 'rules' | 'strong'
export const STAGES: Record<Stage, { name: string; about: string }> = {
  first: { name: 'New to go', about: 'From the first stone to a whole game: taking and saving stones, ko, two eyes, the count.' },
  rules: { name: 'I know the rules', about: 'Up to about 15 kyu: ladders, nets, snapbacks, races, life and death, good shape, how games begin.' },
  strong: { name: 'I play already', about: 'From about 15 kyu: weak groups, invasions, ko fights, harder life and death, the endgame, on larger boards.' },
}
export const isStage = (s: unknown): s is Stage => typeof s === 'string' && Object.hasOwn(STAGES, s)

type Level = 'easy' | 'intermediate' | 'hard'
type Theme = keyof typeof LIFE | 'ko'
/** problems whose best result is a ko, by their authors' own word on the solution */
const KO = 'easy-86 easy-112 intermediate-12 intermediate-20 intermediate-27 intermediate-51 intermediate-79 intermediate-86 intermediate-117 intermediate-124 intermediate-131'.split(' ')
/** shapes of eyes, drawn below, to live or to kill in */
export type DrillKind = Kind | 'live' | 'kill'
type Practice =
  | { drill: DrillKind; n: number }
  | { problem: Theme; level: Level; n: number }
  | { corner: string; side: CornerSide }
  | { endgame: number }
export type Play = { capture: 1 | 5; who: CaptureLevel } | { size: GoSize }
export interface Topic {
  id: string
  stage: Stage
  name: string
  /** what it is about, before it begins */
  about: string
  /** the sentence to take away */
  keep: string
  lessons: [GoBookName, string][]
  practise: Practice[]
  play: Play
}
const NINE: Play = { size: 9 }
export const TOPICS: Topic[] = [
  {
    id: 'taking',
    stage: 'first',
    name: 'Taking stones',
    about: 'Where stones go, what liberties are, and how a stone is taken off the board.',
    keep: 'Count the liberties: a stone with one left can be taken.',
    lessons: [['gofirst', 'Placing a stone'], ['gofirst', 'Taking a stone'], ['gofirst', 'Stones that are connected'], ['gofirst', 'At the edge']],
    practise: [{ drill: 'take', n: 4 }],
    play: { capture: 1, who: 'gentle' },
  },
  {
    id: 'saving',
    stage: 'first',
    name: 'Saving stones',
    about: 'What to do when your own stones have one liberty left, and how stones hold together.',
    keep: 'After every move of White’s, look which of your stones has one liberty left.',
    lessons: [['gofirst', 'Saving a stone'], ['gofirst', 'Connecting']],
    practise: [{ drill: 'save', n: 4 }],
    play: { capture: 1, who: 'steady' },
  },
  {
    id: 'inside',
    stage: 'first',
    name: 'Playing inside, and ko',
    about: 'The two rules that forbid a move, and when a move that looks forbidden is not.',
    keep: 'Taking comes first: a stone may go where it has no liberties if it takes something there.',
    lessons: [['gofirst', 'Where one may not play'], ['gofirst', 'Ko']],
    practise: [{ drill: 'inside', n: 3 }, { drill: 'take', n: 1 }],
    play: { capture: 5, who: 'gentle' },
  },
  {
    id: 'eyes',
    stage: 'first',
    name: 'Two eyes',
    about: 'Why some groups can never be taken, and others are lost though they still stand there.',
    keep: 'Two separate eyes live. The point you need for them is the one the other side wants too.',
    lessons: [['gofirst', 'Two eyes live'], ['gofirst', 'One eye dies']],
    practise: [{ drill: 'live', n: 2 }, { drill: 'kill', n: 2 }],
    play: { capture: 5, who: 'steady' },
  },
  {
    id: 'whole',
    stage: 'first',
    name: 'A whole game',
    about: 'How a game ends and is counted, and then a first one on the small board.',
    keep: 'Surround ground, not only stones: whoever has more of the board wins.',
    lessons: [['gofirst', 'The end of the game']],
    practise: [{ drill: 'save', n: 1 }, { drill: 'take', n: 1 }],
    play: NINE,
  },
  {
    id: 'side',
    stage: 'rules',
    name: 'From which side to give atari',
    about: 'An atari in the wrong place only helps a stone to run away.',
    keep: 'Give atari from the open side, so that the stone runs against the edge or into your stones.',
    lessons: [['gotactics', 'From which side?'], ['gotactics', 'Double atari']],
    practise: [{ drill: 'side', n: 3 }, { drill: 'double', n: 2 }],
    play: NINE,
  },
  {
    id: 'ladder',
    stage: 'rules',
    name: 'The ladder',
    about: 'Atari after atari in a zigzag across the board, and what breaks it.',
    keep: 'Read a ladder to its end before you begin it, and look for a stone on its path.',
    lessons: [['gotactics', 'The ladder'], ['gotactics', 'The ladder breaker']],
    practise: [{ drill: 'ladder', n: 4 }],
    play: NINE,
  },
  {
    id: 'net',
    stage: 'rules',
    name: 'The net',
    about: 'Catching a stone without touching it.',
    keep: 'Where atari only makes it run, take one step back and close every way out.',
    lessons: [['gotactics', 'The net']],
    practise: [{ drill: 'net', n: 4 }],
    play: NINE,
  },
  {
    id: 'snapback',
    stage: 'rules',
    name: 'The snapback',
    about: 'Giving one stone to take several.',
    keep: 'Before you give up on a capture, ask what happens if your stone is taken.',
    lessons: [['gotactics', 'The snapback']],
    practise: [{ drill: 'snapback', n: 3 }, { drill: 'net', n: 1 }],
    play: NINE,
  },
  {
    id: 'killing',
    stage: 'rules',
    name: 'Killing a group',
    about: 'False eyes, the vital point, and making the room smaller first.',
    keep: 'First take the room away from outside, then play the vital point.',
    lessons: [['gotactics', 'A false eye'], ['gotactics', 'The vital point'], ['gotactics', 'Make it smaller first']],
    practise: [{ drill: 'kill', n: 1 }, { problem: 'kill', level: 'easy', n: 3 }],
    play: NINE,
  },
  {
    id: 'living',
    stage: 'rules',
    name: 'Making a group live',
    about: 'Finding two eyes in time, and when neither side can take the other.',
    keep: 'Make the room larger, or take the vital point: one of the two usually lives.',
    lessons: [['gotactics', 'Life without eyes']],
    practise: [{ drill: 'live', n: 1 }, { problem: 'live', level: 'easy', n: 3 }],
    play: NINE,
  },
  {
    id: 'race',
    stage: 'rules',
    name: 'Races',
    about: 'Two groups shut in together: the one with fewer liberties is lost.',
    keep: 'Count both sides’ liberties before you begin, and fill the outside ones first.',
    lessons: [['gotactics', 'A race']],
    practise: [{ drill: 'race', n: 3 }, { problem: 'race', level: 'easy', n: 1 }],
    play: NINE,
  },
  {
    id: 'shape',
    stage: 'rules',
    name: 'Cutting and connecting',
    about: 'Stones that work together, and how to pull the other side’s apart.',
    keep: 'Cut where you can, and mend your own cut before it is used.',
    lessons: [['gostrategy', 'Cut'], ['gostrategy', 'Mend your cut'], ['gostrategy', 'The bamboo joint'], ['gostrategy', 'The head of two stones']],
    practise: [{ drill: 'double', n: 2 }],
    play: NINE,
  },
  {
    id: 'opening',
    stage: 'rules',
    name: 'How a game begins',
    about: 'Corners, then sides, then the middle, and the calmest corner sequence.',
    keep: 'Take the corners first, and spread along the third and fourth lines.',
    lessons: [['gostrategy', 'Corners first'], ['gostrategy', 'A base at the side']],
    practise: [{ corner: 'slide', side: 'hold' }, { corner: 'slide', side: 'visit' }],
    play: { size: 13 },
  },
  {
    id: 'running',
    stage: 'strong',
    name: 'Weak groups',
    about: 'Getting your own stones out before they are shut in, and shutting in theirs.',
    keep: 'Before each move ask which group on the board is the weakest, yours or White’s.',
    lessons: [['gostrategy', 'Out into the open']],
    practise: [{ drill: 'save', n: 2 }, { drill: 'net', n: 2 }],
    play: { size: 13 },
  },
  {
    id: 'invading',
    stage: 'strong',
    name: 'Invading a corner',
    about: 'What lies open under a star point, and what the other side gets for it.',
    keep: 'Invade while the corner is still open, but not where it only makes White’s wall useful.',
    lessons: [['gostrategy', 'Under the star point']],
    practise: [{ corner: 'invasion', side: 'visit' }, { corner: 'invasion', side: 'hold' }, { problem: 'live', level: 'easy', n: 1 }],
    play: { size: 13 },
  },
  {
    id: 'ko',
    stage: 'strong',
    name: 'Fighting a ko',
    about: 'Threats, answers, and what a ko is worth.',
    keep: 'Count your threats before you start a ko, and never waste one.',
    lessons: [['gotactics', 'A threat for the ko']],
    practise: [{ problem: 'ko', level: 'intermediate', n: 3 }],
    play: { size: 13 },
  },
  {
    id: 'ending',
    stage: 'strong',
    name: 'The endgame',
    about: 'Moves that must be answered, and the order in which to play the last borders.',
    keep: 'First the moves White has to answer, then the largest of the others.',
    lessons: [['gostrategy', 'Sente'], ['gostrategy', 'The monkey jump']],
    practise: [{ endgame: 3 }],
    play: { size: 13 },
  },
  {
    id: 'killing2',
    stage: 'strong',
    name: 'Killing, read further',
    about: 'Groups with more room and more tricks, in real corners.',
    keep: 'Read White’s best answer, not the one you hope for.',
    lessons: [],
    practise: [{ problem: 'kill', level: 'intermediate', n: 4 }],
    play: { size: 19 },
  },
  {
    id: 'living2',
    stage: 'strong',
    name: 'Living, read further',
    about: 'Small groups under pressure, where only one move holds.',
    keep: 'If the obvious eye fails, look for a move that threatens something first.',
    lessons: [],
    practise: [{ problem: 'live', level: 'intermediate', n: 4 }],
    play: { size: 19 },
  },
]
export const topicBy = (id: string) => TOPICS.find((t) => t.id === id) ?? null

// ---- exercises -------------------------------------------------------------------
/** Groups with one point that decides, Black's stones in the corner of a 9×9 board: the last row is the first line. */
const EYES: string[][] = [
  ['O O O O .', 'X X X O .', '. X X O .', '. . X O .'],
  ['O O . . .', 'X X O . .', '. X O . .', '. X O . .', '. X O . .', 'X X O . .', 'O O . . .'],
  ['O O O O O .', 'X X X X O .', 'X . . X X O', 'X . . . X O'],
  ['. O O O . .', 'O X X X O .', 'X X . X X O', 'X . . . X O', 'X X . X X O'],
  ['. O O O O .', 'O X X X X O', 'X X . . X O', 'X . . . X O', 'X X . X X O'],
]
/** the points that make two eyes of each, the first of them the one that also kills */
const VITAL: string[][] = [['A1'], ['A4'], ['C1', 'B1', 'C2'], ['C2'], ['C2', 'C3', 'D2']]

interface Drill {
  b: string[]
  w: string[]
  target: string[]
  ok: string[]
  then: { reply: string; ok: string[] }[]
  rest: string[]
}
const words = (s: string) => (s ? s.split(' ') : [])
export const drillsOf = (kind: DrillKind) => (kind === 'live' || kind === 'kill' ? EYES.length : DRILLS[kind].length)
function drillAt(kind: DrillKind, n: number): Drill | null {
  if (kind === 'live' || kind === 'kill') {
    const rows = EYES[n]
    if (!rows) return null
    const on = (c: string) => rows.flatMap((row, i) => row.split(' ').flatMap((v, x) => (v === c ? [`${LETTERS[x]}${rows.length - i}`] : [])))
    const [inner, outer] = [on('X'), on('O')]
    return kind === 'live' ? { b: inner, w: outer, target: inner, ok: VITAL[n], then: [], rest: [] } : { b: outer, w: inner, target: inner, ok: VITAL[n].slice(0, 1), then: [], rest: [] }
  }
  const line = DRILLS[kind][n]
  if (!line) return null
  const [b, w, target, ok, then, rest] = line.split('|').map(words)
  return { b, w, target, ok, then: Array.from({ length: then.length / 2 }, (_, i) => ({ reply: then[2 * i], ok: then[2 * i + 1].split('/') })), rest }
}
interface Words {
  title: string
  text: (many: boolean) => string
  done: string
  hint: string
}
const marked = (many: boolean) => (many ? 'The marked white stones' : 'The marked white stone')
const SAID: Record<DrillKind, Words> = {
  take: { title: 'Take', text: (m) => `${marked(m)} ${m ? 'have' : 'has'} one liberty left. Take ${m ? 'them' : 'it'}.`, done: 'Taken.', hint: 'Go round the marked stones: one point beside them is still empty.' },
  inside: { title: 'Take from inside', text: (m) => `${marked(m)} ${m ? 'have' : 'has'} one liberty left, a point shut in on every side. May you play there? Try it.`, done: 'Allowed, for the white stones come off first.', hint: 'The last liberty is the one empty point beside the marked stones.' },
  save: { title: 'Save your stones', text: (m) => `Your marked ${m ? 'stones are' : 'stone is'} in atari. One move saves ${m ? 'them' : 'it'}.`, done: 'Saved.', hint: 'Can one of the stones that hold them be taken? If not, stretch to where there is room.' },
  side: { title: 'From which side?', text: (m) => `Catch the marked ${m ? 'stones' : 'stone'}. Give atari from the side that leaves no way out.`, done: 'Caught.', hint: 'There are two liberties. Fill the one that leads to open ground.' },
  double: { title: 'Two at once', text: () => 'One move puts both marked groups in atari. Find it.', done: 'White can save only one of them.', hint: 'Look for a point that both groups need as a liberty.' },
  ladder: { title: 'A ladder', text: (m) => `Catch the marked ${m ? 'stones' : 'stone'} in a ladder: atari at every move. Which way does it work?`, done: 'The ladder works to its end.', hint: 'Fill the liberty that leads to open ground, so that the other leads back into your stones.' },
  net: { title: 'A net', text: (m) => `Atari would only make the marked ${m ? 'stones' : 'stone'} run. Catch ${m ? 'them' : 'it'} without touching.`, done: 'Every way out is closed.', hint: 'Stand one step away, where both ways out lead past your stone.' },
  snapback: { title: 'A snapback', text: () => 'The marked stones can be caught if you give a stone first. Where?', done: 'White may take one, and loses more.', hint: 'Play where White can take your stone, and see how many liberties White has left then.' },
  race: { title: 'A race', text: (m) => `The marked ${m ? 'stones' : 'stone'} and yours beside ${m ? 'them' : 'it'} are both short of liberties. Find the move that wins the race.`, done: 'One move ahead.', hint: 'Each move has to cost White a liberty. Which one costs you none?' },
  live: { title: 'Make two eyes', text: () => 'White is all around your marked group. Make two eyes.', done: 'Two eyes: the group lives.', hint: 'Which empty point touches the most of the others?' },
  kill: { title: 'Prevent two eyes', text: () => 'The marked white group is shut in, and it is your move. Prevent two eyes.', done: 'Wherever White plays now, there will be one eye only.', hint: 'Which empty point touches the most of the others? White wants it too.' },
}
/** An exercise as a step of the lessons, the board turned one of eight ways, so that it is not known by its place. */
export function drillStep(kind: DrillKind, n: number, way = 0): GoStep | null {
  const d = drillAt(kind, n)
  if (!d) return null
  const size = 9
  const at = (name: string) => {
    const [x, y] = turned(LETTERS.indexOf(name[0]), Number(name.slice(1)) - 1, size, way)
    return `${LETTERS[x]}${y + 1}`
  }
  const all = (names: string[]) => names.map(at)
  const { title, text, done, hint } = SAID[kind]
  // the numbers of a long ladder would cover the board
  const rest = d.rest.slice(0, 10)
  return {
    title,
    text: text(d.target.length > 1),
    done,
    hint,
    size,
    b: all(d.b),
    w: all(d.w),
    show: all(d.target),
    ok: all(d.ok),
    ...(d.then.length ? { then: d.then.map((t) => ({ reply: at(t.reply), ok: all(t.ok) })) } : {}),
    ...(rest.length ? { follow: { moves: all(rest), say: 'The numbers show how it goes on.' } } : {}),
  }
}

// ---- sessions --------------------------------------------------------------------
/** how a task went: found at the first try, after a miss or with help, or left out */
export type How = 'clean' | 'helped' | 'skipped'
export type Task = (
  | { kind: 'lesson'; book: GoBookName; title: string }
  | { kind: 'drill'; of: DrillKind; n: number; way: number }
  | { kind: 'problem'; id: string }
  | { kind: 'corner'; id: string; side: CornerSide; way: number }
  | { kind: 'endgame'; id: string }
  | { kind: 'game'; play: Play }
) & {
  /** the idea an exercise comes back from, when it is another than the session's */
  from?: string
  how?: How
}
export interface Session {
  id: string
  topic: string
  /** gone through before, so that its lessons are not told again */
  again: boolean
  tasks: Task[]
  /** the task under way; past the last one, the session is over */
  at: number
  /** what is known has been brought up to date with it */
  settled?: boolean
}
export interface Teaching {
  stage: Stage
  /** by topic: how often it went well in a row, and when it comes back */
  known: Progress
  /** exercises of late, not to be set again so soon */
  used: string[]
  /** the rank the computer plays the games of a session at */
  rank: string
  session: Session | null
}
export const FIRST_RANK: Record<Stage, string> = { first: '20k', rules: '18k', strong: '12k' }
export const beginner = (stage: Stage): Teaching => ({ stage, known: {}, used: [], rank: FIRST_RANK[stage], session: null })

const ORDER: Stage[] = ['first', 'rules', 'strong']
/** The idea to go on with, and whether it comes back: what is due and what is new by turns, so that neither waits for ever. */
export function nextTopic(t: Teaching, now: number): { topic: Topic; again: boolean } {
  const due = (x: Topic) => t.known[x.id]?.due ?? Infinity
  const back = TOPICS.filter((x) => due(x) <= now).sort((a, b) => due(a) - due(b))[0]
  const fresh = TOPICS.find((x) => ORDER.indexOf(x.stage) >= ORDER.indexOf(t.stage) && !t.known[x.id])
  if (back && (!fresh || !t.session?.again)) return { topic: back, again: true }
  if (fresh) return { topic: fresh, again: false }
  // all is learnt, and nothing due: what comes back soonest
  return { topic: [...TOPICS].sort((a, b) => due(a) - due(b))[0], again: true }
}

const pick = <T>(all: readonly T[], random: () => number) => all[Math.min(all.length - 1, Math.floor(random() * all.length))]
export const taskKey = (t: Task) =>
  t.kind === 'drill' ? `${t.of}/${t.n}` : t.kind === 'problem' ? t.id : t.kind === 'corner' ? cornerKey(t.id, t.side) : t.kind === 'endgame' ? endgameKey(t.id) : ''
/** the ids of a theme's problems, the easy ones first */
const LIVES = { ...Object.fromEntries(Object.entries(LIFE).map(([k, v]) => [k, words(v).filter((id) => !KO.includes(id))])), ko: KO } as Record<Theme, string[]>

/** what a problem of the collection is about */
export const lifeOf = (id: string) => (Object.keys(LIVES) as Theme[]).find((k) => LIVES[k].includes(id)) ?? null
export const LIFE_TITLES: Record<Theme, string> = { kill: 'Kill the group', live: 'Live', race: 'Who is first?', ko: 'Make a ko' }
export const LIFE_ASKS: Record<Theme, string> = {
  kill: 'White’s group cannot live if you find the right point.',
  live: 'Your group is in danger, and one move saves it.',
  race: 'Your stones and White’s are both in danger. The first move decides.',
  ko: 'Neither side can have it all here. The best there is, is a ko.',
}

function exercises(p: Practice, avoid: Set<string>, random: () => number): Task[] {
  const out: Task[] = []
  /** `n` of these keys, those not set of late first, in the order they are listed in: the easier ones come first */
  const some = (keys: string[], n: number) => {
    const fresh = keys.filter((k) => !avoid.has(k))
    const from = fresh.length >= n ? fresh : keys
    // from the easier end, but not the same each time
    const near = from.length <= 6 ? from : from.slice(0, Math.max(n, Math.ceil(from.length / 2)))
    const took = new Set<string>()
    while (took.size < Math.min(n, near.length)) took.add(pick(near.filter((k) => !took.has(k)), random))
    for (const k of took) avoid.add(k)
    return keys.filter((k) => took.has(k))
  }
  if ('drill' in p)
    for (const k of some(Array.from({ length: drillsOf(p.drill) }, (_, n) => `${p.drill}/${n}`), p.n)) out.push({ kind: 'drill', of: p.drill, n: Number(k.split('/')[1]), way: Math.floor(random() * 8) })
  else if ('problem' in p) for (const id of some(LIVES[p.problem].filter((id) => id.startsWith(`${p.level}-`)), p.n)) out.push({ kind: 'problem', id })
  else if ('corner' in p) {
    const { id, side, way } = pickCorner(p.corner, p.side, new Set(), undefined, random)
    out.push({ kind: 'corner', id, side, way })
  } else
    for (let i = 0; i < p.endgame; i++) {
      const e = pickGoEndgame('any', avoid)
      avoid.add(endgameKey(e.id))
      out.push({ kind: 'endgame', id: e.id })
    }
  return out
}

/** A session on this idea. Lessons done before are not told again (`learnt` holds them as `book/title`). */
export function makeSession(t: Teaching, topic: Topic, again: boolean, learnt: readonly string[], random = Math.random): Session {
  const avoid = new Set(t.used)
  const lessons = again ? [] : topic.lessons.filter(([book, title]) => !learnt.includes(`${book}/${title}`)).map(([book, title]): Task => ({ kind: 'lesson', book, title }))
  const own = topic.practise.flatMap((p) => exercises(p, avoid, random))
  // one from another idea met before, the one that was least sure first
  const before = TOPICS.filter((x) => x !== topic && t.known[x.id] && x.practise.some((p) => 'drill' in p)).sort((a, b) => t.known[a.id].runs - t.known[b.id].runs)[0]
  const older = before
    ? exercises({ ...(before.practise.find((p) => 'drill' in p) as { drill: DrillKind; n: number }), n: 1 }, avoid, random).map((x) => ({ ...x, from: before.id }))
    : []
  return { id: Math.floor(random() * 2 ** 40).toString(36), topic: topic.id, again, tasks: [...lessons, ...own, ...older, { kind: 'game', play: topic.play }], at: 0 }
}

/** The task that a game on the table is, by its mark, or null when it is of no session under way. */
export const markOf = (s: Session) => `${s.id}/${s.at}`
export const taskOf = (s: Session | null | undefined, mark: string | undefined): Task | null => (s && mark && mark === markOf(s) ? (s.tasks[s.at] ?? null) : null)

/** How the task under way went. The first word on it stands, but one left out may be done after all. */
export function noted(s: Session, how: How): Session {
  const tasks = s.tasks.map((t, i) => (i === s.at && (!t.how || t.how === 'skipped') ? { ...t, how } : t))
  return { ...s, tasks }
}
/** On to the next task; one that was not done has been left out. */
export const onward = (s: Session): Session => ({ ...noted(s, 'skipped'), at: Math.min(s.tasks.length, s.at + 1) })
export const over = (s: Session) => s.at >= s.tasks.length

const isExercise = (t: Task) => t.kind !== 'lesson' && t.kind !== 'game'
/** The exercises on the session's own idea: how many there were, and how many went well at the first try. */
export function tally(s: Session): { of: number; clean: number } {
  const own = s.tasks.filter((t) => isExercise(t) && !t.from)
  return { of: own.length, clean: own.filter((t) => t.how === 'clean').length }
}
/** Whether an idea sits: two exercises in three at the first try. */
export const sits = (s: Session) => {
  const { of, clean } = tally(s)
  return clean * 3 >= of * 2
}
/** whether any exercise on the session's own idea was tried */
export const tried = (s: Session) => s.tasks.some((x) => isExercise(x) && !x.from && !!x.how && x.how !== 'skipped')
/** What is known once a session is over. One whose exercises were all left out says nothing. */
export function settled(t: Teaching, now: number): Teaching {
  const s = t.session
  if (!s || s.settled || !over(s)) return t
  let known = tried(s) ? answered(t.known, s.topic, sits(s), now) : t.known
  // an older idea that was missed comes back
  for (const x of s.tasks) if (x.from && x.how === 'helped') known = answered(known, x.from, false, now)
  const used = [...t.used, ...s.tasks.map(taskKey).filter(Boolean)].slice(-60)
  return { ...t, known, used, session: { ...s, settled: true } }
}
// ---- the game of a session --------------------------------------------------------
/** A chance the game held to use the idea of the session. */
export interface Chance {
  kind: Kind
  /** half-moves before it */
  ply: number
  target: string[]
  ok: string[]
  found: boolean
}
/** the kinds of exercise that a topic's game is gone through for */
export const watchedFor = (t: Topic): Kind[] => t.practise.flatMap((p) => ('drill' in p && p.drill !== 'live' && p.drill !== 'kill' ? [p.drill] : []))
/**
 * Goes through a finished game for the chances one side had. One that stays open for several turns counts once, and as
 * found if it was used in the end. It may take a phone a second or two: the page has it done by `teacher.worker.ts`.
 */
export function chances(g: Go, me: Stone, kinds: readonly Kind[]): Chance[] {
  const out: Chance[] = []
  let open: Chance[] = []
  let taken = 0
  for (let i = 0; i < g.moves.length; i++) {
    const { board, taken: t } = g.positionAt(i)
    const all = t.b + t.w
    // a stone may just have been taken in a ko, which `spot` knows nothing of
    const ko = all - taken === 1
    taken = all
    if (g.colourOf(i) !== me || ko) continue
    const now = spot(me === 'b' ? board : board.map((v) => (v ? 3 - v : 0)), g.size, kinds)
    const next: Chance[] = []
    for (const s of now) {
      const target = s.target.map((p) => g.name(p))
      const ok = s.ok.map((p) => g.name(p))
      const same = open.find((c) => c.kind === s.kind && c.target.some((p) => target.includes(p)))
      const c = same ?? { kind: s.kind, ply: i, target, ok, found: false }
      if (ok.includes(g.moves[i])) c.found = true
      if (!same) out.push(c)
      if (!c.found) next.push(c)
    }
    open = next
  }
  return out
}
/** what a chance is called in a sentence */
export const KIND_NAMES: Record<Kind, string> = {
  take: 'stones to take',
  inside: 'stones to take from inside',
  save: 'stones of yours to save',
  side: 'a stone to catch from the right side',
  double: 'a double atari',
  ladder: 'a ladder',
  net: 'a net',
  snapback: 'a snapback',
  race: 'a race to win',
}

/** The rank for the next game: one stronger after a win, one weaker after a loss, among those people begin at. */
const LADDER = RANKS.slice(RANKS.indexOf('1d')).reverse()
export function rankAfter(rank: string, won: boolean): string {
  const i = LADDER.indexOf(rank)
  return LADDER[Math.min(LADDER.length - 1, Math.max(0, (i < 0 ? 0 : i) + (won ? 1 : -1)))]
}

// ---- what is kept ----------------------------------------------------------------
type Loose = Record<string, unknown>
const isObject = (x: unknown): x is Loose => typeof x === 'object' && x !== null && !Array.isArray(x)
const isWay = (x: unknown) => Number.isInteger(x) && (x as number) >= 0 && (x as number) < 8
/** A task as another version of the page may have kept it: whether this one can set it. */
function stands(x: unknown): x is Task {
  if (!isObject(x)) return false
  if (x.how !== undefined && x.how !== 'clean' && x.how !== 'helped' && x.how !== 'skipped') return false
  if (x.from !== undefined && !(typeof x.from === 'string' && topicBy(x.from))) return false
  switch (x.kind) {
    case 'lesson':
      return typeof x.book === 'string' && isGoBook(x.book) && GO_BOOKS[x.book].steps().some((s) => s.title === x.title)
    case 'drill':
      return typeof x.of === 'string' && ([...KINDS, 'live', 'kill'] as string[]).includes(x.of) && Number.isInteger(x.n) && (x.n as number) >= 0 && (x.n as number) < drillsOf(x.of as DrillKind) && isWay(x.way)
    case 'problem':
      return Object.values(LIVES).some((ids) => ids.includes(x.id as string))
    case 'corner':
      return CORNERS.some((c) => c.id === x.id) && (x.side === 'hold' || x.side === 'visit') && isWay(x.way)
    case 'endgame':
      return typeof x.id === 'string' && !!goEndgameBy(x.id)
    case 'game': {
      const p = x.play
      return isObject(p) && (((p.capture === 1 || p.capture === 5) && ['gentle', 'steady', 'sharp'].includes(p.who as string)) || p.size === 9 || p.size === 13 || p.size === 19)
    }
  }
  return false
}
/** What was kept of the teacher, with whatever does not hold left out; null where there is nothing. */
export function readTeaching(x: unknown): Teaching | null {
  if (!isObject(x) || !isStage(x.stage)) return null
  const known = Object.fromEntries(
    Object.entries(isObject(x.known) ? x.known : {}).filter(([id, k]) => topicBy(id) && isObject(k) && Number.isInteger(k.runs) && (k.runs as number) >= 0 && (k.due === null || Number.isFinite(k.due))),
  ) as Progress
  const s = x.session
  const whole = isObject(s) && typeof s.id === 'string' && typeof s.topic === 'string' && !!topicBy(s.topic) && Array.isArray(s.tasks) && s.tasks.length > 0 && s.tasks.every(stands) && Number.isInteger(s.at) && (s.at as number) >= 0 && (s.at as number) <= s.tasks.length
  return {
    stage: x.stage,
    known,
    used: Array.isArray(x.used) ? x.used.filter((u) => typeof u === 'string').slice(-60) : [],
    rank: typeof x.rank === 'string' && LADDER.includes(x.rank) ? x.rank : FIRST_RANK[x.stage],
    session: whole ? { ...(s as unknown as Session), again: !!s.again } : null,
  }
}
/** What was learnt on two devices: what is known here of an idea stands, as with lessons, and the session here goes on. */
export const mergeTeaching = (here: Teaching | null, file: Teaching | null): Teaching | null => (here && file ? { ...here, known: { ...file.known, ...here.known } } : (here ?? (file && { ...file, session: null })))

/** what decides a game of capture go, in a sentence */
export const captureRule = (n: number) => (n === 1 ? 'whoever takes a stone first wins.' : `whoever takes ${n} stones first wins.`)
/** A game of a session, with the task it is. */
export function gameOf(play: Play, rank: string, mark: string, named: (rank: string) => string, setup: { b: string[]; w: string[] }): Go {
  if ('capture' in play)
    return new Go({ size: 9, scoring: 'area', komi: 0, setup, capture: play.capture, computer: { w: play.who }, names: { w: named(play.who) }, taught: mark })
  return new Go({ size: play.size, scoring: 'area', komi: 7.5, computer: { w: rank }, names: { w: named(rank) }, taught: mark, coach: 'why' })
}
