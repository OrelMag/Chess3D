/**
 * The chess teacher: what there is to learn, in three stages, and the sessions made of it, as at go (`teacher.ts`; what the
 * two share is in `sessions.ts`). In `main.ts` a game of chess bears the task it is (`settings.taught`), and the lessons,
 * puzzles, endgames, openings and games there run as they always do. No DOM.
 */
import { Chess, type Move } from 'chess.js'
import { CHESS_DRILLS } from './chessdrills'
import type { ChessIdea } from './chessideas'
import { BOOKS, isBook, type BookName } from './course'
import { ENDGAMES } from './endgames'
import type { Settings } from './game'
import { oddsStart, type ManOdds } from './odds'
import { OPENINGS } from './training'
import { PAWNS_START, type PawnLevel } from './pawns'
import { goodOf, mateLooming } from './reasons'
import { isObject, mergeKept, newId, nextIn, pick, readKept, settledIn, some, type Kept, type SessionOf, type Step, type TopicOf } from './sessions'

export type ChessStage = 'first' | 'rules' | 'strong'
export const CHESS_STAGES: Record<ChessStage, { name: string; about: string }> = {
  first: { name: 'New to chess', about: 'From the first pawn move to a whole game: how the men move, what they are worth, check and mate.' },
  rules: { name: 'I know the rules', about: 'Up to a rating of about 1200: forks, pins and the other tactics, simple mates, first endgames and openings.' },
  strong: { name: 'I play already', about: 'From a rating of about 1200: giving men to win, attacks on the king, plans, and endgames with rooks and pawns.' },
}
export const isChessStage = (s: unknown): s is ChessStage => typeof s === 'string' && Object.hasOwn(CHESS_STAGES, s)

