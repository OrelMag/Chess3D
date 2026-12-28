import { Maia } from './engine/maia'
import { describeLevel, ELO_STEP, ENGINE_LEVEL, MAX_HUMAN_ELO, MIN_ELO } from './engine/levels'
import { choose, thinkingTime, type Minds } from './engine/opponent'
import { browserStockfish, isMate, mateIn, pastOf, Reviewers, Strongest, worksHard, type Line, type SearchOptions } from './engine/stockfish'
import { Chess, type Move, type Square } from 'chess.js'
import { Game, ONLINE_GRACE, other, type Color, type Result, type SavedGame, type Settings, type TimeControl } from './game'
import { BACKDROPS, isBackdrop, type BackdropName } from './scene/backdrop'
import { BOARDS, isBoard, isPlain, PLAINS, type BoardLook, type BoardName } from './scene/board'
import { SURFACES, isSurface, type Surface, type SurfaceName } from './scene/surfaces'
import { DESIGNS, isDesign, type Design, type DesignName } from './scene/layout'
import { drawChess, drawGo } from './diagram'
import { figures, FIGURES, isFigureSet } from './scene/figures'
import { SketchLayer, toggled, type Shape } from './sketch'
import { FlatTable } from './scene/flat'
import { LiveTable } from './scene/live'
import { fits, kept as keptPictures, photographed, portray, SHAPES } from './scene/portrait'
import { Table, type Stones } from './scene/table'
import { nameGoMove, nameGoOpening } from './gonames'
import { GO_BOWLS, GO_STANDS, GO_STONES, GO_WOODS, isGoBowls, isGoStand, isGoStones, isGoWood } from './scene/goban'
import { Go, handicapKomi, handicapPoints, mostHandicap, otherStone, readSgf, type GoResult, type GoSize, type GoProblemSettings, type GoSettings, type SavedGo, type Scoring, type Stone } from './go'
import { GoPlayer } from './engine/goai'
import { PEOPLE, STRONGEST } from './engine/networks'
import { appleMobile, barGraphics, chooseGraphics, crashedAfter, crashedDoing, graphicsBarred, graphicsCrashed, graphicsLikely, graphicsPhase, graphicsWanted, hasGraphics, liveBoardFall, liveBoardFell, showingLive, useGraphics } from './engine/graphics'
import { choose as chooseStone, deadStones, firstThought, KATA, RANKS, rankName, readsDeep, type Reading } from './engine/kata'
import { timberFor, TIMBERS, type TimberName } from './scene/wood'
import { openingOf, parseBook, positionKey, type Book } from './openings'
import { goodOf, movesOf } from './reasons'
import { endgameKey, endgameKomi, endgameProblem, givenUp, GO_ENDGAMES, goEndgameBy, komiSaid, pickGoEndgame } from './goendgames'
import { isManOdds, oddsOf, oddsStart } from './odds'
import { isPawnLevel, pawnMove, PAWNS_START } from './pawns'
import { accuracy, chance, COACH_LOOK, COACHING as CHESS_COACHING, isFault, judge, NAME, nameMove, reviewGame, tally, type Fault, type Label, type Named, type Review, type Verdict } from './review'
import { drawReport, icon } from './ui/analysis'
import { drawGoReport, goMoveName } from './ui/goanalysis'
import { closeReader, copyGame, follow, isThinking, lookAhead, plant, readSoFar, readThrough, search, THINKING, type Tree } from './gosearch'
import { ENDGAMES, endgameBy, endgameStage, reached, sideOf, slipped, type Endgame, type EndgameStage, type Goal } from './endgames'
import { progressOf } from './progress'
import { askChess, CHESS_IDEAS, chessSettle, chessTold, ideaBehind, type ChessMastery, type ChessQuestion } from './chessideas'
import type { Told } from './ideas'
import { heeded, saysProverb, asksAbout, IDEAS, knownOn, note, settle as settleIdeas, told, type Mastery } from './goideas'
import { coachLast, COACHING, explainLast, isCoaching, isGoFault, REVIEW_RANK, reviewGo, suggestMove, type GoAdvice, type GoMoveReview, type GoReview } from './goreview'
import { describeSetup, readSetup, type Setup } from './setup'
import { testFlags } from './testbatch'
import { found, lineOf, openingBy, OPENINGS, trained, trainingStage, written, type Trained, type TrainingStage } from './training'
import { parsePuzzles, pickPuzzle, stageOf, type Puzzle, type Stage } from './puzzles'
import { clack, knock, setSound, tock, wakeSound } from './sound'
import { describeTime, GO_TIMES } from './goclock'
import { besides, chessEntry, describe, exported, forOpening, goEntry, listed, newEntryId, renewed, worthKeeping, type Entry } from './library'
import { shelf } from './shelf'
import { accepts, ASK_AGAIN, isCalm, mayOffer, offers, expectation, withClocks } from './draws'
import { gamesToAdd, LISTS, mergeIdeas, mergeLearning, mergeLessons, mergeTrained, packBackup, readBackup, SEEN, STEPS, type Learning } from './backup'
import { answered as afterAnswer, chessLesson, dueLessons, goLesson, lessonsOf, trimmed, type Progress } from './lessons'
import { drawLibrary, thumbnail } from './ui/library'
import { drawProgress } from './ui/progress'
import { captureMove, CROSSCUT, isCaptureLevel } from './capturego'
import { readGroup, type GroupRead } from './goread'
import { CONFIRM_LOOK, numbered, pliesFor, worthStop, RARE, playedOut, WhyReader, type GoQuestion, type GoWhy, type Trial } from './gowhy'
import { goFacts, stillOpen } from './gorules'
import { factsOf, inDanger, MOVES, whyNot, whyNotTyped, whyStuck, type Fact } from './rules'
import type { Going } from './teacher.worker'
import { proverbFor, saidOf, type Fitting, type ProverbId } from './proverbs'
import { beginner, captureRule, drillStep, FIRST_RANK, gameOf, KIND_NAMES, LIFE_ASKS, LIFE_TITLES, lifeOf, makeSession, markOf, mergeTeaching, nextTopic, noted, onward as onwardIn, over, rankAfter, readTeaching, settled, taskOf, topicBy, watchedFor, type Chance, type DrillKind, type Stage as TeacherStage, type Task, type Teaching } from './teacher'
import { chessGame, chessSession, chessSettled, chessTopic, DRILL_SAID, drillBy, drillWhy, FIRST_STEP, mergeChessTeaching, newcomer, nextChess, readChessTeaching, stepAfter, type ChessStage as ChessTeacherStage, type ChessTask, type ChessTeaching, type ChessTopic } from './chessteacher'
import { drawTeacher, type TeacherOf } from './ui/teacher'
import { lineSaid, weighMove, type ChessTrial } from './whynot'
import { BOOKS, chessStage, GO_BOOKS, goFollow, goStage, goWanted, isBook, isGoBook, type BookName, type CourseStage, type GoBookName, type GoStep, type Shown } from './course'
import { cornerKey, cornerProblem, CORNERS, pickCorner } from './corners'
import { GO_LEVELS, hintPoints, leadsHome, pickGoProblem, region, solution, standing, wanted, type GoLevel, type GoProblem, type GoStage } from './goproblems'
import { deadKey, encode, newId, ONLINE_VERSION, readAnswer, readMessage, readOffer, reconcile, type Invite, type Message, type Offer } from './online'
import { Link } from './net/link'

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const button = (id: string) => $<HTMLButtonElement>(id)
const dialog = (id: string) => $<HTMLDialogElement>(id)
/** Chooses one of a set of buttons; what is no longer offered, or never was, leaves the choice that stands. */
const mark = (name: string, value: string) => {
  const i = [...document.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)].find((i) => i.value === value)
  if (i) i.checked = true
}
const chosen = (name: string) => document.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)!.value

// ---- what the browser remembers ------------------------------------------------
interface Preferences {
  elo: number
  side: string
  /** who plays: play, local or watch */
  mode: string
  /** the two levels of the last game watched */
  white: number
  black: number
  time: string
  set: string
  board: string
  design: string
  backdrop: string
  condition: string
  knights: string
  /** 'inlaid' or 'plain' */
  border: string
  /** 'glossy' or 'matt' */
  lacquer: string
  /** letters and numbers in the board's frame */
  coordinates: boolean
  /** what the board stands on */
  /** the menu's seldom used part stays open */
  more: boolean
  surface: string
  evaluation: boolean
  sound: boolean
  /** near and far men out of focus, as through a camera */
  soft: boolean
  /** the room's light casts shadows; without them the picture settles at once after a move */
  shadows: boolean
  /** the computer may work hard: several cores, reading on the player's time, reviews that read through */
  effort: boolean
  /** the board turns to whoever is to move when two people play */
  turning: boolean
  /** the squares of the last move are outlined */
  lastMove: boolean
  /** men that can be taken at a gain are ringed */
  loose: boolean
  /** a chess clock stands beside the board in timed games */
  clock: boolean
  /** the rating of the puzzles to set */
  puzzle: number
  /** puzzles solved at the first try, one after the other */
  streak: number
  /** puzzles met lately, so that they do not come again soon */
  seen: string[]
  /** the step of the first lessons to go on with, at chess and at go */
  chessCourse: number
  tacticsCourse: number
  strategyCourse: number
  /** the lessons at chess to go on with */
  lessonBook: string
  /** those gone through, as `tactics/The pin` */
  learnt: string[]
  /** say why a move is not allowed */
  rules: boolean
  goCourse: number
  goTacticsCourse: number
  goStrategyCourse: number
  goBook: string
  /** the game the teacher's dialog was last about; nothing before that */
  teacher: string
  /** the game of pawns: the computer's level, or `people` */
  pawns: string
  /** when the coach speaks up in a game of chess against the computer */
  coach: string
  /** when the coach speaks up in a game of go against the computer: `Coaching` */
  goCoach: string
  /** capture go: how many stones win, against whom (a `CaptureLevel`, or `people`), and the colour played */
  goCapture: string
  goCaptureWho: string
  goCaptureColour: string
  /** the opening last practised */
  /** the endgame last practised */
  endgame: string
  opening: string
  /** the game on the table: chess or go */
  game: string
  /** lines on the go board, and how a go game is counted */
  goSize: number
  goRules: string
  /** the go board's wood, the stones' material, and whether they are worn */
  goWood: string
  goStones: string
  goWear: string
  /** the go board as a slab for a table, or on feet for the floor */
  goStand: string
  /** what the bowls are turned from */
  goBowls: string
  /** handicap stones in the last go game set up */
  goHandicap: number
  /** whether the last go game was against the computer, the colour played against it, and the rank it played at */
  goWho: string
  goColour: string
  goRank: string
  /** White's rank when the computer plays both sides */
  goRankW: string
  /** letters and numbers around the go board, such as C12 */
  goCoordinates: boolean
  /** each game's board as it stands on the table, or in 2D, seen from straight above */
  chessView: '3d' | '2d'
  /** the chessmen in 2D, their board (`wood` for the one of 3D, or a plain one), and the go bowls put away there */
  figures: string
  plain: string
  goBare: boolean
  /** in 2D the first tap on a crowded go board only shows where the stone would go */
  goAim: boolean
  goView: '3d' | '2d'
  /** the list of a go game's moves in the menu */
  goMoves: boolean
  /** each go stone printed with the move it was played at */
  goNumbers: boolean
  /** stones in atari ringed, and the point a ko closes marked */
  goAtari: boolean
  /** the name of the move on show, and of the opening */
  goNames: boolean
  /** how long the computer was last given to think over a go move */
  goThink: string
  /** the time of the last go game, as `GO_TIMES` names it */
  goTime: string
  /** how hard the go problems set are, and those solved so far */
  goLevel: string
  /** the corner sequence to practise (`any` for all), and the side to play in it */
  goCorner: string
  goCornerSide: string
  goSolved: string[]
  /** go problems solved at the first try, one after the other */
  goStreak: number
}
const read = <T>(key: string): T | null => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}
/** What stands in a place of the browser's storage, word for word. */
const verbatim = (key: string) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
/** The places of the games on the table, which all tabs share, with what this page last read or wrote there: anything else is another tab's. */
const own = { 'staunton.game': verbatim('staunton.game'), 'staunton.go': verbatim('staunton.go') }
const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // private window: nothing is remembered
  }
}
const prefs: Preferences = { elo: 1200, teacher: '', side: 'w', mode: 'play', white: 1500, black: 1800, time: 'none', set: 'boxwood/ebony', board: 'walnut', design: 'staunton', backdrop: 'blue', condition: 'worn', knights: 'king', border: 'inlaid', lacquer: 'glossy', coordinates: true, surface: 'background', evaluation: false, sound: true, more: false, soft: false, shadows: true, effort: true, turning: true, lastMove: true, loose: false, clock: true, puzzle: 1200, streak: 0, seen: [], chessCourse: 0, tacticsCourse: 0, strategyCourse: 0, lessonBook: 'first', learnt: [], rules: true, goCourse: 0, goTacticsCourse: 0, goStrategyCourse: 0, goBook: 'gofirst', goCoach: 'off', pawns: 'gentle', coach: 'off', goCapture: '1', goCaptureWho: 'gentle', goCaptureColour: 'b', opening: 'italian', endgame: 'queen', game: 'chess', goSize: 19, goRules: 'area', goWood: 'kaya', goStones: 'shell', goWear: 'new', goBowls: 'chestnut', goStand: 'table', goHandicap: 0, goWho: 'computer', goColour: 'b', goRank: '10k', goRankW: '1d', goCoordinates: false, chessView: '3d', figures: 'staunty', plain: 'wood', goBare: false, goAim: true, goView: '3d', goMoves: true, goNumbers: false, goAtari: false, goNames: true, goThink: 'instinct', goTime: 'none', goLevel: 'easy', goCorner: 'any', goCornerSide: 'either', goSolved: [], goStreak: 0 }
/** What was kept, only where it is of the right kind: a damaged preference once kept the page from opening. */
const wholesome = (kept: object | null) =>
  Object.fromEntries(
    Object.entries(kept ?? {}).filter(([k, v]) => {
      const usual = (prefs as unknown as Record<string, unknown>)[k]
      return usual === undefined || (typeof v === typeof usual && v !== null && Array.isArray(v) === Array.isArray(usual))
    }),
  )
Object.assign(prefs, wholesome(read<object>('staunton.prefs')))
// before two people could play, only this was remembered
if ((prefs as { watch?: boolean }).watch && !read<Preferences>('staunton.prefs')?.mode) prefs.mode = 'watch'
const savePrefs = () => {
  write('staunton.prefs', prefs)
  // a board drawn from photographs may need others now
  queueMicrotask(() => table && void wearPictures())
}
const timbers = (): [TimberName, TimberName] => {
  const [white, black] = prefs.set.split('/')
  return [timberFor('w', white), timberFor('b', black)]
}
const design = (): DesignName => (isDesign(prefs.design) ? prefs.design : 'staunton')
const veneers = (): BoardName => (isBoard(prefs.board) ? prefs.board : 'walnut')
/** A printed roll-up has neither inlay nor lacquer; the choices stay as they were for the wooden boards. */
/** Greys out what the chosen set has no use for: woods and wear for a photographed set, knights' facing for carved figures. */
const setOnly = () => {
  const d: Design = DESIGNS[design()]
  for (const id of ['white-woods', 'black-woods', 'condition-choice']) $<HTMLFieldSetElement>(id).disabled = !!d.photographed
  $<HTMLFieldSetElement>('knights-choice').disabled = !!d.figures
}
const woodOnly = () => {
  const printed = !!(BOARDS[veneers()] as { printed?: boolean }).printed
  for (const id of ['border-choice', 'lacquer-choice']) $<HTMLFieldSetElement>(id).disabled = printed
}
const boardLook = (): BoardLook => ({
  veneers: veneers(),
  coordinates: prefs.coordinates,
  border: prefs.border === 'plain' ? 'plain' : 'inlaid',
  lacquer: prefs.lacquer === 'matt' ? 'matt' : 'glossy',
})

// ---- state ----------------------------------------------------------------------
const maia = new Maia()
const rivalFish = browserStockfish()
const adviser = browserStockfish()
/** the engine of the Max level: the rival on several cores, where the browser allows it */
const strongest = new Strongest((f, o) => rivalFish.search(f, o))
const minds: Minds = { predict: (f, e, o) => maia.predict(f, e, o), search: (f, o) => (o.strongest && prefs.effort ? strongest : rivalFish).search(f, o) }

interface Kept extends SavedGame {
  review?: Review | null
  /** just begun, on a page that could not show it: the page loaded for it starts it, though no move is made yet */
  begun?: boolean
}
const kept = read<Kept>('staunton.game')
const resumed = (() => {
  const saved = kept
  try {
    return saved && (saved.moves.length || saved.settings.start || saved.begun) ? Game.restore(saved) : null
  } catch {
    return null
  }
})()
let game = resumed ?? new Game({ elo: prefs.elo, playerElo: prefs.elo, player: 'w', time: null })
/** not there yet while the page shows only the main menu, from which Settings can be opened all the same */
let table: Table
let started = resumed !== null
/** this page has begun a game that the next one is to start; kept each time, for the page saves the game as it goes too */
let begun = false
let side: Color = game.settings.player
let thinking: AbortController | null = null
/** moves in a row that each side has thought its game lost */
let despair: Record<Color, number> = { w: 0, b: 0 }
/** a watched game can be paused and hurried */
let paused = false
/** no engine answered, and the opponent waits for another try */
let stuck = false
let hurried = false
/** half-moves on the board while the player looks back through the game; null shows the game as it stands */
let viewed: number | null = null
/** the better move is on the board in place of the one that was played */
let improving = false

/** the site's test (`sitetest.ts`) is running in this page */
const siteTesting = /^#site-test/.test(location.hash)
/** Loads the page again, saying why to the site's test, which otherwise cannot tell this from Safari ending the page. */
function reloadFor(why: string) {
  try {
    localStorage.setItem('staunton.reloadReason', why)
  } catch {
    // no reason kept
  }
  goOnward()
  void shelvedAll().then(() => location.reload())
}
/**
 * The page is about to be loaded again by the site itself: the next one goes straight on, past the main menu, and the
 * curtain is down already, so that the pages between look like one that is loading. `done` is how far its bar has come.
 * Kept with its time and not in the tab's own storage, which may not follow it into another process.
 */
const ONWARD = 'staunton.onward'
function goOnward(done = 0) {
  write(ONWARD, { at: Date.now(), done })
  $('loading').classList.remove('gone', 'waiting')
  progress(done)
}
/** how far the bar had come when the page before handed over, or null where no page of the site's did */
const onward = (() => {
  const o = read<{ at: number; done: number }>(ONWARD)
  write(ONWARD, null)
  return o && Date.now() - o.at < 60_000 ? o.done : null
})()
function progress(share: number) {
  $('loading').style.setProperty('--done', String(share))
}
if (onward) progress(onward)
maia.barred = () => {
  if (siteTesting) {
    // the test reads go alone; what asked for Maia is kept for it to show
    try {
      localStorage.setItem('staunton.siteTestMaia', (new Error().stack ?? '').split('\n').slice(2, 7).map((l) => l.trim().replace(/^at /, '').replace(/https?:\/\/[^ )]*\//g, '')).join(' < '))
    } catch {
      // not kept
    }
    return 'Maia is not loaded during the site test'
  }
  return appleMobile() && go ? 'Maia is not loaded while go is played on this device' : null
}

// ---- go -------------------------------------------------------------------------
/** the go game on the table, or null while chess is played; the chess game waits meanwhile, kept as it was */
const savedGo = read<SavedGo & { review?: GoReview }>('staunton.go')
let go: Go | null = (() => {
  try {
    // not under the site's test (`sitetest.ts`), whose looks must be the network's only ones
    return prefs.game === 'go' && savedGo && !siteTesting ? Go.restore(savedGo) : null
  } catch {
    return null
  }
})()
/**
 * The page a game is played on: `full` has the whole 3D scene, for chess, and for go wherever the network can stand beside
 * it (`besideScene`); `live` has the go board alone in 3D (`live.ts`), not used; `flat` has no 3D at all (`flat.ts`), for
 * the photographed board on an iPhone's or iPad's graphics card where the two together have had the browser end the page.
 * A game with a friend keeps the whole scene, as loading the page again would break the connection.
 */
const invitation = () => /[#&]join=/.test(location.hash)
const invited = invitation()
type Page = 'full' | 'live' | 'flat'
/**
 * The live board is off: beside it too the browser ended the page, in 9 of its last 16 runs on a phone, and why is not
 * known (docs/iphone-gpu.md). `staunton.goLive` set to `on` brings it back, for trying it.
 */
const liveWished = read<string>('staunton.goLive') === 'on'
/**
 * An iPhone or iPad whose WebAssembly can wait by itself: onnxruntime's build for that takes some 200 MB beside the scene,
 * where the usual one rose past the 2048 MB at which iOS ends a page (docs/iphone-gpu.md).
 */
const suspends = appleMobile() && 'Suspending' in WebAssembly
/** Whether the go network may run on such a phone's graphics card beside the whole 3D scene: until a page has died so. */
const besideScene = () => suspends && !liveBoardFell()
const pageFor = (g: Go | null): Page => {
  if (siteTesting || invited || !g || g.settings.online) return 'full'
  if (!appleMobile() || !graphicsLikely() || besideScene()) return 'full'
  return liveWished && !liveBoardFell() ? 'live' : 'flat'
}
/**
 * Set by a page drawn flat whose photographs of the 3D board are missing or of another board: the page loaded next
 * makes the scene, takes them (`portrait.ts`), and gives the game back to a flat page. It holds the size of the page
 * they are for: a phone's bars come and go, and the page that takes them may be of another height.
 */
const PORTRAY = 'staunton.portray'
const session = (key: string, value?: string | null) => {
  try {
    if (value === undefined) return sessionStorage.getItem(key)
    if (value === null) sessionStorage.removeItem(key)
    else sessionStorage.setItem(key, value)
  } catch {
    // no photographs then: the board is drawn from above
  }
  return null
}
const portraying = session(PORTRAY)?.match(/^(\d+),(\d+)$/)?.slice(1).map(Number) ?? null
if (portraying) session(PORTRAY, null)
/** what this page is; decided once, in `open`, when it is known what is played: until then nothing of it is made */
let page: Page = 'full'
let flat = false
/** this page only knows go: chess loads another */
let goOnly = false
barGraphics(appleMobile() && !siteTesting && !besideScene())
if (besideScene() && !siteTesting) showingLive()
/** the review of a finished game of go, with the game and the number of moves it was made for */
let goReviewOf: { g: Go; at: number; review: GoReview } | null =
  go?.result && savedGo?.review?.moves.length === go.moves.length ? { g: go, at: go.moves.length, review: savedGo.review } : null
let goReviewing: AbortController | null = null
/** the moves on the board while the player goes over a reviewed game, or null for the game as it stands */
let goViewed: number | null = null
/** the better move a review found is on the board in place of the one played */
let goImproving = false
/** a game the computer plays against itself, sped up */
let goHurried = false
/** whether the board shows an earlier position than the game's, or a better move in place of one played */
const goLooking = (g: Go) => (goViewed !== null && goViewed < g.moves.length) || (goImproving && !!goReview())
/** the review of the game on the table, while it still stands as it was reviewed */
const goReview = () => (goReviewOf && go === goReviewOf.g && go.result && go.moves.length === goReviewOf.at ? goReviewOf.review : null)
const keepGo = () => {
  if (!go) return
  shelveGo(go)
  if (worthKeeping(go, true)) go.settings.entry ??= newEntryId()
  if (yieldTo('staunton.go')) return
  write('staunton.go', { ...go.save(), review: goReview() ?? undefined })
  own['staunton.go'] = verbatim('staunton.go')
}
const STONE_NAME = { b: 'Black', w: 'White' } as const
/** the colour at the near edge: Black sits where White sits at chess */
const nearStone = (): Stone => (side === 'w' ? 'b' : 'w')
/** the rank the computer plays a side at, or undefined when a person plays it */
const rankFor = (g: Go, c: Stone) => g.settings.computer?.[c]
/** the computer plays both sides, and the player watches */
const watching = (g: Go) => !!(rankFor(g, 'b') && rankFor(g, 'w'))
/** whether it is the computer's turn to play */
const computerToPlay = (g: Go) => !!rankFor(g, g.turn) && !g.counting && !g.result
/** a game the computer plays against itself, stopped for a while */
let goPaused = false
const stones: Stones = {
  touch: (p) => {
    if (!go || posing || go.result || goLooking(go)) return null
    // online, nothing is touched while the friend is away, and a stone only in one's own turn
    const online = go.settings.online
    if (online && !connected()) return null
    if (go.counting) return go.board[p] ? 'mark' : null
    if (online && go.turn !== online.me) return null
    // while the answer is played out, the moves are its own
    if (go.settings.problem && (answering === go || goStanding(go)?.stage !== 'yours')) return null
    // the computer's turn is not the player's, unless it failed and a tap asks it again
    if (computerToPlay(go)) return goFailed === go ? 'mark' : null
    return go.board[p] ? 'mark' : go.turn
  },
  place: (p) => {
    if (!go) return
    if (go.counting) {
      go.toggleDead(p)
      if (go.settings.online) {
        agreed = { mine: null, theirs: null }
        sendOnline({ t: 'dead', point: go.name(p) })
      }
      return showGo(false)
    }
    // after a failure, a tap asks the computer again
    if (computerToPlay(go)) return void goReply()
    if (go.board[p]) return readStones(p)
    playStone(p)
  },
  aim: (p) => {
    if (!go || !planned() || !prefs.goAim || stones.touch(p) !== go.turn) return aimAt(null), false
    const [a, b] = [0, 1].map((q) => table.goban.onPage(q, table, true))
    // points far enough apart for a finger are played at once
    if (!a || !b || Math.hypot(a.x - b.x, a.y - b.y) >= 30 || (aimed?.p === p && aimed.key === movesKey(go))) return aimAt(null), false
    aimAt(p)
    return true
  },
}
/** the point a finger has aimed at, until the stone is placed, another is aimed at or the position changes */
let aimed: { p: number; key: string } | null = null
function aimAt(p: number | null) {
  const before = aimed
  aimed = p !== null && go ? { p, key: movesKey(go) } : null
  button('aim-place').hidden = $('aim').hidden = !aimed
  if (aimed && go) button('aim-place').textContent = `${tryingHere(go) ? 'Ask about' : 'Place at'} ${go.name(aimed.p)}`
  if (!before && !aimed) return
  table.goban.hover(p, go?.turn ?? 'b')
  table.stage.disturb(false)
  placeAim()
}
/** Lays the two lines over the board's own, as the board is slid and zoomed. */
function placeAim() {
  if (!aimed || !go) return
  const n = go.size
  const [i, j] = [aimed.p % n, Math.floor(aimed.p / n)]
  const ends = [[j * n, j * n + n - 1], [i, i + n * (n - 1)]]
  document.querySelectorAll<HTMLElement>('#aim i').forEach((line, k) => {
    const [a, b] = ends[k].map((q) => table.goban.onPage(q, table, true))
    if (!a || !b) return
    line.style.width = `${Math.hypot(b.x - a.x, b.y - a.y)}px`
    line.style.transform = `translate(${a.x}px, ${a.y - 1}px) rotate(${Math.atan2(b.y - a.y, b.x - a.x)}rad)`
  })
}
button('aim-place').onclick = () => {
  const p = aimed?.p
  aimAt(null)
  if (p !== undefined && go && stones.touch(p) === go.turn) stones.place(p)
}
/** the group last pressed, with the game and moves it was read in */
let goRead: { g: Go; key: string; r: GroupRead } | null = null
/** Shows the liberties of the group at `p`, and any ladder against it; pressed again, it takes them away. */
function readStones(p: number) {
  const g = go!
  const again = readHere(g)?.stones.includes(p)
  // a ladder read out would answer a problem, and is not asked of the computer against a friend
  const r = again ? null : readGroup(g, p, (!g.settings.problem || !!course()) && !g.settings.online)
  goRead = r && { g, key: movesKey(g), r }
  if (r) rule(r.text, true)
  else if (course()) (courseRule = null), showCourse()
  else say(null)
  showGo(false)
}
const readHere = (g: Go) => (goRead?.g === g && goRead.key === movesKey(g) && !goLooking(g) && !g.counting && !g.result ? goRead.r : null)
/** Plays the player's stone, clicked or typed; says why when the rules refuse it, and whether it was played. */
function playStone(p: number): boolean {
  const g = go
  tendGoClock()
  if (!g || g.counting || g.result || goLooking(g) || computerToPlay(g) || !myGoTurn(g)) return false
  if (g.settings.problem && (answering === g || goStanding(g)?.stage !== 'yours')) return false
  const why = g.why(p)
  if (why === 'ko') rule('That would take the ko straight back. Play elsewhere first.')
  if (why === 'suicide') rule('A stone there would have no liberties, and would take nothing.')
  if (why) return false
  // only asked about
  if (tryingHere(g)) return void tryHere(g, p), true
  courseRule = null
  g.play(p)
  sendOnline({ t: 'move', ply: g.moves.length - 1, move: g.moves[g.moves.length - 1], time: g.clock?.save() })
  say(null)
  showGo(true)
  goTurnBoard()
  if (g.result) openPanel(true)
  goReply()
  return true
}
/** Online, a stone is played only in one's own turn, and while the friend is there to see it. */
const myGoTurn = (g: Go) => !g.settings.online || (g.turn === g.settings.online.me && connected())
/** Two people share the screen: the board turns to the one who is to move, once the last move has been seen. */
function goTurnBoard() {
  clearTimeout(turner)
  const g = go
  if (!g || g.settings.computer || g.settings.online || g.settings.problem || !prefs.turning) return
  turner = window.setTimeout(() => {
    // the side whose stones are at the near edge: Black's sits where White's does at chess
    const want: Color = g.turn === 'b' ? 'w' : 'b'
    if (go !== g || g.result || g.counting || goLooking(g) || posing || side === want) return
    side = want
    showGo(false)
    lookFrom(above)
    // once the stone is down, and those it took lie in the lid
  }, g.captured.length ? 1500 : 900)
}

// ---- the computer at go -------------------------------------------------------------
/** the network that plays as people do, and KataGo's own, which plays to win: each is downloaded when first asked */
const people = new GoPlayer(PEOPLE)
const katago = new GoPlayer(STRONGEST)
/** the one the game on the table is played with, which the page speaks of */
let goPlayer = people
/** The network for a game: KataGo's where it plays, unless people of a rank play too and only one network may be held. */
function playerOf(g: Go): GoPlayer {
  const ranks = g.settings.capture ? [] : Object.values(g.settings.computer ?? {})
  if (!ranks.length) return appleMobile() && katago.started ? katago : people
  return ranks.includes(KATA) && (!appleMobile() || ranks.every((r) => r === KATA)) ? katago : people
}
/**
 * The network that answers for a rank. An iPhone or iPad holds one a page, as a second one ends it, so there it is always
 * the game's; and where KataGo plays, it is also the strong player whose judgement is asked, being there already.
 */
const askedOf = (rank: string) => (appleMobile() || (goPlayer === katago && rank === REVIEW_RANK) ? goPlayer : rank === KATA ? katago : people)
const thinkAs = (position: Go, rank: string) => askedOf(rank).think(position, rank)
// a phone's card as in the test runs that lived; on a computer's too, where a look then takes half as long
// (a phone whose scene stands behind the main menu goes over games from there too)
people.capture = katago.capture = !appleMobile() || (besideScene() && !siteTesting)
people.jspi = katago.jspi = suspends
/** Whether a network has a place in this page now: always on a computer; on a phone while go is played or a game of go gone over. */
const mayStand = () => !appleMobile() || siteTesting || !!go || !!goingOver
people.barred = katago.barred = () => (mayStand() ? null : 'the network is not kept while chess is played on this device')
/**
 * Whether costly or doubtful moves may be read through, by KataGo's network on a computer's graphics card. Not where
 * the card has been tried and was no good.
 */
const readsThrough = () => prefs.effort && !appleMobile() && graphics === true && ![people, katago].some((p) => p.state === 'ready' && !p.gpu)
/**
 * The live board is set up and drawn before the network is started beside it, and then left a moment: the two at once,
 * just after chess, had the browser end the page on an iPhone (docs/iphone-gpu.md). Twelve seconds at most.
 */
const calmly = async () => {
  const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))
  const until = performance.now() + 12_000
  while (performance.now() < until && !(table?.stage.settled && $('loading').classList.contains('gone'))) await wait(100)
  await wait(1500)
}
/** Settles what this page is, before anything is made in it. */
function becomes(kind: Page) {
  page = kind
  flat = kind === 'flat'
  goOnly = kind !== 'full'
  const beside = kind === 'full' && besideScene()
  barGraphics(appleMobile() && !siteTesting && !goOnly && !beside)
  // should this page die with the network on the card, go is shown from photographs, and the card stays
  if (kind === 'live' || (beside && !siteTesting)) showingLive()
  if (kind === 'live') people.calm = katago.calm = calmly
  if (appleMobile()) people.capture = katago.capture = goOnly || beside
  // one that went over games from the main menu may have been started on other terms than this page's
  if (appleMobile()) for (const p of [people, katago]) p.restart()
  askGraphics()
}
/** the move the computer is thinking about, so that it is asked only once */
let goThinking: { g: Go; at: number } | null = null
/** the game whose computer could not play its last turn */
let goFailed: Go | null = null
/** looks under way, and the moment the picture is let go after the last of them: see `Stage.hold` */
let looking = 0
let unhold = 0
/** what the page is doing while the network runs on a phone's card, kept for the note after a crash (`graphicsPhase`) */
let phase = ''
let settling = 0
/** when the go board on the table was last set up, in the page's time: a new board's first pictures take memory too */
let goSetAt = 0
const doing = (what: string) => {
  if (what === phase) return
  phase = what
  // when it happened, to tell a crash in the page's first moments, or a new board's, from one later in a game
  const age = (ms: number) => `${Math.round(ms / 1000)} s`
  graphicsPhase(`${what} (the page ${age(performance.now())} old, the go board set up ${age(performance.now() - goSetAt)} before, ${go ? `at move ${go.moves.length + 1}` : 'no game'})`)
}
/** On an iPhone or iPad the scene stops drawing and lets go of the card while the network starts or reads there. */
function spareCard() {
  if (!appleMobile() || !table) return
  clearTimeout(unhold)
  clearTimeout(settling)
  if ((goPlayer.state === 'loading' && graphics === true) || (looking && goPlayer.gpu)) {
    table.stage.hold(true)
    if (looking) doing(page === 'live' ? 'while the computer read there, beside the live 3D board' : flat ? 'while the computer read there, on a page without the 3D scene' : 'while the computer read there, the scene put away')
  }
  // the picture stays held between the looks of one reading, which follow one another within milliseconds
  else
    unhold = window.setTimeout(() => {
      table.stage.hold(false)
      if (goOnly) return doing(flat ? 'while the network waited, on a page without the 3D scene' : 'while the network waited, beside the live 3D board')
      doing('as the scene was drawn again after a reading')
      settling = window.setTimeout(() => doing('with the scene drawn and the network waiting'), 4000)
    }, 400)
}
people.onlook = katago.onlook = (on) => {
  looking += on ? 1 : -1
  spareCard()
}
people.onchange = () => goChanged(people)
katago.onchange = () => goChanged(katago)
/** A network is on its way, ready or gone: what the page says of it. */
function goChanged(player: GoPlayer) {
  if (!table) return
  // on an iPhone or iPad the card shares the phone's memory with the 3D scene, which takes fewer pixels while the
  // network is started there or runs there
  table.stage.thrift(appleMobile() && (player.state === 'loading' ? graphics === true : player.state === 'ready' && player.gpu))
  // after the pixels change, so that the frame drawn at the new size is the one held
  spareCard()
  if (player.state === 'ready' || player.state === 'idle') {
    showThinking()
    showGraphics()
  }
  if (player.state !== 'loading') return
  // KataGo's network fetched for the coach is not what the computer's move waits for
  if (goThinking && go === goThinking.g && !(player === katago && goPlayer !== katago)) say(player.loadingText)
  if (goReviewing) button('go-review-start').textContent = player.loadingText
  if (goExplaining) button('go-explain').textContent = player.loadingText
  if (goAdvising) button('go-suggest').textContent = player.loadingText
  if (goEstimating) button('go-estimate').textContent = player.loadingText
}
/** the moves of a game so far, to know whether an explanation is still about its last move */
const movesKey = (g: Go) => g.moves.join(' ')
/** the moves of a game up to the one on show: what an explanation is about */
const shownKey = (g: Go) => g.moves.slice(0, goViewed ?? g.moves.length).join(' ')
/**
 * The sentences on moves asked about during play, the last one or any earlier, each kept under the moves up to it:
 * stepping back and forth shows them again at once, and a move taken back and played otherwise is asked afresh.
 */
let goExplained: { g: Go; byMoves: Map<string, GoMoveReview> } | null = null
let goExplaining: { g: Go; key: string } | null = null
/** Says what the move on show was worth, the last or one looked back at, as strong players see it. */
async function explainGo() {
  const g = go
  const n = g ? (goViewed ?? g.moves.length) : 0
  if (!g || !n || goExplaining) return
  const moves = g.moves.slice(0, n)
  const key = moves.join(' ')
  const mark = (goExplaining = { g, key })
  showGo(false)
  try {
    const m = await explainLast(g.settings, moves, (position) => thinkAs(position, REVIEW_RANK))
    if (go === g) {
      if (goExplained?.g !== g) goExplained = { g, byMoves: new Map() }
      goExplained.byMoves.set(key, m)
    }
  } catch (e) {
    if (go === g) say(`The move could not be explained ${goTrouble(e)}`)
  } finally {
    if (goExplaining === mark) goExplaining = null
    if (go === g) showGo(false)
  }
}
/** the move suggested to the player whose turn it is, with the game and moves it is for */
let goAdvice: { g: Go; key: string; a: GoAdvice } | null = null
let goAdvising: { g: Go; key: string } | null = null
/** Suggests a move to the player whose turn it is, as strong players would play it, and says why. */
async function suggestGo() {
  const g = go
  if (!g || goAdvising || g.counting || g.result) return
  const key = movesKey(g)
  const mark = (goAdvising = { g, key })
  showGo(false)
  try {
    // a few seconds' reading: enough to weigh the likely moves, short enough to wait for
    const until = performance.now() + 4000
    const inTime = () => performance.now() < until
    const a = await suggestMove(g, (position) => thinkAs(position, REVIEW_RANK), inTime, goPlayer === katago && readsThrough() ? (position) => readThrough(position, (p) => katago.think(p, KATA), Infinity, inTime) : undefined)
    if (go === g && movesKey(g) === key) {
      goAdvice = { g, key, a }
      helpedBy(g, key, 'shown')
    }
  } catch (e) {
    if (go === g) say(`No move could be suggested ${goTrouble(e)}`)
  } finally {
    if (goAdvising === mark) goAdvising = null
    if (go === g) showGo(false)
  }
}
// ---- why not here? ------------------------------------------------------------------
/**
 * The player asks about points instead of playing: what is pressed is weighed against the move strong players would make,
 * and both can be seen played on. It lasts until a move is made, or it is closed.
 */
let trying: { g: Go; key: string; point?: number; busy?: boolean; t?: Trial; trouble?: string; shown: 'mine' | 'better' | null } | null = null
const tryingHere = (g: Go) => (trying?.g === g && trying.key === movesKey(g) && !g.counting && !g.result && !goLooking(g) ? trying : null)
async function tryHere(g: Go, point: number) {
  const now = tryingHere(g)
  // one at a time: each is up to forty looks
  if (!now || now.busy) return
  const mine = (trying = { g, key: now.key, point, busy: true, shown: null } as NonNullable<typeof trying>)
  showGo(false)
  try {
    const moves = [...g.moves, g.name(point)]
    await goPlayer.load()
    // a graphics card's first looks are several times slower than the rest, and would have it taken for too slow
    const position = copyGame(g)
    for (let i = 0; i < 5 && goPlayer.gpu && !pliesFor(goPlayer.lookAt(g.size)) && trying === mine; i++) await thinkAs(position, REVIEW_RANK)
    if (trying !== mine) return
    mine.t = await whyReader(g).weigh(moves)
    helpedBy(g, mine.key, 'hint')
  } catch (e) {
    mine.trouble = `That move could not be looked at ${goTrouble(e)}`
  } finally {
    mine.busy = false
    if (trying === mine && go === g) showGo(false)
  }
}
function showTrying(g: Go) {
  const now = tryingHere(g)
  $('trying').hidden = !now
  if (!now) return
  $('trying').ariaLabel = 'Why not here?'
  $('coach').hidden = true
  const { point, t, busy, shown } = now
  const at = point === undefined ? '' : g.name(point)
  const said = $('trying-said')
  if (!at) said.textContent = 'Which move are you thinking of? Press its point. Nothing is played.'
  else if (busy) said.textContent = goPlayer.state === 'ready' ? `Playing ${at} on…` : 'Getting the go network ready…'
  else if (now.trouble) said.textContent = now.trouble
  else if (t) said.replaceChildren(icon(t.label), Object.assign(document.createElement('strong'), { textContent: ` ${at}.` }), ` ${t.said}${t.better ? '' : ' Press another point, or play it.'}`)
  const [mine, better] = [button('trying-line'), button('trying-better')]
  mine.hidden = !t?.line.length && !t?.brief
  better.hidden = !t?.better
  mine.disabled = better.disabled = !!busy
  mine.setAttribute('aria-pressed', String(shown === 'mine'))
  better.setAttribute('aria-pressed', String(shown === 'better'))
  better.textContent = shown === 'better' && t?.better ? `Better: ${t.better}` : 'Show the better move'
  button('trying-play').hidden = !at || !!busy
  button('trying-play').textContent = shown === 'better' && t?.better ? `Play ${t.better}` : `Play ${at}`
  // while a line is on the board the words make way for it
  $('trying').classList.toggle('following', !!shown)
  if (t && shown) showLetters(numbered(g, { line: shown === 'mine' ? [t.move, ...t.line] : [t.better!, ...t.betterLine], begins: t.colour }, 10))
}
for (const [id, which] of [['trying-line', 'mine'], ['trying-better', 'better']] as const)
  button(id).onclick = async () => {
    const now = trying
    const g = go
    if (!g) return void showLine(which)
    if (!now?.t || now.busy || !g) return
    const { t } = now
    const into = which === 'mine' ? 'line' : 'betterLine'
    // on a slow device a line is only played on once it is asked for
    if (t.brief && !t[into].length && now.shown !== which) {
      Object.assign(now, { busy: true, shown: null })
      showGo(false)
      t[into] = await playedOut(g.settings, [...g.moves, which === 'mine' ? t.move : t.better!], (position) => thinkAs(position, REVIEW_RANK)).catch(() => [])
      now.busy = false
      if (trying !== now || go !== g) return
    }
    now.shown = now.shown === which ? null : which
    if (now.shown === 'better') helpedBy(g, now.key, 'shown')
    showGo(false)
  }
button('trying-close').onclick = () => {
  trying = null
  if (go) return showGo(false)
  endTrying()
  sync()
}
button('trying-play').onclick = () => {
  if (!go) return playTried()
  const now = go && tryingHere(go)
  if (!now || now.point === undefined) return
  const p = now.shown === 'better' ? go!.parse(now.t!.better!) : now.point
  trying = null
  // a better move may be to pass
  if (p === null) button('go-pass').click()
  else playStone(p)
}
/** Who is ahead: pressed, the board shows whose each point is likely to be, and is looked at again after every move */
let goEstimateOn = false
/** the network's reading of the game as it stood, for the side then to move */
let goEstimate: { g: Go; key: string; r: Reading; turn: Stone } | null = null
let goEstimating: { g: Go; key: string } | null = null
/** Asks strong players' eyes who is ahead in the game as it stands. */
async function estimateGo() {
  const g = go
  if (!g) return
  const key = movesKey(g)
  if (goEstimating?.g === g && goEstimating.key === key) return
  const mark = (goEstimating = { g, key })
  const turn = g.turn
  try {
    const r = await thinkAs(g, REVIEW_RANK)
    if (go === g && movesKey(g) === key) goEstimate = { g, key, r, turn }
  } catch (e) {
    if (go === g) {
      goEstimateOn = false
      say(`Who is ahead could not be worked out ${goTrouble(e)}`)
    }
  } finally {
    if (goEstimating === mark) goEstimating = null
    if (go === g) showGo(false)
  }
}
/**
 * Goes over a game of go: with KataGo's network, reading through what looks costly, where a computer's graphics card
 * makes that quick, and else at a glance, as strong players see it. Offline, KataGo's may never have been fetched.
 */
async function goOver(settings: Go['settings'], moves: readonly string[], progress: (share: number) => void, signal: AbortSignal): Promise<GoReview> {
  const glance = () => reviewGo(settings, moves, (position) => thinkAs(position, REVIEW_RANK), progress, signal)
  if (!readsThrough()) return glance()
  const think = (position: Go) => katago.think(position, KATA)
  try {
    await katago.load()
  } catch {
    return glance()
  }
  return katago.gpu ? reviewGo(settings, moves, think, progress, signal, closeReader(think, () => !signal.aborted)) : glance()
}
/** Goes over a finished game with the network, as strong players see it, then shows its last move and what it cost. */
async function startGoReview() {
  const g = go
  if (!g || !g.result || goReviewing || goReview()) return
  const control = (goReviewing = new AbortController())
  const at = g.moves.length
  showGo(false)
  try {
    const review = await goOver(
      g.settings,
      g.moves,
      (share) => !control.signal.aborted && (button('go-review-start').textContent = `Reviewing… ${Math.round(share * 100)}%`),
      control.signal,
    )
    if (go !== g || g.moves.length !== at || !g.result) return
    goReviewOf = { g, at, review }
    goViewed = at
  } catch (e) {
    if (!control.signal.aborted && go === g) say(`The game could not be reviewed ${goTrouble(e)}`)
  } finally {
    if (goReviewing === control) goReviewing = null
    if (go === g) showGo(false)
  }
}
/** Shows the position after this many moves, at any time; in a reviewed game, with what the last of them cost. */
function goLook(at: number) {
  const g = go
  if (!g) return
  const to = Math.max(0, Math.min(g.moves.length, at))
  // at the end, the game as it stands; a reviewed game keeps counting, so that its last move is still explained
  goViewed = to === g.moves.length && !goReview() ? null : to
  goImproving = false
  showGo(true)
}
/** The game as it would stand with the better move the review found in place of move `at`, or null. */
function betterAt(g: Go, review: GoReview, at: number): Go | null {
  const better = review.moves[at - 1]?.better
  if (!better) return null
  const b = Go.restore({ settings: g.settings, moves: g.moves.slice(0, at - 1), dead: [], counting: false, result: null })
  return b.play(better) ? b : null
}
/** Takes the game back to the position on show, and plays on from there: a new line, or the better move. */
function goPlayOn() {
  const g = go
  const review = goReview()
  if (!g || !goLooking(g)) return
  const at = goViewed ?? g.moves.length
  const better = goImproving && review ? review.moves[at - 1]?.better : null
  const to = better ? at - 1 : at
  // a finished game comes back into play first, then its moves go one by one
  while (g.result || g.counting || g.moves.length > to) if (!g.undo()) break
  if (better) g.play(better)
  goViewed = null
  goImproving = false
  goThinking = null
  if (watching(g)) goPaused = true
  say(null)
  showGo(true)
  goTurnBoard()
  goReply()
}
/** The moves a review faults, of the player's own side when one person plays the computer: their number from 1. */
function goLessons(g: Go, review: GoReview): number[] {
  const own = !watching(g) && g.settings.computer ? (rankFor(g, 'b') ? 'w' : 'b') : null
  return review.moves.flatMap((m, i) => (isGoFault(m.label) && (!own || m.colour === own) ? [i + 1] : []))
}
/** the rank a move is measured against: the mover's own when the computer played it, else the rank played against */
const levelOf = (g: Go, c: Stone) => {
  const rank = rankFor(g, c) ?? rankFor(g, otherStone(c))
  // KataGo is no rank that people hold: against it a move is measured by the strongest who do
  return rank === KATA ? REVIEW_RANK : rank
}
/** for each reviewed game, the share of players of the level who would play each move, once asked */
const goShares = new WeakMap<GoReview, Map<number, number>>()
let goSharing: { review: GoReview; i: number } | null = null
/** Asks how many players of the mover's level would play move `i` of a reviewed game, as Maia does at chess. */
async function askShare(g: Go, review: GoReview, i: number) {
  const rank = levelOf(g, g.colourOf(i))
  const known = goShares.get(review) ?? new Map<number, number>()
  goShares.set(review, known)
  // only the network that plays as people do knows what they would play
  if (!rank || askedOf(rank) !== people || known.has(i) || (goSharing?.review === review && goSharing.i === i)) return
  const mark = (goSharing = { review, i })
  try {
    const before = Go.restore({ settings: g.settings, moves: g.moves.slice(0, i), dead: [], counting: false, result: null })
    const r = await thinkAs(before, rank)
    const move = g.moves[i] === 'pass' ? 'pass' : before.parse(g.moves[i])
    known.set(i, r.moves.find((m) => m.move === move)?.p ?? 0)
  } catch {
    // the sentence is whole without it
  } finally {
    if (goSharing === mark) goSharing = null
    if (go === g && goReview() === review) showGo(false)
  }
}
const computerName = (rank: string) => `Computer, ${rankName(rank)}`
/** Why the computer's go did not answer, for people: mostly its network is not here yet, and there is no connection. */
function goTrouble(e: unknown, again = 'Try again.'): string {
  const why = e instanceof Error ? e.message : String(e)
  if (navigator.onLine && !/fetch|request failed|stalled|cut short/i.test(why)) return `(${why}). ${again}`
  return goPlayer === katago
    ? 'yet: KataGo’s network has to be downloaded once, 29 MB, and the connection failed. Try again when you are online, or choose another rank: those you have played before work offline.'
    : 'yet: its network has to be downloaded once, 27 MB, and the connection failed. Try again when you are online.'
}
/** Lets the computer play, when it is its turn. */
async function goReply() {
  const g = go
  if (g?.settings.problem) return void goProblemTurn(g)
  if (g && !computerToPlay(g)) {
    coachLooks(g)
    void readOn(g)
  }
  if (!g || !computerToPlay(g) || (goPaused && watching(g))) return
  const colour = g.turn
  const rank = rankFor(g, colour)!
  const at = g.moves.length
  if (g.settings.capture) return captureReply(g, rank)
  if (goThinking?.g === g && goThinking.at === at) return
  const mark = (goThinking = { g, at })
  const still = () => go === g && g.moves.length === at && goThinking === mark && computerToPlay(g) && !(goPaused && watching(g))
  if (await coachHolds(g, still)) {
    if (goThinking === mark) goThinking = null
    return
  }
  if (!still()) {
    if (goThinking === mark) goThinking = null
    return
  }
  let began = performance.now()
  const think = g.settings.think
  const wanted = think && isThinking(think) ? THINKING[think].seconds : 0
  goFailed = null
  try {
    // the time to think runs from when the network is there: fetching it the first time takes seconds of its own
    if (goPlayer.state !== 'ready') {
      await goPlayer.load()
      began = performance.now()
    }
    // its own clock runs from here; in a timed game it thinks no longer than it can afford
    tendGoClock()
    const spare = g.clock?.spare(colour) ?? Infinity
    const seconds = Math.min(wanted, spare) < 1 ? 0 : Math.min(wanted, spare)
    const r = await thinkAs(g, rank)
    if (goPlayer.state === 'ready') say(null)
    // a moment's thought, as a person takes; longer when both sides are the computer's, to be followed
    // (no need when it is about to read ahead for seconds)
    const wait = seconds ? 0 : (watching(g) ? (goHurried ? 150 + Math.random() * 150 : 900 + Math.random() * 900) : 400 + Math.random() * 800) - (performance.now() - began)
    if (wait > 0) await new Promise((done) => setTimeout(done, Math.min(wait, spare * 500)))
    if (!still()) return
    // people resign a game that is lost beyond doubt, once it is well under way
    if (r.win < 0.02 && r.lead < -15 && at > (g.size * g.size) / 3) {
      g.resign(colour)
      say(`${STONE_NAME[colour]} resigns.`)
      showGo(false)
      return openPanel(true)
    }
    const until = began + seconds * 1000
    const deep = readsDeep(rank)
    const move = seconds ? await (deep ? readDeep(g, r, until, still, rank) : readAhead(g, r, until, still)) : deep ? firstThought(g, r) : chooseStone(g, r)
    if (!still()) return
    g.play(move)
    if (move !== 'pass') {
      showGo(true)
      return void goReply()
    }
    if (!g.counting) {
      say(passed(g, colour))
      showGo(false)
      return void goReply()
    }
    await markDead(g)
  } catch (e) {
    if (go !== g) return
    goFailed = g
    say(`The computer could not play ${goTrouble(e, 'Tap the board to try again.')}`)
  } finally {
    if (goThinking === mark) goThinking = null
  }
}
/** The computer's move in capture go, from a search of its own (`capturego.ts`), after a moment's thought. */
function captureReply(g: Go, level: string) {
  const at = g.moves.length
  setTimeout(() => {
    if (go !== g || g.moves.length !== at || !computerToPlay(g)) return
    g.play(captureMove(g, isCaptureLevel(level) ? level : 'gentle'))
    say(null)
    showGo(true)
    if (g.result) openPanel(true)
  }, 500 + Math.random() * 500)
}
/** What is said when a side passes: that, and whether anything is left to play for. */
function passed(g: Go, who: Stone): string {
  const open = prefs.rules && !g.settings.online ? stillOpen(g) : null
  return `${STONE_NAME[who]} passes.${open ? ` ${open}` : ''}`
}

// ---- the coach at go ----------------------------------------------------------------
/** strong players' readings of the last few positions, so that the one before a move is there when the move is made */
const goLooks = new Map<string, Promise<Reading>>()
let goLooksOf: Go | null = null
function coachThinks(of: Go, position: Go): Promise<Reading> {
  if (goLooksOf !== of) goLooks.clear()
  goLooksOf = of
  const key = movesKey(position)
  let r = goLooks.get(key)
  if (!r) {
    goLooks.set(key, (r = thinkAs(position, REVIEW_RANK)))
    r.catch(() => goLooks.delete(key))
    if (goLooks.size > 6) goLooks.delete(goLooks.keys().next().value!)
  }
  return r
}
/**
 * Whether the coach looks over the player's moves here: in an untimed game against the computer, and not where a look
 * takes seconds. Nor beside the go board alone in 3D (`live`) on an iPhone's or iPad's card, where the browser ended the
 * page (docs/iphone-gpu.md).
 */
const coached = (g: Go) => coachable(g) && goPlayer.lookAt(g.size) < SLOWEST
/** what the coach does in this game: the player's choice, or the teacher's in a game of a session */
const goCoachOf = (g: Go) => g.settings.coach ?? prefs.goCoach
const coachable = (g: Go) => isCoaching(goCoachOf(g)) && goCoachOf(g) !== 'off' && !!g.settings.computer && !watching(g) && !g.settings.capture && !g.settings.problem && !g.clock && !(goPlayer.gpu && page === 'live')
const SLOWEST = 4000
/** the turns of each game that found the device too slow for what the coach was asked for */
const slowTurns = new WeakMap<Go, number>()
/**
 * Says once a game that the coach does less here, over the board too, where the menu is closed: silence would pass for
 * having nothing to say. At the second such turn, as a graphics card is slow at first.
 */
function tooSlow(g: Go, text: string) {
  const turns = (slowTurns.get(g) ?? 0) + 1
  slowTurns.set(g, turns)
  if (turns === 2) rule(text)
}
/** While the player thinks, the coach looks at the position already. */
function coachLooks(g: Go) {
  if (g.counting || g.result) return
  if (coachable(g) && goPlayer.state === 'ready' && !coached(g)) return tooSlow(g, `This device is too slow for the coach on ${g.size}×${g.size}, so it stays silent.`)
  if (!coached(g)) return
  const key = movesKey(g)
  void paced(g)
    .then((): Promise<unknown> | void => {
      if (go !== g || movesKey(g) !== key || g.counting || g.result || !coached(g)) return
      if (reasoned(g)) return whyLooks(g)
      if (goCoachOf(g) === 'why') tooSlow(g, `This device is too slow for the coach’s reasons and questions on ${g.size}×${g.size}. It still stops at costly moves.`)
      return coachThinks(g, copyGame(g))
    })
    .catch(() => undefined)
}
/**
 * Settles once a game whether this device is fast enough for reasons: before the network has started its speed is a
 * guess, and its first looks on a graphics card are several times slower than the rest.
 */
let pacing: { g: Go; done: Promise<void> } | null = null
function paced(g: Go): Promise<void> {
  if (goCoachOf(g) !== 'why' || !coached(g)) return Promise.resolve()
  if (pacing?.g !== g) {
    const position = copyGame(g)
    const settle = async () => {
      await goPlayer.load()
      for (let i = 0; i < 5 && go === g && goPlayer.gpu && coached(g) && !reasoned(g); i++) await thinkAs(position, REVIEW_RANK)
    }
    const mine = (pacing = { g, done: settle() })
    // a network that would not load is tried again at the next move
    mine.done.catch(() => pacing === mine && (pacing = null))
  }
  return pacing.done
}
/** Whether the coach gives reasons here: where a line can be played on in time, to check them. */
const reasoned = (g: Go) => coached(g) && goCoachOf(g) === 'why' && pliesFor(goPlayer.lookAt(g.size)) > 0
/**
 * KataGo's own network, to confirm the coach's reasons, for good moves as for costly ones: where it may read moves
 * through, once it is there, and on a card fast enough.
 */
const confirms = (g: Go) => (readsThrough() && katago.state === 'ready' && katago.gpu && katago.lookAt(g.size) <= CONFIRM_LOOK ? (position: Go) => katago.think(position, KATA) : null)
let whys: { g: Go; reader: WhyReader } | null = null
function whyReader(g: Go): WhyReader {
  if (whys?.g !== g) {
    whys?.reader.stop()
    whys = { g, reader: new WhyReader(g.settings, (position) => thinkAs(position, REVIEW_RANK), () => pliesFor(goPlayer.lookAt(g.size)), () => confirms(g)) }
  }
  return whys.reader
}
/** the question before the player's move, and whether the hint was asked for */
let goAsked: { g: Go; key: string; q: GoQuestion; hinted: boolean; /** the first hint, a proverb, was given */ nudged?: boolean; /** not put to the player, who finds such moves by now */ silent: boolean } | null = null
/** Looks for a question while the player thinks, then at what else the move will be measured against. */
async function whyLooks(g: Go) {
  const key = movesKey(g)
  const reader = whyReader(g)
  // fetched meanwhile, as for a review; until it is there the coach does without. A card's first looks are several times
  // slower than the rest, and would have it taken for too slow
  if (readsThrough() && katago.state === 'idle')
    void katago
      .load()
      .then(async () => {
        const position = copyGame(g)
        for (let i = 0; i < 6 && go === g && katago.gpu; i++) await katago.think(position, KATA)
      })
      .catch(() => undefined)
  const q = await reader.ask(g.moves, (position) => thinkAs(position, levelOf(g, position.turn) ?? REVIEW_RANK))
  if (go === g && movesKey(g) === key && reasoned(g)) {
    if (q && !(goAsked?.g === g && goAsked.key === key)) {
      goAsked = { g, key, q, hinted: false, silent: !asksAbout(knownOn(mastery(), g.size), q.idea) }
      showGo(false)
    }
    await reader.prepare(g.moves)
  }
}
/** The question on the position as it stands; once put it stays, though a look turns out slow meanwhile. It joins a remark in passing on the last move; a move shown needs no question. */
const askedNow = (g: Go) => (goAsked?.g === g && !goAsked.silent && goAsked.key === movesKey(g) && coached(g) && goCoachOf(g) === 'why' && !g.result && !g.counting && !goLooking(g) && (!coachNow(g) || coachNow(g)!.passing) && !(goAdvice?.g === g && goAdvice.key === goAsked.key) ? goAsked : null)
/** Says why the player's last move was good or costly, where that is sure; true when the game should stop for it. */
async function whyHolds(g: Go, still: () => boolean): Promise<boolean> {
  const key = movesKey(g)
  const late = setTimeout(() => still() && say('Looking at your move…'), 700)
  try {
    const w = await whyReader(g).why(g.moves)
    if (!still()) return false
    const move = g.moves.at(-1)!
    const before = g.moves.slice(0, -1).join(' ')
    const asked = goAsked?.g === g && goAsked.key === before ? goAsked : null
    const idea = asked?.q.idea ?? w?.kind
    // the answer to a question is right where strong players look first, or as good: on a large board several often are
    const answered = !!asked && (asked.q.best === move || (w ? w.good : await whyReader(g).sound(g.moves)))
    if (!still()) return false
    const help = helped.get(g)?.get(before)
    // a move neither found nor costly says nothing of what the player saw
    if (idea && (w || answered)) {
      const how = w && !w.good ? 'missed' : help === 'shown' ? 'shown' : help || asked?.hinted || asked?.nudged ? 'hint' : asked && !asked.silent ? 'asked' : 'alone'
      note((g.learnt ??= { seen: [] }), { before, idea, how, hard: !!asked })
      // found unaided where a proverb pointed to it: one that is followed often enough need not be said
      const heard = proverbsOf(g)
      if (asked?.q.proverb && (how === 'alone' || how === 'asked') && !heard.has(asked.q.proverb)) {
        heard.set(asked.q.proverb, '')
        write('staunton.goIdeas', heeded(mastery(), asked.q.proverb, true))
      }
    }
    if (!w) {
      // the answer to a question is not met with silence, unless it was given to the player
      if (help === 'shown') return false
      if (asked && !asked.silent && asked.q.best === move)
        goCoached = { g, key, m: { colour: asked.q.colour, move, label: 'best', better: null }, said: 'That is where strong players would play too.', passing: true }
      else if (asked && !asked.silent && answered)
        goCoached = { g, key, m: { colour: asked.q.colour, move, label: 'good', better: null }, said: 'Not where strong players look first, but as good.', passing: true }
      return false
    }
    // a good move that few of the level would find is worth a stop
    // told in passing where it is not worth a stop: it still counts as missed
    let stop = !w.good && worthStop(g.size, w.lost ?? 0, w.fell ?? 0)
    if (w.good && idea && asksAbout(knownOn(mastery(), g.size), idea)) {
      const earlier = Go.restore({ settings: g.settings, moves: g.moves.slice(0, -1), dead: [], counting: false, result: null })
      const r = await thinkAs(earlier, levelOf(g, w.colour) ?? REVIEW_RANK)
      if (!still()) return false
      stop = (r.moves.find((m) => m.move === earlier.parse(w.move))?.p ?? 0) < RARE
    }
    goCoached = { g, key, m: w, said: w.said, why: w, passing: !stop, proverb: stop && !w.good ? proverbOn(g, w.better, w.kind, w.points, w.line[0]) : null }
    coachLine = false
    return stop
  } finally {
    clearTimeout(late)
    if (still()) {
      say(null)
      showGo(false)
    }
  }
}
/** What is kept of the go teacher: null before its first session. */
let taughtKept: Teaching | null | undefined
const teaching = () => (taughtKept === undefined ? (taughtKept = readTeaching(read('staunton.teacher'))) : taughtKept)
function keepTeaching(t: Teaching) {
  taughtKept = t
  write('staunton.teacher', t)
}
/** The same of the chess teacher. */
let chessTaughtKept: ChessTeaching | null | undefined
const chessTeaching = () => (chessTaughtKept === undefined ? (chessTaughtKept = readChessTeaching(read('staunton.chessTeacher'))) : chessTaughtKept)
function keepChessTeaching(t: ChessTeaching) {
  chessTaughtKept = t
  write('staunton.chessTeacher', t)
}
const taughtChess = (g: Game): ChessTask | null => (g.settings.taught ? taskOf(chessTeaching()?.session, g.settings.taught) : null)
/** the task of a session on the table, at either game */
const taskHere = (): Task | ChessTask | null => (go ? taught(go) : started ? taughtChess(game) : null)
/** the task of the teacher's session that the game on the table is */
const taught = (g: Go | null) => (g?.settings.taught ? taskOf(teaching()?.session, g.settings.taught) : null)
/** what the player finds without being asked, from earlier guided games */
const mastery = () => read<Mastery>('staunton.goIdeas') ?? {}
/** After a guided game, at chess or at go: the ideas it turned on, which of them were seen, and a lesson for those that were not. */
const ideasDrawn: Record<string, string> = {}
function drawIdeas<I extends string, B extends AnyBook>(
  place: 'go-ideas' | 'chess-ideas',
  all: Told<I>[],
  known: Partial<Record<I, number>>,
  ideas: Record<I, { name: string; book: B; lesson: string }>,
  named: (before: number) => string,
  show: (before: number) => void,
  enough = 'You have found this unaided in enough games, so the coach no longer asks.',
) {
  $(place).hidden = !all.length
  // drawn once, so that a button pressed keeps the focus
  const drawing = JSON.stringify([all, known, enough, all.map((t) => t.missed.map(named))])
  if (drawing === ideasDrawn[place]) return
  ideasDrawn[place] = drawing
  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, textContent: string, onclick?: () => void) => Object.assign(document.createElement(tag), { textContent }, onclick ? { onclick, type: 'button' } : {})
  $(`${place}-list`).replaceChildren(
    ...all.map(({ idea, found, helped, missed }) => {
      const { name, book, lesson } = ideas[idea]
      const li = document.createElement('li')
      const counts = [found && `found\u00a0${found}`, helped && `${helped}\u00a0with\u00a0help`, missed.length && `missed\u00a0${missed.length}`].filter(Boolean).join(', ')
      li.append(make('strong', `${name}:`), ` ${counts}.`)
      if (!asksAbout(known, idea)) li.append(` ${enough} It will again once you miss one.`)
      if (missed.length) {
        const links = document.createElement('span')
        // the position before the move, so that the player can look for it again
        links.append(...missed.slice(0, 3).map((n) => make('button', `Before move ${named(n)}`, () => show(n))), make('button', `Lesson: ${lesson}`, () => startCourse(book, bookOf(book).steps().findIndex((s) => s.title === lesson))))
        li.append(links)
      }
      return li
    }),
  )
}
function showGoIdeas(g: Go) {
  const l = g.result ? g.learnt : undefined
  if (l && !l.settled) {
    l.settled = true
    write('staunton.goIdeas', settleIdeas(mastery(), g.size, l, g.moves))
  }
  drawIdeas('go-ideas', l ? told(l, g.moves) : [], knownOn(mastery(), g.size), IDEAS, (n) => String(n + 1), goLook, `You have found this unaided in enough games on ${g.size}×${g.size}, so there the coach no longer asks.`)
}
/** the move the coach stopped the game at, and those the player stood by */
let goCoached: { g: Go; key: string; m: Pick<GoMoveReview, 'colour' | 'move' | 'label' | 'better'> & Partial<Pick<GoMoveReview, 'lost' | 'before' | 'after'>>; said: string; why?: GoWhy; proverb?: Fitting | null; /** said in passing: the game goes on */ passing?: boolean } | null = null
/** whether the board shows what follows the move, or what would have followed elsewhere */
let coachLine = false
let coachLettered = false
const stoodBy = new WeakMap<Go, Set<string>>()
/** the proverbs a game has met, each with the moves it was said at, or none where it was followed */
const proverbsMet = new WeakMap<Go, Map<ProverbId, string>>()
const proverbsOf = (g: Go) => proverbsMet.get(g) ?? (proverbsMet.set(g, new Map()), proverbsMet.get(g)!)
/** The proverb that the player's last move went against: each is said once a game, and not at all to who has followed it often enough. */
function proverbOn(g: Go, better: string | null, kind: GoWhy['kind'], points: number[], reply?: string | null): Fitting | null {
  if (!better) return null
  const earlier = Go.restore({ settings: g.settings, moves: g.moves.slice(0, -1), dead: [], counting: false, result: null })
  const fits = proverbFor({ go: earlier, move: g.moves.at(-1)!, best: better, reply, kind, points })
  if (!fits) return null
  const met = proverbsOf(g)
  const key = movesKey(g)
  // the same mistake made again after it was taken back hears the same again
  if (met.has(fits.id)) return met.get(fits.id) === key ? fits : null
  const says = saysProverb(mastery(), fits.id)
  met.set(fits.id, says ? key : '')
  write('staunton.goIdeas', heeded(mastery(), fits.id, false))
  return says ? fits : null
}
/** Looks at the player's last move before the computer answers it; true when it was bad enough to stop at. */
async function coachHolds(g: Go, still: () => boolean): Promise<boolean> {
  const key = movesKey(g)
  if (!coached(g) || !g.moves.length || stoodBy.get(g)?.has(key)) return false
  try {
    await paced(g)
    if (!still() || !coached(g)) return false
    if (reasoned(g)) return await whyHolds(g, still)
    const before = goCoached?.g === g && goCoached.key === key ? goCoached : null
    const { m, said, ...more } = before ? { ...before, swing: null, reply: null } : await coachLast(g.settings, g.moves, (position) => coachThinks(g, position))
    if (!still() || !(COACHING[goCoachOf(g) as keyof typeof COACHING] as readonly string[]).includes(m.label)) return false
    // where the device is too slow for the reasons asked for, it stops no more often than with them
    const passing = goCoachOf(g) === 'why' && !worthStop(g.size, m.lost ?? 0, (m.before ?? 0) - (m.after ?? 0))
    const { swing, reply } = more
    goCoached = { g, key, m, said, passing, proverb: before ? before.proverb : passing ? null : proverbOn(g, m.better, swing?.kind ?? null, swing ? [g.parse(swing.at)!] : [], reply) }
    // the note on fetching or starting the network
    say(null)
    showGo(false)
    return !passing
  } catch {
    // the game goes on without it
    return false
  }
}
/** What the coach has to say of the game as it stands; a word in passing stays until the player's next move. */
function coachNow(g: Go) {
  const c = goCoached
  if (c?.g !== g || g.result || g.counting || goLooking(g)) return null
  if (c.passing) return movesKey(g) === c.key || g.moves.slice(0, -1).join(' ') === c.key ? c : null
  return c.key === movesKey(g) && !stoodBy.get(g)?.has(c.key) ? c : null
}
/** The coach's card, while the game stands at the move it speaks of. */
function showCoach(g: Go) {
  const c = coachNow(g)
  const asked = askedNow(g)
  $('coach').hidden = !c && !asked
  button('coach-hint').hidden = !asked || asked.hinted
  button('coach-hint').textContent = asked?.nudged ? 'Another hint' : 'Give me a hint'
  button('coach-on').hidden = !!asked
  button('coach-show').textContent = asked ? 'Show me the move' : 'Show a better move'
  // the stones a proverb speaks of bear a triangle until the line is shown
  const told = c && !c.passing && !asked ? (c.proverb ?? null) : null
  $('coach-proverb').hidden = !told
  if (told) $('coach-proverb').textContent = saidOf(told.id)
  const line = c?.why && coachLine && !c.passing ? numbered(g, c.why) : (told?.points ?? []).map((p) => ({ text: '△', p }))
  if (line.length || coachLettered) showLetters(line)
  $('coach').classList.toggle('following', !!line.length && coachLine)
  coachLettered = !!line.length
  $('coach-asked').hidden = !asked || !c
  if (asked) {
    $('coach').classList.remove('passing')
    button('coach-back').hidden = button('coach-line').hidden = true
    button('coach-show').hidden = false
    // under the remark on the last move, where there is one: that stayed up through the turn, and the question was never seen
    $(c ? 'coach-asked' : 'coach-said').textContent = `${asked.q.text}${asked.hinted ? ` ${asked.q.hint}` : asked.nudged ? ` ${saidOf(asked.q.proverb!)}` : ''}`
  }
  if (!c) return
  // what to ask oneself each turn is left out beside a question: on a phone the card covers the board's near lines
  if (asked) return tellCoach({ ...c, said: c.said.replace(/ Ask each turn:.*$/, '') })
  const good = !!c.why?.good
  $('coach').classList.toggle('passing', !!c.passing)
  button('coach-back').hidden = good
  button('coach-line').hidden = !c.why?.line.length
  button('coach-line').textContent = good ? 'If you play elsewhere' : 'Show what happens'
  button('coach-line').setAttribute('aria-pressed', String(coachLine))
  button('coach-on').textContent = good ? 'Go on' : 'Play on'
  button('coach-on').classList.toggle('primary', good)
  // a proverb says what to bear in mind, in place of what to ask each turn: the card lies over the board on a phone
  tellCoach(told ? { ...c, said: c.said.replace(/ Ask each turn:.*$/, '') } : c)
  button('coach-show').hidden = !c.m.better || c.m.better === 'pass'
}
function tellCoach(c: NonNullable<typeof goCoached>) {
  $('coach-said').replaceChildren(icon(c.m.label), Object.assign(document.createElement('strong'), { textContent: ` ${c.m.move === 'pass' ? 'Passing' : c.m.move}.` }), ` ${c.said}`)
}
button('coach-hint').onclick = () => {
  if (!go) return chessCoach.hint()
  if (!goAsked || go !== goAsked.g) return
  // first a proverb, which leaves the finding to the player, then the place
  if (!goAsked.nudged && goAsked.q.proverb && saysProverb(mastery(), goAsked.q.proverb)) goAsked.nudged = true
  else goAsked.hinted = true
  showGo(false)
}
button('coach-line').onclick = () => {
  coachLine = !coachLine
  showGo(false)
}
button('coach-back').onclick = () => {
  if (!go) return chessCoach.back()
  if (!goCoached || go !== goCoached.g) return
  go.undo()
  goThinking = null
  say('Look again.')
  showGo(false)
}
button('coach-show').onclick = () => {
  if (!go) return chessCoach.show()
  const asked = askedNow(go)
  if (asked) {
    const { colour, best } = asked.q
    helpedBy(go, asked.key, 'shown')
    goAdvice = { g: go, key: asked.key, a: { colour, move: best, point: go.parse(best)!, why: `Strong players would play ${best}.` } }
    rule(`Strong players would play ${best}, where the faint stone lies.`)
    return showGo(false)
  }
  if (!goCoached || go !== goCoached.g) return
  const { m } = goCoached
  go.undo()
  goThinking = null
  helpedBy(go, movesKey(go), 'shown')
  goAdvice = { g: go, key: movesKey(go), a: { colour: m.colour, move: m.better!, point: go.parse(m.better!)!, why: `Strong players would play there instead of ${m.move === 'pass' ? 'passing' : m.move}.` } }
  // said over the board too, where the menu is closed
  rule(`Strong players would play ${m.better}, where the faint stone lies.`)
  showGo(false)
}
button('coach-on').onclick = () => {
  if (!go) return chessCoach.on()
  if (!goCoached || go !== goCoached.g) return showGo(false)
  if (goCoached.passing) {
    goCoached = null
    return showGo(false)
  }
  stoodBy.set(go, (stoodBy.get(go) ?? new Set()).add(goCoached.key))
  showGo(false)
  void goReply()
}
button('coach-off').onclick = () => {
  // in the teacher's game it is this game's coach that stops
  if (go?.settings.coach) go.settings.coach = 'off'
  else if (go) prefs.goCoach = 'off'
  else if (game.settings.coach) game.settings = { ...game.settings, coach: 'off' }
  else prefs.coach = 'off'
  savePrefs()
  button('coach-on').click()
}
/**
 * The computer's move when it has time to think: the moves people of its rank would play, each looked at one step
 * ahead through a strong player's eyes until the time is up, and the one that leaves it best placed.
 */
async function readAhead(g: Go, r: Reading, until: number, still: () => boolean): Promise<number | 'pass'> {
  let said = `${STONE_NAME[g.turn]} is reading ahead ${goPlayer.where}…`
  say(said)
  // tried on a copy, so that a move taken back meanwhile changes nothing it reads
  const { move } = await lookAhead(copyGame(g), r, (position) => thinkAs(position, REVIEW_RANK), (tried) => {
    if (still()) say((said = `${STONE_NAME[g.turn]} is reading ahead ${goPlayer.where}: ${tried} moves weighed…`))
    // another look is begun only if it should end in time, at this device's speed
    return still() && performance.now() < until - goPlayer.lookAt(g.size) * 1.2
  })
  // the note goes with the reading, even one given up when a move was taken back, unless something else was said since
  if ($('advice').textContent === said) say(null)
  return move
}
/**
 * A professional's move when it has time to think: a tree of positions read down the lines that look best, as
 * KataGo reads, for as long as it may. On a computer's graphics card a look takes a twentieth of a second, so a
 * move gets a hundred or more of them; on the processor ten times fewer. The note says where it reads and how far.
 */
async function readDeep(g: Go, r: Reading, until: number, still: () => boolean, rank: string): Promise<number | 'pass'> {
  // what it read of this position while thinking of its last move, and on the player's time, is read further; a look
  // still under way for that is the last, and is waited for, since both would grow the same tree
  await goReadingOn
  const kept = treeOf(g, rank)
  const tree = (kept && follow(kept, g)) || plant(g, r)
  keepTree(g, rank, tree)
  const player = askedOf(rank)
  const before = readSoFar(tree) - 1
  let said = `${STONE_NAME[g.turn]} is reading ahead ${goPlayer.where}…`
  say(said)
  const { move } = await search(g, r, (position) => player.think(position, rank), (fresh) => {
    const looks = before + fresh
    if (still() && (looks % 10 === 0 || !goPlayer.gpu)) say((said = `${STONE_NAME[g.turn]} is reading ahead ${goPlayer.where}: ${looks} position${looks === 1 ? '' : 's'}…`))
    // the last look is begun only if it should end in time, at this device's speed
    return still() && performance.now() < until - goPlayer.lookAt(g.size) * 1.2
  }, Math.random, tree, () => (until - performance.now()) / player.lookAt(g.size))
  if ($('advice').textContent === said) say(null)
  return move
}
/**
 * What each of those that read deep has read of the game on the table so far, to go on from at its next move: the
 * professional and KataGo may play each other, and each sees the game with its own network.
 */
let goTrees: { g: Go; of: Map<string, Tree> } | null = null
const treeOf = (g: Go, rank: string) => (goTrees?.g === g ? goTrees.of.get(rank) : undefined)
function keepTree(g: Go, rank: string, tree: Tree) {
  if (goTrees?.g !== g) goTrees = { g, of: new Map() }
  goTrees.of.set(rank, tree)
}
/** settled when the professional is not reading on the player's time */
let goReadingOn: Promise<void> = Promise.resolve()
/**
 * The professional goes on reading while the player thinks, for up to three times as long as it may take over a move.
 * Only on a computer's graphics card: on the processor it would find little and slow the page, and on an iPhone or
 * iPad every look brings the page nearer its end.
 */
function readOn(g: Go) {
  const { think, computer, problem } = g.settings
  const seconds = think && isThinking(think) ? THINKING[think].seconds : 0
  if (!prefs.effort || !seconds || problem || g.result || g.counting || goPlayer.state !== 'ready' || !goPlayer.gpu || appleMobile()) return
  const rank = Object.values(computer ?? {}).find(readsDeep)
  if (!rank || !treeOf(g, rank)) return
  const at = movesKey(g)
  const until = performance.now() + seconds * 3000
  const still = () => go === g && movesKey(g) === at && !g.result && !g.counting && !document.hidden && prefs.effort && goPlayer.gpu && performance.now() < until
  const think1 = (position: Go) => thinkAs(position, rank)
  goReadingOn = goReadingOn.then(async () => {
    try {
      const was = treeOf(g, rank)
      if (!was || !still()) return
      const tree = follow(was, g) ?? plant(g, await think1(g))
      if (!still()) return
      keepTree(g, rank, tree)
      // the move it finds is the player's to make: only the tree is wanted
      await search(g, null, think1, still, Math.random, tree)
    } catch {
      // the next move is read afresh; the tree may hold a line that broke off, but nothing wrong
    }
  })
}
/** When play stops in a game with the computer, it marks the stones it thinks dead, for the player to look over. */
async function markDead(g: Go) {
  try {
    const r = await thinkAs(g, (rankFor(g, g.turn) ?? rankFor(g, otherStone(g.turn)))!)
    if (go !== g || !g.counting) return
    for (const p of deadStones(g, r)) g.dead.add(p)
    // with nobody to look over the count, it stands
    if (watching(g)) g.agree()
  } catch {
    if (go === g) say('The computer could not look over the board: tap the dead stones yourself.')
  }
  showGo(false)
  openPanel(true)
}
/** Puts the go board on the table for this game, in place of the chess set. */
function enterGo(g: Go, animate = true) {
  if (!table) return void open(g, () => enterGo(g, animate))
  closeMenu()
  if (peerFor && g.settings.online?.id !== peerFor) hangUp()
  thinking?.abort()
  thinking = null
  goReviewing?.abort()
  goViewed = null
  present()
  // the chess game under the go board can be found in the library too
  if (!go && started && !game.result) {
    // nobody sits at it: its clock would run out under the go board, and the game be kept as lost on time
    game.pause()
    shelveChess(true)
    keep()
  }
  if (go && go !== g && go.settings.entry !== (g.settings.entry ?? null)) shelveGo(go, true)
  go = g
  // the game put aside for a problem is on the table again: the older copy would later take its place in the library
  if (g.settings.entry && read<SavedGo>('staunton.goAside')?.settings.entry === g.settings.entry) write('staunton.goAside', null)
  const wanted = pageFor(g)
  if (wanted !== 'full' && !goOnly) {
    // these boards need a page without the scene: the game is kept, and that page takes it up
    prefs.game = 'go'
    savePrefs()
    keepGo()
    void (wanted === 'flat' ? takePictures(g) : Promise.resolve()).finally(() => void handOver('go is played without the whole 3D scene beside the graphics card'))
    return
  }
  const player = playerOf(g)
  if (appleMobile() && player !== goPlayer && goPlayer.started) {
    // two networks in one page end it there: another page, in a process of its own, takes up the game and starts the other
    prefs.game = 'go'
    savePrefs()
    keepGo()
    return void handOver('the game is played with another network')
  }
  goPlayer = player
  goSetAt = performance.now()
  // on an iPhone or iPad, Maia's memory goes to the go network: Safari ended the page with both there
  if (appleMobile()) maia.unload()
  prefs.game = 'go'
  savePrefs()
  document.body.classList.add('go')
  $('app').classList.remove('flipped', 'past')
  $('badge').hidden = true
  table.setClock(null, 'w')
  table.playGo(g.size, stones)
  showPlan()
  dressGo()
  // only here: a change made in Settings keeps the last picture on show meanwhile
  void settingUp(dressed)
  table.goban.onland = (force) => clack(force)
  side = sideNear(g)
  goPaused = false
  goImproving = false
  goEstimateOn = false
  say(null)
  focusGo(g)
  lookFrom(false, animate)
  showGo(false)
  goTurnBoard()
  goReply()
  warmUp(g)
}
/**
 * The go network fetched and started while the player thinks about the first move, on a phone that plays go in the 3D
 * scene: it was asked for only at the computer's turn, which then waited for it. The board's first pictures come before it.
 */
function warmUp(g: Go) {
  if (page !== 'full' || !besideScene() || !g.settings.computer || g.settings.capture || g.result) return
  void dressed.catch(() => undefined).then(() => setTimeout(() => go === g && goPlayer.state === 'idle' && void goPlayer.load().catch(() => undefined), 1500))
}
/** What the photographs of the go board show; others are taken when any of it changes. */
const pictureKey = (g: Go) =>
  JSON.stringify([g.size, sideNear(g), prefs.goWood, prefs.goStones, prefs.goWear, prefs.goBowls, prefs.goStand, lettered(g), backdrop(), surface(), prefs.shadows, prefs.soft])
const pageSize = () => [$('scene').clientWidth, $('scene').clientHeight] as const
/** The shapes of page the board `key` was photographed for in the last hour, whatever came of it. */
const portrayed = (key: string): [number, number][] => {
  const p = read<{ key: string; at: number; shapes: [number, number][] }>('staunton.portrayed')
  return p?.key === key && Date.now() - p.at < 3_600_000 ? p.shapes : []
}
/**
 * Gives the game to the page without the scene, in a process of its own: loaded again in the same one, that page died
 * 6 s later on an iPhone, the memory of the scene and its photographs not yet given back. `hop.html` lies between, as
 * the browser changes process where the site's isolation ends. Offline, or before the service worker isolates the
 * site, the page is only loaded again.
 */
async function handOver(why: string) {
  try {
    table.stage.pack()
  } catch {
    // it goes with the page
  }
  const hop = `hop.html${location.search}${location.hash}`
  const there = (crossOriginIsolated || appleMobile()) && !read('staunton.noHop') && (await fetch('hop.html', { method: 'HEAD', cache: 'no-store' }).then((r) => r.ok, () => false))
  if (!there) return reloadFor(why)
  write('staunton.reloadReason', why)
  goOnward(PICTURED)
  void shelvedAll().then(() => location.replace(hop))
}
/** Whether the lines are named at the edge: when it is wished, and in lessons, which speak of points by name. */
const lettered = (g: Go | null) => prefs.goCoordinates || !!g?.settings.problem?.course || (!!g?.settings.problem && !!taught(g))
/** how far the curtain's bar has come with the scene made and the board photographed, the page that plays taking the rest */
const [SCENE, PICTURED] = [0.3, 0.8]
/** The shapes this device's page last had, upright and on its side, for the photographs to be taken for both at once. */
const SHAPE = 'staunton.shape'
type PageShape = [number, number]
const sideways = ([w, h]: PageShape) => (w > h ? 'wide' : 'tall')
function rememberShape() {
  const shape = pageSize() as PageShape
  // a page that photographs may have the scene in the shape of another
  if (!appleMobile() || !shape[0] || !shape[1] || $('scene').style.width) return
  write(SHAPE, { ...read<Record<string, PageShape>>(SHAPE), [sideways(shape)]: shape })
}
/** The page's other shape, as it was last seen; without a browser's bars it is known before the phone was ever turned. */
function otherShape(shape: PageShape): PageShape | null {
  const other = sideways(shape) === 'wide' ? 'tall' : 'wide'
  const seen = read<Record<string, PageShape>>(SHAPE)?.[other]
  if (seen) return seen
  if (!matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches) return null
  return [shape[1], shape[0]]
}
/** The shapes of page the board of `g` has still to be photographed for: none that was tried in the last hour. */
async function unphotographed(g: Go): Promise<PageShape[]> {
  if (prefs.goView === '2d') return []
  const key = pictureKey(g)
  const tried = portrayed(key)
  const here = (portraying ?? pageSize()) as PageShape
  const lacking: PageShape[] = []
  for (const shape of [here, otherShape(here)])
    if (shape && !tried.some((t) => fits(...t, ...shape)) && !(await photographed(key, shape))) lacking.push(shape)
  return tried.length >= SHAPES ? [] : lacking
}
/** Sets the board out in the scene and photographs it for the page without one, unless that was done before. */
async function takePictures(g: Go) {
  if (prefs.goView === '2d') return
  const loading = $('loading')
  const scene = $('scene')
  try {
    side = sideNear(g)
    const key = pictureKey(g)
    const shapes = await unphotographed(g)
    if (!shapes.length) return
    // all of them before the first, which may fail; not in the tab's own storage, which may not follow it into another process
    write('staunton.portrayed', { key, at: Date.now(), shapes: [...portrayed(key), ...shapes] })
    loading.classList.remove('gone')
    document.body.classList.add('go')
    table.setClock(null, 'w')
    table.playGo(g.size, stones)
    // chess may have been in 2D
    void table.setPlan(null)
    dressGo()
    // at once if they are there already
    await Promise.all([table.setBackdrop(backdrop()), table.setSurface(surface())])
    above = false
    for (const [i, [w, h]] of shapes.entries()) {
      // behind the curtain the scene takes the size of the page that asked, which this one may not have
      scene.style.width = `${w}px`
      scene.style.height = `${h}px`
      table.stage.resize()
      table.stage.focus(null)
      table.stage.view(side, 'seat', 0, false)
      await portray(table, g.size, key, (f) => progress(SCENE + ((i + f) / shapes.length) * (PICTURED - SCENE)))
    }
  } catch (e) {
    console.warn(`The 3D board could not be photographed, so it is drawn from above: ${e instanceof Error ? e.message : e}`)
  } finally {
    scene.style.width = scene.style.height = ''
  }
}
let wearing = ''
/** On a page without the scene: puts the photographs on that fit the game, or has them taken. */
async function wearPictures() {
  const g = go
  if (!flat || !g) return
  if (planned()) {
    if (wearing !== '2d') (table as unknown as FlatTable).dress(null, side)
    wearing = '2d'
    return
  }
  // off an iPhone's card the 3D board needs no photographs, but a page with the scene, which Settings goes back to
  if (!appleMobile() || !graphicsLikely()) return
  const key = pictureKey(g)
  if (wearing === key + pageSize()) return
  const wanted = (wearing = key + pageSize())
  const pictures = await keptPictures(key, ...pageSize())
  if (wearing !== wanted || go !== g) return pictures?.board.close()
  ;(table as unknown as FlatTable).dress(pictures, sideNear(g))
  if (pictures) return
  const size = pageSize()
  const again = async () => {
    if (wearing !== wanted || go !== g) return
    // a phone turned on its side has the board drawn by hand until a page next photographs it, for that shape as well:
    // the page was once loaded again here, and at worst for ever, its bars there in one page and gone in the next.
    // Only a board not photographed at all, one just chosen in Settings, has the page loaded again
    if (portrayed(key).length || (await photographed(key)) || wearing !== wanted || go !== g) return
    // Settings stays open until the player has chosen everything
    if (document.querySelector('dialog[open]')) return void setTimeout(again, 500)
    session(PORTRAY, String(size))
    keepGo()
    reloadFor('the go board is photographed')
  }
  // the bars of a phone's browser move for a while after it is turned or a page has loaded
  setTimeout(again, 1500)
}
/** the player's colour sits at the near edge: Black where White sits at chess */
const sideNear = (g: Go): Color => (g.settings.problem?.lesson ? (g.settings.problem.lesson.me === 'b' ? 'w' : 'b') : g.settings.online ? (g.settings.online.me === 'b' ? 'w' : 'b') : rankFor(g, 'b') && !rankFor(g, 'w') ? 'b' : 'w')
/** once the shaders for the look last chosen are there */
let dressed: Promise<unknown> = Promise.resolve()
/** The go board's build and wood and the stones' material, as chosen in Settings; says whether the board was made anew. */
function dressGo(): boolean {
  if (!table) return false
  const rebuilt = table.setGoStand(isGoStand(prefs.goStand) ? prefs.goStand : 'table')
  table.goban.setWood(isGoWood(prefs.goWood) ? prefs.goWood : 'kaya')
  table.goban.setStones(isGoStones(prefs.goStones) ? prefs.goStones : 'shell', prefs.goWear === 'worn')
  table.goban.setBowlWood(isGoBowls(prefs.goBowls) ? prefs.goBowls : 'chestnut')
  table.goban.setLabels(lettered(go))
  table.stage.disturb(rebuilt)
  dressed = table.stage.prepare(table.goban.group)
  return rebuilt
}
/** The curtain while the go board gets ready, which the first time takes seconds; once the browser has its shaders, no time at all. */
let settingUps = 0
async function settingUp(ready: Promise<unknown>) {
  const loading = $('loading')
  const mark = ++settingUps
  const late = setTimeout(() => {
    // `takePictures` has a curtain of its own up, which stays until the pictures are taken
    if (!loading.classList.contains('gone')) return
    loading.classList.add('waiting')
    loading.classList.remove('gone')
  }, 250)
  await ready.catch(() => undefined)
  clearTimeout(late)
  if (mark !== settingUps || !loading.classList.contains('waiting')) return
  loading.classList.remove('waiting')
  loading.classList.add('gone')
}
/** On an iPhone or iPad the go network on the card is let go where nothing needs it any more. */
function letNetworksGo() {
  if (mayStand()) return
  for (const p of [people, katago])
    // one still being started is let go once it stands, unless it is wanted again by then; `gpu` is still of the start before
    if (p.state === 'loading') void p.load().then(() => !mayStand() && p.gpu && p.restart(), () => undefined)
    else if (p.gpu) p.restart()
}
/** Takes the go board away for a game of chess. */
function leaveGo() {
  if (!go) return
  shelveGo(go, true)
  goReviewing?.abort()
  whys?.reader.stop()
  whys = null
  goViewed = null
  go = null
  prefs.game = 'chess'
  savePrefs()
  // on an iPhone or iPad the network's memory goes to Maia and Stockfish, as Maia's does when go begins; it starts again in a few seconds
  letNetworksGo()
  document.body.classList.remove('go')
  aimAt(null)
  showLetters([])
  // a go problem had the camera in its corner
  table.stage.focus(null)
  table.playGo(null)
  showPlan()
}
let goTaken = { b: 0, w: 0 }
/** what stands on the go board now, for a diagram */
let goOnShow: { board: ArrayLike<number>; last: number; numbers: ArrayLike<number> | null } | null = null
const points = (n: number) => `${n} point${n === 1 ? '' : 's'}`
function showGo(animate: boolean) {
  const g = go
  if (!g || !table) return
  const score = g.counting ? g.score() : null
  const review = goReview()
  if (!review) goImproving = false
  if (goViewed !== null && goViewed >= g.moves.length && !review) goViewed = null
  const at = goViewed ?? g.moves.length
  // the better move a review found, played in place of the one on show
  const better = goImproving && review ? betterAt(g, review, at) : null
  if (!better) goImproving = false
  // an earlier position: as it stood, nothing marked dead and nothing counted
  const past = better ?? (goViewed !== null && goViewed < g.moves.length ? g.positionAt(goViewed) : null)
  const looking = !!past
  const key = movesKey(g)
  if (aimed && (aimed.key !== key || looking || !planned())) aimAt(null)
  // in play, Who is ahead shows the network's guess the way the count shows the real thing
  const estimable = goEstimateOn && !g.counting && !g.result && !past
  const estimate = estimable && goEstimate?.g === g && goEstimate.key === key ? goEstimate : null
  if (estimable && !estimate) void estimateGo()
  const guess = estimate ? guessCount(g, estimate) : null
  // a suggestion stands until a move is played or taken back
  const advice = !past && !g.counting && !g.result && goAdvice?.g === g && goAdvice.key === key ? goAdvice.a : null
  showGoProblem(g, looking)
  showTold()
  // a point asked about is marked by a faint stone, until its line is on the board
  const tried = tryingHere(g)
  if (tried) table.goban.suggest(tried.shown ? null : (tried.point ?? null), g.turn)
  else table.goban.suggest(advice && advice.point >= 0 ? advice.point : null, advice?.colour)
  const onBoard = past?.board ?? g.board
  // a game over or being counted has no next move to warn of; a ko is only closed in the position to be played
  const lesson = course()
  // lessons outline what they speak of until the first move, and those on tactics ring every stone in atari
  const pointed = lesson && !g.moves.length ? (goLessonOf(g).told.show ?? []).map((p) => g.parse(p)!) : []
  const help = lesson
    ? { atari: lesson.book === 'gofirst' && !prefs.goAtari ? undefined : g.inAtari(onBoard), closed: [...pointed, ...g.closed] }
    : prefs.goAtari && (looking || !(g.counting || g.result))
      ? { atari: g.inAtari(onBoard), closed: looking ? [] : g.closed }
      : {}
  const read = readHere(g)
  // a ladder is numbered on the board, each number in the colour that plays there
  if (lesson && !read?.line.length) showLetters(lessonNumbers(g))
  if (read?.line.length) showLetters(read.line.map((p, i) => ({ text: String(i + 1), p, as: i % 2 ? otherStone(read.first) : read.first })))
  showCoach(g)
  showTrying(g)
  // the points the coach speaks of are marked as whose they end up; "elsewhere" is shown without the player's stone
  const told = coachNow(g)
  const why = tried ? (tried.shown === 'better' ? null : (tried.t?.why ?? null)) : told && !told.passing ? told.why : null
  const without = !tried && why?.good && coachLine ? g.positionAt(g.moves.length - 1) : null
  const whose = why && (without ? otherStone(why.owner) : why.owner)
  const marked = why?.points.length ? Int8Array.from(g.board, (_, p) => (why.points.includes(p) ? (whose === 'b' ? 1 : 2) : 0)) : null
  if (flat) void wearPictures()
  table.goban.brisk = goHurried && watching(g)
  table.goban.setWash((planned() && guess?.leaning) || null)
  table.goban.show(
    past
      ? { size: g.size, board: past.board, last: past.last, dead: new Set(), owner: null, taken: past.taken, ...help }
      : without
      ? { size: g.size, board: without.board, last: without.last, dead: new Set(), owner: marked, taken: without.taken }
      : { size: g.size, board: g.board, last: g.last, dead: guess?.dead ?? g.dead, owner: score?.owner ?? (planned() ? null : guess?.owner) ?? marked, taken: g.taken, liberties: read?.liberties.filter((p) => !read.line.includes(p)) ?? (goHinted?.g === g && goHinted.key === key ? goHinted.points : askedNow(g)?.hinted ? goAsked!.q.points : undefined), ...help },
    performance.now(),
    animate,
    // in a lesson the last stone bears its number
    (prefs.lastMove || goViewed !== null) && !lesson,
  )
  const numbers = prefs.goNumbers ? (better ? moveNumbers(better, better.moves.length, better.board) : moveNumbers(g, past ? goViewed! : g.moves.length, onBoard)) : null
  table.goban.showNumbers(numbers, nearStone() === 'w')
  goTaken = past?.taken ?? g.taken
  showLead()
  goOnShow = { board: onBoard, last: past?.last ?? g.last, numbers }
  tendSketch()
  $('app').classList.toggle('past', looking)
  // the bowls stand elsewhere when the screen is turned upright
  if (table.setBowls() && !posing) lookFrom(above)
  table.stage.disturb()
  const near = nearStone()
  const far: Stone = near === 'b' ? 'w' : 'b'
  const state = (c: Stone) => {
    const r = g.result
    if (r) return !r.winner ? 'Draw' : r.winner !== c ? '' : r.reason === 'resignation' ? 'Wins by resignation' : r.reason === 'time' ? 'Wins on time' : r.reason === 'capture' ? 'Wins' : `Wins by ${points(r.margin!)}`
    if (score) return points(score[c].total)
    if (g.settings.problem) {
      const stage = goStanding(g)?.stage
      return c !== (g.settings.problem.lesson?.me ?? 'b') || looking ? '' : stage === 'yours' ? 'To play' : stage === 'solved' ? 'Solved' : stage === 'failed' ? 'Not the solution' : ''
    }
    return g.turn === c && !looking ? 'To play' : ''
  }
  const named = (c: Stone) => (g.settings.names?.[c] ? `${STONE_NAME[c]}: ${g.settings.names[c]}` : STONE_NAME[c])
  $('you-name').textContent = named(near)
  $('rival-name').textContent = named(far)
  $('you-state').textContent = state(near)
  $('rival-state').textContent = state(far)
  tendGoClock(false)
  showGoClocks()
  const r = g.result
  const passed = g.moves.at(-1) === 'pass'
  const shownMove = g.moves[at - 1]
  $('go-summary').textContent = looking
    ? better
      ? `Move ${at} as strong players would play it: ${STONE_NAME[g.colourOf(at - 1)]} ${better.moves.at(-1)}.`
      : `Move ${at} of ${g.moves.length}${shownMove ? `: ${STONE_NAME[g.colourOf(at - 1)]} ${shownMove === 'pass' ? 'passes' : shownMove}` : ', the start'}. The game waits at move ${g.moves.length}.`
    : g.settings.problem
    ? goProblemTitle(g)
    : r
    ? !r.winner
      ? 'Both sides have the same number of points: a draw.'
      : r.reason === 'resignation'
      ? `${STONE_NAME[r.winner === 'b' ? 'w' : 'b']} resigned. ${STONE_NAME[r.winner]} wins.`
      : r.reason === 'time'
      ? `${STONE_NAME[otherStone(r.winner)]} ran out of time. ${STONE_NAME[r.winner]} wins.`
      : r.reason === 'capture'
      ? captureEnd(g, r.winner)
      : `${STONE_NAME[r.winner]} wins by ${points(r.margin!)}.`
    : g.counting
      ? g.settings.online
        ? 'Both passed. Tap the dead stones to take them off; your friend sees each one. Press Done when you both agree.'
        : g.settings.computer
        ? 'Both passed. The computer has taken off the stones it thinks dead: tap a group to change that, then press Done.'
        : 'Both passed. Tap the dead stones to take them off, then press Done. Tap a group again to bring it back.'
      : `${g.settings.capture ? `The first to take ${g.settings.capture === 1 ? 'a stone' : `${g.settings.capture} stones`} wins. ` : ''}Move ${g.moves.length + 1}.${passed ? ` ${STONE_NAME[g.turn === 'b' ? 'w' : 'b']} passed.` : ''} Stones taken: Black ${g.taken.b}, White ${g.taken.w}.`
  const count = $<HTMLTableElement>('go-count')
  count.hidden = !score
  if (score) {
    const area = g.settings.scoring === 'area'
    const rows: [string, number, number][] = [
      ['Territory', score.b.territory, score.w.territory],
      area ? ['Stones', score.b.stones, score.w.stones] : ['Prisoners', score.b.prisoners, score.w.prisoners],
      ['Komi', score.b.komi, score.w.komi],
      ['Total', score.b.total, score.w.total],
    ]
    count.tBodies[0].replaceChildren(
      ...rows.map(([name, b, w]) => {
        const tr = document.createElement('tr')
        tr.append(Object.assign(document.createElement('th'), { scope: 'row', textContent: name }))
        for (const v of [b, w]) tr.append(Object.assign(document.createElement('td'), { textContent: String(v) }))
        return tr
      }),
    )
  }
  showGoName(better ?? g, better ? better.moves.length : at)
  showGoMoves(g, review)
  const watched = watching(g)
  // in a game the computer plays against itself, nobody passes or resigns for it
  button('go-pass').hidden = button('go-resign').hidden = watched
  if (g.settings.capture) button('go-pass').hidden = true
  // looking back, the game waits: Play on from here, or » to come back to it
  button('go-pass').disabled = g.counting || !!r || looking || !myGoTurn(g)
  // online, nothing is taken back
  button('go-back').hidden = !!g.settings.online
  button('go-back').disabled = (!g.moves.length && !r) || looking || r?.reason === 'time'
  button('go-resign').disabled = g.counting || !!r || looking || (!!g.settings.online && !connected())
  const problem = !!g.settings.problem
  $('go-play').hidden = problem
  $('go-typed').hidden = watched || g.counting || !!r
  $<HTMLInputElement>('go-typed-move').disabled = looking || computerToPlay(g) || !myGoTurn(g)
  $('go-steps').hidden = !g.moves.length
  button('go-first').disabled = button('go-prev').disabled = at === 0
  button('go-next').disabled = button('go-latest').disabled = !looking && at >= g.moves.length
  // there is no time left to play on with once a flag has fallen
  button('go-play-on').hidden = !looking || r?.reason === 'time' || problem
  button('go-play-on').textContent = better ? 'Play on with the better move' : 'Play on from here'
  button('go-pace').hidden = !watched
  button('go-pace').disabled = g.counting || !!r
  button('go-pace').setAttribute('aria-pressed', String(goHurried))
  button('go-pause').hidden = !watched
  button('go-pause').disabled = g.counting || !!r
  button('go-pause').textContent = goPaused ? 'Play on' : 'Pause'
  $('go-counting').hidden = !g.counting || !!r
  button('go-done').disabled = !!g.settings.online && (agreed.mine !== null || !connected())
  button('go-done').textContent = g.settings.online && agreed.mine !== null ? 'Waiting for your friend' : 'Done'
  button('go-resume').disabled = !!g.settings.online && !connected()
  // an explanation belongs to the move on show it was asked about, the last or one looked back at
  const shown = shownKey(g)
  const explaining = goExplaining?.g === g && goExplaining.key === shown
  const explained = goExplained?.g === g ? (goExplained.byMoves.get(shown) ?? null) : null
  // advice from the computer would be help against a friend; looking back, only the move on show is explained
  $('go-explaining').hidden = !!review || !!r || !!better || !!g.settings.online || problem || !!g.settings.capture
  button('go-explain').hidden = !at
  button('go-explain').disabled = explaining || !!explained || !!goExplaining
  if (!explaining || goPlayer.state !== 'loading') button('go-explain').textContent = explaining ? 'Thinking…' : looking ? 'Explain this move' : 'Explain last move'
  $('go-explained').hidden = !explained
  if (explained)
    $('go-explained').replaceChildren(
      Object.assign(document.createElement('strong'), { textContent: `${at}. ${STONE_NAME[explained.colour]} ${explained.move === 'pass' ? 'passes' : explained.move}` }),
      ' ',
      icon(explained.label),
      ` ${NAME[explained.label]}. ${explained.why}`,
    )
  // a finished game can be reviewed once it has moves enough, and saved at once
  const advising = goAdvising?.g === g && goAdvising.key === key
  // a suggestion is for a person whose turn it is
  button('go-suggest').hidden = g.counting || !!r || computerToPlay(g) || looking
  button('go-suggest').disabled = advising || !!advice
  button('go-try').hidden = button('go-suggest').hidden
  button('go-try').setAttribute('aria-pressed', String(!!tried))
  if (!advising || goPlayer.state !== 'loading') button('go-suggest').textContent = advising ? 'Thinking…' : 'Suggest a move'
  $('go-suggested').hidden = !advice || looking
  if (advice)
    $('go-suggested').replaceChildren(
      Object.assign(document.createElement('strong'), { textContent: advice.move === 'pass' ? `${STONE_NAME[advice.colour]} should pass.` : `${STONE_NAME[advice.colour]} could play ${advice.move}.` }),
      ` ${advice.why}`,
    )
  button('go-estimate').hidden = g.counting || !!r || looking
  button('go-estimate').setAttribute('aria-pressed', String(goEstimateOn))
  if (!goEstimating || goPlayer.state !== 'loading') button('go-estimate').textContent = goEstimateOn && !estimate ? 'Looking…' : 'Who is ahead'
  $('go-estimated').hidden = !estimate
  if (estimate) $('go-estimated').textContent = aheadSentence(estimate)
  $('go-reviewing').hidden = !r
  tendTaught(g)
  tendStrip()
  showGoIdeas(g)
  // the network judges ground, which capture go is not about
  button('go-review-start').hidden = !!review || g.moves.length < 2 || !!g.settings.capture
  button('go-review-start').disabled = !!goReviewing
  if (!goReviewing) button('go-review-start').textContent = 'Review game'
  $('go-review').hidden = !review
  if (review) {
    const m = review.moves[at - 1]
    const fault = m && isGoFault(m.label) && m.better ? m : null
    button('go-better').hidden = !fault
    button('go-better').textContent = goImproving ? 'Show played' : 'Show better'
    button('go-better').setAttribute('aria-pressed', String(goImproving))
    button('go-next-fault').hidden = !goLessons(g, review).length
    // how many of the mover's level would have played a mistake too, asked once the mistake is on show
    const rank = fault && levelOf(g, m.colour)
    const share = fault ? goShares.get(review)?.get(at - 1) : undefined
    if (rank && share === undefined) void askShare(g, review, at - 1)
    const others = rank && share !== undefined ? ` ${share < 0.01 ? `Hardly any ${rankName(rank)} player plays it.` : `About ${Math.round(share * 100)}% of ${rankName(rank)} players play it too.`}` : ''
    $('go-why').replaceChildren(
      ...(m ? [Object.assign(document.createElement('strong'), { textContent: goMoveName(review, at - 1) }), ' ', icon(m.label), ` ${NAME[m.label]}. ${m.why}${others}`] : ['The start of the game. › steps through it, move by move.']),
    )
  }
  showOnline()
  keepGo()
}

const captureEnd = (g: Go, winner: Stone) => {
  const n = g.captured.length
  return n ? `${STONE_NAME[winner]} takes ${n === 1 ? 'a stone' : `${n} stones`}${g.settings.capture! > 1 ? `, ${g.taken[winner]} in all,` : ''} and wins.` : `${STONE_NAME[otherStone(winner)]} has no move left. ${STONE_NAME[winner]} wins.`
}
/**
 * The moves of a lesson, numbered on the board as in a diagram: on the stones, and as small stones of their own where
 * they were taken again, so that a ladder is still seen when it is over. Once it is done, how it goes on as well.
 */
function lessonNumbers(g: Go): { text: string; p: number; as?: Stone }[] {
  // the stones an exercise is about bear a triangle, as in a diagram, until the first move
  const drill = !g.moves.length && drillOf(g.settings.problem!.course!)
  if (drill) return drill.show!.map((m) => ({ text: '△', p: g.parse(m)! }))
  const all = [...g.moves, ...(goFollow(goLessonOf(g).told, g.moves)?.moves ?? [])]
  const at = new Map<number, { n: number[]; by: Stone; later: boolean }>()
  for (const [i, m] of all.entries()) {
    const p = g.parse(m)!
    // a point played on twice, as in a snapback, bears both numbers
    at.set(p, { n: [...(at.get(p)?.n ?? []), i + 1], by: g.colourOf(i), later: i >= g.moves.length })
  }
  return [...at].map(([p, { n, by, later }]) => ({ p, text: n.join(','), as: later || !g.board[p] ? by : undefined }))
}
/** For each point, the move that put the stone now on it there, counting the first `upto` moves; 0 for none. */
function moveNumbers(g: Go, upto: number, board: ArrayLike<number>): Uint16Array {
  const out = new Uint16Array(board.length)
  for (let i = 0; i < upto; i++) if (g.moves[i] !== 'pass') out[g.parse(g.moves[i])!] = i + 1
  // a point whose stone was taken shows nothing, and a handicap stone never had a number
  for (let p = 0; p < out.length; p++) if (!board[p]) out[p] = 0
  return out
}
/** Whose each point is likely to be, as the network sees it, and the stones it thinks will be taken. */
function guessCount(g: Go, e: { r: Reading; turn: Stone }) {
  const mine = e.turn === 'b' ? 1 : 2
  const owner = new Uint8Array(g.board.length)
  for (let p = 0; p < owner.length; p++) owner[p] = e.r.ownership[p] >= 0.5 ? mine : e.r.ownership[p] <= -0.5 ? 3 - mine : 0
  // towards Black where above nothing: in 2D a soft tint instead of squares
  const leaning = Float32Array.from(e.r.ownership, (v) => (e.turn === 'b' ? v : -v))
  return { owner, leaning, dead: new Set(deadStones(g, e.r)) }
}
/**
 * Who leads and by how much, by the network's reckoning of the final score with komi. A count of the squares would
 * agree late in a game, but early on it swings by ten points a move over the open spaces; the reckoning moves by one
 * or two. Its winning chances are left out: learnt from people's games, they give a side fifty points behind one in five.
 */
function aheadSentence(e: { r: Reading; turn: Stone }) {
  const lead = e.turn === 'b' ? e.r.lead : -e.r.lead
  const n = Math.round(Math.abs(lead))
  const who = n < 1 ? 'The game is even' : `${STONE_NAME[lead > 0 ? 'b' : 'w']} is ahead by about ${points(n)}, komi counted`
  return `${who}. ${planned() ? 'The board is dark where it is likely to be Black’s and pale where White’s' : 'The squares show whose each point is likely to be'}; faint stones are likely to be taken.`
}

// ---- go problems -----------------------------------------------------------------
let goProblems: Promise<Map<string, GoProblem>> | null = null
/** the collection once it is here, for what cannot wait */
let goCollection: Map<string, GoProblem> | null = null
/** The collection, fetched when a problem is first asked for. */
function loadGoProblems() {
  goProblems ??= fetch('goproblems.json')
    .then((r) => (r.ok ? (r.json() as Promise<GoProblem[]>) : Promise.reject(new Error(String(r.status)))))
    .then((all) => (goCollection = new Map(all.map((p) => [p.id, p]))))
    .catch((e) => {
      goProblems = null // so that the next try fetches again
      throw e
    })
  return goProblems
}
/** The problem on the board with its lines: one of the collection, once that is here, or a corner sequence. */
const corners = new Map<string, GoProblem>()
function problemOf(g: Go): GoProblem | null {
  const s = g.settings.problem
  if (!s || s.lesson || s.course) return null
  if (s.endgame) {
    const e = goEndgameBy(s.id)
    if (e && !corners.has(endgameKey(e.id))) corners.set(endgameKey(e.id), endgameProblem(e))
    return corners.get(endgameKey(s.id)) ?? null
  }
  if (!s.corner) return goCollection?.get(s.id) ?? null
  const key = `${s.id} ${s.corner.side} ${s.corner.way}`
  const p = corners.get(key) ?? cornerProblem(s.id, s.corner.side, s.corner.way)
  if (p) corners.set(key, p)
  return p
}
const goLevel = (): GoLevel => (Object.hasOwn(GO_LEVELS, prefs.goLevel) ? (prefs.goLevel as GoLevel) : 'easy')
/** Where the problem on the board stands, or null when it is none, or its lines are still being fetched. */
const goStanding = (g: Go) => {
  const c = g.settings.problem?.course
  if (c) {
    const now = goStage(goLessonOf(g).told, g.moves)
    const stage: GoStage = now === 'done' ? 'solved' : now === 'yours' ? 'yours' : 'unknown'
    return { stage, at: null, next: [], winning: true }
  }
  const l = g.settings.problem?.lesson
  if (l) {
    const last = g.moves[l.at]
    const stage: GoStage = !last ? 'yours' : last === l.better || last === l.fine ? 'solved' : last === l.wrong?.move ? 'failed' : 'reply'
    return { stage, at: null, next: [], winning: stage !== 'failed' }
  }
  const p = problemOf(g)
  return p ? standing(p, g.moves) : null
}
const markProblem = (g: Go, what: Partial<GoProblemSettings>) => Object.assign(g.settings.problem!, what)
function goProblemTitle(g: Go): string {
  if (g.settings.problem!.course) return ''
  const l = g.settings.problem!.lesson
  if (l) return `Your game against ${l.against}, ${lessonDay(l.when)}. ${STONE_NAME[l.me]} to play: move ${l.at + 1} was a mistake. Find a better one.`
  const p = problemOf(g)
  if (!p) return 'Fetching the problem…'
  if (g.settings.problem!.endgame) return `Endgame ${g.settings.problem!.id} of ${GO_ENDGAMES.length}. Black to play and win by half a point: ${komiSaid(g.settings.komi)}.`
  const { corner } = g.settings.problem!
  // Black is the player, whichever side of the sequence that is
  if (corner) {
    const c = CORNERS.find((q) => q.id === p.id)!
    return `${c.name}. You are Black and ${corner.side === 'hold' ? 'hold the corner' : 'come to White’s corner'}. ${c.idea}`
  }
  return `${GO_LEVELS[p.level]} problem ${p.id.split('-')[1]}. Black to play.${p.ask ? ` ${p.ask}` : ''}`
}
/**
 * A game under way waits while something else is set on the board. The teacher's own games do not: they would take the
 * place of the player's, which may have waited since before the session.
 */
function putAside(from: Go | null) {
  if (from && !from.settings.problem && !from.settings.taught) write('staunton.goAside', !from.settings.online && from.moves.length && !from.result ? from.save() : null)
}
/** Sets a problem on the board: this one, or one not solved yet of the level chosen. */
async function startGoProblem(id?: string) {
  const from = go
  let all: Map<string, GoProblem>
  if (!goCollection) say('Fetching the problems…')
  try {
    all = await loadGoProblems()
  } catch {
    return say('The problems could not be fetched. Check the connection, then try again.')
  }
  if (go !== from) return
  // a game of go under way waits to be taken up again, and has its place in the library before it is put aside
  if (from) shelveGo(from, true)
  putAside(from)
  // one given up ends the run of those solved in a row
  const left = from?.settings.problem
  if (left && !left.corner && !left.endgame && !left.lesson && !left.course && left.done !== 'solved') {
    prefs.goStreak = 0
    savePrefs()
  }
  const p = (id && all.get(id)) || pickGoProblem([...all.values()], goLevel(), new Set(prefs.goSolved), from?.settings.problem?.id)
  enterGo(new Go({ size: 19, scoring: 'territory', komi: 0, setup: { b: p.b, w: p.w }, first: 'b', problem: { id: p.id } }), !!from)
}
/** Sets an endgame: the one chosen, or the next not solved. */
function startGoEndgame(id = 'any') {
  const from = go
  if (from) shelveGo(from, true)
  putAside(from)
  const last = from?.settings.problem?.endgame ? from.settings.problem.id : undefined
  const e = pickGoEndgame(id, new Set(prefs.goSolved), last)
  enterGo(new Go({ size: 9, scoring: 'area', komi: endgameKomi(e), setup: { b: e.b, w: e.w }, first: 'b', problem: { id: e.id, endgame: true } }), !!from)
}
/** Sets a corner sequence: of those chosen, from the side chosen, in any corner. */
function startCorner() {
  const from = go
  if (from) shelveGo(from, true)
  putAside(from)
  const last = from?.settings.problem?.corner && cornerKey(from.settings.problem.id, from.settings.problem.corner.side)
  const { id, side, way } = pickCorner(prefs.goCorner, prefs.goCornerSide, new Set(prefs.goSolved), last || undefined)
  const p = cornerProblem(id, side, way)!
  enterGo(new Go({ size: 19, scoring: 'territory', komi: 0, setup: { b: p.b, w: p.w }, first: 'b', problem: { id, corner: { side, way } } }), !!from)
}
/** The camera goes close to the corner a problem is about, and back for a game. */
function focusGo(g: Go) {
  // an endgame goes on along every border
  const p = g.settings.problem?.endgame ? null : problemOf(g)
  if (!p) return table.stage.focus(null)
  const { x, y, span } = region(p, (name) => {
    const q = g.parse(name)
    return q === null ? null : g.xy(q)
  }, g.settings.problem!.corner ? 20 : 2)
  const [cx, cz] = table.goban.centre?.(g.point(Math.round(x), Math.round(y))) ?? [0, 0]
  // some lines around it, and never so close that a finger's width is more than a point
  const share = Math.min(1, Math.max(0.55, (span + 5) / 19))
  // the closer the view, the nearer its middle to the problem's
  const pull = Math.min(1, (1 - share) * 2)
  table.stage.focus({ x: cx * pull, z: cz * pull, share })
}
let answering: Go | null = null
/** White's part in a problem: the answer to Black's move, or taking back a move that is in none of its lines. */
async function goProblemTurn(g: Go) {
  if (g.settings.problem!.course) return courseGoTurn(g)
  if (g.settings.problem!.lesson) return goLessonTurn(g)
  const { corner, endgame } = g.settings.problem!
  if (!goCollection && !corner && !endgame) {
    try {
      await loadGoProblems()
    } catch {
      return void (go === g && say('The problem’s lines could not be fetched. Check the connection, then load the page again.'))
    }
    if (go !== g) return
    // a page loaded again only now knows where on the board the problem is
    focusGo(g)
    lookFrom(above)
    showGo(false)
  }
  const s = goStanding(g)
  if (!s || answering === g) return
  if (!s.winning && !g.settings.problem!.missed) markProblem(g, { missed: true })
  if (s.stage === 'solved' && !g.settings.problem!.done) {
    markProblem(g, { done: 'solved' })
    const id = corner ? cornerKey(g.settings.problem!.id, corner.side) : endgame ? endgameKey(g.settings.problem!.id) : g.settings.problem!.id
    if (!prefs.goSolved.includes(id)) prefs.goSolved = [...prefs.goSolved, id]
    if (!corner && !endgame) prefs.goStreak = g.settings.problem!.missed ? 0 : prefs.goStreak + 1
    savePrefs()
    taskDone(g)
  }
  if (s.stage !== 'reply' && s.stage !== 'unknown') {
    showGo(false)
    // the verdict, and what to do next, are in the menu, which a phone keeps closed; first the last stone comes down
    if (s.stage !== 'yours' && !taught(g)) setTimeout(() => go === g && goStanding(g)?.stage === s.stage && openPanel(true), 900)
    return
  }
  answering = g
  const at = g.moves.length
  await new Promise((done) => setTimeout(done, s.stage === 'unknown' ? 1100 : 750))
  if (answering === g) answering = null
  if (go !== g || g.moves.length !== at) return
  if (s.stage === 'unknown') {
    const after = g.board
    g.undo()
    const lost = endgame ? givenUp(goEndgameBy(g.settings.problem!.id)!, g.board, after) : 0
    say(endgame ? `That gives up ${points(lost)}, so it is taken back. Look for something bigger, or for a move White has to answer.` : corner ? 'That is not the move of this sequence, so it is taken back. Try another.' : 'That move is in none of this problem’s lines, so it is taken back. Try another.')
  } else {
    // to a wrong move, the answer that refutes it; to a right one, the main line's
    // in a corner any of the ways it goes on may come
    g.play((corner ? s.next[Math.floor(Math.random() * s.next.length)] : s.winning ? (s.next.find(leadsHome) ?? s.next[0]) : s.next[0]).m)
    say(null)
  }
  goViewed = null
  showGo(true)
  void goProblemTurn(g)
}
/** Plays the solution out from the start, for whoever asks. */
async function answerGoProblem() {
  const g = go
  if (g?.settings.problem?.lesson) {
    const l = g.settings.problem.lesson
    while (g.moves.length > l.at && g.undo());
    markProblem(g, { missed: true, done: 'shown' })
    g.play(l.better)
    learnt(g.settings.problem.id, false)
    goViewed = null
    return showGo(true)
  }
  const p = g && problemOf(g)
  if (!g || !p) return
  const again = new Go({ ...g.settings, problem: { ...g.settings.problem!, missed: true, done: g.settings.problem!.done ?? 'shown' } })
  answering = again
  taskDone(again)
  enterGo(again)
  for (const m of solution(p)) {
    await new Promise((done) => setTimeout(done, 1000))
    if (go !== again || answering !== again) return
    again.play(m)
    goViewed = null
    showGo(true)
  }
  answering = null
  showGo(false)
}
function showGoProblem(g: Go, looking: boolean) {
  showCourse()
  const on = !!g.settings.problem
  $('go-problem').hidden = !on
  button('new').classList.toggle('primary', !on)
  showLetters([])
  if (!on) return
  if (g.settings.problem!.course) return
  if (g.settings.problem!.lesson) return showGoLesson(g, looking)
  const { corner, endgame } = g.settings.problem!
  button('go-problem-next').textContent = endgame ? 'Next endgame' : corner ? 'Next sequence' : 'Next problem'
  const p = problemOf(g)
  const s = p && standing(p, goViewed === null ? g.moves : g.moves.slice(0, goViewed))
  const over = s?.stage === 'solved' || s?.stage === 'failed'
  // the word Correct opens most of the authors' comments on a solution: the heading says it already
  const words = s?.at?.c?.replace(/^\W*(this is )?(also )?correct\b[.,!:]?\s*(if (?=[A-Z]))?/i, (_, __, ___, cond) => cond ?? '') ?? ''
  let said = s?.stage === 'solved' ? words && words[0].toUpperCase() + words.slice(1) : (s?.at?.c ?? '')
  // White answers at once in a corner: what the player's own move was for is still to be read
  const played = goViewed === null ? g.moves : g.moves.slice(0, goViewed)
  if (corner && p && played.length && s?.at) {
    const own = played.length % 2 ? null : standing(p, played.slice(0, -1)).at
    said = `${own ? `${own.m}: ${own.c} ` : ''}${s.at.m}: ${s.at.c}`
  }
  const head = !s || looking ? '' : s.stage === 'solved' ? (corner ? (g.settings.problem!.done === 'shown' ? 'The whole sequence.' : g.settings.problem!.missed ? 'That is the sequence.' : 'Every move at the first try.') : g.settings.problem!.done === 'shown' ? 'The answer.' : g.settings.problem!.missed ? 'Solved.' : 'Solved at the first try.') : s.stage === 'failed' ? 'Not the solution.' : ''
  $('go-problem-note').replaceChildren(...(head ? [Object.assign(document.createElement('strong'), { textContent: head })] : []), ...(said ? [` ${said}`] : []))
  $('go-problem-note').hidden = !head && !said
  const of = goCollection ? [...goCollection.values()].filter((q) => q.level === p?.level) : []
  const solved = new Set(prefs.goSolved)
  const sides = CORNERS.flatMap((c) => [cornerKey(c.id, 'hold'), cornerKey(c.id, 'visit')])
  $('go-problem-count').textContent = endgame ? `${GO_ENDGAMES.filter((e) => solved.has(endgameKey(e.id))).length} of ${GO_ENDGAMES.length} endgames solved.` : corner ? `${sides.filter((k) => solved.has(k)).length} of ${sides.length} found: ${CORNERS.length} sequences from both sides.` : p ? `${of.filter((q) => solved.has(q.id)).length} of ${of.length} ${GO_LEVELS[p.level].toLowerCase()} problems solved.${s?.stage === 'solved' && !g.settings.problem!.missed && prefs.goStreak > 1 ? ` ${prefs.goStreak} in a row.` : ''}` : ''
  button('go-problem-hint').disabled = s?.stage !== 'yours' || looking || answering === g
  button('go-problem-again').disabled = !g.moves.length
  button('go-problem-again').classList.toggle('primary', s?.stage === 'failed')
  button('go-problem-answer').disabled = !p || answering === g
  button('go-problem-next').classList.toggle('primary', !!over && s?.stage === 'solved')
  button('go-problem-leave').hidden = !read('staunton.goAside')
  const marks = s ? (s.at ? s.at.l : p?.l) : null
  if (marks) showLetters(Object.entries(marks).map(([text, name]) => ({ text: text[0], p: g.parse(name) })))
}
/** the points a hint chose between, until a stone is played */
let goHinted: { g: Go; key: string; points: number[] } | null = null
button('go-problem-hint').onclick = () => {
  const g = go
  const s = g && goStanding(g)
  if (!g || s?.stage !== 'yours') return
  if (!s.winning) return say('From here it can no longer be solved. Try again from the start.')
  const l = g.settings.problem!.lesson
  const next = l ? [{ m: l.better, ok: 1 as const }] : s.next
  const right = g.parse(wanted(next)!.m)
  if (right === null) return say('Here it is best to pass.')
  const away = (p: number) => Math.hypot((p % g.size) - (right % g.size), Math.floor(p / g.size) - Math.floor(right / g.size))
  const near = Array.from(g.board, (_, p) => p)
    .filter((p) => p !== right && !g.why(p))
    .sort((a, b) => away(a) - away(b))
    .slice(0, 12)
    .map((p) => g.name(p))
    .filter((m) => m !== l?.played)
  goHinted = { g, key: movesKey(g), points: hintPoints(next, near).map((m) => g.parse(m)!) }
  markProblem(g, { missed: true })
  say('It is one of the points marked in blue.')
  showGo(false)
  // on a small screen the menu would lie over the board
  openPanel(false)
}
button('go-problem-again').onclick = () => {
  const g = go
  if (!g?.settings.problem) return
  answering = null
  // solved by the player after all, it counts, though not as solved at the first try
  if (g.settings.problem.done === 'shown') markProblem(g, { done: undefined, missed: true })
  while (g.moves.length > (g.settings.problem.lesson?.at ?? 0) && g.undo());
  goViewed = null
  say(null)
  showGo(false)
}
button('go-problem-answer').onclick = () => void answerGoProblem()
button('go-problem-next').onclick = () => void (taught(go) ? nextTask() : go?.settings.problem?.lesson ? startLesson() : go?.settings.problem?.corner ? startCorner() : go?.settings.problem?.endgame ? startGoEndgame() : startGoProblem())
button('go-problem-leave').onclick = () => {
  const aside = read<SavedGo>('staunton.goAside')
  write('staunton.goAside', null)
  if (!aside) return
  try {
    enterGo(Go.restore(aside))
  } catch {
    openNewGame()
  }
}
/** the letters and triangles the authors of a problem put on the board, over it on the page */
let letters: { el: HTMLElement; p: number }[] = []
function showLetters(marks: { text: string; p: number | null; as?: Stone }[]) {
  if (!marks.length && !letters.length) return
  letters = marks.flatMap(({ text, p, as }) => (p === null ? [] : [{ p, el: Object.assign(document.createElement('i'), { textContent: text, className: as ? `step-${as}` : go?.board[p] === 1 ? 'on-black' : go?.board[p] === 2 ? 'on-white' : '' }) }]))
  $('go-letters').replaceChildren(...letters.map((l) => l.el))
  placeLetters()
}
function placeLetters() {
  for (const { el, p } of letters) {
    const at = posing ? null : table.goban.onPage(p, table, true)
    el.hidden = !at
    if (at) el.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -50%)`
  }
}

/** the second last ticked away, so that each is heard once */
let ticked = ''
/**
 * Lets the right side's time run in a timed game of go, and ends the game when a flag falls. Nobody's runs before both
 * have moved, while the stones are counted, while a watched game is paused, while a friend is away, or while the
 * computer's network is still being fetched.
 */
function tendGoClock(show = true) {
  const g = go
  const c = g?.clock
  if (!g || !c || !table) return
  const online = g.settings.online
  const waits =
    !!g.result || g.counting || g.moves.length < 2 || (!!online && !connected()) || (posing && !online) || (goPaused && watching(g)) || (computerToPlay(g) && (goPlayer.state !== 'ready' || goFailed === g))
  c.run(waits ? null : g.turn)
  const out = g.result ? null : c.fallen
  // a friend's own page decides when their flag falls, unless it says nothing for a while
  if (out && !(online && out !== online.me && c.overdue < ONLINE_GRACE)) {
    g.flag(out)
    if (g.result) sendOnline({ t: 'over', result: g.result })
    if (!show) return
    say(null)
    showGo(false)
    return openPanel(true)
  }
  if (!show) return
  showGoClocks()
  // the last five seconds of a period, or of all there is, are counted aloud for a player sitting here
  const side = c.running
  if (!side || rankFor(g, side) || (online && side !== online.me)) return
  const { ms } = c.show(side)
  const now = `${side}${g.moves.length}/${Math.ceil(ms / 1000)}`
  if (ms > 0 && ms <= 5000 && (c.time.periods ? c.show(side).periods !== null : true) && now !== ticked) tock()
  ticked = now
}
function showGoClocks() {
  const g = go
  const c = g?.clock
  const near = nearStone()
  for (const [id, side] of [['you-clock', near], ['rival-clock', otherStone(near)]] as const) {
    const el = $(id)
    el.hidden = !c
    if (!g || !c) continue
    const { ms, periods } = c.show(side)
    el.textContent = periods === null ? formatClock(ms) : `${Math.ceil(ms / 1000)} s × ${periods}`
    el.title = periods === null ? (c.time.periods ? `Main time, then ${c.time.periods} periods of ${c.time.period} seconds` : `${c.time.increment} seconds more for each move`) : `Byo-yomi: a move within ${c.time.period} seconds keeps all ${periods} period${periods === 1 ? '' : 's'}`
    el.classList.toggle('running', c.running === side)
    el.classList.toggle('low', !g.result && (periods === null ? !c.time.periods && ms < 20_000 : ms < 10_000 || periods === 1))
  }
}
/** What players call the move on show, and the opening it belongs to. */
function showGoName(g: Go, at: number) {
  const el = $('go-name')
  const move = prefs.goNames ? nameGoMove(g, at - 1) : null
  const opening = prefs.goNames ? nameGoOpening(g, at) : null
  // its two lines stay, even empty, so that the panel does not jump from move to move
  el.hidden = !prefs.goNames || !at
  el.querySelector('strong')!.textContent = move?.name ?? opening ?? ''
  el.querySelector('span')!.textContent = move ? [move.term, opening].filter(Boolean).join(' · ') : ''
}
/** The moves of the go game, two to a line and numbered as go numbers them; a reviewed game's can be stepped to. */
function showGoMoves(g: Go, review: GoReview | null) {
  const list = $('go-moves')
  list.hidden = !prefs.goMoves
  if (!prefs.goMoves) return
  // while looking back the move on show is marked, and at the end the last one
  const at = goViewed ?? g.moves.length
  list.replaceChildren()
  for (let i = 0; i < g.moves.length; i += 2) {
    const li = document.createElement('li')
    li.append(Object.assign(document.createElement('span'), { textContent: String(i + 1) }))
    for (const ply of [i + 1, i + 2]) {
      const move = g.moves[ply - 1]
      if (!move) continue
      const b = Object.assign(document.createElement('button'), { tabIndex: -1 })
      const colour = g.colourOf(ply - 1)
      b.append(Object.assign(document.createElement('i'), { className: `stone ${colour}`, title: STONE_NAME[colour] }), move === 'pass' ? 'pass' : move)
      b.dataset.ply = String(ply)
      const label = review?.moves[ply - 1]?.label
      if (label) {
        b.title = NAME[label]
        b.append(icon(label))
      }
      if (ply === at) {
        b.classList.add('now')
        b.setAttribute('aria-current', 'true')
      }
      li.append(b)
    }
    list.append(li)
  }
  const now = list.querySelector<HTMLElement>('.now')
  list.scrollTop = goViewed === null ? list.scrollHeight : now ? now.offsetTop - list.offsetTop - list.clientHeight / 2 : 0
}

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const t = setTimeout(resolve, ms)
    signal.addEventListener('abort', () => (clearTimeout(t), resolve()), { once: true })
  })

// ---- looking back ---------------------------------------------------------------
/** The position on the board, which is an older one while the player looks back. */
function position(): { chess: Chess; last: Move | undefined } {
  // what would follow a move that is only thought of
  const line = tryingMove()?.board
  if (line) return line
  const last = game.history[shown() - 1]
  if (viewed === null) return { chess: game.chess, last }
  const fault = improving && faultAt(viewed)
  if (!fault) return { chess: last ? new Chess(last.after) : game.opening(), last }
  const chess = new Chess(fault.fen)
  return { last: chess.move(fault.better.san), chess }
}
const shown = () => viewed ?? game.ply
function look(ply: number, better = false) {
  if (!started) return
  const before = shown()
  const to = Math.max(0, Math.min(game.ply, ply))
  improving = better && !!faultAt(to)
  viewed = to === game.ply && !improving ? null : to
  const { chess, last } = position()
  // one step back is the last move undone, so the same piece makes the way back
  const undone: Move | undefined = to === before - 1 ? game.history[to] : undefined
  table.arrange(chess, !to, true, undone ? undone.to : last?.from)
  if (viewed === null) layDown()
  explain()
  sync()
  turnBoard()
}
// ---- why not this move? --------------------------------------------------------------
/**
 * As "Why not here?" at go: the player makes a move, it is weighed without being played, and what would follow it, or the
 * better one, is played out on the board. It lasts until a move is made, or it is closed.
 */
let trialled: {
  game: Game
  key: string
  move?: Move
  busy?: AbortController
  t?: ChessTrial
  trouble?: string
  shown: 'mine' | 'better' | null
  /** the position on the board while a line is shown */
  board?: { chess: Chess; last: Move }
  playing?: AbortController
} | null = null
/** Where a move may be asked about: not in an exercise, whose answer it would give away, nor against a friend elsewhere. */
const mayTry = () => {
  const s = game.settings
  return !go && started && !game.result && viewed === null && game.playersTurn && !s.online && !s.pawns && !s.puzzle && !s.course && !drillStage()
}
const tryingMove = () => (trialled?.game === game && trialled.key === playedKey(game.ply) && mayTry() ? trialled : null)
/** Puts the men back where the game stands. */
function takeLineBack() {
  if (!trialled) return
  trialled.playing?.abort()
  const lay = !!trialled.board
  trialled.board = undefined
  trialled.shown = null
  if (lay && !go && trialled.game === game && viewed === null) table.arrange(game.chess, !game.ply)
}
function endTrying() {
  trialled?.busy?.abort()
  takeLineBack()
  trialled = null
}
/** Where a player was helped, at chess and at go, by the moves before: a move weighed first was not found alone, and a better one seen was shown. */
const helped = new WeakMap<Game | Go, Map<string, 'hint' | 'shown'>>()
function helpedBy(g: Game | Go, key: string, how: 'hint' | 'shown') {
  const all = helped.get(g) ?? new Map<string, 'hint' | 'shown'>()
  helped.set(g, all)
  if (all.get(key) !== 'shown') all.set(key, how)
}
async function tryMove(uci: string) {
  const was = tryingMove()
  const move = game.movesFrom(uci.slice(0, 2)).find((m) => m.lan === uci)
  if (!was || was.busy || !move) return
  takeLineBack()
  const control = new AbortController()
  const mine = (trialled = { game, key: was.key, move, busy: control, shown: null } as NonNullable<typeof trialled>)
  sync()
  try {
    const t = await weighMove(game.history.slice(), move, chessLook, control.signal, book ? (fen) => book!.has(positionKey(fen)) : undefined)
    if (!t || trialled !== mine) return
    mine.t = t
    helpedBy(mine.game, mine.key, 'hint')
  } catch {
    mine.trouble = 'The engine could not be loaded, so the move cannot be looked at.'
  } finally {
    mine.busy = undefined
    if (trialled === mine) sync()
  }
}
/** Plays a line out on the board, or takes it back when it is there already. */
async function showLine(which: 'mine' | 'better') {
  const now = tryingMove()
  if (!now?.t || now.busy) return
  const again = now.shown === which
  takeLineBack()
  if (again) return sync()
  now.shown = which
  if (which === 'better') helpedBy(now.game, now.key, 'shown')
  const { signal } = (now.playing = new AbortController())
  sync()
  for (const [i, m] of (which === 'mine' ? now.t.line : now.t.better).entries()) {
    await sleep(i ? 950 : 250, signal)
    if (signal.aborted || tryingMove() !== now) return
    now.board = { chess: new Chess(m.after), last: m }
    table.arrange(now.board.chess, false, true, m.from)
    refreshMarks()
  }
}
function showTryingMove() {
  // the game went on, or came to its end
  if (trialled && !tryingMove()) endTrying()
  const now = tryingMove()
  button('why-not').hidden = !mayTry()
  button('why-not').setAttribute('aria-pressed', String(!!now))
  $('trying').hidden = !now
  if (!now) return
  $('coach').hidden = true
  $('trying').ariaLabel = 'Why not this move?'
  $('trying').classList.remove('following')
  const { move, t, busy, shown } = now
  const said = $('trying-said')
  if (!move) said.textContent = 'Which move are you thinking of? Make it on the board. It is not played.'
  else if (busy) said.textContent = `Looking at ${move.san}…`
  else if (now.trouble) said.textContent = now.trouble
  else if (t && shown) said.textContent = lineSaid(shown === 'mine' ? t.line : t.better)
  else if (t) said.replaceChildren(icon(t.label), Object.assign(document.createElement('strong'), { textContent: ` ${move.san}.` }), ` ${t.said}`)
  const [mine, better] = [button('trying-line'), button('trying-better')]
  mine.hidden = !t || t.line.length < 2
  better.hidden = !t?.better.length
  mine.disabled = better.disabled = !!busy
  mine.setAttribute('aria-pressed', String(shown === 'mine'))
  better.setAttribute('aria-pressed', String(shown === 'better'))
  better.textContent = shown === 'better' ? `Better: ${t!.better[0].san}` : 'Show the better move'
  button('trying-play').hidden = !move || !!busy
  button('trying-play').textContent = `Play ${shown === 'better' ? t!.better[0].san : move?.san}`
}
button('why-not').onclick = () => {
  if (tryingMove()) endTrying()
  else if (mayTry()) {
    trialled = { game, key: playedKey(game.ply), shown: null }
    // on a small screen the menu would lie over the board
    openPanel(false)
  }
  sync()
}
function playTried() {
  const now = tryingMove()
  const m = now?.shown === 'better' ? now.t!.better[0] : now?.move
  if (!m) return
  endTrying()
  perform(m.lan)
  void reply()
}
/** The king of the side that lost on the board, or gave up, lies down. */
function layDown() {
  const r = game.result
  if (r?.winner && (r.reason === 'checkmate' || r.reason === 'resignation')) table.topple(other(r.winner))
}
/** Leaves the past, because the game went on or came to its end. */
function present(): boolean {
  const past = viewed !== null
  viewed = null
  improving = false
  return past
}

// ---- puzzles --------------------------------------------------------------------
let puzzles: Promise<Puzzle[]> | null = null
/** The collection, fetched when a puzzle is first asked for. */
function loadPuzzles(): Promise<Puzzle[]> {
  puzzles ??= fetch('puzzles.tsv')
    .then((r) => {
      if (!r.ok) throw new Error(`puzzles: ${r.status}`)
      return r.text()
    })
    .then(parsePuzzles)
    .catch((e) => {
      puzzles = null // so that the next try fetches again
      throw e
    })
  return puzzles
}
/** Where the puzzle on the board stands, or null when the game is not one. */
function stage(): Stage | null {
  const p = game.settings.puzzle
  return p ? stageOf({ ...p, fen: game.opening().fen() }, game.history.map((m) => m.lan)) : null
}
async function startPuzzle() {
  const before = game
  // leaving a puzzle unsolved ends the run
  if (before.settings.puzzle && !before.settings.puzzle.lesson && !before.settings.puzzle.solved && !before.settings.taught) prefs.streak = 0
  say('Choosing a puzzle…')
  let all: Puzzle[]
  try {
    all = await loadPuzzles()
  } catch (e) {
    console.error(e)
    return say('The puzzles could not be loaded. Check the connection, then try again.')
  }
  if (game !== before) return // something else was started meanwhile
  const p = pickPuzzle(all, prefs.puzzle, new Set(prefs.seen))
  prefs.seen = [...prefs.seen, p.id].slice(-SEEN)
  savePrefs()
  // the side to move plays the opponent's first move; the player answers it
  const player = other(new Chess(p.fen).turn())
  begin({ elo: p.rating, playerElo: p.rating, player, time: null, start: p.fen, puzzle: { id: p.id, rating: p.rating, line: p.line, mate: p.mate } })
}
/** The opponent's part in a puzzle: the next move of the line, or taking back a wrong move. */
async function puzzleTurn() {
  const p = game.settings.puzzle!
  const now = stage()
  if (!started || thinking || paused || now === 'yours') return
  if (now === 'solved') return puzzleSolved()
  const mine = game
  const control = (thinking = new AbortController())
  const wrong = now === 'wrong' ? game.history.at(-1)! : null
  if (wrong && p.lesson) {
    // a game has more good moves than the one the review named: the engine says whether this is another
    say(`Looking at ${wrong.san}…`)
    const good = await asGood(wrong, control.signal).catch(() => false)
    if (control.signal.aborted || game !== mine) return
    if (good) {
      thinking = null
      p.line = [...p.line.slice(0, -1), wrong.lan]
      return puzzleSolved(` ${wrong.san} is as good as the move the review found.`)
    }
  }
  if (wrong) {
    p.missed = true
    say(p.lesson && wrong.san === p.lesson.played ? `${wrong.san} is what you played in the game. Look for something better.` : `${wrong.san} is not the move. Try again.`)
  }
  // the board is seen as it stands before it changes
  await sleep(wrong ? 900 : game.ply ? 450 : 900, control.signal)
  if (thinking === control) thinking = null
  if (control.signal.aborted || game !== mine) return
  if (!wrong) return perform(p.line[game.ply])
  game.rewind(game.ply - 1)
  announced = null
  present()
  table.arrange(game.chess, !game.ply, true, wrong.to)
  sync()
}
/** How the positions before and after a move came about, when it is one of the game's; nothing for any other. */
const pastsAround = (m: Move) => {
  const i = game.history.lastIndexOf(m)
  return i < 0 ? [] : [pastOf(game.history.slice(0, i)), pastOf(game.history.slice(0, i + 1))]
}
/** Whether a move gives away no more than the review lets pass without a word. */
const asGood = async (m: Move, signal: AbortSignal) => (await faultOf(m, signal)) === null
/** What the review would call a move, when it is worse than one lets pass. */
async function faultOf(m: Move, signal: AbortSignal): Promise<Verdict | null> {
  const after = new Chess(m.after)
  if (after.isCheckmate()) return null
  const how = { depth: 15, movetime: 3000, fresh: true, signal }
  // the player's last move, so the game tells how both positions came about
  const [was, is] = pastsAround(m)
  const [before] = await adviser.search(m.before, { ...how, past: was })
  const [reply] = after.isGameOver() ? [{ score: 0 }] : await adviser.search(m.after, { ...how, past: is })
  if (!before || !reply) throw new Error('no answer from the engine')
  return judge(before.score, -reply.score)
}
function puzzleSolved(also = '') {
  const p = game.settings.puzzle!
  if (game.settings.taught) {
    // an exercise of the teacher's: its card says the rest, and the run of puzzles is another matter
    p.solved = true
    chessTaskDone(!p.missed)
    return sync()
  }
  if (p.lesson) {
    if (!p.solved) {
      p.solved = true
      learnt(p.id, !p.missed)
    }
    say(`${p.missed ? 'Found, though not at the first try. It will come back soon.' : 'Found at the first try.'}${also} In the game you played ${p.lesson.played}.`)
    return sync()
  }
  if (!p.solved) {
    p.solved = true
    prefs.streak = p.missed ? 0 : prefs.streak + 1
    savePrefs()
  }
  say(p.missed ? 'Solved, though not at the first try.' : prefs.streak > 1 ? `Solved. ${prefs.streak} in a row.` : 'Solved.')
  sync()
}
const PIECE_NAMES: Record<string, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
/** A puzzle's hint names the piece to move, from the line rather than the engine, whose best move may differ. */
function puzzleHint() {
  const p = game.settings.puzzle!
  const from = p.line[game.ply].slice(0, 2)
  p.missed = true
  table.select(from)
  say(`Move the ${PIECE_NAMES[game.chess.get(from as Square)!.type]} on ${from}.`)
  sync()
}
function puzzleSolution() {
  const p = game.settings.puzzle!
  if (stage() !== 'yours') return
  p.missed = true
  perform(p.line[game.ply])
  void reply()
}

// ---- openings practised ------------------------------------------------------------
/** Where the opening or the endgame being practised stands, or null when the game is neither. */
const drillStage = () => training() ?? ending()
/** Where the opening being practised stands, or null when the game is not one. */
const training = (): TrainingStage | null => (game.settings.training ? trainingStage(game.settings.training, game.ply, !!game.result) : null)
function startTraining(id: string) {
  const { side: player } = openingBy(id)
  void maia.load().catch(() => undefined)
  begin({ elo: prefs.elo, playerElo: Math.min(prefs.elo, MAX_HUMAN_ELO), player, time: null, training: { id, settled: 0, missed: [] } })
  say(openingBy(id).idea)
}
/** What an opening's training asks for or answers: a look at the player's move, the opponent's reply, or the count at the end. */
async function trainingTurn() {
  const t = game.settings.training!
  const now = training()
  if (!started || thinking || paused || now === 'yours') return
  if (now === 'over') return trainingOver()
  const o = openingBy(t.id)
  const line = lineOf(o)
  const mine = game
  const control = (thinking = new AbortController())
  const { signal } = control
  stuck = false
  sync()
  try {
    if (now === 'look') {
      const move = game.history.at(-1)!
      const ply = game.ply
      let why = ''
      if (ply <= line.length) {
        if (move.lan !== line[ply - 1]) why = `${move.san} leaves the ${o.name}. Which move belongs here?`
      } else {
        say(`Looking at ${move.san}…`)
        const fault = await faultOf(move, signal)
        if (signal.aborted || game !== mine) return
        if (fault) why = `${move.san} ${LOSS[fault]}. Look for something better.`
      }
      if (why) {
        t.missed.push(ply)
        say(why)
        // the board is seen as it stands before it changes
        await sleep(900, signal)
        if (signal.aborted || game !== mine) return
        game.rewind(ply - 1)
        announced = null
        present()
        table.arrange(game.chess, !game.ply, true, move.to)
        return
      }
      t.settled = ply
      say(ply === line.length ? `That is the ${o.name}. From here on people answer as they like: look for sound moves.` : null)
      thinking = null
      return void trainingTurn()
    }
    const asked = performance.now()
    const book = line[game.ply]
    const uci = book ?? (await choose(minds, game.chess.fen(), game.settings.elo, game.settings.playerElo, Math.random, signal, pastOf(game.history))).uci
    await sleep(Math.max(0, (game.ply ? 500 : 900) - (performance.now() - asked)), signal)
    if (signal.aborted || game !== mine) return
    // what was said of the player's move is still to be read
    const said = $('advice').textContent
    thinking = null
    perform(uci)
    if (said && game.ply <= line.length + 1) say(said)
    // the opponent's move can end the game
    if (game.result) trainingOver()
  } catch (e) {
    if (signal.aborted || game !== mine) return
    console.error(e)
    stuck = true
    say('No engine could be loaded, so the training cannot go on. Check the connection, then try again.')
  } finally {
    if (thinking === control) thinking = null
    if (game === mine) sync()
  }
}
function trainingOver() {
  const t = game.settings.training!
  const { of, first } = found(t, game.ply)
  if (!t.over) {
    t.over = true
    write('staunton.openings', trained(read<Trained>('staunton.openings') ?? {}, t.id, first === of))
  }
  const opening = openingBy(t.id).name
  say(`${first === of ? `The ${opening} without a slip: all ${of} moves at the first try.` : `The ${opening}: ${first} of ${of} moves at the first try.`} ${game.result ? '' : 'Play on from here, or practise it again against other replies.'}`.trim())
  if (taughtChess(game)) {
    say(`${first === of ? 'Without a slip' : `${first} of ${of} moves at the first try`}. ${opening}: ${openingBy(t.id).idea}`)
    // one slip in so many moves is no lack of knowledge
    chessTaskDone(first >= of - 1)
    return sync()
  }
  sync()
  openPanel(true)
}
/** The move a training waits for: the opening's own, or the engine's choice once it stands. */
async function trainingMove(): Promise<string | null> {
  const mine = game
  const { ply } = game
  const own = lineOf(openingBy(game.settings.training!.id))[ply]
  if (own) return own
  say('Looking for a good move…')
  const [best] = await adviser.search(game.chess.fen(), { depth: 15, movetime: 3000, past: pastOf(game.history) })
  return best && game === mine && game.ply === ply ? best.uci : null
}
/** Points at the piece to move, or makes the move for whoever asks. */
async function trainingHelp(show: boolean) {
  if (training() !== 'yours' || viewed !== null) return
  const t = game.settings.training!
  button('hint').disabled = button('solution').disabled = true
  try {
    const uci = await trainingMove()
    if (!uci || training() !== 'yours') return
    t.missed.push(game.ply + 1)
    const from = uci.slice(0, 2)
    if (!show) {
      table.select(from)
      return say(`Move the ${PIECE_NAMES[game.chess.get(from as Square)!.type]} on ${from}.`)
    }
    const book = game.ply < lineOf(openingBy(t.id)).length
    perform(uci)
    // the engine's own move needs no second look
    if (!book) t.settled = game.ply
    void trainingTurn()
  } catch {
    say('No hint available.')
  } finally {
    sync()
  }
}

// ---- endgames practised ------------------------------------------------------------
/** Where the endgame being practised stands, or null when the game is not one. */
const ending = (): EndgameStage | null => (game.settings.endgame ? endgameStage(game.settings.endgame, game.history, !!game.result) : null)
function startEndgame(id: string) {
  const e = endgameBy(id)
  begin({ elo: ENGINE_LEVEL, playerElo: Math.min(prefs.elo, MAX_HUMAN_ELO), player: sideOf(e), time: null, start: e.fen, endgame: { id: e.id, settled: 0, missed: [] } })
  say(e.idea)
}
const LET_SLIP = { mate: 'lets the win slip', promote: 'lets the win slip', draw: 'loses' }
/** Whether the player's move keeps the goal in reach. The board says so when the game has ended, the engine otherwise. */
async function keepsGoal(m: Move, goal: Goal, signal: AbortSignal): Promise<boolean> {
  if (game.result) return reached(endgameBy(game.settings.endgame!.id), game.result.winner)
  const how = { depth: 20, movetime: 1200, fresh: true, signal }
  const [was, is] = pastsAround(m)
  const [before] = await adviser.search(m.before, { ...how, past: was })
  const [reply] = await adviser.search(m.after, { ...how, past: is })
  if (!before || !reply) throw new Error('no answer from the engine')
  return !slipped(goal, before.score, -reply.score)
}
/** A look at the player's move, Stockfish's answer, or the end. */
async function endgameTurn() {
  const s = game.settings.endgame!
  const now = ending()
  if (!started || thinking || paused || now === 'yours') return
  if (now === 'over') return endgameOver()
  const e = endgameBy(s.id)
  const mine = game
  const control = (thinking = new AbortController())
  const { signal } = control
  stuck = false
  sync()
  try {
    if (now === 'look') {
      const move = game.history.at(-1)!
      const { ply } = game
      const good = await keepsGoal(move, e.goal, signal)
      if (signal.aborted || game !== mine) return
      if (!good) {
        s.missed.push(ply)
        say(`${move.san} ${game.chess.isStalemate() ? 'is stalemate, a draw' : LET_SLIP[e.goal]}. Try another move.`)
        // the board is seen as it stands before it changes
        await sleep(1100, signal)
        if (signal.aborted || game !== mine) return
        game.rewind(ply - 1)
        announced = null
        present()
        table.arrange(game.chess, !game.ply, true, move.to)
        return
      }
      s.settled = ply
      thinking = null
      return void endgameTurn()
    }
    const asked = performance.now()
    const [best] = await minds.search(game.chess.fen(), { strongest: true, movetime: 600, signal, past: pastOf(game.history) })
    if (!best) throw new Error('no answer from the engine')
    await sleep(Math.max(0, 700 - (performance.now() - asked)), signal)
    if (signal.aborted || game !== mine) return
    thinking = null
    perform(best.uci)
    // the answer can end it: a draw by repetition, say
    if (game.result) endgameOver()
  } catch (err) {
    if (signal.aborted || game !== mine) return
    console.error(err)
    stuck = true
    say('The engine could not be loaded, so the endgame cannot go on. Check the connection, then try again.')
  } finally {
    if (thinking === control) thinking = null
    if (game === mine) sync()
  }
}
function endgameOver() {
  const s = game.settings.endgame!
  const e = endgameBy(s.id)
  const done = reached(e, game.result ? game.result.winner : undefined)
  const slips = new Set(s.missed).size
  if (!s.over) {
    s.over = true
    if (done) write('staunton.endgames', trained(read<Trained>('staunton.endgames') ?? {}, e.id, !slips))
  }
  const how = slips ? ` ${slips} move${slips === 1 ? '' : 's'} needed another try or a hint.` : ' Without a slip.'
  say(done ? `${e.goal === 'draw' ? 'Held: a draw.' : e.goal === 'promote' ? 'The pawn is through, and the rest is a mate with the queen or rook.' : 'Mate.'}${how}` : e.goal === 'draw' ? 'Lost this time. Practise it again.' : 'Only a draw this time. Practise it again.')
  if (taughtChess(game)) {
    if (done) chessTaskDone(slips <= 1)
    return sync()
  }
  sync()
  openPanel(true)
}
/** The next endgame in the list, once this one is done. */
const nextEndgame = () => {
  const e = endgameBy(game.settings.endgame!.id)
  const done = ending() === 'over' && reached(e, game.result ? game.result.winner : undefined)
  return done ? ENDGAMES[(ENDGAMES.indexOf(e) + 1) % ENDGAMES.length] : e
}

// ---- first lessons ----------------------------------------------------------------
/** the step on the table, chess or go, or null when there is none */
const course = () => {
  const c = go ? go.settings.problem?.course : game.settings.course
  if (!c || (!go && !started)) return null
  if (go) {
    const { told, ...where } = goLessonOf(go)
    return { go: true as const, ...where, told, now: goStage(told, go.moves) }
  }
  const { book, steps, step } = lessonHere()
  return { go: false, book, step, of: steps.length, told: steps[step], now: chessStage(steps[step], game.history) as CourseStage }
}
/** The lesson at go that is on the board. */
function goLessonOf(g: Go) {
  const c = g.settings.problem!.course!
  // an exercise of the teacher's
  const drill = drillOf(c)
  if (drill) return { book: 'gofirst' as GoBookName, step: 0, of: 1, told: drill }
  const book: GoBookName = isGoBook(c.book) ? c.book : 'gofirst'
  const steps = GO_BOOKS[book].steps()
  const step = Math.min(c.step, steps.length - 1)
  return { book, step, of: steps.length, told: steps[step] }
}
/** The lesson at chess that is on the board. */
function lessonHere() {
  const c = game.settings.course!
  const book: BookName = isBook('book' in c ? c.book : undefined) ? (c.book as BookName) : 'first'
  const steps = BOOKS[book].steps()
  // a lesson kept by another version of the page may be past the end of this one's
  return { book, steps, step: Math.min(c.step, steps.length - 1) }
}
/** where the number of the lesson to go on with is kept */
const COURSE_PREF = { first: 'chessCourse', tactics: 'tacticsCourse', strategy: 'strategyCourse', gofirst: 'goCourse', gotactics: 'goTacticsCourse', gostrategy: 'goStrategyCourse' } as const
type AnyBook = keyof typeof COURSE_PREF
/** What a lesson points out: what it is about until the first move, then what that move attacks, until Black answers. */
function lessonShows(): Shown {
  const c = course()
  if (!c || c.go) return {}
  const { steps, step } = lessonHere()
  const { show, after } = steps[step]
  return (!game.ply ? show : game.ply === 1 && c.now !== 'wrong' ? after : undefined) ?? {}
}
/** whether the last try was taken back, so that the card says where to look */
let courseHint = false
/** why the move just tried in a lesson is not allowed, said in the card in place of the hint */
let courseRule: string | null = null
/** the lesson on the board plays itself, or has done so: it does not count as done */
let courseWatched = false
function startCourse(book: AnyBook, step = prefs[COURSE_PREF[book]]) {
  courseHint = false
  courseRule = null
  courseWatched = false
  const all = isGoBook(book) ? GO_BOOKS[book].steps() : BOOKS[book].steps()
  // once gone through, they begin again
  if (!(step >= 0 && step < all.length)) step = 0
  prefs[COURSE_PREF[book]] = step
  prefs[isGoBook(book) ? 'goBook' : 'lessonBook'] = book
  savePrefs()
  openPanel(false)
  if (!isGoBook(book)) return begin({ elo: prefs.elo, playerElo: prefs.elo, player: 'w', time: null, start: BOOKS[book].steps()[step].fen, course: { step, book } })
  const from = go
  if (from) shelveGo(from, true)
  putAside(from)
  const { b, w, size = 9 } = GO_BOOKS[book].steps()[step]
  enterGo(new Go({ size, scoring: 'area', komi: 7, setup: { b, w }, first: 'b', problem: { id: `course-${book}-${step}`, course: { step, book } } }), !from)
}
/** Black's answer in a lesson, or taking back a move that was not asked for. */
async function courseTurn() {
  const c = course()
  if (!c || c.go || thinking || c.now === 'yours') return
  if (c.now === 'done') return courseDone()
  const mine = game
  const control = (thinking = new AbortController())
  const last = game.history.at(-1)!
  const { steps, step } = lessonHere()
  // the board is seen as it stands before it changes, and longer when there is something to see
  await sleep(c.now === 'wrong' ? 900 : lessonShows().arrows ? 2200 : 700, control.signal)
  if (thinking === control) thinking = null
  if (control.signal.aborted || game !== mine) return
  if (c.now === 'reply') return perform(steps[step].turns[(game.ply - 1) / 2].reply!)
  courseHint = true
  game.settings.course!.missed = true
  game.rewind(game.ply - 1)
  announced = null
  present()
  table.arrange(game.chess, !game.ply, true, last.to)
  sync()
}
async function courseGoTurn(g: Go) {
  const now = course()?.now
  if (now === 'done') return courseDone()
  if ((now !== 'wrong' && now !== 'reply') || answering === g) return
  answering = g
  await new Promise((done) => setTimeout(done, now === 'wrong' ? 1100 : 800))
  if (answering === g) answering = null
  if (go !== g || !g.moves.length) return
  if (now === 'reply') {
    g.play(goLessonOf(g).told.then![(g.moves.length - 1) / 2].reply)
    return showGo(true)
  }
  courseHint = true
  markProblem(g, { missed: true })
  g.undo()
  goViewed = null
  showGo(true)
}
/** A step is done: the next time, the lessons go on after it. */
function courseDone() {
  const c = course()!
  courseHint = false
  if (go) taskDone(go)
  else chessTaskDone(!game.settings.course!.missed)
  if (courseWatched || (go && drillOf(go.settings.problem!.course!))) return showCourse()
  // the teacher has an order of its own, and leaves the place in the lessons alone
  if (!taskHere()) prefs[COURSE_PREF[c.book]] = c.step + 1
  const key = `${c.book}/${c.told.title}`
  if (!prefs.learnt.includes(key)) prefs.learnt = [...prefs.learnt, key]
  savePrefs()
  showCourse()
}
// the menu under a lesson's card takes the room that the card leaves it
new ResizeObserver(() => document.body.style.setProperty('--card', `${$('course').offsetHeight}px`)).observe($('course'))
/** The card over the board: what the lesson says, and the way on. */
function showCourse() {
  const c = course()
  const task = taskHere()
  const card = !!c || (!!task && task.kind !== 'game')
  document.body.classList.toggle('course', card)
  $('course').hidden = !card
  button('course-back').hidden = !!task
  if (!c) return card ? (go ? showProblemCard(go, task as Task) : showChessCard(task as ChessTask)) : undefined
  button('course-show').textContent = 'Show me'
  const { told, now, step, of } = c
  const last = step === of - 1
  $('course-count').textContent = `${c.book === 'gofirst' ? 'Go' : c.book === 'first' ? 'Chess' : bookOf(c.book).name}, lesson ${step + 1} of ${of}`
  $('course-title').textContent = told.title
  const follow = go && goFollow(goLessonOf(go).told, go.moves)
  $('course-text').textContent = now === 'done' ? `${told.done}${told.leads && !task ? ` ${told.leads}` : ''}${follow ? ` ${follow.say}` : ''}` : told.text
  if (task) $('course-count').textContent = taskCount(task)
  // a lesson of several moves can be watched first, then tried
  const made = go ? go.moves.length : game.ply
  const long = !!(go ? goLessonOf(go).told.then : lessonHere().steps[step].turns.length > 1)
  const over = courseWatched && now === 'done'
  button('course-watch').hidden = !long || (!courseWatched && made > 0) || task?.kind === 'drill'
  button('course-watch').disabled = courseWatched && !over
  button('course-watch').textContent = over ? 'Try it yourself' : courseWatched ? 'Watch…' : 'Watch it first'
  button('course-watch').classList.toggle('primary', over)
  const hint = now === 'done' ? '' : (courseRule ?? (courseHint ? told.hint : ''))
  const fresh = $('course-hint').textContent !== hint
  $('course-hint').textContent = hint
  // on a low screen the text is longer than the card: a hint is scrolled to, a new text begins at its top
  if (fresh || now === 'done') $('course').scrollTop = hint ? $('course').scrollHeight : 0
  $('course').classList.toggle('done', now === 'done')
  button('course-back').disabled = !step
  button('course-show').hidden = now === 'done'
  button('course-show').disabled = now !== 'yours' || courseWatched
  // the lessons lead on to one another, and the last ones to a game
  const on = AFTER_BOOK[c.book]
  button('course-next').textContent = last && now === 'done' ? (on ? bookOf(on).name : 'Play a game') : now === 'done' ? 'Next' : 'Skip'
  button('course-next').hidden = last && now !== 'done'
  if (task) {
    button('course-next').textContent = now === 'done' ? 'Go on' : 'Skip'
    button('course-next').hidden = false
  }
  button('course-next').classList.toggle('primary', now === 'done' && !over)
}
button('course-back').onclick = () => {
  const c = course()
  if (c) startCourse(c.book, c.step - 1)
}
const AFTER_BOOK: Partial<Record<AnyBook, AnyBook>> = { first: 'tactics', tactics: 'strategy', gofirst: 'gotactics', gotactics: 'gostrategy' }
const bookOf = (b: AnyBook): { name: string; about: string; steps: () => { title: string }[] } => (isGoBook(b) ? GO_BOOKS[b] : BOOKS[b])
button('course-next').onclick = () => {
  if (taskHere()) return nextHere()
  const c = course()
  if (!c) return
  if (c.step < c.of - 1) return startCourse(c.book, c.step + 1)
  const on = AFTER_BOOK[c.book]
  if (on) return startCourse(on)
  openNewGame()
}
/** Makes the move that is asked for. */
button('course-watch').onclick = async () => {
  const c = course()
  if (!c) return !go && taskHere() ? hint() : taught(go) ? button('go-problem-hint').click() : undefined
  if (courseWatched) return taught(go) ? startTask() : taskHere() ? startChessTask() : startCourse(c.book, c.step)
  if (go) markProblem(go, { missed: true })
  else game.settings.course!.missed = true
  courseWatched = true
  showCourse()
  const [g, chess] = [go, game]
  // for as long as this lesson is on the board, a move whenever one is asked for, and time to see it
  while (courseWatched && go === g && game === chess) {
    const now = course()?.now
    if (!now || now === 'done') return
    if (now === 'yours') courseMove()
    await new Promise((done) => setTimeout(done, c.go ? 650 : 900))
  }
}
button('course-show').onclick = () => {
  if (!course()) return !go && taskHere() ? showChessMove() : taught(go) ? button(goStanding(go!)?.stage === 'failed' ? 'go-problem-again' : 'go-problem-answer').click() : undefined
  if (go) markProblem(go, { missed: true })
  else game.settings.course!.missed = true
  courseMove()
}
function courseMove() {
  const c = course()
  if (c?.now !== 'yours') return
  if (go) {
    // of several that will do, some may have been played already
    const free = (goWanted(goLessonOf(go).told, go.moves.length) ?? ['E5']).map((p) => go!.parse(p)!).find((p) => go!.legal(p))
    if (free !== undefined) playStone(free)
    return
  }
  const { steps, step } = lessonHere()
  const turn = steps[step].turns[game.ply / 2]
  const m = game.chess.moves({ verbose: true }).find(turn.ok)
  if (!m || viewed !== null) return
  perform(m.lan)
  void reply()
}
for (const id of ['chess-lessons', 'go-lessons'])
  button(id).onclick = () => {
    dialog('new-game').close('lessons')
    startCourse(id === 'go-lessons' ? 'gofirst' : 'first')
  }

// ---- the teachers of chess and go ------------------------------------------------
/** The exercise that a step of the lessons is, when its book is none of the books but the teacher's. */
function drillOf(c: { step: number; book?: string }): GoStep | null {
  const [, kind, n] = /^drill\/(\w+)\/(\d+)$/.exec(c.book ?? '') ?? []
  return kind ? drillStep(kind as DrillKind, Number(n), c.step) : null
}
/** The place in the session, told over each task. */
function taskCount(t: Task | ChessTask) {
  const s = (go ? teaching() : chessTeaching())!.session!
  const id = t.from ?? s.topic
  return `${(go ? topicBy(id) : chessTopic(id))!.name}${t.from ? ', from before' : ''}: ${s.at + 1} of ${s.tasks.length}`
}
/** Begins the task under way, on the board. */
async function startTask() {
  const s = teaching()?.session
  if (!s || over(s)) return openTeacher('go')
  const t = s.tasks[s.at]
  const mark = markOf(s)
  const from = go
  let next: Go
  const problem = (b: string[], w: string[], problem: GoProblemSettings, size: GoSize = 19, more: Partial<GoSettings> = {}) => new Go({ size, scoring: 'territory', komi: 0, setup: { b, w }, first: 'b', problem, taught: mark, ...more })
  if (t.kind === 'lesson' || t.kind === 'drill') {
    const course = t.kind === 'drill' ? { step: t.way, book: `drill/${t.of}/${t.n}` } : { step: GO_BOOKS[t.book].steps().findIndex((x) => x.title === t.title), book: t.book }
    const { b, w, size = 9 } = drillOf(course) ?? GO_BOOKS[course.book as GoBookName].steps()[course.step]
    next = problem(b, w, { id: `course-${course.book}-${course.step}`, course }, size, { scoring: 'area', komi: 7 })
  } else if (t.kind === 'problem') {
    let all: Map<string, GoProblem>
    try {
      all = await loadGoProblems()
    } catch {
      openTeacher('go')
      return void ($('teacher-note').textContent = 'The problems could not be fetched. Check the connection, then press Go on, or skip this one.')
    }
    // something else was chosen meanwhile
    if (go !== from || markOf(teaching()?.session ?? s) !== mark) return
    const p = all.get(t.id)!
    next = problem(p.b, p.w, { id: p.id })
  } else if (t.kind === 'corner') {
    const p = cornerProblem(t.id, t.side, t.way)!
    next = problem(p.b, p.w, { id: t.id, corner: { side: t.side, way: t.way } })
  } else if (t.kind === 'endgame') {
    const e = goEndgameBy(t.id)!
    next = problem(e.b, e.w, { id: e.id, endgame: true }, 9, { scoring: 'area', komi: endgameKomi(e) })
  } else next = gameOf(t.play, teaching()!.rank, mark, computerName, CROSSCUT)
  if (dialog('teacher').open) dialog('teacher').close()
  courseHint = courseWatched = false
  courseRule = null
  if (from) shelveGo(from, true)
  putAside(from)
  openPanel(false)
  enterGo(next, !from)
  if (t.kind === 'game' && table) rule(`${'capture' in t.play ? `Now capture go: ${captureRule(t.play.capture)}` : `Now a game on ${t.play.size}×${t.play.size}. You are Black.`} ${topicBy(s.topic)!.keep}`)
}
/** A task on the board has come to its end; how it went is judged once. */
function taskDone(g: Go) {
  const t = teaching()
  if (!t || !taught(g)) return
  keepTeaching({ ...t, session: noted(t.session!, g.settings.problem?.missed ? 'helped' : 'clean') })
}
function nextTask() {
  const t = teaching()
  if (!t?.session) return openTeacher('go')
  keepTeaching(settled({ ...t, session: onwardIn(t.session) }, Date.now()))
  if (over(teaching()!.session!)) openTeacher('go')
  else void startTask()
}
/** The game the player leaves for a session waits, as at go. */
function putChessAside() {
  const s = game.settings
  if (!started || s.taught || s.puzzle || s.course || s.training || s.endgame) return
  const waits = !s.online && !!game.ply && !game.result
  if (waits && !s.entry) game.settings = { ...s, entry: newEntryId() }
  write('staunton.chessAside', waits ? game.save() : null)
}
/** what is said as the game of a session begins, and again once the computer has moved, where it begins */
let greeting: { game: Game; said: string } | null = null
/** Begins the task of the chess teacher's session that is under way. */
function startChessTask() {
  const t = chessTeaching()
  const s = t?.session
  if (!s || over(s)) return openTeacher('chess')
  const task = s.tasks[s.at]
  if (dialog('teacher').open) dialog('teacher').close()
  courseHint = courseWatched = false
  courseRule = null
  putChessAside()
  openPanel(false)
  const base = { elo: prefs.elo, playerElo: Math.min(prefs.elo, MAX_HUMAN_ELO), player: 'w' as Color, time: null, taught: markOf(s) }
  if (task.kind === 'lesson') {
    const step = BOOKS[task.book].steps().findIndex((x) => x.title === task.title)
    return begin({ ...base, start: BOOKS[task.book].steps()[step].fen, course: { step, book: task.book } })
  }
  if (task.kind === 'puzzle') {
    const d = drillBy(task.id)!
    return begin({ ...base, player: other(new Chess(d.fen).turn()), start: d.fen, puzzle: { id: d.id, rating: 0, line: d.line, mate: 0 } })
  }
  if (task.kind === 'endgame') {
    const e = endgameBy(task.id)
    return begin({ ...base, elo: ENGINE_LEVEL, player: sideOf(e), start: e.fen, endgame: { id: e.id, settled: 0, missed: [] } })
  }
  void maia.load().catch(() => undefined)
  if (task.kind === 'opening') return begin({ ...base, player: openingBy(task.id).side, training: { id: task.id, settled: 0, missed: [] } })
  const { settings, said } = chessGame(task.play, t, markOf(s))
  begin(settings)
  // what a topic teaches of the pieces is of no use where there are only pawns
  greeting = { game, said: task.play === 'game' ? `${said} ${chessTopic(s.topic)!.keep}` : said }
  if (table) rule(greeting.said)
}
/** A task at chess has come to its end; how it went is judged once. */
function chessTaskDone(clean: boolean) {
  const t = chessTeaching()
  if (t && taughtChess(game)) keepChessTeaching({ ...t, session: noted(t.session!, clean ? 'clean' : 'helped') })
}
function nextChessTask() {
  const t = chessTeaching()
  if (!t?.session) return openTeacher('chess')
  keepChessTeaching(chessSettled({ ...t, session: onwardIn(t.session) }, Date.now()))
  if (over(chessTeaching()!.session!)) openTeacher('chess')
  else startChessTask()
}
const nextHere = () => (go ? nextTask() : nextChessTask())
/** Once the game of a session is over the session is too, and the teacher says how it went. */
function tendTaughtChess() {
  const s = chessTeaching()?.session
  const mine = started && !!s && !!game.settings.taught?.startsWith(`${s.id}/`) && !game.settings.puzzle && !game.settings.course && !drillStage()
  button('teacher-on').hidden = !mine
  button('teacher-on').textContent = game.result ? 'Go on with the teacher' : 'To the teacher'
  if (!game.result || taughtChess(game)?.kind !== 'game') return
  const t = chessTeaching()!
  const { winner } = game.result
  const step = game.settings.pawns ? t.step : stepAfter(t.step, winner === null ? 0.5 : winner === game.settings.player ? 1 : 0)
  keepChessTeaching(chessSettled({ ...t, step, session: onwardIn(noted(s!, 'clean')) }, Date.now()))
  const mineNow = game
  setTimeout(() => !go && game === mineNow && game.result && !document.querySelector('dialog[open]') && openTeacher('chess'), 2200)
}
/** The card over an exercise, an endgame or an opening of a chess session. */
function showChessCard(t: ChessTask) {
  const said = $('advice').textContent ?? ''
  const p = game.settings.puzzle
  const now = p ? stage() : drillStage()
  const lost = !!game.settings.endgame && now === 'over' && !reached(endgameBy(game.settings.endgame.id), game.result ? game.result.winner : undefined)
  const done = p ? now === 'solved' : now === 'over' && !lost
  const yours = now === 'yours' && viewed === null
  $('course-count').textContent = taskCount(t)
  if (t.kind === 'puzzle') {
    const d = drillBy(t.id)!
    const { title, ask } = DRILL_SAID[d.kind]
    $('course-title').textContent = title
    $('course-text').textContent = done ? drillWhy(d, game.history[1]) : `You have ${game.settings.player === 'w' ? 'White' : 'Black'}. ${ask}`
  } else if (t.kind === 'endgame') {
    const e = endgameBy(t.id)
    $('course-title').textContent = e.name
    $('course-text').textContent = done || lost ? said : `${goalOf(e)}. ${e.idea}`
  } else if (t.kind === 'opening') {
    const o = openingBy(t.id)
    $('course-title').textContent = o.name
    $('course-text').textContent = done ? said : `You have ${o.side === 'w' ? 'White' : 'Black'}. ${o.idea}${yours ? ` ${trainingAsk()}.` : ''}`
  }
  $('course-hint').textContent = (done || lost) ? '' : said
  $('course').classList.toggle('done', done)
  const [watch, show, next] = [button('course-watch'), button('course-show'), button('course-next')]
  watch.hidden = done || lost
  watch.disabled = !yours
  watch.textContent = 'Give me a hint'
  watch.classList.remove('primary')
  // in an endgame the hint is the move itself
  show.hidden = done || (t.kind === 'endgame' && !lost)
  show.disabled = !lost && !yours
  show.textContent = lost ? 'Try again' : 'Show me'
  next.hidden = false
  next.textContent = done ? 'Go on' : 'Skip'
  next.classList.toggle('primary', done)
}
function showChessMove() {
  if (game.settings.endgame) return startChessTask()
  if (game.settings.training) return void trainingHelp(true)
  puzzleSolution()
}
/** Of an idea the coach saw: how often it was found, if only with a hint, shown or missed. */
const counted = ({ found, helped, shown = [], missed }: Told<string>) => ({ found: found + helped - shown.length, shown: shown.length, missed: missed.length })
/** What the chess coach saw in the game just played, for the session's idea and beside it. */
function chessChances(topic: ChessTopic) {
  const all = game.learnt ? chessTold(game.learnt, game.history.map((m) => m.lan)) : []
  const mine = all.filter((x) => topic.ideas?.includes(x.idea))
  const first = game.first === 'b' ? 1 : 0
  const at = (n: number) => `Move ${game.opening().moveNumber() + Math.floor((n + first) / 2)}`
  return {
    game: topic.ideas ? mine.flatMap((x) => [
          ...Array.from({ length: x.found + x.helped - (x.shown?.length ?? 0) }, () => ({ at: '', ply: 0, found: true })),
          ...[...x.missed.map((n) => [n, false] as const), ...(x.shown ?? []).map((n) => [n, true] as const)].map(([n, shown]) => ({ at: `${at(n)}: ${CHESS_IDEAS[x.idea].name.toLowerCase()}`, ply: n, found: false, shown })),
        ])
      : null,
    seen: all.filter((x) => !mine.includes(x)).map((x) => ({ name: CHESS_IDEAS[x.idea].name, ...counted(x) })),
  }
}
/** what the last game of a session held for its idea, once it has been gone through */
let taughtChances: { g: Go; all: Chance[] | null } | null = null
/** The game of a session: once it is over the session is too, and the teacher says how it went. */
function tendTaught(g: Go) {
  const s = teaching()?.session
  const mine = !!s && !!g.settings.taught?.startsWith(`${s.id}/`) && !g.settings.problem
  button('teacher-on').hidden = !mine
  button('teacher-on').textContent = g.result ? 'Go on with the teacher' : 'To the teacher'
  if (!g.result || taught(g)?.kind !== 'game') return
  const t = teaching()!
  const played = g.settings.capture ? t.rank : rankAfter(t.rank, g.result.winner === 'b')
  keepTeaching(settled({ ...t, rank: played, session: onwardIn(noted(s!, 'clean')) }, Date.now()))
  void lookForChances(g)
  setTimeout(() => go === g && g.result && !document.querySelector('dialog[open]') && openTeacher('go'), 2200)
}
/** Whether a chance was used only after the move had been shown. */
function wasShown(g: Go, c: Chance): boolean {
  const used = g.moves.findIndex((m, i) => i >= c.ply && (i - c.ply) % 2 === 0 && c.ok.includes(m))
  const before = g.moves.slice(0, used).join(' ')
  // the notes are kept with the game, the help only as long as the page
  return used >= 0 && (helped.get(g)?.get(before) === 'shown' || !!g.learnt?.seen.some((s) => s.before === before && s.how === 'shown'))
}
/** Goes through the game for the session's idea; the network has a look at what it finds. */
async function lookForChances(g: Go) {
  const topic = topicBy(teaching()!.session!.topic)!
  const kinds = watchedFor(topic)
  if (g.settings.capture || g.size !== 9 || !kinds.length) return
  const mine = (taughtChances = { g, all: null as Chance[] | null })
  const worker = new Worker(new URL('./teacher.worker.ts', import.meta.url), { type: 'module' })
  const all = await new Promise<Chance[] | null>((done) => {
    worker.onmessage = (e: MessageEvent<Chance[]>) => done(e.data)
    // a page that cannot start it does without
    worker.onerror = () => done(null)
    worker.postMessage({ game: copyGame(g).save(), me: 'b', kinds } satisfies Going)
  })
  worker.terminate()
  if (go !== g || !all) return
  const sure: Chance[] = []
  try {
    for (const c of all.slice(0, 6)) {
      const position = Go.restore({ settings: g.settings, moves: g.moves.slice(0, c.ply), dead: [], counting: false, result: null })
      if (!position.play(c.ok[0])) continue
      const r = await thinkAs(position, REVIEW_RANK)
      if (go !== g) return
      // White is to move there: what is White's counts up
      const whose = c.target.reduce((n, p) => n - r.ownership[position.parse(p)!], 0) / c.target.length
      if (whose > 0.5) sure.push(c)
    }
  } catch {
    // without the network nothing is claimed
    return
  }
  mine.all = sure
  if (dialog('teacher').open) showTeacher()
}
/** The card over a problem, a corner sequence or an endgame of a session. */
function showProblemCard(g: Go, t: Task) {
  const s = goStanding(g)
  const stage = s?.stage
  $('course-count').textContent = taskCount(t)
  $('course-title').textContent = t.kind === 'problem' ? LIFE_TITLES[lifeOf(t.id)!] : t.kind === 'corner' ? CORNERS.find((c) => c.id === t.id)!.name : 'The last points'
  const note = $('go-problem-note')
  const asked = t.kind === 'problem' ? `Black to play. ${problemOf(g)?.ask ?? LIFE_ASKS[lifeOf(t.id)!]}` : goProblemTitle(g)
  $('course-text').textContent = note.hidden || !note.textContent ? asked : note.textContent
  $('course-hint').textContent = $('advice').textContent
  $('course').classList.toggle('done', stage === 'solved')
  button('course-watch').hidden = stage !== 'yours'
  button('course-watch').disabled = answering === g
  button('course-watch').textContent = 'Give me a hint'
  button('course-watch').classList.remove('primary')
  button('course-show').hidden = stage === 'solved'
  button('course-show').disabled = !s || answering === g
  button('course-show').textContent = stage === 'failed' ? 'Try again' : 'Show me'
  button('course-next').hidden = false
  button('course-next').textContent = stage === 'solved' ? 'Go on' : 'Skip'
  button('course-next').classList.toggle('primary', stage === 'solved')
}
/** the game the teacher's dialog is about: the one last chosen there, or else the one played last */
const subject = (): TeacherOf => (prefs.teacher === 'go' || prefs.teacher === 'chess' ? prefs.teacher : teaching() || prefs.game === 'go' ? 'go' : 'chess')
/** the topic chosen in the teacher's dialog in place of the one that comes next */
let topicChosen = ''
function openTeacher(of: TeacherOf = subject()) {
  prefs.teacher = of
  savePrefs()
  topicChosen = ''
  $<HTMLDetailsElement>('teacher-choose').open = false
  $('teacher-note').textContent = ''
  showTeacher()
  if (!dialog('teacher').open) dialog('teacher').showModal()
  button('teacher-start').focus()
  dialog('teacher').scrollTop = 0
}
/** where someone who has not said so probably stands: the first lessons done, or not */
const guessStage = (book: 'first' | 'gofirst'): 'first' | 'rules' => (prefs.learnt.filter((l) => l.startsWith(`${book}/`)).length >= 8 ? 'rules' : 'first')
/** What Begin would begin: a session under way goes on, unless another topic was chosen. */
function teacherPlan() {
  const t = teaching() ?? beginner(guessStage('gofirst'))
  const other = topicBy(topicChosen)
  const under = t.session && !over(t.session) && !other ? t.session : null
  return { t, under, ...(other ? { topic: other, again: !!t.known[other.id] } : nextTopic(t, Date.now())) }
}
function chessPlan() {
  const t = chessTeaching() ?? newcomer(guessStage('first'))
  const other = chessTopic(topicChosen)
  const under = t.session && !over(t.session) && !other ? t.session : null
  return { t, under, ...(other ? { topic: other, again: !!t.known[other.id] } : nextChess(t, Date.now())) }
}
function showTeacher() {
  const of = subject()
  mark('teacher-game', of)
  const chess = of === 'chess'
  const { t, under, topic, again } = chess ? chessPlan() : teacherPlan()
  mark('teacher-stage', t.stage)
  const last = t.session && over(t.session) && !topicChosen ? t.session : null
  const settings = chess ? (started && !go ? game.settings : null) : go?.settings
  /** the game of the session just over is still on the table */
  const played = !!last && !!settings?.taught?.startsWith(`${last.id}/`)
  const inGame = chess
    ? played && game.result && !game.settings.pawns
      ? chessChances(chessTopic(last.topic)!)
      : { game: null, seen: [] }
    : {
        game: last && taughtChances?.all && go === taughtChances.g ? taughtChances.all.map((c) => ((shown) => ({ at: `Move ${c.ply + 1}: ${KIND_NAMES[c.kind]}`, ply: c.ply, found: c.found && !shown, shown }))(c.found && wasShown(go!, c))) : null,
        seen: played && go?.result && go.learnt ? told(go.learnt, go.moves).map((x) => ({ name: IDEAS[x.idea].name, ...counted(x) })) : [],
      }
  drawTeacher({
    of,
    kept: t,
    under,
    last,
    next: { topic, again },
    chosen: topicChosen,
    ...inGame,
    learnt: prefs.learnt,
    show: (ply) => {
      dialog('teacher').close()
      closeMenu()
      if (chess) look(ply)
      else goLook(ply)
      openPanel(true)
    },
  })
  button('teacher-skip').hidden = !under
  // the session keeps its place, so that a game which waits can be gone back to at any time
  button('teacher-game').hidden = !settings?.taught || !read(chess ? 'staunton.chessAside' : 'staunton.goAside')
}
button('menu-teacher').onclick = () => openTeacher()
button('teacher-on').onclick = () => openTeacher(go ? 'go' : 'chess')
button('teacher-close').onclick = () => dialog('teacher').close()
button('teacher-start').onclick = () => {
  wakeSound()
  if (subject() === 'chess') {
    const { t, under, topic, again } = chessPlan()
    if (!under) keepChessTeaching({ ...t, session: chessSession(t, topic, again, prefs.learnt) })
    else {
      const at = under.tasks[under.at]
      if (at.how && at.how !== 'skipped') return nextChessTask()
      // it lies on the board already
      if (!go && started && taughtChess(game)) {
        dialog('teacher').close()
        return resume()
      }
    }
    return startChessTask()
  }
  const { t, under, topic, again } = teacherPlan()
  if (under) {
    const at = under.tasks[under.at]
    if (at.how && at.how !== 'skipped') return nextTask()
    // it lies on the board already
    if (go && taught(go)) {
      dialog('teacher').close()
      return resume()
    }
  } else keepTeaching({ ...t, session: makeSession(t, topic, again, prefs.learnt) })
  void startTask()
}
button('teacher-skip').onclick = () => (subject() === 'chess' ? nextChessTask() : nextTask())
button('teacher-game').onclick = () => {
  dialog('teacher').close()
  if (subject() === 'go') return button('go-problem-leave').click()
  const aside = read<SavedGame>('staunton.chessAside')
  write('staunton.chessAside', null)
  if (!aside) return
  try {
    openEntry(chessEntry(Game.restore(aside), null, null))
  } catch {
    openNewGame()
  }
}
$<HTMLSelectElement>('teacher-topic').onchange = (e) => {
  topicChosen = (e.target as HTMLSelectElement).value
  showTeacher()
}
for (const r of document.querySelectorAll<HTMLInputElement>('input[name=teacher-game]'))
  r.onchange = () => {
    const wasOpen = $<HTMLDetailsElement>('teacher-choose').open
    openTeacher(r.value as TeacherOf)
    $<HTMLDetailsElement>('teacher-choose').open ||= wasOpen
    r.focus()
  }
for (const r of document.querySelectorAll<HTMLInputElement>('input[name=teacher-stage]'))
  r.onchange = () => {
    // the topics of the new stage come next, and its games begin at its own strength
    const begun = (t: { known: object; session: { at: number } | null }) => !!t.session && Object.keys(t.known).length + t.session.at > 0
    if (subject() === 'chess') {
      const stage = r.value as ChessTeacherStage
      const t = chessTeaching() ?? newcomer(stage)
      keepChessTeaching({ ...t, stage, step: stage === t.stage ? t.step : FIRST_STEP[stage], session: begun(t) ? t.session : null })
    } else {
      const stage = r.value as TeacherStage
      const t = teaching() ?? beginner(stage)
      keepTeaching({ ...t, stage, rank: stage === t.stage ? t.rank : FIRST_RANK[stage], session: begun(t) ? t.session : null })
    }
    topicChosen = ''
    showTeacher()
  }

// ---- review ---------------------------------------------------------------------
// a review kept before every move was named is done again
let review: Review | null = (resumed?.result && kept?.review?.labels && kept.review) || null
let reviewing: AbortController | null = null
const faultAt = (ply: number): Fault | undefined => review?.faults.find((f) => f.ply === ply)
/** the player's own mistakes, or everybody's when nobody here is "you" */
const lessons = () => (review?.faults ?? []).filter((f) => !game.personal || f.by === game.settings.player)
function forgetReview() {
  reviewing?.abort()
  reviewing = review = null
}
async function startReview() {
  if (!game.result || reviewing || review) return
  const mine = game
  // a loaded game names its players' ratings, so Maia can say who else plays the mistakes
  if (game.settings.local && (game.ratingOf('w') || game.ratingOf('b'))) void maia.load().catch(() => undefined)
  const control = (reviewing = new AbortController())
  const reviewers = new Reviewers((fen, o) => adviser.search(fen, o), prefs.effort ? undefined : 1)
  showReview()
  try {
    const done = await reviewGame(
      mine.history,
      mine.result,
      reviewers.search,
      (share) => !control.signal.aborted && (button('review').textContent = `Reviewing… ${Math.round(share * 100)}%`),
      control.signal,
      book ? (fen) => book!.has(positionKey(fen)) : undefined,
      reviewers.size,
    )
    if (control.signal.aborted || !done) return
    review = done
  } catch (e) {
    if (control.signal.aborted) return
    console.error(e)
    say('The game could not be reviewed. Check the connection, then try again.')
    return
  } finally {
    reviewers.close()
    if (reviewing === control) reviewing = null
    showReview()
  }
  const acc = accuracy(review!.scores, game.first)
  const [w, b] = (['w', 'b'] as const).map((c) => `${tally(review!.faults, c)}${acc[c] === null ? '' : `, accuracy ${Math.round(acc[c]!)}%`}`)
  const { player } = game.settings
  say(!game.personal ? `White: ${w}. Black: ${b}.` : `You: ${player === 'w' ? w : b}. Opponent: ${player === 'w' ? b : w}.`)
  evaluated.ply = -1
  sync()
}
function showReview() {
  const fault = faultAt(shown())
  // with a review there is always its report to open, even when nobody made a mistake
  $('reviewing').hidden = !game.result || game.ply < 2 || !!game.settings.puzzle || !!drillStage()
  // the engine judges chess, not a race of pawns
  button('review').hidden = !!review || !!game.settings.pawns
  button('review').disabled = !!reviewing
  if (!reviewing) button('review').textContent = 'Review game'
  button('better').hidden = !fault
  button('better').textContent = improving ? 'Show played' : 'Show better'
  button('better').setAttribute('aria-pressed', String(improving))
  button('next-fault').hidden = !lessons().length
  button('analysis-open').hidden = !review
}
const LOSS = { inaccuracy: 'gives a little away', mistake: 'is a mistake', blunder: 'is a blunder', miss: 'misses the win the opponent offered' }
const PRAISE: Record<Exclude<Label, keyof typeof LOSS>, string> = {
  book: 'is a book move, known from the openings',
  brilliant: 'is brilliant: a sacrifice that works',
  great: 'is great: the only move that keeps the position',
  best: 'is the best move',
  excellent: 'is excellent: hardly worse than the best',
  good: 'is good: it gives away very little',
}
const labelAt = (ply: number): Label | undefined => (ply > 0 ? review?.labels[ply - 1] : undefined)
/** A fault in words: what it was, what was wrong with it, and what the better move does. */
const faultSaid = (f: Fault) => [`${f.san} ${LOSS[f.verdict]}.`, f.why?.told, `Better is ${f.better.san}.`, f.why?.better].filter(Boolean).join(' ')
/** What a sound move is good for, with a space before it; nothing when there is nothing plain to say. */
const goodSaid = (ply: number) => {
  const said = goodOf(game.history[ply - 1], [], null, game.history[ply - 2])
  return said ? ` ${said}` : ''
}
/** Says what was wrong with the move on show, and how many people would have played it too. */
function explain() {
  const ply = shown()
  const fault = faultAt(ply)
  const label = labelAt(ply)
  if (!fault) return say(label && !isFault(label) ? `${game.history[ply - 1].san} ${PRAISE[label]}.${goodSaid(ply)}` : null)
  const text = faultSaid(fault)
  say(text)
  const asked = review
  void othersPlay(fault).then((others) => others && review === asked && shown() === ply && say(`${text} ${others}`))
}
/** How many players of the mover's rating would play a mistake too, as Maia knows them; null when it cannot say. */
async function othersPlay(fault: Fault): Promise<string | null> {
  const elo = game.ratingOf(fault.by)
  if (!elo || elo < MIN_ELO || elo > MAX_HUMAN_ELO || maia.state !== 'ready') return null
  try {
    const { policy } = await maia.predict(fault.fen, elo, Math.max(MIN_ELO, Math.min(game.ratingOf(other(fault.by)) ?? elo, MAX_HUMAN_ELO)))
    const share = policy.find((c) => c.uci === fault.uci)?.p ?? 0
    return share < 0.01 ? `Hardly anyone rated ${elo} plays it.` : `About ${Math.round(share * 100)}% of players rated ${elo} play it too.`
  } catch {
    return null // the sentence is whole without it
  }
}

// ---- explaining a move during play ---------------------------------------------------
/** the moves of the game up to `ply`: what an explanation is about, so that a move taken back and played otherwise is asked afresh */
const playedKey = (ply: number) =>
  game.history
    .slice(0, ply)
    .map((m) => m.lan)
    .join(' ')
/** the moves asked about in this game, the last or any earlier, each named as the review would name it */
let explained: { game: Game; byMoves: Map<string, { named: Named; others?: string }> } | null = null
let explaining: { game: Game; key: string; control: AbortController } | null = null
/**
 * Names the move on show, the last one or one looked back at, as the review would: the engine searches the
 * positions around it at the review's depth, a few seconds, and the move is called best, a mistake and so on, with
 * the better move and how the mover's chances changed.
 */
async function explainMove() {
  const ply = shown()
  if (!ply || explaining || improving) return
  const mine = game
  const key = playedKey(ply)
  const mark = (explaining = { game: mine, key, control: new AbortController() })
  showExplained()
  try {
    const named = await nameMove(
      mine.history.slice(),
      ply,
      mine.result,
      (fen, o) => adviser.search(fen, o),
      mark.control.signal,
      book ? (fen) => book!.has(positionKey(fen)) : undefined,
    )
    if (!named || game !== mine) return
    if (explained?.game !== mine) explained = { game: mine, byMoves: new Map() }
    const entry: { named: Named; others?: string } = { named }
    explained.byMoves.set(key, entry)
    if (named.fault)
      void othersPlay(named.fault).then((others) => {
        if (!others) return
        entry.others = others
        showExplained()
      })
  } catch (e) {
    if (game === mine && !mark.control.signal.aborted) say(`The move could not be explained (${e instanceof Error ? e.message : e}). Try again.`)
  } finally {
    if (explaining === mark) explaining = null
    showExplained()
    // a better move it found is pointed out on the board
    if (game === mine && !go) refreshMarks()
  }
}
const CHANCES: Record<Color, string> = { w: 'White’s', b: 'Black’s' }
function showExplained() {
  const ply = shown()
  const key = playedKey(ply)
  const busy = explaining?.game === game && explaining.key === key
  const entry = explained?.game === game ? explained.byMoves.get(key) : undefined
  // a review names every move already, a puzzle would be given away, and against a friend it would be help
  $('explaining').hidden = !started || !!review || !!game.settings.pawns || !!game.settings.puzzle || (drillStage() ?? 'over') !== 'over' || !!game.settings.online || improving
  button('explain').hidden = !ply
  button('explain').disabled = busy || !!entry || !!explaining
  button('explain').textContent = busy ? 'Thinking…' : viewed !== null && viewed < game.ply ? 'Explain this move' : 'Explain last move'
  $('explained').hidden = !entry
  if (!entry) return
  const { label, fault, before, after } = entry.named
  const m = game.history[ply - 1]
  const sign = m.color === 'w' ? 1 : -1
  const said = fault
    ? faultSaid(fault)
    : isFault(label)
      ? `${m.san} ${LOSS[label]}.`
      : `${m.san} ${PRAISE[label]}.${goodSaid(ply)}`
  const odds = `${CHANCES[m.color]} chances ${Math.round(chance(before * sign) * 100)}% → ${Math.round(chance(after * sign) * 100)}%.`
  $('explained').replaceChildren(
    Object.assign(document.createElement('strong'), { textContent: moveName(ply) }),
    ' ',
    icon(label),
    ` ${NAME[label]}. ${said} ${odds}${entry.others ? ` ${entry.others}` : ''}`,
  )
}
/** A half-move as the list numbers it: "12. Nf3", "12… Nf6". */
function moveName(ply: number) {
  const m = game.history[ply - 1]
  const skipped = game.first === 'b' ? 1 : 0
  const n = Math.floor((ply - 1 + skipped) / 2) + game.opening().moveNumber()
  return `${n}${m.color === 'w' ? '.' : '…'} ${m.san}`
}

// ---- the game -------------------------------------------------------------------
function begin(settings: Settings, setup?: Setup) {
  if (!table) return void open(null, () => begin(settings, setup))
  closeMenu()
  if (started) shelveChess(true)
  if (peerFor && settings.online?.id !== peerFor) hangUp()
  explaining?.control.abort()
  leaveGo()
  thinking?.abort()
  thinking = null // or the new game would wait for the old one's answer
  game = setup ? Game.load(settings, setup) : new Game(settings)
  started = true
  if (goOnly) {
    // chess needs the scene, which this page never made
    review = null
    begun = true
    keep()
    return reloadFor('chess needs the 3D board')
  }
  present()
  forgetReview()
  despair = { w: 0, b: 0 }
  forgetDraws()
  paused = stuck = false
  side = seat()
  say(null)
  if (setup && game.ply) setOut()
  else table.arrange(game.chess, !game.ply)
  table.mark({})
  lookFrom(false)
  sync()
  if (game.result) return finish()
  void reply()
}

/**
 * Sets the game out at once.  A table that has just been laid holds only the men on the board,
 * so the moves are made again out of sight, and the men taken in them stand beside the board.
 */
function setOut() {
  // the box holds a whole set: a position's missing men stand beside the board, as when it is set up during a visit
  if (game.settings.start) table.arrange(new Chess(), true, false)
  table.arrange(game.opening(), true, false)
  for (const m of game.history) table.arrange(new Chess(m.after), false, false, m.from)
}

/** The side of the board to sit at. */
const seat = (): Color => (game.settings.local && prefs.turning && !game.result ? game.turn : game.settings.player)
let turner = 0
/** Two people share the screen: the board turns to the one who is to move, once the last move has been seen. */
function turnBoard() {
  clearTimeout(turner)
  // the chess game may wait under a game of go
  if (go || !game.settings.local || !prefs.turning) return
  const mine = game
  turner = window.setTimeout(() => {
    if (game !== mine || game.result || viewed !== null || posing || side === game.turn) return
    side = game.turn
    showRival()
    lookFrom(above)
  }, 650)
}

function perform(uci: string, animate = true) {
  courseRule = null
  if (game.tick()) {
    // the flag fell just before the move
    table.arrange(game.chess, !game.ply)
    sync()
    return finish()
  }
  const mover = game.turn
  const move = game.play(uci)
  if (mover === game.settings.player) chessCoach.mated(game)
  // a draw offered stands until the side it was offered to plays on
  if ((mover === game.settings.player) === (drawOffered === 'theirs')) drawOffered = null
  if (game.settings.online) {
    if (mover === game.settings.player) sendOnline({ t: 'move', ply: game.ply - 1, move: move.lan, clock: game.clock ?? undefined })
  }
  present()
  table.arrange(game.chess, !game.ply, animate, move.from)
  say(null)
  if (greeting?.game === game && game.ply === 1 && mover !== game.settings.player) rule(greeting.said)
  sync()
  if (game.result) finish()
  else turnBoard()
}

async function askPromotion(): Promise<string | null> {
  const d = dialog('promotion')
  d.returnValue = ''
  d.showModal()
  await new Promise((r) => d.addEventListener('close', r, { once: true }))
  return d.returnValue || null
}

/** A man that was moved by hand, but not played, goes back to its square. */
function putBack(from: string, dragged: boolean) {
  table.arrange(game.chess, !game.ply)
  const piece = table.pieces.at(from)
  if (piece && dragged) table.pieces.release(piece, performance.now())
  refreshMarks()
}
async function playerMoves({ from, to }: { from: string; to: string }, dragged: boolean) {
  const options = game.movesFrom(from).filter((m) => m.to === to)
  if (!options.length || !game.playersTurn) return
  let promotion = options[0].promotion as string | undefined
  // in the game of pawns it is over then, whatever the pawn becomes
  if (promotion && game.settings.pawns) promotion = 'q'
  else if (promotion) {
    const current = game
    promotion = (await askPromotion()) ?? undefined
    if (!promotion || game !== current || !game.playersTurn) return putBack(from, dragged)
  }
  // only thought of: the man goes back
  if (tryingMove()) {
    putBack(from, dragged)
    return void tryMove(from + to + (promotion ?? ''))
  }
  perform(from + to + (promotion ?? ''))
  void reply()
}

// ---- draws agreed with the computer -----------------------------------------------
/** the computer's moves in a row that left the game even */
let calm = 0
/** the half-move at which each side last offered a draw */
let drawTimes = { mine: -Infinity, theirs: -Infinity }
let weighing: AbortController | null = null
function forgetDraws() {
  weighing?.abort()
  weighing = drawOffered = null
  calm = 0
  drawTimes = { mine: -Infinity, theirs: -Infinity }
}
const againstComputer = ({ settings: s }: Game) => !s.local && !s.online && !s.watch && !s.puzzle && !s.training && !s.endgame && !s.course && !s.pawns
/** half-moves since the game's first, also where it was set up from a later position */
const gamePly = (g: Game) => 2 * (g.chess.moveNumber() - 1) + (g.turn === 'b' ? 1 : 0)
async function drawHope(g: Game, side: Color, signal: AbortSignal) {
  const hope = await expectation(minds, g.chess.fen(), side, g.eloOf(side), Math.min(g.eloOf(other(side)), MAX_HUMAN_ELO), signal, pastOf(g.history))
  return withClocks(hope, g.clock && { mine: g.clock[side] / 1000, theirs: g.clock[other(side)] / 1000 })
}
function agreeDraw() {
  drawOffered = null
  game.finish({ winner: null, reason: 'agreement' })
  sync()
  finish()
}
/** The player offers the computer a draw. While it thinks over a move, `reply` answers, with the move or by accepting. */
async function offerDraw() {
  const mine = game
  const { ply } = mine
  drawOffered = 'mine'
  drawTimes.mine = ply
  say('You offered a draw.')
  sync()
  if (!mine.playersTurn) return
  const control = (weighing = new AbortController())
  // once the player has moved, the offer is for `reply` to answer
  const over = () => {
    const gone = control.signal.aborted || go || game !== mine || mine.result || mine.ply !== ply
    if (gone && game === mine && mine.ply === ply) drawOffered = null
    return !!gone
  }
  try {
    const [hope] = await Promise.all([drawHope(mine, other(mine.settings.player), control.signal), sleep(900, control.signal)])
    if (over()) return
    if (accepts(hope, gamePly(mine))) return agreeDraw()
    say('Your opponent declines the draw. It is still your move.')
  } catch (e) {
    if (over()) return
    console.error(e)
    drawTimes.mine = -Infinity
    say('No engine could be loaded, so nobody can answer your offer. Check the connection, then try again.')
  } finally {
    if (weighing === control) weighing = null
  }
  drawOffered = null
  sync()
}

// ---- the coach at chess --------------------------------------------------------------
/** The coach's last looks, so that the position before a move has been seen when the move is made. */
const chessLooks = new Map<string, Promise<Line[]>>()
const chessLook = (fen: string, { past }: Pick<SearchOptions, 'past'>): Promise<Line[]> => {
  // a position that comes back is worth something else the second time
  const key = [fen, past?.from, ...(past?.moves ?? [])].join(' ')
  let l = chessLooks.get(key)
  if (!l) {
    chessLooks.set(key, (l = adviser.search(fen, { ...COACH_LOOK, past })))
    l.catch(() => chessLooks.delete(key))
    if (chessLooks.size > 6) chessLooks.delete(chessLooks.keys().next().value!)
  }
  return l
}
const chessMastery = () => read<ChessMastery>('staunton.chessIdeas') ?? {}
/** After a guided game of chess, as `showGoIdeas`. */
function showChessIdeas() {
  const g = game
  const l = g.result ? g.learnt : undefined
  const moves = g.history.map((m) => m.lan)
  if (l && !l.settled) {
    l.settled = true
    write('staunton.chessIdeas', chessSettle(chessMastery(), l, moves))
  }
  const first = g.opening()
  const named = (n: number) => {
    const half = 2 * (first.moveNumber() - 1) + (first.turn() === 'b' ? 1 : 0) + n
    return `${Math.floor(half / 2) + 1}${half % 2 ? '…' : ''}`
  }
  drawIdeas('chess-ideas', l ? chessTold(l, moves) : [], chessMastery(), CHESS_IDEAS, named, look)
}
/** what the coach does in this game: the player's choice, or the teacher's in a game of a session */
const coachOf = (g: Game) => g.settings.coach ?? prefs.coach
const chessCoach = {
  /** the move the game was stopped at, and those the player stood by */
  held: null as { game: Game; key: string; named: Named } | null,
  stood: new WeakMap<Game, Set<string>>(),
  /** the question before the player's move, and whether the hint was asked for; `silent` where the player finds such moves by now */
  asked: null as { game: Game; key: string; q: ChessQuestion; hinted: boolean; silent: boolean } | null,
  /** a word on the answer to it, while the game goes on */
  passed: null as { game: Game; key: string; label: Label; san: string; said: string } | null,
  /** the position a question is looked for in */
  asking: null as { game: Game; key: string; control: AbortController } | null,
  here: (g: Game) => isCoaching(coachOf(g)) && coachOf(g) !== 'off' && againstComputer(g) && !g.clock,
  /** While the player thinks, the coach looks at the position already. */
  looks() {
    const on = started && !go && this.here(game) && game.playersTurn
    const key = playedKey(game.ply)
    if (this.asking && (!on || this.asking.game !== game || this.asking.key !== key)) {
      this.asking.control.abort()
      this.asking = null
    }
    if (!on) return
    if (coachOf(game) !== 'why') return void chessLook(game.chess.fen(), { past: pastOf(game.history) }).catch(() => undefined)
    if (!this.asking) {
      this.asking = { game, key, control: new AbortController() }
      void this.ask(this.asking)
    }
  },
  /** Looks for a question to put before the move, seen beside what players as strong as the opponent would play. */
  async ask({ game: g, key, control: { signal } }: { game: Game; key: string; control: AbortController }) {
    try {
      const fen = g.chess.fen()
      if (this.asked?.game === g && this.asked.key === key) return
      // in the opening book there is nothing to miss, but the move after is measured against this look
      const known = !!g.ply && !!book?.has(positionKey(fen))
      const elo = Math.min(g.settings.elo, MAX_HUMAN_ELO)
      const q = known
        ? (await chessLook(fen, { past: pastOf(g.history) }), null)
        : await askChess(fen, g.history.slice(), {
            look: (f, past) => chessLook(f, { past }),
            // the opponent's engine has nothing to do meanwhile, so the two looks need not wait for each other
            deeper: (f, past) => (f !== fen && prefs.effort && !appleMobile() ? rivalFish : adviser).search(f, { depth: 18, movetime: 2000, past, signal }).then((l) => (signal.aborted ? [] : l)),
            level: async (f) => (await minds.predict(f, elo, elo)).policy,
          })
      if (!q || signal.aborted || game !== g || go) return
      this.asked = { game: g, key, q, hinted: false, silent: !asksAbout(chessMastery(), q.idea) }
      this.draw()
    } catch {
      // the game goes on without a question
    }
  },
  /** the question on the position as it stands; a move shown needs none */
  askedNow() {
    const a = this.asked
    return a && !a.silent && a.game === game && !go && !game.result && viewed === null && coachOf(game) === 'why' && this.here(game) && game.playersTurn && a.key === playedKey(game.ply) && !this.shown(a.key, game.ply) ? a : null
  },
  /** whether a hint had the move before it pointed out */
  shown: (key: string, ply: number) => hinted?.game === game && hinted.ply === ply && (hinted.key ?? key) === key,
  /** Notes what became of the position before the player's move, for the list after the game. */
  async notes(g: Game, named: Named, signal: AbortSignal) {
    const moves = g.history.slice()
    const m = moves[moves.length - 1]
    const earlier = moves.slice(0, -1)
    const before = playedKey(g.ply - 1)
    const a = this.asked?.game === g && this.asked.key === before ? this.asked : null
    const costly = (CHESS_COACHING.why as readonly string[]).includes(named.label)
    const found = !costly && !isFault(named.label)
    // neither found nor costly: it says nothing of what the player saw
    if (!costly && !found) return
    // these looks were taken for the name already
    const [top] = await chessLook(m.before, { past: pastOf(earlier) })
    const [reply] = costly && !g.chess.isGameOver() ? await chessLook(m.after, { past: pastOf(moves) }) : []
    if (!top || signal.aborted || game !== g) return
    const idea = a?.q.idea ?? ideaBehind(m, top, reply, costly, earlier.at(-1))
    if (!idea) return
    const help = helped.get(g)?.get(before)
    const how = costly ? 'missed' : this.shown(before, g.ply - 1) || help === 'shown' ? 'shown' : a?.hinted || help ? 'hint' : a && !a.silent ? 'asked' : 'alone'
    note((g.learnt ??= { seen: [] }), { before, idea, how, hard: !!a })
    // the answer to a question is not met with silence
    if (a && !a.silent && found && how !== 'shown')
      this.passed = { game: g, key: playedKey(g.ply), label: named.label, san: m.san, said: (m.lan === top.uci && goodOf(m, movesOf(m.before, top.pv), top.score, earlier.at(-1))) || 'That is a good answer.' }
  },
  /** Notes a mate the player has just given: the game is over with it, so no look at the move follows. */
  mated(g: Game) {
    if (g.result?.reason !== 'checkmate' || coachOf(g) !== 'why' || !this.here(g)) return
    const before = playedKey(g.ply - 1)
    const a = this.asked?.game === g && this.asked.key === before ? this.asked : null
    const help = helped.get(g)?.get(before)
    const how = this.shown(before, g.ply - 1) || help === 'shown' ? 'shown' : a?.hinted || help ? 'hint' : a && !a.silent ? 'asked' : 'alone'
    note((g.learnt ??= { seen: [] }), { before, idea: 'mate', how, hard: !!a })
  },
  /** Looks at the player's last move before the computer answers it; true when it was bad enough to stop at. */
  async holds(g: Game, signal: AbortSignal): Promise<boolean> {
    const key = playedKey(g.ply)
    if (!this.here(g) || !g.ply || g.history[g.ply - 1].color !== g.settings.player || g.ply <= (g.settings.given ?? 0) || this.stood.get(g)?.has(key)) return false
    try {
      const named = await nameMove(g.history.slice(), g.ply, null, chessLook, signal, book ? (fen) => book!.has(positionKey(fen)) : undefined)
      if (!named || signal.aborted || game !== g) return false
      if (coachOf(g) === 'why') await this.notes(g, named, signal)
      if (signal.aborted || game !== g) return false
      if (!named.fault || !(CHESS_COACHING[coachOf(g) as keyof typeof CHESS_COACHING] as readonly string[]).includes(named.label)) return false
      this.held = { game: g, key, named }
      return true
    } catch {
      // the game goes on without it
      return false
    }
  },
  /** what the card speaks of, while the game stands at that move */
  now() {
    const h = this.held
    return h && !go && h.game === game && !game.result && viewed === null && h.key === playedKey(game.ply) && !this.stood.get(game)?.has(h.key) ? h : null
  },
  /** the word on an answer, until the player's next move */
  passing() {
    const p = this.passed
    return p && !go && coachOf(game) === 'why' && p.game === game && !game.result && viewed === null && (p.key === playedKey(game.ply) || p.key === playedKey(game.ply - 1)) ? p : null
  },
  draw() {
    this.looks()
    const h = this.now()
    const a = h ? null : this.askedNow()
    const p = h || a ? null : this.passing()
    // a question found meanwhile waits until the move that is thought of has been seen to
    $('coach').hidden = (!h && !a && !p) || !!tryingMove()
    // the card is shared with go, where a good move has other buttons
    $('coach').classList.toggle('passing', !!p)
    button('coach-line').hidden = $('coach-asked').hidden = $('coach-proverb').hidden = true
    $('coach').classList.remove('following')
    button('coach-hint').textContent = 'Give me a hint'
    button('coach-hint').hidden = !a || a.hinted
    button('coach-back').hidden = button('coach-on').hidden = !h
    button('coach-show').hidden = !!p
    button('coach-show').textContent = a ? 'Show me the move' : 'Show a better move'
    button('coach-on').textContent = 'Play on'
    button('coach-on').classList.remove('primary')
    if (a) $('coach-said').textContent = `${a.q.text}${a.hinted ? ` ${a.q.hint}` : ''}`
    if (p) $('coach-said').replaceChildren(icon(p.label), Object.assign(document.createElement('strong'), { textContent: ` ${p.san}.` }), ` ${p.said}`)
    if (!h) return
    const { label, fault, before, after } = h.named
    const sign = game.settings.player === 'w' ? 1 : -1
    const odds = [before, after].map((s) => Math.round(chance(s * sign) * 100))
    $('coach-said').replaceChildren(
      icon(label),
      Object.assign(document.createElement('strong'), { textContent: ` ${fault!.san}.` }),
      ` ${fault!.why?.told ?? 'There was something better.'} Your winning chances go from ${odds[0]}% to ${odds[1]}%.`,
    )
  },
  hint() {
    const a = this.askedNow()
    if (!a) return
    a.hinted = true
    this.draw()
  },
  back() {
    if (!this.now()) return
    rewrite(() => game.takeBack())
    say('Look again.')
  },
  show() {
    const a = this.askedNow()
    if (a) {
      const m = game.movesFrom(a.q.best.slice(0, 2)).find((x) => x.lan === a.q.best)
      if (!m) return
      hinted = { game, ply: game.ply, uci: a.q.best, key: a.key }
      const why = goodOf(m, [m], null, game.history.at(-1))
      rule(`${m.san} is the move.${why ? ` ${why}` : ''}`)
      return sync()
    }
    const h = this.now()
    if (!h) return
    const { better, why } = h.named.fault!
    rewrite(() => game.takeBack())
    hinted = { game, ply: game.ply, uci: better.uci, key: playedKey(game.ply) }
    // said over the board too, where the menu is closed
    rule(`${better.san} was better.${why?.better ? ` ${why.better}` : ''}`)
    // the question, where there was one, is answered with that
    this.draw()
    refreshMarks()
  },
  on() {
    const h = this.now()
    // Stop coaching comes this way too, while there is only a question or a word in passing
    if (!h) return this.draw()
    this.stood.set(game, (this.stood.get(game) ?? new Set()).add(h.key))
    this.draw()
    void reply()
  },
}

/** The computer's move in the game of pawns, from a search of its own (`pawns.ts`), after a moment's thought. */
async function pawnsReply() {
  const { pawns } = game.settings
  if (!started || !isPawnLevel(pawns) || game.result || game.playersTurn || thinking) return
  const mine = game
  const control = (thinking = new AbortController())
  sync()
  await sleep(700 + Math.random() * 600, control.signal).catch(() => undefined)
  if (thinking === control) thinking = null
  if (control.signal.aborted || game !== mine || mine.result) return
  perform(pawnMove(mine.chess, pawns))
  if (game === mine) sync()
}

/** Lets the opponent think and move, if it is their turn. */
async function reply() {
  if (go || siteTesting) return
  if (game.settings.puzzle) return puzzleTurn()
  if (game.settings.training) return trainingTurn()
  if (game.settings.endgame) return endgameTurn()
  if (game.settings.course) return courseTurn()
  if (game.settings.pawns) return pawnsReply()
  // a friend plays the other side, from their own page
  if (game.settings.online) return
  const s = game.settings
  // started ahead of its first move
  if (prefs.effort && started && !game.result && !s.local && !s.pawns && !s.course && !s.puzzle && !s.training && Math.max(s.elo, s.watch ? s.playerElo : 0) >= ENGINE_LEVEL) void strongest.ready()
  if (!started || game.result || game.playersTurn || thinking || paused) return
  stuck = false
  const mine = game
  const control = (thinking = new AbortController())
  const { signal } = control
  const { watch } = mine.settings
  const me = mine.turn
  const elo = mine.eloOf(me)
  sync()
  const asked = performance.now()
  let pause = 2000
  try {
    if (await chessCoach.holds(mine, signal)) return
    if (signal.aborted || game !== mine) return
    const choice = await choose(minds, mine.chess.fen(), elo, Math.min(mine.eloOf(other(me)), MAX_HUMAN_ELO), Math.random, signal, pastOf(mine.history))
    if (signal.aborted || game !== mine) return
    const clock = mine.clock && { left: mine.clock[me] / 1000, increment: mine.settings.time!.increment }
    const think = watch && hurried ? 0.45 : thinkingTime(choice.doubt, mine.settings.start ? 24 : mine.ply, clock) // no book moves from a position of one's own
    pause = think * 1000 - (performance.now() - asked)
    if (pause > 0) await sleep(pause, signal)
    if (signal.aborted || game !== mine || mine.result) return
    // people resign lost games, though beginners play on to mate
    despair[me] = choice.hope < 0.04 ? despair[me] + 1 : 0
    if (despair[me] >= 4 && elo >= 1000 && elo < ENGINE_LEVEL && mine.ply > 30) {
      mine.finish({ winner: other(me), reason: 'resignation' })
      sync()
      finish()
      return
    }
    const refused = drawOffered === 'mine'
    calm = isCalm(choice.hope) ? calm + 1 : 0
    let offering = false
    if (refused || (againstComputer(mine) && mayOffer({ elo, ply: gamePly(mine), calm, since: mine.ply - drawTimes.theirs }))) {
      // an engine that fails here only leaves the game going on
      const hope = await drawHope(mine, me, signal).catch(() => 1)
      if (signal.aborted || game !== mine || mine.result) return
      if (refused && accepts(hope, gamePly(mine))) return agreeDraw()
      offering = !refused && offers(hope)
    }
    thinking = null
    perform(choice.uci)
    if (game !== mine || mine.result) return
    if (refused) say('Your opponent plays on.')
    else if (offering) {
      drawOffered = 'theirs'
      drawTimes.theirs = mine.ply
      say('Your opponent offers a draw. Press Accept draw, or play on to turn it down.')
    }
  } catch (e) {
    if (signal.aborted || game !== mine || mine.result) return
    console.error(e)
    if (watch) setPaused(true)
    else stuck = true
    say(watch ? 'No engine could be loaded. Check the connection, then press Resume.' : 'No engine could be loaded, so your opponent cannot move. Check the connection, then try again.')
  } finally {
    if (thinking === control) thinking = null
    if (game === mine) sync()
  }
  if (watch && game === mine) void reply()
}

function setPaused(on: boolean) {
  paused = on
  if (on) {
    thinking?.abort()
    thinking = null
    game.pause()
  } else game.resume()
  sync()
}

const outcome = (r: Result): string => {
  const me = game.settings.player
  if (r.winner === null) return r.reason === 'agreement' ? 'Draw agreed' : r.reason === 'time' ? 'Draw: time ran out, but mate was impossible' : r.reason === 'unrecorded' ? 'Draw' : `Draw by ${r.reason}`
  if (!game.personal) {
    const [winner, loser] = r.winner === 'w' ? ['White', 'Black'] : ['Black', 'White']
    if (r.reason === 'unrecorded') return `${winner} wins`
    return `${r.reason === 'promotion' ? 'A pawn is across' : r.reason === 'checkmate' ? 'Checkmate' : r.reason === 'resignation' ? `${loser} resigns` : `${loser} ran out of time`}. ${winner} wins`
  }
  const won = r.winner === me
  switch (r.reason) {
    case 'checkmate':
      return won ? 'Checkmate. You win' : 'Checkmate. You lose'
    case 'promotion':
      return won ? 'Your pawn is across. You win' : 'Their pawn is across. You lose'
    case 'resignation':
      return won ? 'Your opponent resigns. You win' : 'You resigned'
    default:
      return won ? 'Time. You win' : 'Out of time. You lose'
  }
}

/** the game whose end has been announced */
let announced: Game | null = null
function finish() {
  // the friend's page learns of what no move shows: a resignation, a flag, a draw agreed
  if (game.settings.online && game.result) sendOnline({ t: 'over', result: game.result })
  announced = game
  if (dialog('promotion').open) dialog('promotion').close('')
  thinking?.abort()
  thinking = null
  if (present()) {
    table.arrange(game.chess, !game.ply)
    sync()
  }
  layDown()
  // a lesson says in its own card what the end of the game means
  if (!posing && !game.settings.course && (taughtChess(game)?.kind ?? 'game') === 'game') openPanel(true)
}

// ---- advice ---------------------------------------------------------------------
let evaluating: AbortController | null = null
function evaluate() {
  if (!table) return
  evaluating?.abort()
  // the bar would give a puzzle away
  const hidden = !prefs.evaluation || (!!game.settings.puzzle && stage() !== 'solved') || (drillStage() ?? 'over') !== 'over' || !!game.settings.course || !!game.settings.pawns || (!!game.settings.online && !game.result)
  $('evaluation').hidden = hidden
  if (hidden || !started) return
  const back = viewed !== null
  const known = !improving && back ? review?.scores[viewed!] : undefined
  if (known !== undefined) return showScore(known, scoreLabel(known))
  if (game.result && !back) return showScore(game.result.winner === null ? 0 : game.result.winner === 'w' ? 1e5 : -1e5, outcomeScore(game.result))
  const control = (evaluating = new AbortController())
  const { chess, last } = position()
  const past = pastOf(last ? [...game.history.slice(0, shown() - 1), last] : [])
  if (chess.isGameOver()) return showScore(chess.isCheckmate() ? (chess.turn() === 'w' ? -1e5 : 1e5) : 0, chess.isCheckmate() ? '#' : '0.0')
  const sign = chess.turn() === 'w' ? 1 : -1
  const show = (score: number) => {
    if (control.signal.aborted) return
    const s = score * sign
    showScore(s, scoreLabel(s))
  }
  adviser
    .search(chess.fen(), { movetime: 700, past, signal: control.signal, onUpdate: ([l]) => l.depth > 7 && show(l.score) })
    .then(([l]) => l && show(l.score))
    .catch(() => undefined)
}
const scoreLabel = (s: number) => (isMate(s) ? `M${Math.abs(mateIn(s))}` : `${s > 0 ? '+' : s < 0 ? '−' : ''}${Math.abs(s / 100).toFixed(1)}`)
const outcomeScore = (r: Result) => (r.winner === null ? '½–½' : r.winner === 'w' ? '1–0' : '0–1')
function showScore(cp: number, label: string) {
  document.querySelector<HTMLElement>('.bar i')!.style.transform = `scaleX(${1 / (1 + Math.exp(-0.0037 * cp))})`
  $('evaluation').querySelector('span')!.textContent = label
}

async function hint() {
  if (!game.playersTurn) return
  if (game.settings.puzzle) return puzzleHint()
  if (game.settings.training) return trainingHelp(false)
  if (game.settings.pawns) {
    const uci = pawnMove(game.chess, 'sharp', () => 0.5)
    hinted = { game, ply: game.ply, uci }
    table.select(uci.slice(0, 2))
    say(`Consider ${game.movesFrom(uci.slice(0, 2)).find((m) => m.lan === uci)!.san}.`)
    sync()
    return openPanel(false)
  }
  const mine = game
  const { ply } = game
  button('hint').disabled = true
  say('Looking for a good move…')
  try {
    const [best] = await adviser.search(game.chess.fen(), { movetime: 900, past: pastOf(game.history) })
    if (game !== mine || game.ply !== ply || !best) return
    const m = game.movesFrom(best.uci.slice(0, 2)).find((x) => x.lan === best.uci)
    if (!m) return
    hinted = { game, ply, uci: best.uci, key: playedKey(ply) }
    game.settings.endgame?.missed.push(ply + 1)
    table.select(m.from)
    const why = goodOf(m, movesOf(m.before, best.pv), best.score, game.history.at(-1))
    say(`Consider ${m.san}.${why ? ` ${why}` : ''}`)
    // on a small screen the menu would lie over the arrow
    openPanel(false)
  } catch {
    say('No hint available.')
  } finally {
    sync()
  }
}

// ---- keeping the page in step ------------------------------------------------------
function say(text: string | null) {
  $('advice').textContent = text
  $('advice').hidden = !text
  // what keeps a game chosen in the main menu from starting is said there
  $('menu-note').textContent = dialog('menu').open ? text : ''
  showTold()
}
/** On a small screen the menu is closed over what is said of the moves in an exercise, so it is said over the table as well. */
function showTold() {
  const exercise = go ? go.settings.problem && !go.settings.problem.course : game.settings.training || game.settings.endgame || game.settings.puzzle
  const note = $('go-problem-note')
  const text = ruling && $('advice').textContent === ruling ? ruling : !exercise ? '' : [$('advice').textContent, go && !note.hidden ? note.textContent : ''].filter(Boolean).join(' ').trim()
  $('told').textContent = text
  $('told').hidden = !text
  // the teacher's card says it instead
  const task = taskHere()
  if (task && !course() && task.kind !== 'game') {
    $('told').hidden = true
    if (go) showProblemCard(go, task as Task)
    else showChessCard(task as ChessTask)
  }
}
/** What was last said of a move that is not allowed. */
let ruling: string | null = null
let rulingEnds = 0
/** Says why a move is not allowed: over the board where the menu is closed, in the card during a lesson. */
function rule(text: string, stays = false) {
  clearTimeout(rulingEnds)
  if (course()) {
    courseRule = text
    showCourse()
  } else {
    ruling = text
    say(text)
  }
  // it is about a move that was not made, so it does not stay
  if (stays) return
  rulingEnds = window.setTimeout(() => {
    if (courseRule === text) {
      courseRule = null
      showCourse()
    }
    if ($('advice').textContent === text) say(null)
    ruling = null
  }, 9000)
}
function refused(from: string, to: string | null) {
  if (!prefs.rules || !started || posing || viewed !== null || !game.playersTurn) return
  const text = to ? whyNot(game.chess, from, to) : whyStuck(game.chess, from)
  if (text) rule(text)
}
const WORTH: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
/** In 2D the side ahead in men has its lead beside its name, as the captured ones lie there to be counted. */
function showLead() {
  if (go) {
    // with the bowls put away, the stones taken are counted by the names
    const near = nearStone()
    for (const [id, c] of [['you-lead', near], ['rival-lead', otherStone(near)]] as const) $(id).textContent = planned() && prefs.goBare ? `${goTaken[c]} taken` : ''
    return
  }
  const men = position().chess.board().flat().reduce((sum, m) => sum + (m ? WORTH[m.type] * (m.color === 'w' ? 1 : -1) : 0), 0)
  const me = game.settings.player
  for (const [id, c] of [['you-lead', me], ['rival-lead', other(me)]] as const) {
    const lead = c === 'w' ? men : -men
    $(id).textContent = planned() && lead > 0 ? `+${lead}` : ''
  }
}
function refreshMarks() {
  if (!table) return
  const { chess, last } = position()
  showLead()
  tendSketch()
  const check = chess.inCheck() && (viewed !== null || !game.result) ? chess.findPiece({ type: 'k', color: chess.turn() })[0] : null
  const arrow = arrowHere()
  const { arrows = [], squares } = lessonShows()
  // not where it would give an exercise away, nor against a friend elsewhere
  const s = game.settings
  const quiet = (!!s.puzzle && stage() !== 'solved') || (drillStage() ?? 'over') !== 'over' || !!s.course || (!!s.online && !game.result) || (!!game.result && viewed === null)
  const loose = prefs.loose && started && !quiet ? inDanger(chess) : []
  table.mark({ last: prefs.lastMove && last ? [last.from, last.to] : undefined, check, arrows: arrow ? [arrow] : arrows.map((a) => ({ from: a.slice(0, 2), to: a.slice(3) })), shown: squares, loose })
}
/** the move a hint found, until another is made */
let hinted: { game: Game; ply: number; uci: string; /** the moves before it */ key?: string } | null = null
/** The move to point out on the board: a hint's, or the better one in place of a mistake on show. */
function arrowHere(): { from: string; to: string } | null {
  let uci: string | undefined
  const tried = tryingMove()
  if (tried?.move) return tried.board ? null : { from: tried.move.from, to: tried.move.to }
  if (viewed === null && hinted?.game === game && hinted.ply === game.ply && !game.result) uci = hinted.uci
  else if (!improving) uci = (faultAt(shown()) ?? (explained?.game === game ? explained.byMoves.get(playedKey(shown()))?.named.fault : undefined))?.better.uci
  return uci ? { from: uci.slice(0, 2), to: uci.slice(2, 4) } : null
}
/** names of openings; the game does without them if they cannot be downloaded */
let book: Book | null = null
/** The names of openings, fetched once; without them the site goes on, and the next to ask tries again. */
let fetching: Promise<void> | null = null
const loadBook = () =>
  (fetching ??= fetch(`${import.meta.env.BASE_URL}openings.tsv`)
    .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
    .then((text) => {
      book = parseBook(text)
      showOpening()
    })
    .catch((e) => {
      fetching = null
      console.warn(`The names of openings could not be loaded: ${e.message}`)
    }))
function showOpening() {
  const name = book && openingOf(book, game.history.slice(0, shown()).map((m) => m.after))
  const [family, ...variation] = (name ?? '').split(': ')
  const el = $('opening')
  // a game from a position may never pass through a named one
  el.hidden = !book || !game.ply || !name
  el.title = name ?? ''
  el.querySelector('strong')!.textContent = family
  el.querySelector('span')!.textContent = variation.join(': ')
}
const formatClock = (ms: number) => {
  if (ms < 20_000) return `0:${(ms / 1000).toFixed(1).padStart(4, '0')}`
  const s = Math.ceil(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
function showClocks() {
  if (go) return
  const me = game.settings.player
  // the clock on the table stands only in games with a time control, and stops when the game ends
  const reframe = table?.setClock(started && game.clock && prefs.clock && !planned() ? { left: game.clock, running: game.result ? null : game.turn } : null, me)
  // the camera makes room for it, or takes the room back
  if (reframe && !posing) lookFrom(above)
  for (const [id, c] of [['you-clock', me], ['rival-clock', other(me)]] as const) {
    const el = $(id)
    el.hidden = !game.clock
    if (!game.clock) continue
    el.textContent = formatClock(game.clock[c])
    el.classList.toggle('running', !game.result && game.turn === c)
    el.classList.toggle('low', !game.result && game.clock[c] < 20_000)
  }
}
const title = (elo: number) => {
  const level = describeLevel(elo)
  return elo >= ENGINE_LEVEL ? level.name : `${level.name}, ${level.label}`
}
function showRival() {
  if (go) return
  const { local, player } = game.settings
  $('app').classList.toggle('flipped', side !== player)
  const named = (c: Color) => {
    const colour = c === 'w' ? 'White' : 'Black'
    const name = local ? game.nameOf(c) : title(game.eloOf(c))
    return name === colour ? colour : `${colour}: ${name}`
  }
  const { puzzle } = game.settings
  const friend = game.settings.online
  const theirs = other(player) === 'w' ? 'White' : 'Black'
  $('rival-name').textContent = puzzle?.lesson ? `Against ${puzzle.lesson.against}` : puzzle ? `Puzzle, rated ${puzzle.rating}` : friend ? `${theirs}: your friend` : game.settings.endgame ? endgameBy(game.settings.endgame.id).name : game.settings.pawns && game.personal ? game.nameOf(other(player)) : game.personal ? title(game.settings.elo) : named(other(player))
  $('you-name').textContent = game.personal ? 'You' : named(player)
  const toMove = (c: Color) => (!started || game.result || !game.playersTurn || game.turn !== c ? '' : game.chess.inCheck() ? 'You are in check' : 'Your move')
  const friendState = () => (!connected() ? 'Not connected' : started && !game.result && game.turn !== player ? 'To move' : '')
  $('rival-state').textContent = puzzle?.lesson ? `Your game of ${lessonDay(puzzle.lesson.when)}` : puzzle ? (puzzle.mate ? `Mate in ${puzzle.mate}` : '') : friend ? friendState() : local ? toMove(other(player)) : mindOf(other(player))
  const solved = puzzle && stage() === 'solved'
  $('you-state').textContent = solved ? 'Solved' : game.result ? outcome(game.result) : game.settings.watch ? mindOf(player) : puzzle && game.playersTurn ? `Find the best move for ${player === 'w' ? 'White' : 'Black'}` : training() === 'yours' ? trainingAsk() : game.settings.endgame && ending() !== 'over' ? goalOf(endgameBy(game.settings.endgame.id)) : toMove(player)
}
/** What is asked for in an endgame: "White to play and win". */
const goalOf = (e: Endgame) => `${sideOf(e) === 'w' ? 'White' : 'Black'} to play and ${e.goal === 'draw' ? 'draw' : 'win'}`
const trainingAsk = () => {
  const o = openingBy(game.settings.training!.id)
  return game.ply < lineOf(o).length ? 'Find the opening’s move' : 'Find a sound move'
}
/** What an artificial player is doing, in a few words. */
function mindOf(who: Color): string {
  const elo = game.eloOf(who)
  let state = ''
  // a training that is over waits for the player
  if (drillStage() === 'over') return ''
  if (game.settings.pawns) return started && !game.result && game.turn === who ? 'Thinking…' : ''
  if (started && !game.result && game.turn === who) {
    if (paused) return 'Paused'
    if (stuck) return 'Not answering'
    if (chessCoach.now()) return 'Waiting for you'
    const arriving = elo < ENGINE_LEVEL && maia.state === 'loading'
    state = !arriving ? 'Thinking…' : maia.progress < 1 ? `On the way: ${Math.round(maia.progress * 100)}% downloaded` : 'Sitting down…'
  } else if (maia.state === 'failed' && elo < ENGINE_LEVEL) state = 'Stockfish is standing in at this rating.'
  return state
}
const needsMaia = () => {
  const { watch, local, elo, playerElo, puzzle, course, pawns } = game.settings
  // a puzzle's opponent plays from its line, and a lesson's too
  return !local && !puzzle && !course && !pawns && !game.settings.online && (elo < ENGINE_LEVEL || (!!watch && playerElo < ENGINE_LEVEL))
}
/** Says why Maia is missing and offers another try. */
function showMaia() {
  showRival()
  $('maia-trouble').hidden = !(started && needsMaia() && maia.state === 'failed') || stuck
  button('answer').hidden = !stuck
  $('maia-reason').textContent = `Maia could not be loaded (${maia.reason}). Stockfish plays at the chosen rating until it is.`
}
function sync() {
  if (go) return
  tendTaughtChess()
  showCourse()
  chessCoach.draw()
  showTryingMove()
  tendStrip()
  showTold()
  // first, since a game whose friend is away cannot be moved in
  showOnline()
  showMaia()
  showClocks()
  const watch = !!game.settings.watch
  document.querySelectorAll<HTMLElement>('.playing').forEach((e) => (e.hidden = watch))
  document.querySelectorAll<HTMLElement>('.watching').forEach((e) => (e.hidden = !watch))
  button('pause').textContent = paused ? 'Resume' : 'Pause'
  button('pause').disabled = button('pace').disabled = !!game.result
  const list = $('moves')
  const { history } = game
  list.replaceChildren()
  const number = game.opening().moveNumber()
  // a game that Black began has an empty place where White's move would be
  const skipped = history.length && game.first === 'b' ? 1 : 0
  for (let i = 0; i < history.length + skipped; i += 2) {
    const li = document.createElement('li')
    li.append(Object.assign(document.createElement('span'), { textContent: `${i / 2 + number}.` }))
    for (const ply of [i + 1 - skipped, i + 2 - skipped]) {
      const move = history[ply - 1]
      if (!ply) li.append(Object.assign(document.createElement('span'), { textContent: '…' }))
      if (!move) continue
      const b = Object.assign(document.createElement('button'), { textContent: move.san, tabIndex: -1 })
      b.dataset.ply = String(ply)
      const label = labelAt(ply)
      if (label) {
        b.classList.add(label)
        b.title = NAME[label]
        b.append(icon(label))
      }
      if (ply === shown()) {
        b.classList.add('now')
        b.setAttribute('aria-current', 'true')
      }
      li.append(b)
    }
    list.append(li)
  }
  const now = list.querySelector<HTMLElement>('.now')
  // only the list scrolls, not the panel around it
  list.scrollTop = viewed === null ? list.scrollHeight : now ? now.offsetTop - list.offsetTop - list.clientHeight / 2 : 0
  $('steps').hidden = !history.length
  showOpening()
  $('app').classList.toggle('past', viewed !== null)
  button('first').disabled = button('earlier').disabled = shown() === 0
  button('later').disabled = button('latest').disabled = viewed === null
  showReview()
  showChessIdeas()
  showExplained()

  $('typed').hidden = watch || !!game.result || (!!game.settings.puzzle && stage() === 'solved') || drillStage() === 'over'
  const online = !!game.settings.online
  button('hint').hidden = !!game.settings.local || online
  const versus = againstComputer(game)
  const askedLately = versus && game.ply - drawTimes.mine < ASK_AGAIN
  button('draw').hidden = !game.settings.local && !online && !versus
  button('draw').textContent = !online && !versus ? 'Draw' : drawOffered === 'theirs' ? 'Accept draw' : drawOffered === 'mine' ? 'Draw offered' : 'Offer draw'
  button('draw').disabled = !started || !!game.result || game.ply < 1 || drawOffered === 'mine' || (online && !connected()) || (askedLately && drawOffered !== 'theirs')
  button('draw').title = askedLately && !drawOffered ? 'Declined a moment ago. You can offer again in a few moves.' : ''
  button('hint').disabled = !started || !game.playersTurn || viewed !== null
  button('back').disabled = !started || !game.canTakeBack
  const puzzle = game.settings.puzzle
  const solved = !!puzzle && stage() === 'solved'
  const drill = drillStage()
  button('hint').hidden ||= drill === 'over'
  button('back').hidden = !!puzzle || !!drill || online
  button('resign').hidden = !!puzzle || !!drill
  // in an endgame the hint is the move itself
  button('solution').hidden = drill ? drill === 'over' || !!game.settings.endgame : !puzzle || solved
  button('solution').disabled = !game.playersTurn || viewed !== null
  button('next-puzzle').hidden = !puzzle && !drill
  button('next-puzzle').textContent = game.settings.endgame && nextEndgame().id !== game.settings.endgame.id ? 'Next endgame' : drill ? (drill === 'over' ? 'Practise it again' : 'Start again') : puzzle?.lesson ? 'Next mistake' : 'Next puzzle'
  button('next-puzzle').classList.toggle('primary', solved || drill === 'over')
  button('new').classList.toggle('primary', !puzzle && !drill)
  // a puzzle is played on once it is solved, as a game against Maia
  // online, the game is the friend's too: it is not played on from an earlier move here
  // and so is an opening, from where its training ended
  button('play-on').hidden = !started || (viewed === null && (drill !== 'over' || !!game.result)) || !game.canRewind || (!!puzzle && !solved) || (!!drill && drill !== 'over') || online
  button('play-on').textContent = improving ? 'Play on from the better move' : 'Play on from here'
  button('resign').disabled = !started || !!game.result || game.ply < 1 || (online && !connected())
  $<HTMLInputElement>('typed-move').disabled = !started || !game.playersTurn || viewed !== null
  refreshMarks()
  keep()
  const ply = improving ? shown() - 0.5 : shown()
  if (ply !== evaluated.ply || game !== evaluated.game) {
    evaluated = { game, ply }
    evaluate()
  }
}
const keep = () => {
  if (started) shelveChess()
  // numbered as soon as it may be put in the library, so that two tabs that put it there put it in one place
  if (started && !game.settings.entry && worthKeeping(game, true)) game.settings = { ...game.settings, entry: newEntryId() }
  if (yieldTo('staunton.game')) return
  write('staunton.game', started ? ({ ...game.save(), review, ...(begun ? { begun } : {}) } satisfies Kept) : null)
  own['staunton.game'] = verbatim('staunton.game')
}
let evaluated: { game: Game | null; ply: number } = { game: null, ply: -1 }

function openPanel(open: boolean) {
  $('panel').classList.toggle('open', open)
  $('panel-toggle').setAttribute('aria-expanded', String(open))
}

// ---- controls -------------------------------------------------------------------
/** A rating slider with the words that go with it. */
function levelSlider(id: string) {
  const input = $<HTMLInputElement>(id)
  Object.assign(input, { min: String(MIN_ELO), max: String(ENGINE_LEVEL), step: String(ELO_STEP) })
  const show = () => {
    const d = describeLevel(Number(input.value))
    $(`${id}-elo`).textContent = d.label
    $(`${id}-name`).textContent = d.name
    $(`${id}-detail`).textContent = d.detail
    input.setAttribute('aria-valuetext', `${d.label}, ${d.name}`)
  }
  input.addEventListener('input', show)
  return {
    get elo() {
      return Number(input.value)
    },
    set elo(v: number) {
      input.value = String(v)
      show()
    },
  }
}
const level = levelSlider('level')
const puzzleLevel = $<HTMLInputElement>('puzzle-level')
const showPuzzleLevel = () => ($('puzzle-level-elo').textContent = puzzleLevel.value)
puzzleLevel.addEventListener('input', showPuzzleLevel)
const whiteLevel = levelSlider('white-level')

/** Odds go with a game against somebody, and half the time only with a clock that both sides' pages know of. */
function showOdds() {
  const mode = chosen('mode')
  const odds = $<HTMLSelectElement>('odds')
  $('odds-choice').hidden = !['play', 'local', 'online', 'watch'].includes(mode) || !!setupText.value.trim()
  const half = odds.querySelector<HTMLOptionElement>('option[value="time"]')!
  half.disabled = chosen('time') === 'none' || mode === 'online'
  if (half.disabled && odds.value === 'time') odds.value = 'none'
  $('odds-side').hidden = odds.value === 'none'
  $('odds-note').hidden = $('odds-choice').hidden || odds.value === 'none'
  const [them, you] = $<HTMLSelectElement>('odds-side').options
  // where nobody is "you", the sides go by their colours
  const [a, b] = mode === 'play' ? ['The opponent', 'You'] : mode === 'online' ? ['Your friend', 'You'] : ['Black', 'White']
  them.textContent = a
  you.textContent = b
}
/** The odds chosen, as the settings of a game hold them, when `player` is "you". */
function oddsFor(player: Color): Pick<Settings, 'start' | 'halved'> {
  if ($('odds-choice').hidden) return {}
  const what = $<HTMLSelectElement>('odds').value
  const side = $<HTMLSelectElement>('odds-side').value === 'you' ? player : other(player)
  return isManOdds(what) ? { start: oddsStart(what, side) } : what === 'time' && chosen('time') !== 'none' ? { halved: side } : {}
}

/** Playing asks for one level and a side, watching for two levels, and two people for neither. */
function showMode() {
  const watch = chosen('mode') === 'watch'
  const local = chosen('mode') === 'local'
  const puzzle = chosen('mode') === 'puzzle'
  const online = chosen('mode') === 'online'
  dialog('new-game').classList.toggle('two', watch)
  dialog('new-game').classList.toggle('online', online || (chosen('game') === 'go' && chosen('go-who') === 'online'))
  $('white-side').hidden = $('level-side').hidden = !watch
  const ends = chosen('mode') === 'endgame'
  $('endgame-section').hidden = !ends
  const lesson = chosen('mode') === 'lesson'
  $('lesson-section').hidden = !lesson
  const opening = chosen('mode') === 'opening'
  $('opening-section').hidden = !opening
  const pawns = chosen('mode') === 'pawns'
  $('pawns-section').hidden = !pawns
  $('sides').hidden = watch || local || puzzle || opening || ends || lesson || (pawns && chosen('pawns') === 'people')
  $('level-section').hidden = local || pawns || puzzle || online || ends || lesson
  $('puzzle-section').hidden = !puzzle
  $('setup').hidden = $('clock-choice').hidden = puzzle || opening || ends || lesson || pawns
  showOdds()
  $('coaching').hidden = $('coaching-note').hidden = chosen('mode') !== 'play'
  if (lesson) showLessons()
  if (opening) showOpenings()
  if (ends) showEndgames()
  puzzleLevel.value = String(prefs.puzzle)
  showPuzzleLevel()
  showSetup()
  $('turning-choice').hidden = !local
  $('level-label').textContent = watch ? 'Black’s rating' : 'Opponent’s rating'
  level.elo = watch ? prefs.black : prefs.elo
  whiteLevel.elo = prefs.white
}
const lessonChoice = $<HTMLSelectElement>('lesson-choice')
const goLessonChoice = $<HTMLSelectElement>('go-lesson-choice')
const showLessons = () => listLessons(chosen('book') as BookName, lessonChoice, 'lesson')
const showGoLessons = () => listLessons(chosen('go-book') as GoBookName, goLessonChoice, 'go-lesson')
/** The lessons of the chosen book, those gone through ticked, and the next one chosen. */
function listLessons(book: AnyBook, choice: HTMLSelectElement, id: string) {
  const steps = bookOf(book).steps()
  const learnt = steps.map((s) => prefs.learnt.includes(`${book}/${s.title}`))
  choice.replaceChildren(...steps.map((s, i) => Object.assign(document.createElement('option'), { value: String(i), textContent: `${i + 1}. ${s.title}${learnt[i] ? ' ✓' : ''}` })))
  const next = prefs[COURSE_PREF[book]]
  choice.value = String(next < steps.length ? next : 0)
  $(`${id}-about`).textContent = bookOf(book).about
  const count = learnt.filter(Boolean).length
  $(`${id}-done`).textContent = count ? `${count === steps.length ? 'All' : count} of ${steps.length} done.` : ''
}
document.querySelectorAll<HTMLInputElement>('input[name="book"]').forEach((i) => (i.onchange = showLessons))
document.querySelectorAll<HTMLInputElement>('input[name="go-book"]').forEach((i) => (i.onchange = showGoLessons))
// the openings to practise, under the side that plays them
for (const [side, label] of [['w', 'With White'], ['b', 'With Black']]) {
  const group = Object.assign(document.createElement('optgroup'), { label })
  const names = OPENINGS.filter((o) => o.side === side).sort((a, b) => a.name.localeCompare(b.name))
  group.append(...names.map((o) => Object.assign(document.createElement('option'), { value: o.id, textContent: o.name })))
  $('opening-choice').append(group)
}
const openingChoice = $<HTMLSelectElement>('opening-choice')
function showOpenings() {
  const o = openingBy(openingChoice.value)
  $('opening-line').textContent = written(o)
  $('opening-idea').textContent = o.idea
  $('opening-done').textContent = practised('staunton.openings', o.id, 'Practised')
}
/** How often an opening or an endgame was gone through, in words. */
function practised(key: string, id: string, what: string): string {
  const done = (read<Trained>(key) ?? {})[id]
  const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`)
  return done ? `${what} ${times(done.times)}${done.clean ? `, ${done.clean === done.times ? (done.times === 1 ? '' : 'each time ') : `${times(done.clean)} `}without a slip` : ''}.` : ''
}
openingChoice.onchange = showOpenings
// the endgames, under what is asked for in them
const endgameChoice = $<HTMLSelectElement>('endgame-choice')
for (const [label, draws] of [['To win', false], ['To hold the draw', true]] as const) {
  const group = Object.assign(document.createElement('optgroup'), { label })
  group.append(...ENDGAMES.filter((e) => (e.goal === 'draw') === draws).map((e) => Object.assign(document.createElement('option'), { value: e.id, textContent: e.name })))
  endgameChoice.append(group)
}
function showEndgames() {
  const e = endgameBy(endgameChoice.value)
  $('endgame-goal').textContent = `${goalOf(e)}.`
  $('endgame-idea').textContent = e.idea
  $('endgame-done').textContent = practised('staunton.endgames', e.id, 'Done')
}
endgameChoice.onchange = showEndgames
document.querySelectorAll<HTMLInputElement>('input[name="mode"]').forEach((i) => (i.onchange = () => (showMode(), showSetup())))
/** Chess asks who plays and how; go asks for the size of the board and the way of counting. */
function showGame() {
  const isGo = chosen('game') === 'go'
  dialog('new-game').classList.toggle('go', isGo)
  const rules = chosen('go-rules') as Scoring
  const size = Number(chosen('go-size')) as GoSize
  const handicap = $<HTMLSelectElement>('go-handicap')
  for (const o of handicap.options) o.disabled = Number(o.value) > mostHandicap(size)
  if (Number(handicap.value) > mostHandicap(size)) handicap.value = String(mostHandicap(size))
  const stones = Number(handicap.value)
  const komi = handicapKomi(rules, stones)
  const given = stones >= 2 ? `Black begins with ${stones} stones on the star points and White moves first, receiving ${komi}.` : `Black moves first. White receives ${komi} for moving second.`
  $('go-rules-note').textContent =
    (rules === 'area'
      ? 'Chinese rules: every stone on the board and every point it surrounds counts. No earlier position may come back. '
      : 'Japanese rules: points surrounded and stones taken count. ') + given
  $('go-section').classList.toggle('computer', chosen('go-who') === 'computer')
  const online = chosen('go-who') === 'online'
  $('go-section').classList.toggle('online', online)
  $('go-section').classList.toggle('problem', chosen('go-who') === 'problem')
  $('go-section').classList.toggle('corner', chosen('go-who') === 'corner')
  $('go-section').classList.toggle('endgame', chosen('go-who') === 'endgame')
  $('go-section').classList.toggle('lesson', chosen('go-who') === 'lesson')
  if (chosen('go-who') === 'lesson') showGoLessons()
  $('go-section').classList.toggle('capture', chosen('go-who') === 'capture')
  $('go-capture-colours').hidden = chosen('go-capture-who') === 'people'
  dialog('new-game').classList.toggle('online', isGo ? online : chosen('mode') === 'online')
  // a friend cannot be watched
  if (online && chosen('go-colour') === 'none') document.querySelector<HTMLInputElement>('input[name="go-colour"][value="b"]')!.checked = true
  const watch = chosen('go-colour') === 'none'
  $('go-rank-white').hidden = !watch
  $('go-rank-label').textContent = watch ? 'Black’s rank' : 'Opponent’s rank'
  const time = GO_TIMES[$<HTMLSelectElement>('go-time').value]?.time
  $('go-time-note').textContent = !time
    ? ''
    : time.periods
      ? `Once the ${time.main / 60} minutes are gone, each move has ${time.period} seconds. Taking longer uses up one of ${time.periods} periods, and with the last the game is lost.`
      : `Every move adds ${time.increment} seconds to the clock.`
  showThinking()
  showGoFile()
  showSetup()
}
for (const [value, { name }] of Object.entries(GO_TIMES)) $('go-time').append(Object.assign(document.createElement('option'), { value, textContent: name }))
$('go-time').onchange = showGame
$('go-endgame').append(...GO_ENDGAMES.map((e) => Object.assign(document.createElement('option'), { value: e.id })))
$('go-corner').append(...CORNERS.map((c) => Object.assign(document.createElement('option'), { value: c.id, textContent: c.name })))
document.querySelectorAll<HTMLInputElement>('input[name="game"], input[name="go-rules"], input[name="go-size"], input[name="go-who"], input[name="go-capture-who"], input[name="go-colour"], input[name="go-think"]').forEach((i) => (i.onchange = showGame))
/** whether the network should run on the graphics card here, before it is loaded; null until the browser has said */
let graphics: boolean | null = null
const askGraphics = () =>
  void useGraphics().then((yes) => {
    graphics = yes
    showThinking()
    showGraphics()
  })
askGraphics()
/**
 * Settings › Graphics card for the computer's go, where the browser has a card. Off at first on iPhones and iPads,
 * where it once ran Safari out of memory; turned off by a page that died while the network ran there.
 */
const goGpu = $<HTMLInputElement>('go-gpu')
function showGraphics() {
  goGpu.checked = graphicsWanted()
  const note = $('go-gpu-note')
  const text = $('go-gpu-row').hidden
    ? ''
    : graphicsCrashed()
      ? `Turned off: the page was reloaded while the computer’s go ran on the graphics card${crashedAfter() ? `, after it had read ${crashedAfter()} positions there` : ''}${crashedDoing() ? `, ${crashedDoing()}` : ''}, as Safari does when memory runs out. It plays on the processor, slower. Turn it on to try again.`
      : goGpu.checked && !graphicsBarred() && goPlayer.state === 'ready' && !goPlayer.gpu
        ? 'The graphics card was tried here and answered wrongly, or slower than the processor, so the processor plays.'
        : appleMobile()
          ? goGpu.checked && graphicsBarred() && go?.settings.online
            ? 'Not used in a game with a friend, which keeps the 3D board.'
            : besideScene()
            ? 'Ten times faster than the processor.'
            : (liveWished || suspends) && liveBoardFell()
              ? `Ten times faster than the processor. The browser ended the page while the 3D board stood beside it, ${liveBoardFall() ?? 'no one knows when'}. So the board is now shown from photographs taken on this device, and drawn by hand while the view is turned. Turn this off and on again to try the 3D board once more.`
              : 'Ten times faster than the processor. The board is then shown from photographs of the 3D one, taken on this device when a game begins, and drawn by hand while the view is turned: the browser may end a page that has the 3D scene as well.'
          : ''
  note.textContent = text
  note.hidden = !text
}
void hasGraphics().then((yes) => {
  $('go-gpu-row').hidden = !yes
  showGraphics()
})
goGpu.onchange = () => {
  chooseGraphics(goGpu.checked)
  // on an iPhone a second network started in the same page had Safari reload it, as the first one's memory on the
  // card is not given back in time: the page is loaded again instead, the game kept, and the network starts once
  if (table && appleMobile() && (people.started || katago.started || goOnly || pageFor(go) !== 'full')) {
    keepGo()
    reloadFor('the graphics card setting changed')
    return
  }
  // the worker holds one build of onnxruntime: it is started afresh for the other at the next look
  people.restart()
  katago.restart()
  askGraphics()
}
/** how many positions the professional reads in `seconds` on this device, at the speed its looks have taken */
const readable = (seconds: number) =>
  Math.max(1, Math.round((seconds * 1000) / goPlayer.lookAt(Number(chosen('go-size')))))
/**
 * Fewer positions than this a move and reading barely beats the first thought: on a computer's processor, five a
 * move won 10 games of 18 on 9×9 against the same network playing at once.
 */
const FEW = 20
/** What the thinking time chosen does, for the ranks chosen: a professional reads deep, people of a rank one step. */
function showThinking() {
  // where the network runs, once it has run here; before that, where it should
  $('go-where').textContent =
    goPlayer.state === 'ready'
      ? ` On this device it runs ${goPlayer.where}.`
      : graphics === null
        ? ''
        : ` On this device it should run ${graphics ? 'on the graphics card' : 'on the processor'}.`
  const think = chosen('go-think')
  const seconds = THINKING[think as keyof typeof THINKING]?.seconds ?? 0
  const ranks = chosen('go-colour') === 'none' ? [goRank.rank, goRankW.rank] : [goRank.rank]
  const deep = ranks.some(readsDeep)
  const kata = ranks.includes(KATA)
  $('go-think-note').textContent = deep
    ? seconds
      ? `${kata ? 'KataGo reads ahead' : 'A professional reads ahead as KataGo does'}, down the lines that look best, for up to ${seconds} seconds a move. ${
          goPlayer.state !== 'ready'
            ? 'On a computer’s graphics card that is some hundred positions in 5 seconds, its strongest play; on the processor a tenth as many.'
            : readable(seconds) >= FEW
              ? `Here it runs ${goPlayer.where}: about ${readable(seconds)} positions a move. This is its strongest play.`
              : `Here it runs ${goPlayer.where}: about ${readable(seconds)} positions a move, too few to read far, so it plays much as at once. Longer, or a device with a graphics card, reads more.`
        }`
      : kata
        ? 'KataGo plays its first thought at once, which is already stronger than the professional’s. It plays to win, not as people do. Give it time and it reads ahead, and plays far stronger still.'
        : 'A professional plays its first thought at once, the move most professionals would choose. Give it time and it reads ahead, and plays far stronger.'
    : seconds
      ? `It reads each likely move one step ahead, for up to ${seconds} seconds a move, and so plays above its rank: the same kind of moves, fewer of them blunders.`
      : 'It plays at once, as people of its rank play by feel.'
}
/** A rank slider, from 20 kyu at the left to professional and KataGo at the right. */
function rankSlider(id: string) {
  const input = $<HTMLInputElement>(id)
  const show = () => {
    $(`${id}-name`).textContent = rankName(slider.rank)
    input.setAttribute('aria-valuetext', rankName(slider.rank))
  }
  const slider = {
    get rank() {
      return RANKS[RANKS.length - 1 - Number(input.value)]
    },
    set rank(r: string) {
      input.value = String(RANKS.length - 1 - Math.max(0, RANKS.indexOf(r)))
      show()
    },
  }
  input.oninput = () => {
    show()
    // an iPhone or iPad holds one network a page, so there KataGo plays only itself
    if (appleMobile()) for (const s of [goRank, goRankW]) if (s !== slider && (s.rank === KATA) !== (slider.rank === KATA)) s.rank = slider.rank
    showThinking()
  }
  return slider
}
/** the computer's rank, or Black's when it plays both sides; and White's then */
const goRank = rankSlider('go-rank')
const goRankW = rankSlider('go-rank-w')
$<HTMLSelectElement>('go-handicap').onchange = showGame

/** the go game in the box, once a record that can be played is there */
let goFile: SavedGo | null = null
const goText = $<HTMLTextAreaElement>('go-sgf')
function showGoFile() {
  goFile = null
  let note = ''
  let wrong = false
  if (goText.value.trim())
    try {
      goFile = readSgf(goText.value)
      const { settings: s, moves, recorded } = goFile
      const names = s.names ? `${s.names.b ?? 'Black'} against ${s.names.w ?? 'White'}, ` : ''
      const result = recorded?.winner ? `, ${STONE_NAME[recorded.winner]} won ${recorded.reason === 'resignation' ? 'by resignation' : recorded.reason === 'time' ? 'on time' : `by ${points(recorded.margin!)}`}` : ''
      note = `${names}${s.size}×${s.size}, ${s.scoring === 'area' ? 'area' : 'territory'} counting, komi ${s.komi}${s.handicap ? `, ${s.handicap} handicap stones` : ''}: ${moves.length} moves${result}. Play goes on from the last move.`
    } catch (e) {
      wrong = true
      note = (e as Error).message
    }
  $('go-sgf-note').textContent = note
  $('go-sgf-note').classList.toggle('wrong', wrong)
  goText.setAttribute('aria-invalid', String(wrong))
  $('go-section').classList.toggle('from-file', !!goFile)
}
goText.oninput = showGoFile
button('go-sgf-open').onclick = () => $('go-sgf-file').click()
$<HTMLInputElement>('go-sgf-file').onchange = async (e) => {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  goText.value = await file.slice(0, 1 << 20).text()
  input.value = ''
  $<HTMLDetailsElement>('go-file').open = true
  showGoFile()
}

/** the position or game to start from, once there is one in the box */
let setup: Setup | null = null
const setupText = $<HTMLTextAreaElement>('setup-text')
function showSetup() {
  setup = null
  let wrong = false
  let note = ''
  if (setupText.value.trim())
    try {
      setup = readSetup(setupText.value)
      note = describeSetup(setup)
    } catch (e) {
      wrong = true
      note = (e as Error).message
    }
  $('setup-note').textContent = note
  $('setup-note').classList.toggle('wrong', wrong)
  setupText.setAttribute('aria-invalid', String(wrong))
  // a finished game is opened to look at, so there is nobody to choose
  dialog('new-game').classList.toggle('finished', !!setup?.result)
  const online = chosen('game') === 'go' ? chosen('go-who') === 'online' : chosen('mode') === 'online'
  button('new-start').textContent = online ? 'Invite a friend' : chosen('game') === 'go' ? (chosen('go-who') === 'problem' ? 'Start problem' : ['corner', 'endgame'].includes(chosen('go-who')) ? 'Practise' : chosen('go-who') === 'lesson' ? 'Start lesson' : 'Start game') : chosen('mode') === 'puzzle' ? 'Start puzzle' : chosen('mode') === 'lesson' ? 'Start lesson' : chosen('mode') === 'opening' ? 'Practise it' : setup?.result ? 'Open game' : 'Start game'
}
setupText.oninput = () => (showSetup(), showOdds())
document.querySelectorAll<HTMLElement>('input[name="time"], #odds').forEach((i) => i.addEventListener('change', showOdds))
document.querySelectorAll<HTMLInputElement>('input[name="pawns"]').forEach((i) => (i.onchange = showMode))
button('setup-open').onclick = () => $('setup-file').click()
$<HTMLInputElement>('setup-file').onchange = async (e) => {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  // reading a whole database would freeze the page, and only its first game is used
  setupText.value = await file.slice(0, 1 << 20).text()
  input.value = '' // so that the same file can be chosen again
  showSetup()
}
dialog('new-game').querySelector('form')!.addEventListener('submit', (e) => {
  if ((e.submitter as HTMLButtonElement | null)?.value !== 'start' || setup || !setupText.value.trim() || chosen('game') === 'go' || !['play', 'local', 'watch'].includes(chosen('mode'))) return
  e.preventDefault()
  $<HTMLDetailsElement>('setup').open = true
  setupText.focus()
})
// nor is another game begun in place of a go record that cannot be read
dialog('new-game').querySelector('form')!.addEventListener('submit', (e) => {
  if (goFile || !goText.value.trim() || chosen('game') !== 'go' || !['computer', 'people'].includes(chosen('go-who'))) return
  e.preventDefault()
  $<HTMLDetailsElement>('go-file').open = true
  goText.focus()
})
button('new-cancel').onclick = () => dialog('new-game').close('cancel')

/** Asks for a new game: the one chosen last, or of the kind the main menu names. */
function openNewGame(of?: { game?: 'chess' | 'go'; mode: string; who: string }) {
  // the site's test reads go alone: no game is begun meanwhile, and nothing covers its box
  if (siteTesting) return
  setupText.value = ''
  $<HTMLDetailsElement>('setup').open = false
  showSetup()
  $<HTMLInputElement>('turning').checked = prefs.turning
  openingChoice.value = openingBy(prefs.opening).id
  endgameChoice.value = endgameBy(prefs.endgame).id
  for (const [name, value] of [['mode', of?.mode ?? prefs.mode], ['coach', prefs.coach], ['pawns', prefs.pawns], ['book', prefs.lessonBook], ['side', prefs.side], ['time', prefs.time], ['game', of?.game ?? prefs.game], ['go-size', String(prefs.goSize)], ['go-rules', prefs.goRules]])
    mark(name, value)
  $<HTMLSelectElement>('odds').value = 'none'
  goText.value = ''
  $<HTMLDetailsElement>('go-file').open = false
  $<HTMLSelectElement>('go-handicap').value = String(prefs.goHandicap)
  for (const [name, value] of [['go-who', of?.who ?? prefs.goWho], ['go-coach', prefs.goCoach], ['go-capture', prefs.goCapture], ['go-capture-who', prefs.goCaptureWho], ['go-capture-colour', prefs.goCaptureColour], ['go-book', prefs.goBook], ['go-colour', prefs.goColour], ['go-think', prefs.goThink], ['go-level', goLevel()], ['go-corner-side', prefs.goCornerSide]])
    mark(name, value)
  $<HTMLInputElement>('go-turning').checked = prefs.turning
  $<HTMLSelectElement>('go-corner').value = CORNERS.some((c) => c.id === prefs.goCorner) ? prefs.goCorner : 'any'
  // it goes on with the next, whatever was chosen last
  $<HTMLSelectElement>('go-endgame').value = 'any'
  const done = new Set(prefs.goSolved)
  for (const o of $<HTMLSelectElement>('go-endgame').options) if (o.value !== 'any') o.textContent = `Endgame ${o.value}${done.has(endgameKey(o.value)) ? ' ✓' : ''}`
  $('go-endgame-done').textContent = `${GO_ENDGAMES.filter((e) => done.has(endgameKey(e.id))).length} of ${GO_ENDGAMES.length} solved.`
  $<HTMLSelectElement>('go-time').value = Object.hasOwn(GO_TIMES, prefs.goTime) ? prefs.goTime : 'none'
  goRank.rank = prefs.goRank
  goRankW.rank = prefs.goRankW
  showMode()
  showGame()
  button('new-cancel').hidden = !started && !go && !dialog('menu').open
  // on a first visit this dialog covers the panel, and a backup from another device may be waiting to be restored
  button('new-library').hidden = started || !!go
  dialog('new-game').returnValue = ''
  dialog('new-game').showModal()
  // Start has the focus, for Enter, and would scroll a low screen past every choice
  dialog('new-game').scrollTop = 0
}
dialog('new-game').addEventListener('cancel', (e) => !started && !go && !dialog('menu').open && e.preventDefault())
dialog('new-game').addEventListener('close', () => {
  if (dialog('new-game').returnValue === 'lessons') return wakeSound()
  if (dialog('new-game').returnValue !== 'start') return started || go || dialog('menu').open ? undefined : openNewGame()
  // from the main menu, a page with the 3D scene is made first: chess and a game with a friend need it from the start.
  // Other games of go have theirs chosen in `enterGo`
  if (!table && (chosen('game') === 'chess' || chosen('go-who') === 'online')) return void open(null, startChosen)
  startChosen()
})
/** Starts what is chosen in New game. */
async function startChosen() {
  wakeSound()
  openPanel(false)
  if (chosen('game') === 'go') {
    const vsComputer = chosen('go-who') === 'computer'
    if (chosen('go-who') === 'online') return startOnlineGo()
    if (chosen('go-who') === 'lesson') {
      prefs.goWho = 'lesson'
      return startCourse(chosen('go-book') as GoBookName, Number(goLessonChoice.value))
    }
    if (chosen('go-who') === 'capture') {
      const [stonesToTake, who, you] = [chosen('go-capture'), chosen('go-capture-who'), chosen('go-capture-colour') as Stone]
      Object.assign(prefs, { goWho: 'capture', goCapture: stonesToTake, goCaptureWho: who, goCaptureColour: you })
      savePrefs()
      const them = otherStone(you)
      const computer = who === 'people' ? {} : { computer: { [them]: who }, names: { [them]: computerName(who) } }
      return enterGo(new Go({ size: 9, scoring: 'area', komi: 0, setup: CROSSCUT, capture: Number(stonesToTake), ...computer }))
    }
    if (chosen('go-who') === 'endgame') {
      prefs.goWho = 'endgame'
      savePrefs()
      return startGoEndgame($<HTMLSelectElement>('go-endgame').value)
    }
    if (chosen('go-who') === 'corner') {
      Object.assign(prefs, { goWho: 'corner', goCorner: $<HTMLSelectElement>('go-corner').value, goCornerSide: chosen('go-corner-side') })
      savePrefs()
      return startCorner()
    }
    if (chosen('go-who') === 'problem') {
      Object.assign(prefs, { goWho: 'problem', goLevel: chosen('go-level') })
      savePrefs()
      return void startGoProblem()
    }
    if (!vsComputer) prefs.turning = $<HTMLInputElement>('go-turning').checked
    Object.assign(prefs, { goWho: chosen('go-who'), goColour: chosen('go-colour'), goRank: goRank.rank, goRankW: goRankW.rank, goThink: chosen('go-think'), goCoach: chosen('go-coach'), goTime: $<HTMLSelectElement>('go-time').value })
    savePrefs()
    // the ranks the computer plays each side at: the side the player does not take, or both when the player watches
    // Either: a colour drawn at random, as players nigiri for it
    const picked = chosen('go-colour')
    const you = picked === 'random' ? (Math.random() < 0.5 ? 'b' : 'w') : picked
    const ranks: { b?: string; w?: string } = !vsComputer ? {} : you === 'none' ? { b: goRank.rank, w: goRankW.rank } : { [otherStone(you as Stone)]: goRank.rank }
    const think = isThinking(prefs.goThink) && prefs.goThink !== 'instinct' ? { think: prefs.goThink } : {}
    const computer = vsComputer ? { computer: ranks, ...think } : {}
    const names = (others?: { b?: string; w?: string }) => {
      if (!vsComputer) return {}
      const out = { ...others }
      for (const c of ['b', 'w'] as const) if (ranks[c]) out[c] = computerName(ranks[c])
      return { names: out }
    }
    if (goFile) {
      const recorded = goFile.recorded
      const g = Go.restore({ ...goFile, settings: { ...goFile.settings, ...computer, ...names(goFile.settings.names), ...(goFile.result ? {} : goTime()) } })
      // said once the board is there: from the main menu it is still to be made
      if (!table) await open(g, () => enterGo(g))
      else enterGo(g)
      if (recorded?.winner && !g.result) say(`The record ends with ${STONE_NAME[recorded.winner]} winning by ${points(recorded.margin!)}. Pass twice to count it here.`)
      return
    }
    const size = Number(chosen('go-size')) as GoSize
    const scoring = chosen('go-rules') as Scoring
    const handicap = Number($<HTMLSelectElement>('go-handicap').value)
    Object.assign(prefs, { goSize: size, goRules: scoring, goHandicap: handicap })
    const letters = 'ABCDEFGHJKLMNOPQRST'
    const given = handicapPoints(size, handicap).map(([x, y]) => letters[x] + (y + 1))
    return enterGo(
      new Go({
        size,
        scoring,
        komi: handicapKomi(scoring, handicap),
        ...(given.length ? { setup: { b: given, w: [] }, first: 'w' as const, handicap } : {}),
        ...computer,
        ...names(),
        ...goTime(),
      }),
    )
  }
  if (chosen('mode') === 'puzzle') {
    Object.assign(prefs, { mode: 'puzzle', puzzle: Number(puzzleLevel.value) })
    savePrefs()
    return void startPuzzle()
  }
  if (chosen('mode') === 'lesson') {
    prefs.mode = 'lesson'
    return startCourse(chosen('book') as BookName, Number(lessonChoice.value))
  }
  if (chosen('mode') === 'opening') {
    Object.assign(prefs, { mode: 'opening', opening: openingChoice.value, elo: level.elo })
    savePrefs()
    return startTraining(prefs.opening)
  }
  if (chosen('mode') === 'endgame') {
    Object.assign(prefs, { mode: 'endgame', endgame: endgameChoice.value })
    savePrefs()
    return startEndgame(prefs.endgame)
  }
  if (chosen('mode') === 'pawns') {
    const people = chosen('pawns') === 'people'
    Object.assign(prefs, { mode: 'pawns', pawns: chosen('pawns'), ...(people ? {} : { side: chosen('side') }) })
    savePrefs()
    const player: Color = people ? 'w' : prefs.side === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : (prefs.side as Color)
    return begin({ elo: prefs.elo, playerElo: prefs.elo, player, time: null, start: PAWNS_START, pawns: prefs.pawns, ...(people ? { local: true } : {}) })
  }
  if (chosen('mode') === 'online') return startOnlineChess()
  const from = setup ?? undefined
  const two = { elo: prefs.elo, playerElo: prefs.elo, player: 'w', local: true } as const
  if (from?.result) return begin({ ...two, time: null }, from)
  const mode = chosen('mode')
  const watch = mode === 'watch'
  const turning = $<HTMLInputElement>('turning').checked
  Object.assign(prefs, watch ? { black: level.elo, white: whiteLevel.elo } : mode === 'local' ? { turning } : { elo: level.elo, side: chosen('side'), coach: chosen('coach') }, { mode, time: chosen('time') })
  savePrefs()
  const [minutes, increment] = prefs.time.split('+').map(Number)
  const time: TimeControl | null = prefs.time === 'none' ? null : { minutes, increment }
  if (mode === 'local') return begin({ ...two, time, ...oddsFor('w') }, from)
  if (watch) {
    if (Math.min(prefs.white, prefs.black) < ENGINE_LEVEL) void maia.load().catch(() => undefined)
    return begin({ elo: prefs.black, playerElo: prefs.white, player: 'w', watch, time, ...oddsFor('w') }, from)
  }
  const player: Color = prefs.side === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : (prefs.side as Color)
  if (prefs.elo < ENGINE_LEVEL) void maia.load().catch(() => undefined)
  begin({ elo: prefs.elo, playerElo: Math.min(prefs.elo, MAX_HUMAN_ELO), player, time, ...oddsFor(player) }, from)
}

/** A game against a friend: set out at once, and the invitation sent. */
function startOnlineChess() {
  Object.assign(prefs, { mode: 'online', side: chosen('side'), time: chosen('time') })
  if (goOnly) {
    // an invitation would not outlive the page: chess's own page asks for the game again
    leaveGo()
    // nor may the chess game that waited under the go board come back in its place, as the page keeps it once more in going
    if (started) shelveChess(true)
    started = false
    keep()
    return reloadFor('chess needs the 3D board')
  }
  savePrefs()
  const [minutes, increment] = prefs.time.split('+').map(Number)
  const time: TimeControl | null = prefs.time === 'none' ? null : { minutes, increment }
  const player: Color = prefs.side === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : (prefs.side as Color)
  begin({ elo: prefs.elo, playerElo: prefs.elo, player, time, ...oddsFor(player), online: { id: newId() } })
  void invite()
}
/** the time chosen for a new game of go, as its settings hold it */
const goTime = () => {
  const time = GO_TIMES[prefs.goTime]?.time
  return time ? { time } : {}
}
function startOnlineGo() {
  const size = Number(chosen('go-size')) as GoSize
  const scoring = chosen('go-rules') as Scoring
  const handicap = Number($<HTMLSelectElement>('go-handicap').value)
  Object.assign(prefs, { goWho: 'online', goColour: chosen('go-colour'), goSize: size, goRules: scoring, goHandicap: handicap, goTime: $<HTMLSelectElement>('go-time').value })
  savePrefs()
  const picked = chosen('go-colour')
  const me: Stone = picked === 'w' ? 'w' : picked === 'random' ? (Math.random() < 0.5 ? 'b' : 'w') : 'b'
  const letters = 'ABCDEFGHJKLMNOPQRST'
  const given = handicapPoints(size, handicap).map(([x, y]) => letters[x] + (y + 1))
  enterGo(
    new Go({
      size,
      scoring,
      komi: handicapKomi(scoring, handicap),
      ...(given.length ? { setup: { b: given, w: [] }, first: 'w' as const, handicap } : {}),
      online: { id: newId(), me },
      ...goTime(),
      names: { [me]: 'You', [otherStone(me)]: 'Friend' },
    }),
  )
  void invite()
}

button('new').onclick = () => openNewGame()
button('hint').onclick = () => void hint()
button('explain').onclick = () => void explainMove()
button('solution').onclick = () => void (game.settings.training ? trainingHelp(true) : puzzleSolution())
button('next-puzzle').onclick = () => void (game.settings.training ? startTraining(game.settings.training.id) : game.settings.endgame ? startEndgame(nextEndgame().id) : game.settings.puzzle?.lesson ? startLesson() : startPuzzle())
/** Changes the moves of the game, by taking back or playing on from an earlier one, and lets play go on from there. */
function rewrite(change: () => void) {
  thinking?.abort()
  thinking = null
  despair = { w: 0, b: 0 }
  // an offer goes with the position it was made in, but one refused is not made again by taking a move back
  weighing?.abort()
  drawOffered = null
  calm = 0
  stuck = false
  present()
  forgetReview()
  change()
  // a paused game stays paused, with its clocks stopped
  if (paused) game.pause()
  announced = null
  say(null)
  table.arrange(game.chess, !game.ply)
  sync()
  turnBoard()
  // the better move can be the mate that was missed
  if (game.result) finish()
  else void reply()
}
button('back').onclick = () => rewrite(() => game.takeBack())
button('play-on').onclick = () => {
  const ply = viewed ?? (drillStage() ? game.ply : null)
  if (ply === null || !game.canRewind) return
  const fault = improving ? faultAt(ply) : undefined
  if (drillStage()) game.settings = { ...game.settings, training: undefined, endgame: undefined, taught: undefined }
  if (game.settings.puzzle) {
    game.settings = { ...game.settings, puzzle: undefined, taught: undefined, elo: prefs.elo, playerElo: Math.min(prefs.elo, MAX_HUMAN_ELO) }
    if (prefs.elo < ENGINE_LEVEL) void maia.load().catch(() => undefined)
  }
  rewrite(() => {
    // with the better move on the board, play goes on from the better move
    game.rewind(fault ? ply - 1 : ply)
    if (fault) game.play(fault.better.uci)
  })
}
button('resign').onclick = () => {
  game.finish({ winner: other(game.settings.local ? game.turn : game.settings.player), reason: 'resignation' })
  sync()
  finish()
}
button('draw').onclick = () => {
  if (game.settings.online && drawOffered !== 'theirs') {
    drawOffered = 'mine'
    sendOnline({ t: 'draw', offer: true })
    say('You offered a draw. Your friend can accept it, or play on.')
    return sync()
  }
  if (againstComputer(game) && drawOffered !== 'theirs') return void offerDraw()
  agreeDraw()
}
$('moves').onclick = (e) => {
  const ply = (e.target as HTMLElement).closest('button')?.dataset.ply
  if (ply) look(Number(ply))
}
button('first').onclick = () => look(0)
button('earlier').onclick = () => look(shown() - 1)
button('later').onclick = () => look(shown() + 1)
button('latest').onclick = () => look(game.ply)
button('review').onclick = () => void startReview()
button('better').onclick = () => look(shown(), !improving)
button('analysis-open').onclick = () => {
  if (!review) return
  const names = { w: game.nameOf('w'), b: game.nameOf('b') }
  const pick = (ply: number) => {
    dialog('analysis').close()
    look(ply)
  }
  drawReport(dialog('analysis'), { review, history: game.history, first: game.first, number: game.opening().moveNumber(), names, pick })
  dialog('analysis').showModal()
}
/** The sign of the reviewed move on show, beside its stone, as at chess. */
function placeGoBadge(badge: HTMLElement, busy: boolean) {
  placeAim()
  if (letters.length) placeLetters()
  const g = go!
  const review = goReview()
  const at = goViewed ?? g.moves.length
  const m = review && !goImproving && !posing ? review.moves[at - 1] : undefined
  const p = m && m.move !== 'pass' ? g.parse(m.move) : null
  const spot = p !== null && !busy ? table.goban.onPage(p, table) : null
  badge.hidden = !spot
  if (!spot || !m) return
  if (badge.dataset.label !== m.label) {
    badge.replaceChildren(icon(m.label))
    badge.dataset.label = m.label
  }
  const place = `translate(${Math.round(spot.x)}px, ${Math.round(spot.y)}px)`
  if (badge.style.transform !== place) badge.style.transform = place
}
/** The sign of the move on show, beside the man that made it, while the camera and the men keep still. */
function placeBadge(busy: boolean) {
  const badge = $('badge')
  laySketch()
  if (go) return placeGoBadge(badge, busy)
  const ply = shown()
  const label = posing || improving || !review ? undefined : labelAt(ply)
  const move = label && game.history[ply - 1]
  const size = move && table.pieces.design.size[move.promotion ?? move.piece]
  const at = move && size && !busy ? table.onPage(move.to, size.h, size.r) : null
  badge.hidden = !at
  if (!at || !label) return
  if (badge.dataset.label !== label) {
    badge.replaceChildren(icon(label))
    badge.dataset.label = label
  }
  const place = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px)`
  if (badge.style.transform !== place) badge.style.transform = place
}
button('next-fault').onclick = () => {
  const all = lessons()
  // from the end of the game it starts again with the first one
  look((all.find((f) => f.ply > shown()) ?? all[0]).ply)
}
addEventListener('keydown', (e) => {
  if (!table || $('app').inert) return
  // a point can be typed at once, as a move at chess
  if (go && /^[a-hj-t]$/i.test(e.key) && !posing && !e.ctrlKey && !e.metaKey && !e.altKey && !document.querySelector('dialog[open]') && !(e.target as HTMLElement).closest?.('input, select, textarea')) {
    const typed = $<HTMLInputElement>('go-typed-move')
    if ($('go-typed').hidden || typed.disabled) return
    more.open = true
    return typed.focus()
  }
  if (go && go.moves.length && !posing && !e.ctrlKey && !e.metaKey && !e.altKey && !document.querySelector('dialog[open]') && !(e.target as HTMLElement).closest?.('input, select, textarea')) {
    // a lesson has no buttons to come back with, and waits for a move
    if (course()) return
    const at = goViewed ?? go.moves.length
    const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: go.moves.length }[e.key]
    if (to === undefined) return
    e.preventDefault()
    return goLook(to)
  }
  if (go || posing || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return
  if ((e.target as HTMLElement).closest?.('input, select, textarea')) return
  // a move can be typed at once: its first letter opens the place for it
  const typed = $<HTMLInputElement>('typed-move')
  if (/^[a-hNBRQKO0]$/.test(e.key) && !$('typed').hidden && !typed.disabled) {
    more.open = true
    return typed.focus()
  }
  if (course()) return
  const to = { ArrowLeft: shown() - 1, ArrowRight: shown() + 1, Home: 0, End: game.ply }[e.key]
  if (to === undefined) return
  e.preventDefault()
  look(to)
})
button('answer').onclick = () => {
  say(null)
  void reply()
}
button('pause').onclick = () => {
  setPaused(!paused)
  say(null)
  void reply()
}
button('pace').onclick = () => {
  hurried = !hurried
  button('pace').setAttribute('aria-pressed', String(hurried))
}
button('flip').onclick = () => {
  side = other(side)
  showRival()
  showGo(false)
  lookFrom(above)
}
let above = false
/**
 * The strip that the coach's card takes on a phone on its side, where it would lie on the board. It is left free all through a
 * game with a coach, so that the board stays where it is as the card comes and goes. A board is photographed without it.
 */
function besideCard(): number {
  if (portraying || siteTesting || !matchMedia('(max-height: 560px) and (orientation: landscape)').matches) return 0
  const due = go ? coachable(go) || !!tryingHere(go) : started && (chessCoach.here(game) || !!tryingMove())
  // the card ends where the button Menu does, which keeps clear of the notch
  return due ? 236 + 16 + innerWidth - ($('panel-toggle').getBoundingClientRect().right || innerWidth - 16) : 0
}
/** How far down the coach's card reaches on an upright phone. On most there is room for it over the board. */
function overCard(): number {
  if (portraying || siteTesting || !matchMedia('(max-width: 820px) and (orientation: portrait)').matches) return 0
  const card = [$('coach'), $('trying')].find((c) => !c.hidden)
  return card ? Math.round(card.getBoundingClientRect().bottom) : 0
}
let strip = 0
let covered = 0
/** Has the board make way for the card, or take the room back. */
function tendStrip() {
  if (!table || posing) return
  if (table.stage.inset() !== strip) lookFrom(above)
  else if (overCard() !== covered) {
    covered = overCard()
    table.stage.makeWay(performance.now())
  }
}
function lookFrom(top: boolean, animate = true) {
  above = top
  strip = table.stage.inset()
  covered = overCard()
  // in 2D there is one view, and the button brings it back after the board was slid and zoomed
  button('top').textContent = planned() ? 'Whole board' : above ? 'Seat view' : 'Top view'
  table.stage.view(side, above ? 'top' : 'seat', performance.now(), animate)
}
button('top').onclick = () => lookFrom(!planned() && !above)
/** Whether the board of the game on the table is seen in 2D; the site's test always has the scene as it was. */
const planned = () => !siteTesting && (go ? prefs.goView : prefs.chessView) === '2d'
/** Has the table show the game in 2D or 3D, as chosen for it; `lookFrom` then takes the view there. Resolves once the men are changed. */
function showPlan(): Promise<void> {
  if (!table) return Promise.resolve()
  const plan = planned()
  document.body.classList.toggle('plan', plan)
  const b = button('view')
  b.textContent = plan ? '3D' : '2D'
  b.title = plan ? 'The board as it stands on the table' : 'The board from straight above: drag to slide it, scroll or pinch to zoom'
  for (const name of ['chess', 'go'] as const) document.querySelector<HTMLInputElement>(`input[name="${name}-view"][value="${prefs[`${name}View`] === '2d' ? '2d' : '3d'}"]`)!.checked = true
  showLead()
  // without the figures the men stay as they are, seen from above
  return table.setPlan(plan ? { figures: figureSet(), plain: isPlain(prefs.plain) ? prefs.plain : undefined, bare: prefs.goBare } : null).catch((e) => console.warn(`The figures of the 2D board could not be loaded: ${e instanceof Error ? e.message : e}`))
}
const figureSet = () => (isFigureSet(prefs.figures) ? prefs.figures : 'staunty')
function chooseView(of: 'chess' | 'go', view: string) {
  prefs[`${of}View`] = view === '2d' ? '2d' : '3d'
  savePrefs()
  if (!table || (of === 'go') !== !!go) return
  void showPlan()
  // the chess clock has no face from above
  showClocks()
  showGo(false)
  lookFrom(false)
}

// ---- arrows and rings drawn in 2D ---------------------------------------------------
const sketch = new SketchLayer(document.querySelector<SVGSVGElement>('#sketch')!)
/** the position they were drawn on: another one begins clean */
let sketched = ''
const sketchKey = () => (go ? `go ${go.size} ${goImproving} ${shownKey(go)}` : `chess ${improving} ${position().chess.fen()}`)
/** Keeps the layer over the board, which slides and turns under it. */
function laySketch() {
  if (!planned()) return
  if (go) {
    const n = go.size
    const [o, a, b] = [0, n - 1, n * (n - 1)].map((p) => table.goban.onPage(p, table, true))
    if (o && a && b) sketch.lay(n, o, a, b)
  } else sketch.lay(8, table.middle('a1'), table.middle('h1'), table.middle('a8'))
}
function tendSketch() {
  if (sketched !== sketchKey()) setSketch([])
}
function setSketch(shapes: Shape[], next: Shape | null = null) {
  sketched = sketchKey()
  sketch.show(shapes, next)
  button('arrows-clear').hidden = !shapes.length
}
const drawing = () => button('arrows').getAttribute('aria-pressed') === 'true'
button('arrows').onclick = () => {
  button('arrows').setAttribute('aria-pressed', String(!drawing()))
  if (drawing()) openPanel(false)
}
button('arrows-clear').onclick = () => setSketch([])
/** the pointer that draws, and where it began */
let pencil: { id: number; from: number } | null = null
/** where a click of the left button began, which wipes the drawing away unless it slides the board */
let wipe: { x: number; y: number } | null = null
// before the table and the camera hear of it
document.addEventListener(
  'pointerdown',
  (e) => {
    if (e.target !== $('scene') || !planned() || posing) return
    const right = e.pointerType === 'mouse' && e.button === 2
    if (pencil) {
      // a second finger is no part of a drawing
      if (e.pointerId !== pencil.id) (pencil = null), setSketch(sketch.shapes)
      return e.stopPropagation()
    }
    if (!right && !(drawing() && e.button === 0)) {
      wipe = e.button === 0 && e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY } : null
      return
    }
    e.stopPropagation()
    laySketch()
    const from = sketch.at(e.clientX, e.clientY)
    if (from === null) return
    pencil = { id: e.pointerId, from }
    setSketch(sketch.shapes, { from, to: from })
  },
  { capture: true },
)
document.addEventListener('pointermove', (e) => {
  if (e.pointerId !== pencil?.id) return
  const to = sketch.at(e.clientX, e.clientY)
  sketch.show(sketch.shapes, to === null ? null : { from: pencil.from, to })
})
document.addEventListener('pointerup', (e) => {
  if (wipe && sketch.shapes.length && Math.hypot(e.clientX - wipe.x, e.clientY - wipe.y) < 5) setSketch([])
  wipe = null
  if (e.pointerId !== pencil?.id) return
  const to = sketch.at(e.clientX, e.clientY)
  setSketch(to === null ? sketch.shapes : toggled(sketch.shapes, { from: pencil.from, to }))
  pencil = null
})
document.addEventListener('pointercancel', (e) => {
  if (e.pointerId === pencil?.id) (pencil = null), setSketch(sketch.shapes)
})
$('scene').addEventListener('contextmenu', (e) => e.preventDefault())

/** a diagram wears the plain board chosen for 2D, or the brown of printed ones */
const diagramColours = () => {
  const { dark, light } = PLAINS[isPlain(prefs.plain) ? prefs.plain : 'brown']
  return { dark: `rgb(${dark[0]})`, light: `rgb(${light[0]})` }
}
/** The position on show as a clean picture, in 2D or 3D. */
async function saveDiagram() {
  const place = (s: string) => (Number(s[1]) - 1) * 8 + s.charCodeAt(0) - 97
  const shapes = planned() ? sketch.shapes : []
  let picture: HTMLCanvasElement
  if (go) {
    if (!goOnShow) return
    picture = drawGo({ size: go.size, ...goOnShow, turned: side === 'b', shapes, lettered: lettered(go) })
  } else {
    const { chess, last } = position()
    const men = new Map(chess.board().flat().flatMap((m) => (m ? [[place(m.square), m.color + m.type] as const] : [])))
    const drawn = new Map([...(await figures(figureSet()))].map(([name, t]) => [name, t.image as HTMLCanvasElement] as const))
    picture = drawChess({ men, figures: drawn, last: prefs.lastMove && last ? [place(last.from), place(last.to)] : [], turned: side === 'b', shapes, lettered: prefs.coordinates, colours: diagramColours() })
  }
  const file = await new Promise<Blob | null>((done) => picture.toBlob(done, 'image/png'))
  if (!file) throw new Error('The picture could not be made')
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: go ? `go-diagram-${goViewed ?? go.moves.length}.png` : `chess-diagram-${shown()}.png` })
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
}
button('diagram-save').onclick = () => void saveDiagram().catch((e) => (console.error(e), rule('The diagram could not be made. Check the connection and try again.')))

button('view').onclick = () => chooseView(go ? 'go' : 'chess', planned() ? '3d' : '2d')
for (const of of ['chess', 'go'] as const) document.querySelectorAll<HTMLInputElement>(`input[name="${of}-view"]`).forEach((i) => (i.onchange = () => chooseView(of, i.value)))
button('panel-toggle').onclick = () => openPanel(!$('panel').classList.contains('open'))
button('settings-open').onclick = () => {
  // on a small screen the board stands over the settings, so that what is chosen can be seen
  openPanel(false)
  openSettings()
}
/** Settings show the choices for the game on the table; over the main menu, where there is none yet, for either. */
function openSettings() {
  $('settings-games').hidden = !!table
  // there is no game on show to copy or save
  $('settings-files').hidden = !table
  if (!table) {
    document.querySelector<HTMLInputElement>(`input[name="settings-game"][value="${prefs.game === 'go' ? 'go' : 'chess'}"]`)!.checked = true
    settingsFor()
  }
  dialog('settings').showModal()
}
/** The choices are told apart by the page's `go`, which nothing else goes by while there is no board; it is taken off as Settings closes. */
const settingsFor = () => document.body.classList.toggle('go', chosen('settings-game') === 'go')
document.querySelectorAll<HTMLInputElement>('input[name="settings-game"]').forEach((i) => (i.onchange = settingsFor))
// The rules, with what they say of the position on the board
button('rules-open').onclick = () => {
  openPanel(false)
  if (go) {
    listFacts($('go-rules-now'), goFacts(go))
    return dialog('go-rules-aide').showModal()
  }
  showRules()
  dialog('rules').showModal()
}
function listFacts(where: HTMLElement, facts: Fact[]) {
  where.replaceChildren(
    ...facts.map((f) => {
      const p = document.createElement('p')
      p.classList.toggle('urgent', !!f.urgent)
      p.append(Object.assign(document.createElement('strong'), { textContent: `${f.title}.` }), ` ${f.text}`)
      return p
    }),
  )
}
function showRules() {
  const { chess } = position()
  listFacts($('rules-now'), factsOf(chess, game.history.slice(0, shown())))
  const man = MOVES[chosen('man') as keyof typeof MOVES]
  $('rules-man').textContent = `${man.how} ${man.more}`
  $('rules-worth').textContent = `${man.worth}.`
}
document.querySelectorAll<HTMLInputElement>('input[name="man"]').forEach((i) => (i.onchange = showRules))
const explainRules = $<HTMLInputElement>('explain-rules')
explainRules.checked = prefs.rules
explainRules.onchange = () => {
  prefs.rules = explainRules.checked
  savePrefs()
}
// Settings in four parts, one on show at a time; the arrow keys go from one to the next
const tabs = [...document.querySelectorAll<HTMLButtonElement>('#settings-tabs button')]
function showTab(tab: HTMLButtonElement) {
  for (const t of tabs) {
    t.setAttribute('aria-selected', String(t === tab))
    t.tabIndex = t === tab ? 0 : -1
    $(t.getAttribute('aria-controls')!).hidden = t !== tab
  }
  dialog('settings').scrollTop = 0
}
for (const [i, t] of tabs.entries()) {
  t.onclick = () => showTab(t)
  t.onkeydown = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const next = tabs[(i + step + tabs.length) % tabs.length]
    showTab(next)
    next.focus()
  }
}
showTab(tabs[0])
const more = $<HTMLDetailsElement>('more')
more.open = prefs.more
more.ontoggle = () => {
  if (more.open === prefs.more) return
  prefs.more = more.open
  savePrefs()
}

$('typed').addEventListener('submit', (e) => {
  e.preventDefault()
  const input = $<HTMLInputElement>('typed-move')
  const text = input.value.trim()
  if (!text || !game.playersTurn) return
  const plain = (s: string) => s.replace(/[+#x=-]/g, '').replace(/0/g, 'O').toLowerCase()
  const all = game.chess.moves({ verbose: true })
  // exact notation first: "bxc3" and "Bxc3" are different moves
  const m = all.find((x) => x.san.replace(/[+#]/g, '') === text.replace(/[+#]/g, '')) ?? all.find((x) => x.lan === text.toLowerCase().replace(/[-=]/g, '')) ?? all.find((x) => plain(x.san) === plain(text))
  input.classList.toggle('wrong', !m)
  input.setAttribute('aria-invalid', String(!m))
  if (!m) return rule((prefs.rules && whyNotTyped(game.chess, text)) || `${text} is not a legal move here.`)
  input.value = ''
  if (tryingMove()) return void tryMove(m.lan)
  perform(m.lan)
  void reply()
})

const showEval = $<HTMLInputElement>('show-eval')
showEval.checked = prefs.evaluation
showEval.onchange = () => {
  prefs.evaluation = showEval.checked
  savePrefs()
  evaluate()
}
const soft = $<HTMLInputElement>('soft')
soft.checked = prefs.soft
soft.onchange = () => {
  prefs.soft = soft.checked
  savePrefs()
  table?.stage.setSoft(prefs.soft)
}
const effort = $<HTMLInputElement>('effort')
effort.checked = prefs.effort
effort.onchange = () => {
  prefs.effort = effort.checked
  savePrefs()
}
// a phone does none of it, whatever is chosen
$('effort-choice').hidden = !worksHard()
const shadows = $<HTMLInputElement>('shadows')
shadows.checked = prefs.shadows
shadows.onchange = () => {
  prefs.shadows = shadows.checked
  savePrefs()
  table?.stage.setShadows(prefs.shadows)
}
const showClock = $<HTMLInputElement>('show-clock')
showClock.checked = prefs.clock
showClock.onchange = () => {
  prefs.clock = showClock.checked
  savePrefs()
  showClocks()
}
const showLoose = $<HTMLInputElement>('show-loose')
showLoose.checked = prefs.loose
showLoose.onchange = () => {
  prefs.loose = showLoose.checked
  savePrefs()
  refreshMarks()
}
const lastMove = $<HTMLInputElement>('last-move')
lastMove.checked = prefs.lastMove
lastMove.onchange = () => {
  prefs.lastMove = lastMove.checked
  savePrefs()
  refreshMarks()
  showGo(false)
}
const sound = $<HTMLInputElement>('sound')
sound.checked = prefs.sound
setSound(prefs.sound)
sound.onchange = () => {
  prefs.sound = sound.checked
  setSound(sound.checked)
  savePrefs()
}
/** Fills a group of settings with one button for each thing to choose from, with a sample of its colours where it has some. */
function offer(group: string, name: string, choices: [value: string, label: string, sample?: string][], current: string, pick: (value: string) => void) {
  for (const [value, text, sample] of choices) {
    const label = document.createElement('label')
    const input = Object.assign(document.createElement('input'), { type: 'radio', name, value, checked: value === current })
    input.onchange = () => pick(value)
    const words = Object.assign(document.createElement('span'), { textContent: text })
    if (sample) {
      const i = Object.assign(document.createElement('i'), { className: 'sample' })
      i.style.background = sample
      words.prepend(i)
    }
    label.append(input, words)
    $(group).append(label)
  }
}
for (const [i, side, name] of [[0, 'w', 'white-wood'], [1, 'b', 'black-wood']] as const)
  offer(`${name}s`, name, Object.entries(TIMBERS).filter(([, t]) => t.side === side).map(([value, t]) => [value, t.name, `linear-gradient(100deg, ${t.early}, ${t.streak} 55%, ${t.late})`]), timbers()[i], () => {
    prefs.set = `${chosen('white-wood')}/${chosen('black-wood')}`
    savePrefs()
    table?.setTimbers(...timbers())
  })
// a page has the 3D scene or it does not, as the go network's place asks: the other kind is loaded once Settings is closed, with the game kept
dialog('settings').addEventListener('close', () => {
  // over the main menu no page is made yet: the choice made there decides which it will be
  if (!table) return document.body.classList.remove('go')
  const wanted = pageFor(go)
  if (!go || go.settings.online || wanted === page) return
  keepGo()
  const why = 'the graphics card was chosen for go, or given up'
  if (goOnly) reloadFor(why)
  else void (wanted === 'flat' ? takePictures(go) : Promise.resolve()).finally(() => void handOver(why))
})
offer('go-woods', 'go-wood', Object.entries(GO_WOODS).map(([value, w]) => [value, w.name]), prefs.goWood, (value) => {
  prefs.goWood = value
  savePrefs()
  if (go) dressGo()
})
offer('go-stones', 'go-stone', Object.entries(GO_STONES).map(([value, w]) => [value, w.name]), prefs.goStones, (value) => {
  prefs.goStones = value
  savePrefs()
  if (go) dressGo()
})
offer('go-stands', 'go-stand', Object.entries(GO_STANDS).map(([value, w]) => [value, w.name]), prefs.goStand, (value) => {
  prefs.goStand = value
  savePrefs()
  // another board: its stones are set out again, and the view fits it
  if (go && dressGo()) {
    showGo(false)
    lookFrom(above)
  }
})
offer('figure-sets', 'figure-set', Object.entries(FIGURES).map(([value, f]) => [value, f.name]), prefs.figures, (value) => {
  prefs.figures = value
  savePrefs()
  if (!go) void showPlan()
})
offer('plain-boards', 'plain-board', [['wood', 'As in 3D'], ...Object.entries(PLAINS).map(([value, b]): [string, string, string] => [value, b.name, `conic-gradient(rgb(${b.dark[0]}) 25%, rgb(${b.light[0]}) 0 50%, rgb(${b.dark[0]}) 0 75%, rgb(${b.light[0]}) 0)`])], prefs.plain, (value) => {
  prefs.plain = value
  savePrefs()
  if (!go) void showPlan()
})
const goBare = $<HTMLInputElement>('go-bare')
goBare.checked = prefs.goBare
goBare.onchange = () => {
  prefs.goBare = goBare.checked
  savePrefs()
  if (!go || !table) return
  void showPlan()
  showGo(false)
  lookFrom(false)
}
offer('go-bowls', 'go-bowl', Object.entries(GO_BOWLS).map(([value, w]) => [value, w.name]), prefs.goBowls, (value) => {
  prefs.goBowls = value
  savePrefs()
  if (go) dressGo()
})
document.querySelectorAll<HTMLInputElement>('input[name="go-wear"]').forEach((i) => {
  i.checked = i.value === prefs.goWear
  i.onchange = () => {
    prefs.goWear = i.value
    savePrefs()
    if (go) dressGo()
  }
})
function setDesign(name: DesignName): Promise<void> | undefined {
  return table?.setDesign(name).catch((e) => {
    console.warn(e)
    if (name === design()) say('These pieces could not be downloaded. Check the connection, then choose them again.')
  })
}
offer('designs', 'design', Object.entries(DESIGNS).map(([value, d]) => [value, d.name]), design(), (value) => {
  prefs.design = value
  savePrefs()
  setOnly()
  void setDesign(design())
})
offer('boards', 'board', Object.entries(BOARDS).map(([value, b]) => [value, b.name, `conic-gradient(rgb(${b.dark[0]}) 25%, rgb(${b.light[0]}) 0 50%, rgb(${b.dark[0]}) 0 75%, rgb(${b.light[0]}) 0)`]), veneers(), (value) => {
  prefs.board = value
  savePrefs()
  woodOnly()
  table?.setBoard(boardLook())
})
woodOnly()
setOnly()
const coordinates = $<HTMLInputElement>('coordinates')
coordinates.checked = prefs.coordinates
coordinates.onchange = () => {
  prefs.coordinates = coordinates.checked
  savePrefs()
  table?.setBoard(boardLook())
}
const goCoordinates = $<HTMLInputElement>('go-coordinates')
goCoordinates.checked = prefs.goCoordinates
goCoordinates.onchange = () => {
  prefs.goCoordinates = goCoordinates.checked
  savePrefs()
  if (go) dressGo()
}
const goAtari = $<HTMLInputElement>('go-atari')
goAtari.checked = prefs.goAtari
goAtari.onchange = () => {
  prefs.goAtari = goAtari.checked
  savePrefs()
  if (go) showGo(false)
}
const goNames = $<HTMLInputElement>('go-names')
goNames.checked = prefs.goNames
goNames.onchange = () => {
  prefs.goNames = goNames.checked
  savePrefs()
  if (go) showGo(false)
}
const goAim = $<HTMLInputElement>('go-aim')
goAim.checked = prefs.goAim
goAim.onchange = () => {
  prefs.goAim = goAim.checked
  savePrefs()
  aimAt(null)
}
const goNumbers = $<HTMLInputElement>('go-numbers')
goNumbers.checked = prefs.goNumbers
goNumbers.onchange = () => {
  prefs.goNumbers = goNumbers.checked
  savePrefs()
  if (go) showGo(false)
}
const goShowMoves = $<HTMLInputElement>('go-show-moves')
goShowMoves.checked = prefs.goMoves
goShowMoves.onchange = () => {
  prefs.goMoves = goShowMoves.checked
  savePrefs()
  if (go) showGo(false)
}
/** Two-way choices about the pieces and the board. */
const looks = {
  condition: () => table?.setWear(prefs.condition === 'worn'),
  knights: (animate = true) => table?.pieces.setKnights(prefs.knights === 'king', animate),
  border: () => table?.setBoard(boardLook()),
  lacquer: () => table?.setBoard(boardLook()),
}
for (const name of ['condition', 'knights', 'border', 'lacquer'] as const)
  document.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`).forEach((i) => {
    i.checked = i.value === prefs[name]
    i.onchange = () => {
      prefs[name] = i.value
      savePrefs()
      looks[name]()
    }
  })
function setBackdrop(name: BackdropName) {
  if (!table) return
  table.setBackdrop(name).then(
    () => name === backdrop() && document.body.classList.toggle('pale', !!BACKDROPS[name].pale),
    (e) => {
      console.warn(e)
      if (name !== backdrop()) return
      const sorry = 'This room could not be downloaded. Check the connection, then choose it again.'
      if (posing) $('photo-note').textContent = sorry
      else say(sorry)
    },
  )
}
const backdrop = (): BackdropName => (isBackdrop(prefs.backdrop) ? prefs.backdrop : 'blue')
const ROOM_LIGHT = { day: 'linear-gradient(#b9b48f, #4b3324)', evening: 'linear-gradient(#e09a48, #3a1c0f)' }
const backdrops = Object.entries(BACKDROPS).map(([value, b]): [string, string, string] => [value, b.name, b.colour ? `#${b.colour.getHexString()}` : ROOM_LIGHT[b.room]])
offer('backdrops', 'backdrop', backdrops, backdrop(), pickBackdrop)
for (const [value, name] of backdrops) $('photo-backdrop').append(new Option(name, value))
/** Settings and photo mode offer the same choice. */
function pickBackdrop(value: string) {
  prefs.backdrop = value
  savePrefs()
  document.querySelector<HTMLInputElement>(`input[name="backdrop"][value="${value}"]`)!.checked = true
  setBackdrop(backdrop())
}
function setSurface(name: SurfaceName) {
  table?.setSurface(name).catch((e) => {
    console.warn(e)
    if (name === surface()) say('This table could not be downloaded. Check the connection, then choose it again.')
  })
}
const surface = (): SurfaceName => (isSurface(prefs.surface) ? prefs.surface : 'background')
offer('surfaces', 'surface', Object.entries(SURFACES).map(([value, t]: [string, Surface]) => [value, t.name, t.file && (t.sample ?? `#${t.tint.toString(16).padStart(6, '0')}`)]), surface(), (value) => {
  prefs.surface = value
  savePrefs()
  setSurface(surface())
})

// ---- photo mode -------------------------------------------------------------------
let posing = false
const select = (id: string) => $<HTMLSelectElement>(id)
const photoHelp = () => {
  const touch = matchMedia('(pointer: coarse)').matches
  if (planned()) return `Drag to shift, ${touch ? 'pinch' : 'scroll'} to come closer.`
  return touch ? 'Drag to turn, pinch to come closer, move two fingers to shift.' : 'Drag to turn, scroll to come closer, drag with the right button to shift.'
}
const shape = () => (select('photo-shape').value === 'screen' ? innerWidth / innerHeight : Number(select('photo-shape').value))
function showFrame() {
  $('photo').style.setProperty('--shape', String(shape()))
  $('photo-frame').classList.toggle('whole', select('photo-shape').value === 'screen')
}
function openPhoto(on: boolean) {
  if (table.stage.exposing) return
  posing = on
  $('photo').hidden = !on
  $('app').hidden = on
  openPanel(false)
  if (go) table.goban.hover(null, 'b')
  table.pose(on)
  if (!on) {
    if (go) goTurnBoard()
    else turnBoard()
    return button('photo-open').focus()
  }
  select('photo-backdrop').value = backdrop()
  $('photo-note').textContent = photoHelp()
  showFrame()
  button('photo-save').focus()
}
async function savePhoto() {
  if (table.stage.exposing) return
  const controls = document.querySelectorAll<HTMLButtonElement | HTMLSelectElement>('#photo-bar button, #photo-bar select')
  const note = $('photo-note')
  controls.forEach((c) => (c.disabled = true))
  table.stage.controls.enabled = false
  $('photo-frame').hidden = true
  try {
    const picture = await table.stage.photograph(shape(), Number(select('photo-size').value) * 1e6, (f) => (note.textContent = `Exposing… ${Math.round(f * 100)}%`))
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(picture), download: go ? `go-move-${go.moves.length}.png` : `staunton-move-${shown()}.png` })
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
    note.textContent = 'Saved to your downloads.'
  } catch (e) {
    console.error(e)
    note.textContent = 'The image could not be made. Try the smaller size.'
  } finally {
    controls.forEach((c) => (c.disabled = false))
    table.stage.controls.enabled = true
    $('photo-frame').hidden = false
  }
}
button('photo-open').onclick = () => openPhoto(true)
button('photo-close').onclick = () => openPhoto(false)
select('photo-shape').onchange = showFrame
select('photo-backdrop').onchange = () => pickBackdrop(select('photo-backdrop').value)
$('photo-bar').addEventListener('submit', (e) => {
  e.preventDefault()
  void savePhoto()
})
addEventListener('resize', () => posing && showFrame())
addEventListener('keydown', (e) => e.key === 'Escape' && posing && openPhoto(false))

const copy = (id: string, text: () => string) => {
  const b = button(id)
  const label = b.textContent
  b.onclick = async () => {
    const ok = await navigator.clipboard.writeText(text()).then(() => true, () => false)
    b.textContent = ok ? 'Copied' : 'Copying was blocked'
    setTimeout(() => (b.textContent = label), 1600)
  }
}
copy('copy-pgn', () => game.pgn())
copy('copy-fen', () => position().chess.fen())
copy('copy-sgf', () => go?.sgf() ?? '')
/** Hands over the go game as an SGF file, which any go program opens. */
function saveSgf() {
  if (!go) return
  const day = new Date().toISOString().slice(0, 10)
  const file = new Blob([go.sgf()], { type: 'application/x-go-sgf' })
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: `go-${go.size}x${go.size}-${day}.sgf` })
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
}
button('save-sgf').onclick = saveSgf
button('go-save').onclick = saveSgf
button('save-pgn').onclick = button('save-game').onclick = () => saveFile(`chess-${new Date().toISOString().slice(0, 10)}.pgn`, game.pgn(), 'application/x-chess-pgn')

button('go-review-start').onclick = () => void startGoReview()
button('go-explain').onclick = () => void explainGo()
button('go-suggest').onclick = () => void suggestGo()
button('go-try').onclick = () => {
  const g = go
  if (!g) return
  trying = tryingHere(g) ? null : { g, key: movesKey(g), shown: null }
  // on a small screen the menu would lie over the board
  if (trying) openPanel(false)
  aimAt(null)
  showGo(false)
}
button('go-estimate').onclick = () => {
  goEstimateOn = !goEstimateOn
  showGo(false)
}
$('go-moves').onclick = (e) => {
  const ply = (e.target as HTMLElement).closest('button')?.dataset.ply
  if (ply) goLook(Number(ply))
}
button('go-first').onclick = () => goLook(0)
button('go-prev').onclick = () => goLook((goViewed ?? go?.moves.length ?? 0) - 1)
button('go-next').onclick = () => goLook((goViewed ?? go?.moves.length ?? 0) + (goImproving ? 0 : 1))
button('go-latest').onclick = () => goLook(go?.moves.length ?? 0)
button('go-play-on').onclick = goPlayOn
button('go-better').onclick = () => {
  goImproving = !goImproving
  showGo(true)
}
button('go-next-fault').onclick = () => {
  const g = go
  const review = goReview()
  if (!g || !review) return
  const all = goLessons(g, review)
  const at = goViewed ?? g.moves.length
  // from the end of the game it starts again with the first one
  goLook(all.find((i) => i > at) ?? all[0])
}
button('go-pace').onclick = () => {
  goHurried = !goHurried
  if (go) showGo(false)
}
$('go-typed').addEventListener('submit', (e) => {
  e.preventDefault()
  const input = $<HTMLInputElement>('go-typed-move')
  const g = go
  const text = input.value.trim()
  if (!g || !text) return
  const p = /^pass$/i.test(text) ? 'pass' : g.parse(text)
  const before = g.moves.length
  let taken = false
  if (p === 'pass') button('go-pass').click()
  else if (p !== null) taken = playStone(p)
  const ok = taken || g.moves.length > before
  if (p === null) say(`There is no point ${text.toUpperCase()} on a board of ${g.size} lines.`)
  input.classList.toggle('wrong', !ok)
  if (ok) input.value = ''
})
button('go-analysis').onclick = () => {
  const g = go
  const review = goReview()
  if (!g || !review) return
  const names = { b: g.settings.names?.b ?? 'Black', w: g.settings.names?.w ?? 'White' }
  drawGoReport(dialog('analysis'), {
    review,
    names,
    pick: (at) => {
      dialog('analysis').close()
      goLook(at)
    },
  })
  dialog('analysis').showModal()
}
button('go-pass').onclick = () => {
  tendGoClock()
  if (!go || go.counting || go.result || computerToPlay(go) || !myGoTurn(go) || answering === go) return
  const g = go
  if (g.settings.capture) return rule('Nobody passes in capture go: play a stone.')
  const who = g.turn
  g.play('pass')
  sendOnline({ t: 'move', ply: g.moves.length - 1, move: 'pass', time: g.clock?.save() })
  say(g.counting ? null : passed(g, who))
  showGo(false)
  goTurnBoard()
  if (!g.counting) return void goReply()
  if (g.settings.computer) void markDead(g)
  else openPanel(true)
}
button('go-pause').onclick = () => {
  if (!go || !watching(go)) return
  goPaused = !goPaused
  if (goPaused) goThinking = null
  showGo(false)
  goReply()
}
button('go-back').onclick = () => {
  if (go?.settings.online || !go?.undo()) return
  goThinking = null
  // a watched game stops to be looked at; against the computer, back to the player's own turn
  if (watching(go)) goPaused = true
  else while (computerToPlay(go) && go.moves.length) go.undo()
  say(null)
  showGo(false)
  goTurnBoard()
  goReply()
}
button('go-resign').onclick = () => {
  if (!go || go.result) return
  const online = go.settings.online
  go.resign(online ? online.me : rankFor(go, go.turn) ? otherStone(go.turn) : go.turn)
  if (online && go.result) sendOnline({ t: 'over', result: go.result })
  say(null)
  showGo(false)
  openPanel(true)
}
button('go-resume').onclick = () => {
  if (go?.settings.online) {
    if (!go.counting || !connected()) return
    agreed = { mine: null, theirs: null }
    sendOnline({ t: 'resume' })
  }
  go?.resume()
  showGo(false)
  goReply()
}
button('go-done').onclick = () => {
  if (!go?.counting) return
  if (go.settings.online) {
    const dead = go.save().dead
    agreed.mine = deadKey(dead)
    sendOnline({ t: 'agree', dead })
    return settle(go)
  }
  go.agree()
  showGo(false)
  openPanel(true)
}

// ---- online ---------------------------------------------------------------------
/** the connection to a friend's browser, while there is one or one is being made, and the game it is for */
let peer: Link | null = null
let peerFor: string | null = null
/** this side sent the invitation: when the two copies of a game cannot be put together, the inviter's stands */
let hosting = false
/** the invitation this page answered, whose game is set up once the friend connects */
let pendingInvite: Invite | null = null
/** a draw or a rematch offered and not yet answered, by this side or the friend */
let drawOffered: 'mine' | 'theirs' | null = null
let rematchOffered: 'mine' | 'theirs' | null = null
/** go: the dead stones each side has said it agrees to, as `deadKey` writes them */
let agreed: { mine: string | null; theirs: string | null } = { mine: null, theirs: null }
const NO_ROUTE =
  'Your two pages could not reach each other, directly or through the message brokers. Check that both devices are online, or try again on another network, such as Wi-Fi at home.'

/** the online game on the table, chess or go, if it is one */
const onlineId = (): string | null => (go ? go.settings.online?.id : started ? game.settings.online?.id : undefined) ?? null
/** the friend is there to play: connected, and answering */
const connected = () => !!peer?.reachable && peerFor === onlineId()
/** said while the line is open, even when the friend is not answering: the channel delivers it once they are */
const sendOnline = (m: Message) => !!peer?.open && peerFor === onlineId() && peer.send(m)
/** the channel is open, but the friend's browser has stopped answering for now */
const interrupted = () => !!peer?.open && !peer.reachable && peerFor === onlineId()
const refresh = () => (go ? showGo(false) : sync())
function onlineStatus(text: string, wrong = false) {
  $('online-status').textContent = text
  $('online-status').classList.toggle('wrong', wrong)
}

/** Ends the connection, as when its game leaves the table. */
function hangUp() {
  const p = peer
  peer = null
  peerFor = null
  drawOffered = rematchOffered = null
  agreed = { mine: null, theirs: null }
  p?.close()
}
/** Keeps the panel in step with the connection; a chess game waits, its clocks stopped, while the friend is away. */
function showOnline() {
  const id = onlineId()
  if (!go) {
    const away = !!id && !connected()
    if (away !== game.away) {
      game.away = away
      if (away) game.pause()
      else game.resume()
    }
  }
  $('online-bar').hidden = !id
  if (!id) return
  const over = go ? !!go.result : !!game.result
  const calling = !!peer && peerFor === id && !peer.open
  $('online-state').textContent = connected()
    ? 'Connected to your friend.'
    : interrupted()
      ? 'Your friend’s connection is interrupted. The game waits, its clocks stopped, until it comes back.'
      : calling
        ? 'Waiting for your friend to connect…'
        : 'Not connected to your friend.'
  // an interruption that will not end can be cut short with a new invitation
  button('online-reconnect').hidden = connected() || calling
  button('rematch').hidden = !over || !connected()
  button('rematch').textContent = rematchOffered === 'mine' ? 'Rematch offered' : rematchOffered === 'theirs' ? 'Accept rematch' : 'Rematch'
  button('rematch').disabled = rematchOffered === 'mine'
}

/** The game on the table as an invitation: a new game, or the same one again to reconnect to it. */
function inviteFor(): Invite | null {
  const online = go?.settings.online
  if (go && online) {
    const { size, scoring, komi, setup, first, handicap, time } = go.settings
    return { game: 'go', id: online.id, host: online.me, settings: { size, scoring, komi, setup, first, handicap, time } }
  }
  const s = game.settings
  return !go && started && s.online ? { game: 'chess', id: s.online.id, host: s.player, time: s.time, start: s.start } : null
}
const invitedOdds = (start?: string) => {
  const o = oddsOf(start)
  return o ? ` in which ${o.side === 'w' ? 'White' : 'Black'} plays without a ${o.what}` : start ? ' from a position of its own' : ''
}
function describeInvite(i: Invite, mine: boolean): string {
  const me = i.host === (mine ? 'w' : 'b') ? 'White' : 'Black'
  const what =
    i.game === 'chess'
      ? `chess${invitedOdds(i.start)}, ${i.time ? `${i.time.minutes}+${i.time.increment} on the clock` : 'with no clock'}`
      : `go on a ${i.settings.size}×${i.settings.size} board, ${i.settings.scoring} counting, ${i.settings.handicap ? `${i.settings.handicap} handicap stones` : `komi ${i.settings.komi}`}, ${i.settings.time ? describeTime(i.settings.time) : 'with no clock'}`
  return `${mine ? 'A game of' : 'Your friend invites you to a game of'} ${what}. You play ${me}.`
}

/** Sends an invitation for the game on the table, and connects once the friend's reply is pasted. */
async function invite() {
  const inv = inviteFor()
  if (!inv) return
  hangUp()
  hosting = true
  pendingInvite = null
  const d = dialog('online')
  d.className = 'host'
  $('online-what').textContent = describeInvite(inv, true)
  const link = $<HTMLInputElement>('online-link')
  link.value = ''
  $<HTMLTextAreaElement>('online-reply').value = ''
  button('online-copy-link').disabled = true
  button('online-share-link').hidden = true
  onlineStatus('')
  d.showModal()
  showOnline()
  try {
    const { link: p, sdp, room } = await Link.host()
    if (!d.open || onlineId() !== inv.id) return p.close()
    listen(p, inv.id)
    // the reply comes through the room by itself, and is taken as if pasted
    p.onanswer = (code) => void takeReply(code)
    lastCall = newId()
    link.value = `${location.href.split('#')[0]}#join=${await encode({ v: ONLINE_VERSION, sdp, invite: inv, room, call: lastCall })}`
    button('online-copy-link').disabled = false
    button('online-share-link').hidden = !navigator.share
    showOnline()
  } catch (e) {
    onlineStatus(`No invitation could be made here (${(e as Error).message}).`, true)
  }
}
let answered: Link | null = null
/** the invitation this page sent last, which the reply must answer */
let lastCall = ''
$<HTMLTextAreaElement>('online-reply').oninput = (e) => void takeReply((e.target as HTMLTextAreaElement).value)
async function takeReply(text: string) {
  const p = peer
  const id = peerFor
  if (!text.trim() || !p || !id || p.open || answered === p) return
  try {
    const a = await readAnswer(text, id, lastCall)
    if (peer !== p || answered === p) return
    answered = p
    onlineStatus('Connecting…')
    await p.accept(a.sdp)
    // a connection is made in a few seconds, or not at all
    setTimeout(() => peer === p && !p.open && onlineStatus(NO_ROUTE, true), 30_000)
  } catch (e) {
    if (peer !== p) return
    // the connection still waits for an answer, so a good code pasted next can still make it
    if (p.waiting) answered = null
    onlineStatus((e as Error).message, true)
  }
}

/** A page opened from an invitation: says what it is for, and answers it once accepted. */
async function answerInvite(link: string) {
  const d = dialog('online')
  d.className = 'guest asking'
  $('online-what').textContent = ''
  onlineStatus('')
  button('online-accept').hidden = false
  d.showModal()
  let offer: Offer
  try {
    offer = await readOffer(link)
  } catch (e) {
    button('online-accept').hidden = true
    return onlineStatus((e as Error).message, true)
  }
  $('online-what').textContent = describeInvite(offer.invite, false)
  button('online-accept').onclick = async () => {
    d.classList.remove('asking')
    const answer = $<HTMLInputElement>('online-answer')
    answer.value = ''
    button('online-copy-answer').disabled = true
    button('online-share-answer').hidden = true
    try {
      hangUp()
      const { link: p, sdp } = await Link.join(offer.sdp, offer.room)
      if (!d.open) return p.close()
      hosting = false
      pendingInvite = offer.invite
      listen(p, offer.invite.id)
      answer.value = await encode({ v: ONLINE_VERSION, sdp, id: offer.invite.id, call: offer.call })
      p.answer(answer.value)
      button('online-copy-answer').disabled = false
      button('online-share-answer').hidden = !navigator.share
      onlineStatus('Connecting to your friend…')
      setTimeout(
        () => peer === p && !p.open && onlineStatus(`Still not connected. Is your friend’s page still open? If it is, send them the reply code above to paste. ${NO_ROUTE}`, true),
        30_000,
      )
    } catch (e) {
      onlineStatus(`This page could not answer the invitation (${(e as Error).message}).`, true)
    }
  }
}
button('online-cancel').onclick = () => dialog('online').close()
// Enter in one of its boxes sends nothing, and must not withdraw the invitation
dialog('online').querySelector('form')!.addEventListener('submit', (e) => e.preventDefault())
dialog('online').addEventListener('close', () => {
  // an invitation nobody can answer any more is withdrawn
  if (peer && !peer.open) hangUp()
  pendingInvite = peer ? pendingInvite : null
  if (!started && !go) return openNewGame()
  refresh()
})
for (const [what, input] of [['link', 'online-link'], ['answer', 'online-answer']] as const) {
  button(`online-copy-${what}`).onclick = async () => {
    const b = button(`online-copy-${what}`)
    try {
      await navigator.clipboard.writeText($<HTMLInputElement>(input).value)
      b.textContent = 'Copied'
    } catch {
      $<HTMLInputElement>(input).select()
      b.textContent = 'Press Ctrl+C'
    }
    setTimeout(() => (b.textContent = 'Copy'), 2000)
  }
  button(`online-share-${what}`).onclick = () => {
    const text = $<HTMLInputElement>(input).value
    navigator.share?.(what === 'link' ? { title: 'A game at Grand Strategy', url: text } : { title: 'My reply', text }).catch(() => undefined)
  }
}

function listen(p: Link, id: string) {
  peer = p
  peerFor = id
  p.onopen = () => {
    if (peer !== p) return
    // the friend's page sets the game up now, unless it already has this one, as when reconnecting
    const inv = pendingInvite
    pendingInvite = null
    if (inv && onlineId() !== inv.id) startInvited(inv)
    if (dialog('online').open) dialog('online').close()
    say(null)
    sendState()
    refresh()
  }
  p.onmessage = (text) => peer === p && hear(readMessage(text))
  p.onreach = () => {
    if (peer !== p) return
    // back again: the two copies are compared, in case a move crossed the gap
    if (p.reachable) sendState()
    refresh()
  }
  p.onclose = (failed) => {
    if (peer !== p) return
    peer = null
    peerFor = null
    drawOffered = rematchOffered = null
    agreed = { mine: null, theirs: null }
    if (dialog('online').open) onlineStatus(failed ? NO_ROUTE : 'The connection was closed.', true)
    else say('The connection to your friend was lost. Press Reconnect to send them a new invitation.')
    refresh()
  }
}

/** Sets up the game an invitation offered, on the other side of the board. */
function startInvited(i: Invite) {
  if (i.game === 'go') {
    const me = otherStone(i.host)
    return enterGo(new Go({ ...i.settings, online: { id: i.id, me }, names: { [me]: 'You', [i.host]: 'Friend' } }))
  }
  begin({ elo: prefs.elo, playerElo: prefs.elo, player: other(i.host), time: i.time, start: i.start, online: { id: i.id } })
}

function sendState() {
  const id = onlineId()
  if (!id) return
  if (go) {
    const s = go.save()
    return void sendOnline({ t: 'state', id, moves: s.moves, clock: null, result: s.result, counting: s.counting, dead: s.dead, time: s.clock ?? undefined })
  }
  const s = game.save()
  sendOnline({ t: 'state', id, moves: s.moves, clock: s.clock, result: s.result })
}

function hear(m: Message | null) {
  if (!m) return
  if (m.t === 'state') return hearState(m)
  if (m.t === 'rematch') return void (rematchOffered === 'mine' ? rematch() : ((rematchOffered = 'theirs'), say('Your friend would like a rematch.'), refresh()))
  if (go) hearGo(go, m)
  else hearChess(m)
}

/** The friend's copy of the game: the one with more moves goes on, if it holds all of the other's. */
function hearState(m: Extract<Message, { t: 'state' }>) {
  if (m.id !== onlineId()) {
    hangUp()
    say('Your friend has another game on their table.')
    return refresh()
  }
  const mine = go ? go.moves : game.history.map((x) => x.lan)
  const over = go ? !!go.result : !!game.result
  const r = reconcile(mine, m.moves)
  const take = r === null ? !hosting : m.moves.length > mine.length || (m.moves.length === mine.length && !!m.result && !over)
  if (r === null) say(hosting ? 'Your friend’s copy of the game went another way. Yours stands.' : 'Your copy of the game went another way from your friend’s. Theirs stands.')
  if (!take) return
  try {
    if (go) {
      const g = go
      return enterGo(Go.restore({ ...g.save(), moves: m.moves, dead: m.dead ?? [], counting: !!m.counting, result: m.result as GoResult | null, clock: m.time ?? g.clock?.save() }), false)
    }
    game = Game.restore({ settings: game.settings, moves: m.moves, clock: m.clock ?? game.clock, result: m.result as Result | null })
    present()
    forgetReview()
    setOut()
    table.mark({})
    sync()
    if (game.result) finish()
  } catch {
    hangUp()
    say('Your friend’s copy of the game could not be read.')
    refresh()
  }
}

function hearChess(m: Message) {
  const me = game.settings.player
  switch (m.t) {
    case 'move': {
      // a move for another position: both copies are sent again, and put right
      const legal = !game.result && m.ply === game.ply && game.turn !== me && game.chess.moves({ verbose: true }).some((x) => x.lan === m.move)
      if (!legal) return sendState()
      perform(m.move)
      if (m.clock && !game.result) {
        game.setClocks(m.clock)
        showClocks()
      }
      return
    }
    case 'over': {
      const r = m.result as Result
      // the result of a move is worked out here; only what no move shows is taken from the friend
      const fair = r.reason === 'time' || (r.reason === 'resignation' && r.winner === me) || (r.reason === 'agreement' && r.winner === null && drawOffered === 'mine')
      if (game.result || !fair) return
      game.finish(r)
      sync()
      return finish()
    }
    case 'draw':
      drawOffered = m.offer ? 'theirs' : null
      say(m.offer ? 'Your friend offers a draw. Press Accept draw, or play on to turn it down.' : null)
      return sync()
  }
}

function hearGo(g: Go, m: Message) {
  const me = g.settings.online?.me
  if (!me) return
  switch (m.t) {
    case 'move': {
      const p = m.move === 'pass' ? 'pass' : g.parse(m.move)
      if (g.result || g.counting || m.ply !== g.moves.length || g.turn === me || p === null || (p !== 'pass' && !g.legal(p))) return sendState()
      const who = g.turn
      g.play(p)
      // the page of the side that moved timed it
      if (m.time) g.clock?.set(m.time)
      say(p === 'pass' && !g.counting ? `${STONE_NAME[who]} passes.` : null)
      showGo(p !== 'pass')
      if (g.counting) openPanel(true)
      return
    }
    case 'over':
      if (!g.result && ((m.result.reason === 'resignation' && m.result.winner === me) || (m.result.reason === 'time' && g.clock))) {
        if (m.result.reason === 'time') g.flag(m.result.winner === 'b' ? 'w' : 'b')
        else g.resign(otherStone(me))
        showGo(false)
        openPanel(true)
      }
      return
    case 'dead': {
      const p = g.parse(m.point)
      if (!g.counting || p === null) return
      g.toggleDead(p)
      agreed = { mine: null, theirs: null }
      return showGo(false)
    }
    case 'resume':
      if (!g.counting) return
      g.resume()
      agreed = { mine: null, theirs: null }
      say('Your friend wants to play on.')
      return showGo(false)
    case 'agree':
      if (!g.counting) return
      agreed.theirs = deadKey(m.dead)
      return settle(g)
  }
}
/** Both sides agree on the dead stones: the game is counted. */
function settle(g: Go) {
  const { mine, theirs } = agreed
  if (mine !== null && theirs !== null && mine !== theirs) {
    agreed = { mine: null, theirs: null }
    say('You and your friend have different stones marked dead. Look again, then press Done.')
  } else if (mine !== null && mine === theirs && mine === deadKey(g.save().dead)) {
    g.agree()
    say(null)
    openPanel(true)
  } else if (theirs !== null) say('Your friend agrees to the stones marked dead. Press Done if you do too.')
  showGo(false)
}

/** Another game against the same friend, the colours swapped. Both pages make the same one. */
function rematch() {
  rematchOffered = drawOffered = null
  agreed = { mine: null, theirs: null }
  const id = `${onlineId()}+`
  peerFor = id
  say(null)
  if (go) {
    const s = go.settings
    const me = otherStone(s.online!.me)
    return enterGo(new Go({ ...s, entry: undefined, online: { id, me }, names: { [me]: 'You', [otherStone(me)]: 'Friend' } }))
  }
  const s = game.settings
  begin({ ...s, player: other(s.player), online: { id }, record: undefined, given: undefined, entry: undefined })
}
button('rematch').onclick = () => {
  if (!connected()) return
  sendOnline({ t: 'rematch' })
  if (rematchOffered === 'theirs') return rematch()
  rematchOffered = 'mine'
  refresh()
}
button('online-reconnect').onclick = () => void invite()

// ---- the library ----------------------------------------------------------------
/** what was last put in the library, so that the same is not written at every step through a game */
let shelved = ''
/** the entries still being written, one after another: a review written before its game would be lost */
let writing: Promise<unknown> = Promise.resolve()
/** Settles once the library has them all: a page that went at once took the game just left with it. A second at most. */
const shelvedAll = () => Promise.race([writing, new Promise((done) => setTimeout(done, 1000))])
/** a game as far as it had come */
const stateOf = (e: Entry) => `${e.id} ${e.moves} ${JSON.stringify(e.saved.result)}`
/** Games deleted as they stood. One still on the table would otherwise be put back at the next step through it; played on, it is kept again. */
const binned = () => read<string[]>('staunton.binned') ?? []
function putAway(e: Entry) {
  const now = `${stateOf(e)} ${!!e.review}`
  if (now === shelved || binned().includes(stateOf(e))) return
  shelved = now
  writing = writing
    .then(async () => shelf.put(renewed(await shelf.get(e.id), e)))
    // asked once there is something to lose; browsers may otherwise clear a site not visited for a while
    .then(() => void navigator.storage?.persist?.().catch(() => undefined))
    .catch((err) => console.warn(`The game was not kept in the library: ${err instanceof Error ? err.message : err}`))
}
/** Keeps the chess game in the library if it is over, or with `leaving` when another takes its place. */
function shelveChess(leaving = false) {
  if (siteTesting || !worthKeeping(game, leaving)) return
  if (!game.settings.entry) game.settings = { ...game.settings, entry: newEntryId() }
  putAway(chessEntry(game, review, book && openingOf(book, game.history.map((m) => m.after))))
}
function shelveGo(g: Go, leaving = false) {
  if (siteTesting || !worthKeeping(g, leaving)) return
  g.settings.entry ??= newEntryId()
  putAway(goEntry(g, goReviewOf?.g === g && g.moves.length === goReviewOf.at ? goReviewOf.review : null, nameGoOpening(g)))
}
// Every tab keeps the game on its table in the same place, so that the next page takes up the last one played. A tab that wrote there
// took the other's game away for good; now the library has it first
/** the games of other tabs already put in the library, as they stood */
const theirsShelved = new Set<string>()
/** How the game on this page stands to the one another tab has kept in its place, with that one; null where nobody has. */
function otherTabs(place: keyof typeof own) {
  const now = verbatim(place)
  const there = now === own[place] || siteTesting ? null : read<Kept & SavedGo & { review?: GoReview }>(place)
  if (!now || !Array.isArray(there?.moves) || !there.settings) return null
  const here = place === 'staunton.go' ? go && { settings: go.settings, moves: go.moves, result: go.result } : started ? { settings: game.settings, moves: game.history.map((m) => m.lan), result: game.result } : null
  const how = here ? besides(here, there) : 'other'
  // two games now, which need two places in the library
  if (how === 'apart' && place === 'staunton.go') go!.settings.entry = newEntryId()
  else if (how === 'apart') game.settings = { ...game.settings, entry: newEntryId() }
  return { how, there, now }
}
/** Puts another tab's game in the library before this page's takes its place. True where it is this page's own, played on there: that one stays. */
function yieldTo(place: keyof typeof own): boolean {
  const other = otherTabs(place)
  if (!other) return false
  const { how, there, now } = other
  if (how === 'behind') return true
  if (how === 'ahead' || theirsShelved.has(now)) return false
  theirsShelved.add(now)
  try {
    there.settings.entry ??= newEntryId()
    if (place === 'staunton.go') {
      const g = Go.restore(there as SavedGo)
      if (worthKeeping(g, true)) putAway(goEntry(g, (there.review as GoReview) ?? null, nameGoOpening(g)))
    } else {
      const g = Game.restore(there as SavedGame)
      if (worthKeeping(g, true)) putAway(chessEntry(g, (there.review as Review) ?? null, book && openingOf(book, g.history.map((m) => m.after))))
    }
  } catch (e) {
    console.warn(e)
  }
  return false
}
addEventListener('storage', (e) => {
  // the other tab has just taken the place: this page's game is put away while the page is still there to do it
  if (e.key !== 'staunton.game' && e.key !== 'staunton.go') return
  const how = otherTabs(e.key)?.how
  if (how !== 'other' && how !== 'apart') return
  if (e.key === 'staunton.go') go && shelveGo(go, true)
  else if (started) shelveChess(true)
})
// and the other's, once the player is back here, rather than when this page goes in its turn and has no time for it
document.addEventListener('visibilitychange', () => document.hidden || (started && yieldTo('staunton.game'), go && yieldTo('staunton.go')))
// ---- learning from one's own mistakes ---------------------------------------------
const lessonDay = (when: number) => new Date(when).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const lessonProgress = () => read<Progress>('staunton.lessons') ?? {}
/** Notes whether a lesson was found at the first try, which says when it comes back. */
function learnt(id: string, firstTry: boolean) {
  write('staunton.lessons', afterAnswer(lessonProgress(), id, firstTry, Date.now()))
}
/** Sets the next of the player's mistakes that is due, of the game on the table first. */
async function startLesson() {
  const from = go ?? game
  let all: Entry[]
  try {
    await writing
    all = await shelf.all()
  } catch {
    return say('The library could not be read.')
  }
  if ((go ?? game) !== from) return
  const now = go?.settings.problem?.id ?? game.settings.puzzle?.id
  const every = all.flatMap(lessonsOf)
  write('staunton.lessons', trimmed(lessonProgress(), every))
  const due = dueLessons(every, lessonProgress(), Date.now()).filter((l) => l.id !== now)
  const l = due.find((x) => x.game === (go ? 'go' : 'chess')) ?? due[0]
  if (!l) return say('Nothing more to practise for now. Mistakes come back after a day or more, and new ones come from games you go over.')
  const e = all.find((x) => x.id === l.entry)!
  if (e.game === 'chess') return begin(chessLesson(e, l))
  const { settings, moves } = goLesson(e, l)
  if (go && !go.settings.problem) {
    shelveGo(go, true)
    putAside(go)
  }
  enterGo(Go.restore({ settings, moves, dead: [], counting: false, result: null }))
}
/** The player has moved in a go lesson: found, or looked at by the network, since other moves may be as good. */
const unspoilt = (why: string) => why.replace(/ Strong players would [^.]*\./, '').replace(/: \S+ was still worth playing/, '')
async function goLessonTurn(g: Go) {
  const l = g.settings.problem!.lesson!
  const s = goStanding(g)!
  if (s.stage === 'yours') return
  if (s.stage === 'reply') {
    if (answering === g) return
    answering = g
    showGo(false)
    const move = g.moves[l.at]
    try {
      const m = await explainLast(g.settings, g.moves, (position) => thinkAs(position, REVIEW_RANK))
      if (go !== g || g.moves[l.at] !== move) return
      if (m.label === 'best' || m.label === 'good') l.fine = move
      else {
        // the better move is not given away while there is still something to find
        l.wrong = { move, why: unspoilt(m.why) }
        markProblem(g, { missed: true })
      }
    } catch (e) {
      if (go !== g) return
      while (g.moves.length > l.at && g.undo());
      say(`The move could not be looked at (${e instanceof Error ? e.message : e}). Try again.`)
      return showGo(false)
    } finally {
      if (answering === g) answering = null
    }
  }
  if (goStanding(g)?.stage === 'solved' && !g.settings.problem!.done) {
    markProblem(g, { done: 'solved' })
    learnt(g.settings.problem!.id, !g.settings.problem!.missed)
  }
  showGo(false)
  setTimeout(() => go === g && goStanding(g)?.stage !== 'yours' && openPanel(true), 900)
}
function showGoLesson(g: Go, looking: boolean) {
  const { lesson: l, missed, done } = g.settings.problem!
  const stage = goStanding(g)!.stage
  const last = g.moves[l!.at]
  const head = looking ? '' : stage === 'solved' ? (done === 'shown' ? 'The better move.' : missed ? 'Found. It will come back soon.' : 'Found at the first try.') : stage === 'failed' ? 'Not good enough.' : ''
  const said = looking
    ? ''
    : stage === 'solved'
      ? `${last === l!.better ? '' : `${last} is as good as ${l!.better}, the move the review found. `}In the game you played ${l!.played === 'pass' ? 'a pass' : l!.played}.`
      : stage === 'failed'
        ? last === l!.played ? `This is what you played in the game. ${l!.wrong!.why}` : l!.wrong!.why
        : stage === 'reply'
          ? 'Looking at the move…'
          : ''
  $('go-problem-note').replaceChildren(...(head ? [Object.assign(document.createElement('strong'), { textContent: head })] : []), ` ${said}`)
  $('go-problem-note').hidden = !head && !said
  $('go-problem-count').textContent = ''
  button('go-problem-hint').disabled = stage !== 'yours' || looking
  button('go-problem-again').disabled = stage === 'yours' || stage === 'reply'
  button('go-problem-again').classList.toggle('primary', stage === 'failed')
  button('go-problem-answer').disabled = stage === 'reply' || stage === 'solved'
  button('go-problem-next').textContent = 'Next mistake'
  button('go-problem-next').classList.toggle('primary', stage === 'solved')
  button('go-problem-leave').hidden = !read('staunton.goAside')
}

/** going over the games nobody has gone over yet, one after another, while the library is open */
let goingOver: AbortController | null = null
const unseen = (all: readonly Entry[]) => listed(all).filter((e) => !e.review && e.saved.result && e.you && e.moves >= 10 && !(e.game === 'go' && e.saved.settings.capture) && !(e.game === 'chess' && e.saved.settings.pawns))
async function goOverGames() {
  if (goingOver) return goingOver.abort()
  const control = (goingOver = new AbortController())
  const todo = unseen(library)
  const reviewers = new Reviewers((fen, o) => adviser.search(fen, o), prefs.effort ? undefined : 1)
  const note = $('library-note')
  let done = 0
  let failed = false
  // over the main menu no board has fetched them yet, and a review is kept as it is made
  await loadBook()
  for (const e of todo) {
    if (control.signal.aborted) break
    // deleted since the list was made
    if (!library.includes(e)) continue
    const tell = (share: number) => !control.signal.aborted && (note.textContent = `Going over game ${done + 1} of ${todo.length}… ${Math.round(share * 100)}%`)
    tell(0)
    showPractice()
    try {
      if (e.game === 'chess') {
        const g = Game.restore(e.saved)
        e.review = await reviewGame(g.history, g.result, reviewers.search, tell, control.signal, book ? (fen) => book!.has(positionKey(fen)) : undefined, reviewers.size)
      } else e.review = await goOver(e.saved.settings, e.saved.moves, tell, control.signal)
      if (!e.review) break
      // or deleted meanwhile: Undo brings it back with its review
      if (!library.includes(e)) continue
      await shelf.put(e)
      done++
      showLibrary()
    } catch (err) {
      failed = !control.signal.aborted
      if (failed) note.textContent = `A game could not be gone over (${err instanceof Error ? err.message : err}).`
      break
    }
  }
  reviewers.close()
  if (goingOver === control) goingOver = null
  letNetworksGo()
  if (done && !failed) note.textContent = `Gone over ${done} game${done === 1 ? '' : 's'}.`
  else if (!failed) note.textContent = ''
  showPractice()
}
/** What there is to practise, and the games that may hold more. */
function showPractice() {
  const due = dueLessons(library.flatMap(lessonsOf), lessonProgress(), Date.now()).length
  const rest = unseen(library).length
  $('library-due').textContent = due ? `${due} of your mistakes to practise.` : library.length ? 'None of your mistakes to practise now.' : ''
  button('library-practise').hidden = !due
  button('library-review').hidden = !rest && !goingOver
  button('library-review').textContent = goingOver ? 'Stop' : `Go over ${rest} game${rest === 1 ? '' : 's'}`
  $('library-practice').hidden = !library.length
}
button('library-practise').onclick = () => {
  dialog('library').close()
  if (dialog('new-game').open) dialog('new-game').close('cancel')
  void startLesson()
}
button('library-review').onclick = () => void goOverGames()
dialog('library').addEventListener('close', () => goingOver?.abort())

let library: Entry[] = []
/** rows drawn at once; more are asked for */
const PAGE = 40
let drawn = PAGE
function showLibrary() {
  const which = chosen('library-game') as 'all' | Entry['game']
  const of = listed(library, which)
  drawLibrary($('library-list'), of.slice(0, drawn), { open: openEntry, remove: (e) => void removeEntry(e) })
  $('library-empty').hidden = of.length > 0
  drawProgress($('progress'), which === 'go' ? null : progressOf(library))
  drawProgress($('go-progress'), which === 'chess' ? null : progressOf(library, 'go'), 'go')
  button('library-more').hidden = of.length <= drawn
  showPractice()
  button('library-pgn').hidden = which === 'go' || !library.some((e) => e.game === 'chess')
  button('library-sgf').hidden = which === 'chess' || !library.some((e) => e.game === 'go')
}
async function openLibrary() {
  $('library-note').replaceChildren()
  drawn = PAGE
  try {
    await writing
    library = await shelf.all()
  } catch {
    library = []
    $('library-note').textContent = 'This window keeps nothing, so there is no library here. Private windows forget everything when they are closed.'
  }
  // open first: the graph is drawn to the width it has
  if (!dialog('library').open) dialog('library').showModal()
  showLibrary()
}
async function removeEntry(e: Entry) {
  const note = $('library-note')
  try {
    await shelf.remove(e.id)
  } catch {
    return void (note.textContent = 'The game could not be deleted.')
  }
  library = library.filter((x) => x !== e)
  write('staunton.binned', [...binned(), stateOf(e)].slice(-50))
  if (shelved.startsWith(`${e.id} `)) shelved = ''
  const undo = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Undo' })
  undo.onclick = async () => {
    write('staunton.binned', binned().filter((s) => s !== stateOf(e)))
    await shelf.put(e)
    library.push(e)
    note.replaceChildren()
    showLibrary()
  }
  note.replaceChildren('Deleted. ', undo)
  showLibrary()
}
/** Puts a game from the library on the table: a finished one to look at, an unfinished one to go on with. */
function openEntry(e: Entry) {
  dialog('library').close()
  if (dialog('new-game').open) dialog('new-game').close('cancel')
  const here = go ? go.settings.entry : started ? game.settings.entry : undefined
  if (here === e.id) return resume()
  // from the main menu, before there is a board; `enterGo` sees to it at go
  if (!table && e.game === 'chess') return void open(null, () => openEntry(e))
  closeMenu()
  if (peer) hangUp()
  if (e.game === 'go') {
    const g = Go.restore(forOpening(e))
    goReviewOf = e.review ? { g, at: g.moves.length, review: e.review } : null
    enterGo(g)
    if (g.result) openPanel(true)
    return
  }
  const saved = forOpening(e)
  if (read<SavedGame>('staunton.chessAside')?.settings.entry === e.id) write('staunton.chessAside', null)
  if (started) shelveChess(true)
  leaveGo()
  thinking?.abort()
  thinking = null
  explaining?.control.abort()
  game = Game.restore(saved)
  started = true
  forgetReview()
  review = (game.result && e.review) || null
  if (goOnly) {
    keep()
    return reloadFor('chess needs the 3D board')
  }
  present()
  despair = { w: 0, b: 0 }
  forgetDraws()
  paused = !!game.settings.watch
  stuck = false
  side = seat()
  say(null)
  setOut()
  table.mark({})
  lookFrom(false)
  sync()
  if (game.result) return finish()
  void reply()
}
button('library-open').onclick = button('new-library').onclick = () => void openLibrary()
document.querySelectorAll<HTMLInputElement>('input[name="library-game"]').forEach((i) => (i.onchange = () => ((drawn = PAGE), showLibrary())))
button('library-more').onclick = () => {
  drawn += PAGE
  showLibrary()
}
function saveFile(name: string, text: string, type: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type }))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
}
for (const [id, kind, type] of [['library-pgn', 'chess', 'application/x-chess-pgn'], ['library-sgf', 'go', 'application/x-go-sgf']] as const)
  button(id).onclick = () => saveFile(`grand-strategy-${kind}-games.${kind === 'chess' ? 'pgn' : 'sgf'}`, exported(library, kind), type)
// ---- a backup of everything -------------------------------------------------------
const learning = () => Object.fromEntries([...LISTS, ...STEPS].map((k) => [k, prefs[k]])) as Learning
// Another tab of the site has kept its preferences: what was learnt or solved there is known here too from now on, or this
// tab would write it away with its own. How the board looks stays each tab's own affair
addEventListener('storage', (e) => {
  // a session gone on with in another tab goes on from there
  if (e.key === 'staunton.teacher') return void (taughtKept = undefined)
  if (e.key === 'staunton.chessTeacher') return void (chessTaughtKept = undefined)
  if (e.key !== 'staunton.prefs' || !e.newValue) return
  const theirs = { ...learning(), ...(wholesome(read<object>('staunton.prefs')) as Partial<Learning>) }
  // the lists of both; the lesson to go on with is the one last begun, which may be an earlier one
  const { seen, learnt, goSolved } = mergeLearning(learning(), theirs)
  Object.assign(prefs, Object.fromEntries(STEPS.map((k) => [k, theirs[k]])), { seen, learnt, goSolved })
})
button('library-backup').onclick = async () => {
  try {
    // the game on the table is kept with the name of its opening
    if (started) await loadBook()
    // the game on the table goes along, though it has not ended
    if (go) shelveGo(go, true), keepGo()
    else if (started) shelveChess(true), keep()
    await writing
    library = await shelf.all()
  } catch {
    return void ($('library-note').textContent = 'The library could not be read, so there is no backup.')
  }
  const text = packBackup({ games: library, lessons: lessonProgress(), openings: read<Trained>('staunton.openings') ?? {}, endgames: read<Trained>('staunton.endgames') ?? {}, ideas: { chess: chessMastery(), go: mastery() }, teacher: teaching(), chessTeacher: chessTeaching(), learning: learning() })
  const now = new Date()
  const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
  saveFile(`grand-strategy-backup-${day}.json`, text, 'application/json')
  showLibrary()
  $('library-note').textContent = 'The backup holds your games, their reviews and your progress. Keep it somewhere other than this device.'
}
button('library-restore').onclick = () => $('library-file').click()
$<HTMLInputElement>('library-file').onchange = async (e) => {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  const note = $('library-note')
  goingOver?.abort()
  try {
    const b = readBackup(await file.text())
    await writing
    const onTable = go
      ? go.settings.entry && goEntry(go, null, null)
      : started && game.settings.entry && chessEntry(game, null, null)
    const add = gamesToAdd(await shelf.all(), b.games, onTable || undefined)
    await shelf.putAll(add)
    // a game deleted here and brought back by the file is no longer a deleted one
    const back = new Set(add.map(stateOf))
    write('staunton.binned', binned().filter((s) => !back.has(s)))
    write('staunton.lessons', mergeLessons(lessonProgress(), b.lessons))
    write('staunton.openings', mergeTrained(read<Trained>('staunton.openings') ?? {}, b.openings))
    write('staunton.endgames', mergeTrained(read<Trained>('staunton.endgames') ?? {}, b.endgames))
    write('staunton.chessIdeas', mergeIdeas(chessMastery(), b.ideas.chess))
    write('staunton.goIdeas', mergeIdeas(mastery(), b.ideas.go))
    const teacher = mergeTeaching(teaching(), b.teacher)
    if (teacher) keepTeaching(teacher)
    const chessTeacher = mergeChessTeaching(chessTeaching(), b.chessTeacher)
    if (chessTeacher) keepChessTeaching(chessTeacher)
    Object.assign(prefs, mergeLearning(learning(), b.learning))
    savePrefs()
    library = await shelf.all()
    showLibrary()
    const games = (n: number) => `${n} game${n === 1 ? '' : 's'}`
    note.textContent = `${add.length ? `Restored ${games(add.length)}` : 'Every game in the backup was here already'}, and your progress.${b.unread ? ` ${games(b.unread)} could not be read.` : ''}`
  } catch (err) {
    note.textContent = err instanceof DOMException ? 'The backup could not be written down here.' : err instanceof Error ? err.message : String(err)
  } finally {
    // the same file may be chosen again
    input.value = ''
  }
}

// ---- installing -----------------------------------------------------------------
/** what the browser offers for installing; Safari offers nothing, and there Share › Add to Home Screen does it */
let installer: (Event & { prompt(): Promise<void> }) | null = null
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  installer = e as typeof installer
  button('install').hidden = false
})
addEventListener('appinstalled', () => (button('install').hidden = true))
button('install').onclick = () => {
  installer?.prompt().catch(() => undefined)
  installer = null
  button('install').hidden = true
}
/** Hands over the chosen set's pieces as a file; the exporter is only downloaded when asked for. */
const exporting = (id: string, make: (name: string) => Promise<[Uint8Array | ArrayBuffer, string, string]>) => {
  const b = button(id)
  const label = b.textContent
  b.onclick = async () => {
    b.disabled = true
    b.textContent = 'Preparing…'
    try {
      const [data, file, type] = await make(DESIGNS[design()].name)
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([data as BlobPart], { type }))
      link.download = file
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
      b.textContent = label
    } catch {
      b.textContent = 'Could not prepare the pieces'
      setTimeout(() => (b.textContent = label), 2400)
    } finally {
      b.disabled = false
    }
  }
}
exporting('export-stl', async (set) => {
  const [{ printable, solids }, model] = await Promise.all([import('./scene/export'), Table.model(design())])
  return [printable(solids(model), DESIGNS[design()], location.href.split('#')[0]), `${set.toLowerCase()}-pieces-stl.zip`, 'application/zip']
})
exporting('export-gltf', async (set) => {
  const [{ blender, solids }, model] = await Promise.all([import('./scene/export'), Table.model(design())])
  return [await blender(solids(model), DESIGNS[design()], timbers()), `${set.toLowerCase()}-pieces.glb`, 'model/gltf-binary']
})
for (const id of ['settings', 'promotion', 'library']) dialog(id).addEventListener('click', (e) => e.target === e.currentTarget && dialog(id).close(''))
addEventListener('pointerdown', wakeSound, { once: true })
addEventListener('pagehide', () => (started && keep(), go?.clock && keepGo()))
// the friend's page hears at once that this one left, rather than waiting for it to come back;
// a page kept to come back to (the back-forward cache) is not leaving
addEventListener('pagehide', (e) => !e.persisted && peer && hangUp())

maia.onchange = showMaia
button('maia-retry').onclick = () => void maia.load(true).catch(() => undefined)
addEventListener('online', () => maia.state === 'failed' && void maia.load(true).catch(() => undefined))
setInterval(() => go && tendGoClock(), 100)
setInterval(() => {
  // the flag can also fall while a move is made or the game is saved
  if (!table || go || !game.clock || announced === game) return // without a board there is nothing to show yet
  if (game.tick() || game.result) {
    thinking?.abort()
    thinking = null
    sync()
    finish()
  } else {
    showClocks()
    // the last five seconds are counted aloud for a player sitting here
    const s = game.settings
    const ms = game.clock[game.turn]
    if (!game.running || s.watch || (!s.local && game.turn !== s.player) || ms > 5000) return
    const now = `${game.turn}${game.ply}/${Math.ceil(ms / 1000)}`
    if (now !== ticked) tock()
    ticked = now
  }
}, 100)

// ---- curtain up -----------------------------------------------------------------
/** The 3D scene with chess set out in it; `to` is how far the curtain's bar comes with it. */
const makeTable = (to = 1) =>
  Table.open(
    $<HTMLCanvasElement>('scene'),
    { movesFrom: (s) => (started && !posing && viewed === null && game.playersTurn && !tryingMove()?.board && !tryingMove()?.busy ? game.movesFrom(s) : []), play: (m, dragged) => void playerMoves(m, dragged), refused },
    design(),
    timbers(),
    boardLook(),
    backdrop(),
    (f) => progress((onward ?? 0) + (to - (onward ?? 0)) * f),
  )
/** the scene, begun behind the main menu where any game will want it */
let early: Promise<Table> | null = null
let opening = false
/**
 * Makes the page that `target` is played on (chess where it is null), and goes on with the game on the table, or
 * with `then` in its place.
 */
async function open(target: Go | null, then?: () => void) {
  if (opening) return
  opening = true
  const fromMenu = dialog('menu').open
  closeMenu()
  const loading = $('loading')
  // the test's `&noscene`: the page without a graphics context, which `&lost` only gives up once it was made
  if (/^#site-test.*&noscene\b/.test(testFlags)) {
    loading.classList.add('gone')
    return void import('./sitetest').then((t) => t.siteTest({ table: null, goPlayer, stones, chooseGraphics, maia: () => maia.state }))
  }
  // behind the curtain there is no board yet for the buttons and keys of the menu
  $('app').inert = true
  let kind: Page = portraying ? 'full' : pageFor(target)
  // photographs still to be taken want the scene first: this page takes them and hands over once. Only where the player
  // has just chosen, never in a page the site itself has loaded, so that no two pages can go on handing over
  if (kind === 'flat' && fromMenu && target && (await unphotographed(target)).length) kind = 'full'
  // this page photographs the board and hands over: the curtain stays down
  const photographs = kind === 'full' && pageFor(target) !== 'full'
  becomes(kind)
  document.body.classList.toggle('flat', flat)
  document.body.classList.toggle('live', page === 'live')
  try {
    if (flat) table = FlatTable.open($<HTMLCanvasElement>('scene'), backdrop())
    else if (page === 'live') table = (await LiveTable.open($<HTMLCanvasElement>('scene'), backdrop(), progress)).asTable
    // behind the menu the connection may have failed for a moment: tried once more now that the board is wanted
    else table = await (early ? early.catch(() => makeTable()) : makeTable(photographs ? SCENE : 1))
  } catch (e) {
    console.error(e)
    loading.querySelector('span')!.textContent = 'The board could not be shown. This page needs WebGL 2 and a working connection. Reload to try again.'
    return
  }
  // begun behind the main menu, the scene may be older than what was chosen in Settings there
  if (early) {
    table.setTimbers(...timbers())
    table.setBoard(boardLook())
    await Promise.all([setDesign(design()), table.setBackdrop(backdrop())]).catch((e) => console.warn(e))
  }
  // others may stand in for what could not be downloaded: asked for once more, and said so
  else void setDesign(design())
  setBackdrop(backdrop())
  if (surface() !== 'background') setSurface(surface())
  table.onframe = placeBadge
  table.pieces.onland = (p, hard) => knock((table.pieces.design.size[p.type].h - 0.8) / 0.95, hard ? 1 : 0.4)
  table.stage.inset = () => (matchMedia('(max-width: 820px), (max-height: 560px)').matches ? besideCard() : 252)
  table.stage.over = overCard
  table.stage.resize()
  // The go bowls stand by the shape of the picture. The window's own resize event comes before the stage has taken the new
  // shape; this observer, made after the stage's, is told after it.
  new ResizeObserver(() => !posing && (go ? showGo(false) : tendStrip())).observe($('scene'))
  // there is room beside the network for every pixel the screen has: the player wants the board crisp, whatever the network does
  if (page === 'full' && besideScene() && !siteTesting) table.stage.keepSharp()
  table.stage.setSoft(prefs.soft)
  table.stage.setShadows(prefs.shadows)
  looks.condition()
  looks.knights(false)
  // no time runs while the main menu is up, nor in a chess game that waits under a go board
  game.resume()
  // from now, not from when the page began: the time it took to load is nobody's
  if (go) game.pause()
  setOut()
  side = seat()
  // a game of go sets its own view
  if (!go) await showPlan()
  lookFrom(false, false)
  sync()
  if (import.meta.env.DEV || /^#(.*&)?debug$/.test(location.hash)) Object.assign(window, { staunton: { table, maia, game: () => game, perform, begin, go: () => go, enterGo, Go, goPlayer, stones, problemOf, strongest, katago, goReview, asked: () => (go ? goAsked : chessCoach.asked), goTree: (rank?: string) => goTrees && readSoFar((rank ? goTrees.of.get(rank) : [...goTrees.of.values()].at(-1))!) } })
  // gpu-test.html links here: the go network reads on the card beside the site itself (`sitetest.ts`)
  if (/^#site-test/.test(location.hash)) void import('./sitetest').then((t) => t.siteTest({ table, goPlayer, stones, chooseGraphics, maia: () => maia.state }))
  // the test's link opened in a tab that already shows the site only changes the address's end, and the test needs a fresh page
  addEventListener('hashchange', () => {
    if (/^#site-test/.test(location.hash)) reloadFor('the address changed to the test')
  })
  if (!photographs) {
    loading.classList.add('gone')
    $('app').inert = false
  }
  // the worker keeps the site for offline play: only now, so that what it fetches does not hold up the first picture,
  // and never in development, where files change all the time
  if (import.meta.env.PROD && !/^#site-test.*&nosw\b/.test(testFlags)) navigator.serviceWorker?.register('./sw.js', { updateViaCache: 'none' }).catch((e) => console.warn('No offline play:', e))
  void loadBook()
  // a page opened from a friend's invitation answers it, over whatever game was on the table
  const joining = /[#&]join=/.test(location.hash) ? location.hash : null
  if (joining) history.replaceState(null, '', location.pathname + location.search)
  if (then) then()
  else if (go) enterGo(go, false)
  else if (!started) {
    if (!joining) openNewGame()
  } else {
    if (game.result) finish()
    // the site's test reads go alone: the saved chess game waits, its engines not started
    if (!siteTesting) {
      if (needsMaia()) void maia.load().catch(() => undefined)
      void reply()
    }
  }
  if (joining) void answerInvite(joining)
  // an invitation opened in a tab that already shows the site only changes the address's end
  addEventListener('hashchange', () => {
    if (!/[#&]join=/.test(location.hash)) return
    // chess needs another page than this one, and would load it once the friend is there, ending the connection
    if (goOnly) return reloadFor('an invitation was opened')
    const link = location.hash
    history.replaceState(null, '', location.pathname + location.search)
    if (dialog('online').open) dialog('online').close()
    void answerInvite(link)
  })
}
// ---- the main menu ----------------------------------------------------------------
/** Goes on with the game on the table; from a page that has only shown the main menu, makes its board first. */
function resume() {
  if (table) return closeMenu()
  void open(go)
}
function closeMenu() {
  if (dialog('menu').open) dialog('menu').close()
}
/**
 * The main menu. A page begins with it, and has then made neither a board nor an opponent: on an iPhone chess and go
 * may need pages of different kinds, and a page that waits for the choice need not be loaded again for it. Where they do
 * not, the scene is begun behind the menu.
 */
function openMenu() {
  const there = go ? goEntry(go, null, null) : started ? chessEntry(game, null, null) : null
  const said = there && describe(there)
  button('menu-resume').hidden = !there
  $('menu-game').textContent = there ? (there.game === 'go' ? 'Go' : 'Chess') + (said!.outcome === 'open' ? '' : `, ${said!.said.toLowerCase()}`) : ''
  $('menu-detail').textContent = said ? `${said.title} · ${said.detail}` : ''
  $('menu-board').replaceChildren(...(there ? [thumbnail(there)] : []))
  $('menu-note').textContent = ''
  dialog('menu').showModal()
  // the first thing to press has the focus, for Enter
  button(there ? 'menu-resume' : 'menu-chess').focus()
}
// without a game to go back to, or a board to show, nothing lies behind it
dialog('menu').addEventListener('cancel', (e) => !table && e.preventDefault())
// a browser may close a dialog in spite of that
dialog('menu').addEventListener('close', () => !table && !opening && openMenu())
button('menu-open').onclick = openMenu
button('menu-resume').onclick = resume
/** what New game shows for Chess and Go: the way they were last played, but no exercise, which have a place of their own */
const playing = (mode: string, not: string[], else_: string) => (not.includes(mode) ? else_ : mode)
const lately = () => ({ mode: playing(prefs.mode, ['lesson', 'puzzle'], 'play'), who: playing(prefs.goWho, ['lesson', 'problem'], 'computer') })
button('menu-chess').onclick = () => openNewGame({ game: 'chess', ...lately() })
button('menu-go').onclick = () => openNewGame({ game: 'go', ...lately() })
button('menu-lessons').onclick = () => openNewGame({ mode: 'lesson', who: 'lesson' })
button('menu-puzzles').onclick = () => openNewGame({ mode: 'puzzle', who: 'problem' })
button('menu-library').onclick = () => void openLibrary()
button('menu-settings').onclick = openSettings

let turned = 0
addEventListener('resize', () => {
  clearTimeout(turned)
  // the bars of a phone's browser move for a while
  turned = window.setTimeout(rememberShape, 1500)
})
rememberShape()
// a page the site loaded itself goes straight on, as do an invitation, the site's test and the tools (`#debug`, but `#menu&debug`)
if (onward !== null || portraying || invited || siteTesting || (/^#(.*&)?debug$/.test(location.hash) && !/^#menu\b/.test(location.hash))) void open(go)
else {
  game.pause()
  openMenu()
  // on an iPhone or iPad the choice decides whether there is to be a scene, unless go too is played in it; elsewhere there always is
  if (!appleMobile()) (early = makeTable()).catch(() => undefined)
  // once the menu is on the screen, and its shaders compiled beside the page, or the menu would not answer meanwhile
  else if (besideScene())
    requestAnimationFrame(() =>
      setTimeout(() => {
        if (opening || table) return
        early = makeTable().then((t) => t.stage.prepare(t.stage.scene).then(() => t))
        early.catch(() => undefined)
      }, 50),
    )
  // an invitation opened in this tab only changes the address's end, and is answered by a page of its own
  addEventListener('hashchange', () => !table && !opening && invitation() && reloadFor('an invitation was opened'))
  // as is the test's link
  addEventListener('hashchange', () => !table && !opening && /^#site-test/.test(location.hash) && reloadFor('the address changed to the test'))
}