export type DrillKind = keyof typeof CHESS_DRILLS
type Practice = { drill: DrillKind; n: number } | { endgame: string } | { opening: 'w' | 'b' }
export type ChessPlay = { pawns: PawnLevel } | 'game'
export interface ChessTopic extends TopicOf<ChessStage> {
  lessons: [BookName, string][]
  practise: Practice[]
  play: ChessPlay
  /** what the coach calls the idea when it comes up in a game (`chessideas.ts`) */
  ideas?: ChessIdea[]
}
export const CHESS_TOPICS: ChessTopic[] = [
  {
    id: 'lines',
    stage: 'first',
    name: 'Pawns, rooks and bishops',
    about: 'How the pawn walks and takes, and the two men that go in straight lines.',
    keep: 'Before each move, look along the lines of your rooks and bishops: what stands at the end?',
    lessons: [['first', 'The pawn steps forward'], ['first', 'The pawn takes sideways'], ['first', 'The rook'], ['first', 'The bishop']],
    practise: [{ drill: 'line', n: 3 }],
    play: { pawns: 'gentle' },
  },
  {
    id: 'leaps',
    stage: 'first',
    name: 'Queen, knight and king',
    about: 'The strongest piece, the one that jumps, and the one the game is about.',
    keep: 'A knight always lands on the other colour of square, so look for what stands there.',
    lessons: [['first', 'The queen'], ['first', 'The knight'], ['first', 'The king']],
    practise: [{ drill: 'leap', n: 3 }],
    play: { pawns: 'gentle' },
  },
  {
    id: 'worth',
    stage: 'first',
    name: 'What to take',
    about: 'What the men are worth, and how to see whether one can be taken for nothing.',
    keep: 'After every move of your opponent’s, ask which of the men nobody guards.',
    lessons: [['first', 'What the men are worth'], ['tactics', 'Loose men'], ['tactics', 'Counting']],
    practise: [{ drill: 'take', n: 4 }],
    play: { pawns: 'steady' },
    ideas: ['loose'],
  },
  {
    id: 'mate',
    stage: 'first',
    name: 'Check and mate',
    about: 'Attacking the king, getting out of it, and how a game is won.',
    keep: 'Look at every check you have: one of them may be mate.',
    lessons: [['first', 'Check'], ['first', 'Out of check'], ['first', 'Checkmate']],
    practise: [{ drill: 'mate1', n: 4 }],
    play: 'game',
    ideas: ['mate'],
  },
  {
    id: 'special',
    stage: 'first',
    name: 'Castling, and a pawn’s last step',
    about: 'The three rules that are easily forgotten: castling, a pawn that arrives, and taking in passing.',
    keep: 'Castle early, and count the steps of every pawn that has a free way.',
    lessons: [['first', 'Castling'], ['first', 'A pawn becomes a queen'], ['first', 'In passing']],
    practise: [{ drill: 'crown', n: 3 }],
    play: 'game',
  },
  {
    id: 'queenmate',
    stage: 'first',
    name: 'Mate with the queen',
    about: 'How to win when you have a queen and nobody has anything else, without letting it slip into a draw.',
    keep: 'Shut the king in with the queen, bring your own, and leave him a square until it is mate.',
    lessons: [['first', 'Mate with queen and king'], ['first', 'Stalemate is a draw']],
    practise: [{ endgame: 'queen' }, { drill: 'mate1', n: 2 }],
    play: 'game',
    ideas: ['mate'],
  },
  {
    id: 'begin',
    stage: 'first',
    name: 'How a game begins',
    about: 'The centre, the men that come out first, and the king put away in time.',
    keep: 'A pawn in the centre, knights and bishops out, then castle.',
    lessons: [['strategy', 'Take the centre'], ['strategy', 'Bring your men out'], ['strategy', 'Win time'], ['strategy', 'Castle in time']],
    practise: [{ opening: 'w' }],
    play: 'game',
  },
  {
    id: 'fork',
    stage: 'rules',
    name: 'Forks',
    about: 'One man attacks two, and only one of them can get away.',
    keep: 'Look for a square from which one of your men reaches two of theirs.',
    lessons: [['first', 'The fork'], ['tactics', 'The royal fork'], ['tactics', 'The pawn fork'], ['tactics', 'The queen’s double attack']],
    practise: [{ drill: 'fork', n: 4 }],
    play: 'game',
    ideas: ['fork'],
  },
  {
    id: 'pin',
    stage: 'rules',
    name: 'Pins',
    about: 'A man that cannot move, because the king stands behind it.',
    keep: 'A pinned man guards nothing and cannot run: attack it again.',
    lessons: [['tactics', 'The pin']],
    practise: [{ drill: 'pin', n: 4 }],
    play: 'game',
    ideas: ['pin'],
  },
  {
    id: 'skewer',
    stage: 'rules',
    name: 'Skewers',
    about: 'Two men on one line, the greater in front: when it steps aside, the other falls.',
    keep: 'Look for a king and a loose man on the same rank, file or diagonal.',
    lessons: [['tactics', 'The skewer']],
    practise: [{ drill: 'skewer', n: 4 }],
    play: 'game',
    ideas: ['win'],
  },
  {
    id: 'open',
    stage: 'rules',
    name: 'Discovered attacks',
    about: 'A man steps out of the way, and the one behind it attacks.',
    keep: 'Where one of your men stands in front of a rook, bishop or queen, ask where it could go with a threat.',
    lessons: [['tactics', 'The discovered attack'], ['tactics', 'Double check']],
    practise: [{ drill: 'open', n: 4 }],
    play: 'game',
    ideas: ['win'],
  },
  {
    id: 'guard',
    stage: 'rules',
    name: 'Taking away the guard',
    about: 'What is guarded can still be won, if the guard goes first.',
    keep: 'Ask what guards the man you want, and whether that can be taken or drawn away.',
    lessons: [['tactics', 'Removing the guard'], ['tactics', 'The overworked queen']],
    practise: [{ drill: 'guard', n: 4 }],
    play: 'game',
    ideas: ['win'],
  },
  {
    id: 'hold',
    stage: 'rules',
    name: 'What does he threaten?',
    about: 'Seeing what the other side wants, and stopping it in time.',
    keep: 'After every move of your opponent’s, ask first what it attacks.',
    lessons: [['tactics', 'What does he threaten?']],
    practise: [{ drill: 'hold', n: 4 }],
    play: 'game',
    ideas: ['danger', 'safe', 'king'],
  },
  {
    id: 'back',
    stage: 'rules',
    name: 'The back rank',
    about: 'A king shut in by his own pawns, and the window that saves yours.',
    keep: 'When the rooks are on open files, look at the last rank, theirs and yours.',
    lessons: [['tactics', 'The back rank'], ['strategy', 'A window for the king']],
    practise: [{ drill: 'back', n: 4 }],
    play: 'game',
    ideas: ['mate', 'king'],
  },
  {
    id: 'mate2',
    stage: 'rules',
    name: 'Mate in two',
    about: 'A first move that leaves the king nothing, then the mate.',
    keep: 'Begin with the checks, and see where the king can go after each.',
    lessons: [['tactics', 'The smothered mate']],
    practise: [{ drill: 'mate2', n: 4 }],
    play: 'game',
    ideas: ['mate'],
  },
  {
    id: 'trap',
    stage: 'rules',
    name: 'Men with nowhere to go',
    about: 'A man that has gone too far can be shut in, and then won.',
    keep: 'Count the squares a man can go to: with none left, attack it.',
    lessons: [],
    practise: [{ drill: 'trap', n: 4 }],
    play: 'game',
    ideas: ['win'],
  },
  {
    id: 'openings',
    stage: 'rules',
    name: 'Openings of your own',
    about: 'One to begin with as White and one as Black, to know what you are aiming for.',
    keep: 'Learn what an opening wants, not only its moves.',
    lessons: [],
    practise: [{ opening: 'w' }, { opening: 'b' }],
    play: 'game',
  },
  {
    id: 'race',
    stage: 'rules',
    name: 'King and pawn',
    about: 'The endgame every other one may turn into: getting one pawn through.',
    keep: 'The king goes first and the pawn follows.',
    lessons: [['strategy', 'The king joins in'], ['strategy', 'The passed pawn']],
    practise: [{ endgame: 'sixth' }, { endgame: 'opposition' }, { drill: 'race', n: 2 }],
    play: 'game',
  },
  {
    id: 'rookmate',
    stage: 'rules',
    name: 'Mate with the rook',
    about: 'The mate that comes up most often, a line at a time.',
    keep: 'Cut the king off, wait until the kings face each other, then check.',
    lessons: [['strategy', 'Trade when you are ahead']],
    practise: [{ endgame: 'rook' }, { drill: 'back', n: 2 }],
    play: 'game',
  },
  {
    id: 'rooks',
    stage: 'strong',
    name: 'What rooks are for',
    about: 'Open files, the seventh rank, and the endgames that rooks decide.',
    keep: 'Rooks belong on open files, and behind passed pawns.',
    lessons: [['strategy', 'Rooks to open files'], ['strategy', 'The seventh rank']],
    practise: [{ drill: 'rooks', n: 3 }],
    play: 'game',
  },
  {
    id: 'plan',
    stage: 'strong',
    name: 'Quiet moves and plans',
    about: 'What to do when there is nothing to take: outposts, weak pawns, and moves that threaten without a check.',
    keep: 'If there is nothing to win, improve the man that stands worst.',
    lessons: [['strategy', 'An outpost for the knight'], ['strategy', 'Aim at the weak pawn']],
    practise: [{ drill: 'quiet', n: 3 }],
    play: 'game',
  },
  {
    id: 'lure',
    stage: 'strong',
    name: 'Drawing a guard away',
    about: 'A man with two jobs is made to choose between them.',
    keep: 'Find the man that holds everything together, and give it something to take.',
    lessons: [['tactics', 'The overworked queen']],
    practise: [{ drill: 'lure', n: 4 }],
    play: 'game',
    ideas: ['win'],
  },
  {
    id: 'between',
    stage: 'strong',
    name: 'The move in between',
    about: 'Before you take back, there may be something better.',
    keep: 'When a man has just been taken, look for a check or a threat before you take back.',
    lessons: [['tactics', 'The move in between']],
    practise: [{ drill: 'between', n: 4 }],
    play: 'game',
    ideas: ['win'],
  },
  {
    id: 'give',
    stage: 'strong',
    name: 'Giving a man to win',
    about: 'Sacrifices that force matters: what you give comes back with interest.',
    keep: 'Work out a sacrifice to its end before you make it.',
    lessons: [],
    practise: [{ drill: 'give', n: 4 }],
    play: 'game',
    ideas: ['win', 'mate'],
  },
  {
    id: 'storm',
    stage: 'strong',
    name: 'Attacking the king',
    about: 'How an attack is brought home once the king’s shelter is open.',
    keep: 'Bring one attacker more than there are defenders, then look for the checks.',
    lessons: [['tactics', 'The smothered mate']],
    practise: [{ drill: 'storm', n: 3 }, { drill: 'smother', n: 1 }],
    play: 'game',
    ideas: ['mate'],
  },
  {
    id: 'mate3',
    stage: 'strong',
    name: 'Mate in three',
    about: 'Longer mates: every answer has to be seen.',
    keep: 'Look at the moves that leave the king the fewest squares.',
    lessons: [],
    practise: [{ drill: 'mate3', n: 4 }],
    play: 'game',
    ideas: ['mate'],
  },
  {
    id: 'rookending',
    stage: 'strong',
    name: 'Rook and pawn',
    about: 'The two positions every rook ending leads to: one that wins, and one that holds.',
    keep: 'With the pawn, build a bridge; against it, keep the third rank, then check from far away.',
    lessons: [],
    practise: [{ endgame: 'lucena' }, { endgame: 'philidor' }, { drill: 'rooks', n: 1 }],
    play: 'game',
  },
  {
    id: 'pawnending',
    stage: 'strong',
    name: 'Pawn endings, read further',
    about: 'Where one tempo decides, and how to hold with a pawn less.',
    keep: 'Count the moves of both sides to the end before you go into a pawn ending.',
    lessons: [],
    practise: [{ endgame: 'behind' }, { drill: 'pawns', n: 3 }],
    play: 'game',
  },
]
export const chessTopic = (id: string) => CHESS_TOPICS.find((t) => t.id === id) ?? null
/** openings that a first acquaintance is worth, the quieter ones first */
const FIRST_OPENINGS = { w: ['italian', 'queens-gambit', 'london', 'scotch'], b: ['two-knights', 'qgd', 'caro-classical', 'scandinavian'] }

// ---- exercises -------------------------------------------------------------------
export interface Drill {
  id: string
  kind: DrillKind
  fen: string
  /** the opponent's move, then the player's and the answers by turns, as in a puzzle */
  line: string[]
}
const DRILLS = new Map(
  (Object.keys(CHESS_DRILLS) as DrillKind[]).flatMap((kind) =>
    CHESS_DRILLS[kind].map((row): [string, Drill] => {
      const [id, fen, line] = row.split('|')
      // the counts of moves were left out of the list
      return [id, { id, kind, fen: `${fen} 0 1`, line: line.split(' ') }]
    }),
  ),
)
export const drillBy = (id: string) => DRILLS.get(id) ?? null
const ALL_KINDS = Object.keys(CHESS_DRILLS) as DrillKind[]
const idsOf = Object.fromEntries(ALL_KINDS.map((k) => [k, [...DRILLS.values()].filter((d) => d.kind === k).map((d) => d.id)])) as Record<DrillKind, string[]>
/** What an exercise asks for, and where to look. */
export const DRILL_SAID: Record<DrillKind, { title: string; ask: string }> = {
  line: { title: 'What can be taken?', ask: 'One of Black’s men stands on a line of your rook or bishop, and nobody guards it. Take it.' },
  leap: { title: 'What can be taken?', ask: 'Your queen, knight or king can take a man that nobody guards. Find it.' },
  take: { title: 'What can be taken?', ask: 'One of your opponent’s men has no guard. Take it.' },
  mate1: { title: 'Mate in one', ask: 'Give checkmate with one move.' },
  crown: { title: 'A pawn arrives', ask: 'One of your pawns is a step from the last rank. Bring it home.' },
  fork: { title: 'A fork', ask: 'Attack two men with one move.' },
  pin: { title: 'A pin', ask: 'A man that stands before its king cannot move. Make use of it.' },
  skewer: { title: 'A skewer', ask: 'Two men stand on one line. Attack the one in front, and take the other.' },
  open: { title: 'A discovered attack', ask: 'One of your men stands in the way of another. Move it with a threat.' },
  guard: { title: 'Take away the guard', ask: 'What you want is guarded. Take the guard first.' },
  back: { title: 'The back rank', ask: 'The king is shut in behind his own pawns. Use the last rank.' },
  mate2: { title: 'Mate in two', ask: 'A move that leaves the king nothing, then the mate.' },
  hold: { title: 'Save it', ask: 'Your opponent threatens something. Find what, and the one move that meets it.' },
  trap: { title: 'Nowhere to go', ask: 'One of your opponent’s men has hardly a square left. Shut it in, and win it.' },
  race: { title: 'Get a pawn through', ask: 'King and pawns only. Find the move that makes a queen in the end.' },
  lure: { title: 'Draw it away', ask: 'One man guards too much. Make it leave its place.' },
  between: { title: 'Something better first', ask: 'You could take back at once. What can you do before that?' },
  give: { title: 'Give to win', ask: 'Give a man, and get more for it.' },
  storm: { title: 'At the king', ask: 'The king’s shelter is open. Bring the attack home.' },
  quiet: { title: 'A quiet move', ask: 'No check and no capture: the strongest move here only threatens.' },
  mate3: { title: 'Mate in three', ask: 'Every move has to leave the king less. Look to the end before you begin.' },
  smother: { title: 'Smothered', ask: 'The king is buried among his own men. Finish him off.' },
  rooks: { title: 'A rook ending', ask: 'Rooks and pawns. Find the move that decides.' },
  pawns: { title: 'A pawn ending', ask: 'Only one move is right here. Count before you play.' },
}
/** What the first move of an exercise was good for, said once it is solved. `played` is the player's first move, as another mate is as good. */
export function drillWhy(d: Drill, played?: Move): string {
  if (played && played.lan !== d.line[1]) return `${played.san} is right. It is checkmate.`
  const c = new Chess(d.fen)
  const [last, ...line] = d.line.map((m): Move => c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }))
  const mate = d.kind === 'hold' && mateLooming(line[0].before)
  if (mate) return `${line[0].san} is right. It meets the threat of ${mate}.`
  // a mate at the end is what the engine would have seen
  return `${line[0].san} is right. ${goodOf(line[0], line, c.isCheckmate() ? 100_000 - line.length : null, last) ?? ''}`.trim()
}

// ---- sessions --------------------------------------------------------------------
export type ChessTask = ({ kind: 'lesson'; book: BookName; title: string } | { kind: 'puzzle'; id: string } | { kind: 'endgame'; id: string } | { kind: 'opening'; id: string } | { kind: 'game'; play: ChessPlay }) &
  Pick<Step, 'from' | 'how'>
export type ChessSession = SessionOf<ChessTask>
export interface ChessTeaching extends Kept<ChessTask, ChessStage> {
  /** how strong the computer plays the games of a session: a step of `STEPS` */
  step: number
}
/** the odds and ratings the computer plays at, the weakest first: without its queen, rook or knight, then whole and ever stronger */
const STEPS: { elo: number; without?: ManOdds }[] = [
  { elo: 600, without: 'queen' },
  { elo: 600, without: 'rook' },
  { elo: 600, without: 'knight' },
  ...Array.from({ length: 21 }, (_, i) => ({ elo: 600 + 100 * i })),
]
const stepAt = (elo: number) => STEPS.findIndex((s) => s.elo === elo && !s.without)
export const FIRST_STEP: Record<ChessStage, number> = { first: 0, rules: stepAt(700), strong: stepAt(1300) }
export const newcomer = (stage: ChessStage): ChessTeaching => ({ stage, known: {}, used: [], step: FIRST_STEP[stage], session: null })
/** One step stronger after a win, one weaker after a loss; a draw leaves it. */
export const stepAfter = (step: number, score: number) => Math.min(STEPS.length - 1, Math.max(0, step + Math.sign(score - 0.5)))

export const nextChess = (t: ChessTeaching, now: number): { topic: ChessTopic; again: boolean } => nextIn(CHESS_TOPICS, CHESS_STAGES, t, now)
const taskKey = (t: ChessTask) => (t.kind === 'puzzle' || t.kind === 'endgame' || t.kind === 'opening' ? t.id : '')
export const chessSettled = (t: ChessTeaching, now: number): ChessTeaching => settledIn(t, now, taskKey)

function exercises(p: Practice, avoid: Set<string>, random: () => number): ChessTask[] {
  if ('drill' in p) return some(idsOf[p.drill], p.n, avoid, random).map((id) => ({ kind: 'puzzle', id }))
  if ('endgame' in p) return [{ kind: 'endgame', id: p.endgame }]
  const fresh = FIRST_OPENINGS[p.opening].find((id) => !avoid.has(id)) ?? pick(FIRST_OPENINGS[p.opening], random)
  avoid.add(fresh)
  return [{ kind: 'opening', id: fresh }]
}
/** A session on this idea. Lessons done before are not told again (`learnt` holds them as `book/title`). */
export function chessSession(t: ChessTeaching, topic: ChessTopic, again: boolean, learnt: readonly string[], random = Math.random): ChessSession {
  const avoid = new Set(t.used)
  const lessons = again ? [] : topic.lessons.filter(([book, title]) => !learnt.includes(`${book}/${title}`)).map(([book, title]): ChessTask => ({ kind: 'lesson', book, title }))
  const own = topic.practise.flatMap((p) => exercises(p, avoid, random))
  // one from another idea met before, the one that was least sure first
  const drillIn = (x: ChessTopic) => x.practise.find((p) => 'drill' in p)
  const before = CHESS_TOPICS.filter((x) => x !== topic && t.known[x.id] && drillIn(x)).sort((a, b) => t.known[a.id].runs - t.known[b.id].runs)[0]
  const older = before ? exercises({ ...(drillIn(before) as { drill: DrillKind; n: number }), n: 1 }, avoid, random).map((x) => ({ ...x, from: before.id })) : []
  return { id: newId(random), topic: topic.id, again, tasks: [...lessons, ...own, ...older, { kind: 'game', play: topic.play }], at: 0 }
}

/** The game of a session, with the task it is. New players have White; later the colours change by chance. */
export function chessGame(play: ChessPlay, { stage, step }: ChessTeaching, mark: string, random = Math.random): { settings: Settings; said: string } {
  if (play !== 'game') return { settings: { elo: 600, playerElo: 600, player: 'w', time: null, start: PAWNS_START, pawns: play.pawns, taught: mark }, said: 'Now the game of pawns: whoever brings a pawn across first wins.' }
  const { elo, without } = STEPS[step]
  const player = stage === 'first' || random() < 0.5 ? 'w' : 'b'
  const start = without && oddsStart(without, player === 'w' ? 'b' : 'w')
  return {
    settings: { elo, playerElo: elo, player, time: null, ...(start ? { start } : {}), taught: mark, coach: 'why' },
    said: `Now a game. You have ${player === 'w' ? 'White' : 'Black'}${without ? `, and the computer plays without its ${without === 'queen' ? 'queen' : `queen’s ${without}`}` : ''}.`,
  }
}

// ---- what is kept ----------------------------------------------------------------
/** Whether this version of the page can set a task that another may have kept. */
function stands(x: Record<string, unknown>): boolean {
  switch (x.kind) {
    case 'lesson':
      return typeof x.book === 'string' && isBook(x.book) && BOOKS[x.book].steps().some((s) => s.title === x.title)
    case 'puzzle':
      return typeof x.id === 'string' && DRILLS.has(x.id)
    case 'endgame':
      return ENDGAMES.some((e) => e.id === x.id)
    case 'opening':
      return OPENINGS.some((o) => o.id === x.id)
    case 'game':
      return x.play === 'game' || (isObject(x.play) && ['gentle', 'steady', 'sharp'].includes(x.play.pawns as string))
  }
  return false
}
/** What was kept of the teacher, with whatever does not hold left out; null where there is nothing. */
export function readChessTeaching(x: unknown): ChessTeaching | null {
  if (!isObject(x) || !isChessStage(x.stage)) return null
  const step = x.step as number
  return { ...readKept<ChessTask>(x, (id) => !!chessTopic(id), stands), stage: x.stage, step: Number.isInteger(step) && step >= 0 && step < STEPS.length ? step : FIRST_STEP[x.stage] }
}
export const mergeChessTeaching = (here: ChessTeaching | null, file: ChessTeaching | null): ChessTeaching | null => mergeKept(here, file)
