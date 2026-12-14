import { Maia } from './engine/maia'
import { describeLevel, ELO_STEP, ENGINE_LEVEL, MAX_HUMAN_ELO, MIN_ELO } from './engine/levels'
import { choose, thinkingTime, type Minds } from './engine/opponent'
import { browserStockfish, isMate, mateIn } from './engine/stockfish'
import { Chess, type Move } from 'chess.js'
import { Game, other, type Color, type Result, type SavedGame, type Settings, type TimeControl } from './game'
import { BACKDROPS, isBackdrop, type BackdropName } from './scene/backdrop'
import { BOARDS, isBoard, type BoardName } from './scene/board'
import { DESIGNS, isDesign, type DesignName } from './scene/layout'
import { Table } from './scene/table'
import { timberFor, TIMBERS, type TimberName } from './scene/wood'
import { openingOf, parseBook, type Book } from './openings'
import { reviewGame, SIGN, tally, type Fault, type Review } from './review'
import { knock, setSound, wakeSound } from './sound'

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const button = (id: string) => $<HTMLButtonElement>(id)
const dialog = (id: string) => $<HTMLDialogElement>(id)
const chosen = (name: string) => document.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)!.value

// ---- what the browser remembers ------------------------------------------------
interface Preferences {
  elo: number
  side: string
  /** the two levels of the last game watched */
  watch: boolean
  white: number
  black: number
  time: string
  set: string
  board: string
  design: string
  backdrop: string
  condition: string
  knights: string
  evaluation: boolean
  sound: boolean
}
const read = <T>(key: string): T | null => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}
const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // private window: nothing is remembered
  }
}
const prefs: Preferences = { elo: 1200, side: 'w', watch: false, white: 1500, black: 1800, time: 'none', set: 'boxwood/ebony', board: 'walnut', design: 'staunton', backdrop: 'room', condition: 'new', knights: 'ahead', evaluation: false, sound: true, ...read<Preferences>('staunton.prefs') }
const savePrefs = () => write('staunton.prefs', prefs)
const timbers = (): [TimberName, TimberName] => {
  const [white, black] = prefs.set.split('/')
  return [timberFor('w', white), timberFor('b', black)]
}
const design = (): DesignName => (isDesign(prefs.design) ? prefs.design : 'staunton')
const veneers = (): BoardName => (isBoard(prefs.board) ? prefs.board : 'walnut')

// ---- state ----------------------------------------------------------------------
const maia = new Maia()
const rivalFish = browserStockfish()
const adviser = browserStockfish()
const minds: Minds = { predict: (f, e, o) => maia.predict(f, e, o), search: (f, o) => rivalFish.search(f, o) }

const resumed = (() => {
  const saved = read<SavedGame>('staunton.game')
  try {
    return saved && saved.moves.length && !saved.result ? Game.restore(saved) : null
  } catch {
    return null
  }
})()
let game = resumed ?? new Game({ elo: prefs.elo, playerElo: prefs.elo, player: 'w', time: null })
let table: Table
let started = resumed !== null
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

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const t = setTimeout(resolve, ms)
    signal.addEventListener('abort', () => (clearTimeout(t), resolve()), { once: true })
  })

// ---- looking back ---------------------------------------------------------------
/** The position on the board, which is an older one while the player looks back. */
function position(): Chess {
  if (viewed === null) return game.chess
  const c = new Chess()
  for (const m of game.history.slice(0, improving ? viewed - 1 : viewed)) c.move(m.san)
  const fault = improving && faultAt(viewed)
  if (fault) c.move(fault.better.san)
  return c
}
const shown = () => viewed ?? game.ply
function look(ply: number, better = false) {
  if (!started) return
  const before = shown()
  const to = Math.max(0, Math.min(game.ply, ply))
  improving = better && !!faultAt(to)
  viewed = to === game.ply && !improving ? null : to
  const c = position()
  const last = c.history({ verbose: true }).at(-1)
  // one step back is the last move undone, so the same piece makes the way back
  const undone: Move | undefined = to === before - 1 ? game.history[to] : undefined
  table.arrange(c, true, undone ? undone.to : last?.from)
  const r = game.result
  if (viewed === null && r?.winner && r.reason !== 'time') table.topple(other(r.winner))
  explain()
  sync()
}
/** Leaves the past, because the game went on or came to its end. */
function present(): boolean {
  const past = viewed !== null
  viewed = null
  improving = false
  return past
}

// ---- review ---------------------------------------------------------------------
let review: Review | null = null
let reviewing: AbortController | null = null
const faultAt = (ply: number): Fault | undefined => review?.faults.find((f) => f.ply === ply)
/** the player's own mistakes, or everybody's in a watched game */
const lessons = () => (review?.faults ?? []).filter((f) => game.settings.watch || f.by === game.settings.player)
function forgetReview() {
  reviewing?.abort()
  reviewing = review = null
}
async function startReview() {
  if (!game.result || reviewing || review) return
  const mine = game
  const control = (reviewing = new AbortController())
  showReview()
  try {
    const done = await reviewGame(
      mine.history,
      mine.result,
      (fen, o) => adviser.search(fen, o),
      (share) => !control.signal.aborted && (button('review').textContent = `Reviewing… ${Math.round(share * 100)}%`),
      control.signal,
    )
    if (control.signal.aborted || !done) return
    review = done
  } catch (e) {
    if (control.signal.aborted) return
    console.error(e)
    say('The game could not be reviewed. Check the connection, then try again.')
    return
  } finally {
    if (reviewing === control) reviewing = null
    showReview()
  }
  const [w, b] = (['w', 'b'] as const).map((c) => tally(review!.faults, c))
  const { watch, player } = game.settings
  say(watch ? `White: ${w}. Black: ${b}.` : `You: ${player === 'w' ? w : b}. Opponent: ${player === 'w' ? b : w}.`)
  evaluated.ply = -1
  sync()
}
function showReview() {
  const fault = faultAt(shown())
  $('reviewing').hidden = !game.result || game.ply < 2 || (!!review && !fault && !lessons().length)
  button('review').hidden = !!review
  button('review').disabled = !!reviewing
  if (!reviewing) button('review').textContent = 'Review game'
  button('better').hidden = !fault
  button('better').textContent = improving ? 'Show played' : 'Show better'
  button('better').setAttribute('aria-pressed', String(improving))
  button('next-fault').hidden = !lessons().length
}
const LOSS = { inaccuracy: 'gives a little away', mistake: 'is a mistake', blunder: 'is a blunder' }
/** Says what was wrong with the move on show, and how many people would have played it too. */
function explain() {
  const ply = shown()
  const fault = faultAt(ply)
  if (!fault) return say(null)
  const text = `${fault.san} ${LOSS[fault.verdict]}. Better is ${fault.better.san}.`
  say(text)
  const elo = game.eloOf(fault.by)
  if (elo >= ENGINE_LEVEL || maia.state !== 'ready') return
  const asked = review
  maia.predict(fault.fen, elo, Math.min(game.eloOf(other(fault.by)), MAX_HUMAN_ELO)).then(
    ({ policy }) => {
      if (review !== asked || shown() !== ply) return
      const share = policy.find((c) => c.uci === fault.uci)?.p ?? 0
      say(`${text} ${share < 0.01 ? `Hardly anyone rated ${elo} plays it.` : `About ${Math.round(share * 100)}% of players rated ${elo} play it too.`}`)
    },
    () => undefined, // the sentence above is enough without it
  )
}

// ---- the game -------------------------------------------------------------------
function begin(settings: Settings) {
  thinking?.abort()
  thinking = null // or the new game would wait for the old one's answer
  game = new Game(settings)
  started = true
  present()
  forgetReview()
  despair = { w: 0, b: 0 }
  paused = stuck = false
  side = settings.player
  say(null)
  table.arrange(game.chess)
  table.mark({})
  lookFrom(false)
  sync()
  void reply()
}

function perform(uci: string, animate = true) {
  if (game.tick()) {
    // the flag fell just before the move
    table.arrange(game.chess)
    sync()
    return finish()
  }
  const move = game.play(uci)
  present()
  table.arrange(game.chess, animate, move.from)
  say(null)
  sync()
  if (game.result) finish()
}

async function askPromotion(): Promise<string | null> {
  const d = dialog('promotion')
  d.returnValue = ''
  d.showModal()
  await new Promise((r) => d.addEventListener('close', r, { once: true }))
  return d.returnValue || null
}

async function playerMoves({ from, to }: { from: string; to: string }, dragged: boolean) {
  const options = game.movesFrom(from).filter((m) => m.to === to)
  if (!options.length || !game.playersTurn) return
  let promotion = options[0].promotion as string | undefined
  if (promotion) {
    const current = game
    promotion = (await askPromotion()) ?? undefined
    if (!promotion || game !== current || !game.playersTurn) {
      table.arrange(game.chess)
      const piece = table.pieces.at(from)
      if (piece && dragged) table.pieces.release(piece, performance.now())
      refreshMarks()
      return
    }
  }
  perform(from + to + (promotion ?? ''))
  void reply()
}

/** Lets the opponent think and move, if it is their turn. */
async function reply() {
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
    const choice = await choose(minds, mine.chess.fen(), elo, Math.min(mine.eloOf(other(me)), MAX_HUMAN_ELO), Math.random, signal)
    if (signal.aborted || game !== mine) return
    const clock = mine.clock && { left: mine.clock[me] / 1000, increment: mine.settings.time!.increment }
    const think = watch && hurried ? 0.45 : thinkingTime(choice.doubt, mine.ply, clock)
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
    thinking = null
    perform(choice.uci)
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
  if (r.winner === null) return r.reason === 'agreement' ? 'Draw agreed' : r.reason === 'time' ? 'Draw: time ran out, but mate was impossible' : `Draw by ${r.reason}`
  if (game.settings.watch) {
    const [winner, loser] = r.winner === 'w' ? ['White', 'Black'] : ['Black', 'White']
    return `${r.reason === 'checkmate' ? 'Checkmate' : r.reason === 'resignation' ? `${loser} resigns` : `${loser} ran out of time`}. ${winner} wins`
  }
  const won = r.winner === me
  switch (r.reason) {
    case 'checkmate':
      return won ? 'Checkmate. You win' : 'Checkmate. You lose'
    case 'resignation':
      return won ? 'Your opponent resigns. You win' : 'You resigned'
    default:
      return won ? 'Time. You win' : 'Out of time. You lose'
  }
}

/** the game whose end has been announced */
let announced: Game | null = null
function finish() {
  announced = game
  if (dialog('promotion').open) dialog('promotion').close('')
  thinking?.abort()
  thinking = null
  const r = game.result!
  if (present()) {
    table.arrange(game.chess)
    sync()
  }
  if (r.winner && r.reason !== 'time') table.topple(other(r.winner))
  if (!posing) openPanel(true)
}

// ---- advice ---------------------------------------------------------------------
let evaluating: AbortController | null = null
function evaluate() {
  evaluating?.abort()
  $('evaluation').hidden = !prefs.evaluation
  if (!prefs.evaluation || !started) return
  const past = viewed !== null
  const known = !improving && past ? review?.scores[viewed!] : undefined
  if (known !== undefined) return showScore(known, scoreLabel(known))
  if (game.result && !past) return showScore(game.result.winner === null ? 0 : game.result.winner === 'w' ? 1e5 : -1e5, outcomeScore(game.result))
  const control = (evaluating = new AbortController())
  const chess = position()
  if (chess.isGameOver()) return showScore(chess.isCheckmate() ? (chess.turn() === 'w' ? -1e5 : 1e5) : 0, chess.isCheckmate() ? '#' : '0.0')
  const sign = chess.turn() === 'w' ? 1 : -1
  const show = (score: number) => {
    if (control.signal.aborted) return
    const s = score * sign
    showScore(s, scoreLabel(s))
  }
  adviser
    .search(chess.fen(), { movetime: 700, signal: control.signal, onUpdate: ([l]) => l.depth > 7 && show(l.score) })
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
  const mine = game
  const { ply } = game
  button('hint').disabled = true
  say('Looking for a good move…')
  try {
    const [best] = await adviser.search(game.chess.fen(), { movetime: 900 })
    if (game !== mine || game.ply !== ply || !best) return
    const m = game.movesFrom(best.uci.slice(0, 2)).find((x) => x.to === best.uci.slice(2, 4))
    if (!m) return
    table.select(m.from)
    say(`Consider ${m.san}.`)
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
}
function refreshMarks() {
  const c = position()
  const last = c.history({ verbose: true }).at(-1)
  const check = c.inCheck() && (viewed !== null || !game.result) ? c.findPiece({ type: 'k', color: c.turn() })[0] : null
  table.mark({ last: last && [last.from, last.to], check })
}
/** names of openings; the game does without them if they cannot be downloaded */
let book: Book | null = null
function showOpening() {
  const name = book && openingOf(book, game.history.slice(0, shown()).map((m) => m.after))
  const [family, ...variation] = (name ?? '').split(': ')
  const el = $('opening')
  el.hidden = !book || !game.ply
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
  const me = game.settings.player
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
  const { watch, player } = game.settings
  $('app').classList.toggle('flipped', side !== player)
  $('rival-name').textContent = (watch ? 'Black: ' : '') + title(game.settings.elo)
  $('you-name').textContent = watch ? `White: ${title(game.settings.playerElo)}` : 'You'
  $('rival-state').textContent = mindOf(other(player))
  $('you-state').textContent = game.result ? outcome(game.result) : !started ? '' : watch ? mindOf(player) : !game.playersTurn ? '' : game.chess.inCheck() ? 'You are in check' : 'Your move'
}
/** What an artificial player is doing, in a few words. */
function mindOf(who: Color): string {
  const elo = game.eloOf(who)
  let state = ''
  if (started && !game.result && game.turn === who) {
    if (paused) return 'Paused'
    if (stuck) return 'Not answering'
    const arriving = elo < ENGINE_LEVEL && maia.state === 'loading'
    state = !arriving ? 'Thinking…' : maia.progress < 1 ? `On the way: ${Math.round(maia.progress * 100)}% downloaded` : 'Sitting down…'
  } else if (maia.state === 'failed' && elo < ENGINE_LEVEL) state = 'Stockfish is standing in at this rating.'
  return state
}
/** Says why Maia is missing and offers another try. */
function showMaia() {
  showRival()
  const { watch, elo, playerElo } = game.settings
  const needed = elo < ENGINE_LEVEL || (!!watch && playerElo < ENGINE_LEVEL)
  $('maia-trouble').hidden = !(started && needed && maia.state === 'failed') || stuck
  button('answer').hidden = !stuck
  $('maia-reason').textContent = `Maia could not be loaded (${maia.reason}). Stockfish plays at the chosen rating until it is.`
}
function sync() {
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
  for (let i = 0; i < history.length; i += 2) {
    const li = document.createElement('li')
    li.append(Object.assign(document.createElement('span'), { textContent: `${i / 2 + 1}.` }))
    for (const ply of [i + 1, i + 2]) {
      const move = history[ply - 1]
      if (!move) continue
      const b = Object.assign(document.createElement('button'), { textContent: move.san, tabIndex: -1 })
      b.dataset.ply = String(ply)
      const fault = faultAt(ply)
      if (fault) {
        b.classList.add(fault.verdict)
        b.title = fault.verdict
        b.append(Object.assign(document.createElement('b'), { textContent: SIGN[fault.verdict] }))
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

  $('typed').hidden = watch || !!game.result
  button('hint').disabled = !started || !game.playersTurn || viewed !== null
  button('back').disabled = !started || !game.canTakeBack
  button('resign').disabled = !started || !!game.result || game.ply < 1
  $<HTMLInputElement>('typed-move').disabled = !started || !game.playersTurn || viewed !== null
  refreshMarks()
  write('staunton.game', started ? game.save() : null)
  const ply = improving ? shown() - 0.5 : shown()
  if (ply !== evaluated.ply || game !== evaluated.game) {
    evaluated = { game, ply }
    evaluate()
  }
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
const watching = () => chosen('mode') === 'watch'
const level = levelSlider('level')
const whiteLevel = levelSlider('white-level')

/** Playing asks for one level and a side; watching asks for two levels. */
function showMode() {
  const watch = watching()
  dialog('new-game').classList.toggle('two', watch)
  $('white-side').hidden = $('level-side').hidden = !watch
  $('sides').hidden = watch
  $('level-label').textContent = watch ? 'Black’s rating' : 'Opponent’s rating'
  level.elo = watch ? prefs.black : prefs.elo
  whiteLevel.elo = prefs.white
}
document.querySelectorAll<HTMLInputElement>('input[name="mode"]').forEach((i) => (i.onchange = showMode))

function openNewGame() {
  for (const [name, value] of [['mode', prefs.watch ? 'watch' : 'play'], ['side', prefs.side], ['time', prefs.time]])
    document.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`).forEach((i) => (i.checked = i.value === value))
  showMode()
  button('new-cancel').hidden = !started
  dialog('new-game').returnValue = ''
  dialog('new-game').showModal()
}
dialog('new-game').addEventListener('cancel', (e) => !started && e.preventDefault())
dialog('new-game').addEventListener('close', () => {
  if (dialog('new-game').returnValue !== 'start') return started ? undefined : openNewGame()
  wakeSound()
  const watch = watching()
  Object.assign(prefs, watch ? { black: level.elo, white: whiteLevel.elo } : { elo: level.elo, side: chosen('side') }, { watch, time: chosen('time') })
  savePrefs()
  const [minutes, increment] = prefs.time.split('+').map(Number)
  const time: TimeControl | null = prefs.time === 'none' ? null : { minutes, increment }
  openPanel(false)
  if (watch) {
    if (Math.min(prefs.white, prefs.black) < ENGINE_LEVEL) void maia.load().catch(() => undefined)
    return begin({ elo: prefs.black, playerElo: prefs.white, player: 'w', watch, time })
  }
  const player: Color = prefs.side === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : (prefs.side as Color)
  if (prefs.elo < ENGINE_LEVEL) void maia.load().catch(() => undefined)
  begin({ elo: prefs.elo, playerElo: Math.min(prefs.elo, MAX_HUMAN_ELO), player, time })
})

button('new').onclick = openNewGame
button('hint').onclick = () => void hint()
button('back').onclick = () => {
  thinking?.abort()
  thinking = null
  despair = { w: 0, b: 0 }
  stuck = false
  present()
  forgetReview()
  game.takeBack()
  announced = null
  say(null)
  table.arrange(game.chess)
  sync()
  void reply()
}
button('resign').onclick = () => {
  game.finish({ winner: other(game.settings.player), reason: 'resignation' })
  sync()
  finish()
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
button('next-fault').onclick = () => {
  const all = lessons()
  // from the end of the game it starts again with the first one
  look((all.find((f) => f.ply > shown()) ?? all[0]).ply)
}
addEventListener('keydown', (e) => {
  if (posing || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return
  if ((e.target as HTMLElement).closest?.('input, select, textarea')) return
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
  lookFrom(above)
}
let above = false
function lookFrom(top: boolean) {
  above = top
  button('top').textContent = above ? 'Seat view' : 'Top view'
  table.stage.view(side, above ? 'top' : 'seat', performance.now())
}
button('top').onclick = () => lookFrom(!above)
button('panel-toggle').onclick = () => openPanel(!$('panel').classList.contains('open'))
button('settings-open').onclick = () => dialog('settings').showModal()

$('typed').addEventListener('submit', (e) => {
  e.preventDefault()
  const input = $<HTMLInputElement>('typed-move')
  const text = input.value.trim()
  if (!text || !game.playersTurn) return
  const plain = (s: string) => s.replace(/[+#x=-]/g, '').replace(/0/g, 'O').toLowerCase()
  const all = game.chess.moves({ verbose: true })
  // exact notation first: "bxc3" and "Bxc3" are different moves
  const m = all.find((x) => x.san.replace(/[+#]/g, '') === text.replace(/[+#]/g, '')) ?? all.find((x) => x.lan === text.toLowerCase()) ?? all.find((x) => plain(x.san) === plain(text))
  input.classList.toggle('wrong', !m)
  input.setAttribute('aria-invalid', String(!m))
  if (!m) return say(`${text} is not a legal move here.`)
  input.value = ''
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
const sound = $<HTMLInputElement>('sound')
sound.checked = prefs.sound
setSound(prefs.sound)
sound.onchange = () => {
  prefs.sound = sound.checked
  setSound(sound.checked)
  savePrefs()
}
/** Fills a group of settings with one button for each thing to choose from. */
function offer(group: string, name: string, choices: [value: string, label: string][], current: string, pick: (value: string) => void) {
  for (const [value, text] of choices) {
    const label = document.createElement('label')
    const input = Object.assign(document.createElement('input'), { type: 'radio', name, value, checked: value === current })
    input.onchange = () => pick(value)
    label.append(input, Object.assign(document.createElement('span'), { textContent: text }))
    $(group).append(label)
  }
}
for (const [i, side, name] of [[0, 'w', 'white-wood'], [1, 'b', 'black-wood']] as const)
  offer(`${name}s`, name, Object.entries(TIMBERS).filter(([, t]) => t.side === side).map(([value, t]) => [value, t.name]), timbers()[i], () => {
    prefs.set = `${chosen('white-wood')}/${chosen('black-wood')}`
    savePrefs()
    table.setTimbers(...timbers())
  })
offer('designs', 'design', Object.entries(DESIGNS).map(([value, d]) => [value, d.name]), design(), (value) => {
  prefs.design = value
  savePrefs()
  table.setDesign(design()).catch((e) => {
    console.warn(e)
    if (value === prefs.design) say('These pieces could not be downloaded. Check the connection, then choose them again.')
  })
})
offer('boards', 'board', Object.entries(BOARDS).map(([value, b]) => [value, b.name]), veneers(), (value) => {
  prefs.board = value
  savePrefs()
  table.setBoard(veneers())
})
/** Two-way choices about the pieces. */
const looks = {
  condition: () => table.setWear(prefs.condition === 'worn'),
  knights: (animate = true) => table.pieces.setKnights(prefs.knights === 'king', animate),
}
for (const name of ['condition', 'knights'] as const)
  document.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`).forEach((i) => {
    i.checked = i.value === prefs[name]
    i.onchange = () => {
      prefs[name] = i.value
      savePrefs()
      looks[name]()
    }
  })
function setBackdrop(name: BackdropName) {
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
const backdrop = (): BackdropName => (isBackdrop(prefs.backdrop) ? prefs.backdrop : 'room')
const backdrops = Object.entries(BACKDROPS).map(([value, b]): [string, string] => [value, b.name])
offer('backdrops', 'backdrop', backdrops, backdrop(), pickBackdrop)
for (const [value, name] of backdrops) $('photo-backdrop').append(new Option(name, value))
/** Settings and photo mode offer the same choice. */
function pickBackdrop(value: string) {
  prefs.backdrop = value
  savePrefs()
  document.querySelector<HTMLInputElement>(`input[name="backdrop"][value="${value}"]`)!.checked = true
  setBackdrop(backdrop())
}

// ---- photo mode -------------------------------------------------------------------
let posing = false
const select = (id: string) => $<HTMLSelectElement>(id)
const PHOTO_HELP = matchMedia('(pointer: coarse)').matches ? 'Drag to turn, pinch to come closer, move two fingers to shift.' : 'Drag to turn, scroll to come closer, drag with the right button to shift.'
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
  table.pose(on)
  if (!on) return button('photo-open').focus()
  select('photo-backdrop').value = backdrop()
  $('photo-note').textContent = PHOTO_HELP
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
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(picture), download: `staunton-move-${game.ply}.png` })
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
copy('copy-fen', () => game.chess.fen())
for (const id of ['settings', 'promotion']) dialog(id).addEventListener('click', (e) => e.target === e.currentTarget && dialog(id).close(''))
addEventListener('pointerdown', wakeSound, { once: true })
addEventListener('pagehide', () => started && write('staunton.game', game.save()))

maia.onchange = showMaia
button('maia-retry').onclick = () => void maia.load(true).catch(() => undefined)
addEventListener('online', () => maia.state === 'failed' && void maia.load(true).catch(() => undefined))
setInterval(() => {
  // the flag can also fall while a move is made or the game is saved
  if (!game.clock || announced === game) return
  if (game.tick() || game.result) {
    thinking?.abort()
    thinking = null
    sync()
    finish()
  } else showClocks()
}, 100)

// ---- curtain up -----------------------------------------------------------------
async function open() {
  const loading = $('loading')
  try {
    table = await Table.open(
      $<HTMLCanvasElement>('scene'),
      { movesFrom: (s) => (started && !posing && viewed === null && game.playersTurn ? game.movesFrom(s) : []), play: (m, dragged) => void playerMoves(m, dragged) },
      design(),
      timbers(),
      veneers(),
      backdrop(),
      (f) => loading.style.setProperty('--done', String(f)),
    )
  } catch (e) {
    console.error(e)
    loading.querySelector('span')!.textContent = 'The board could not be shown. This page needs WebGL 2 and a working connection. Reload to try again.'
    return
  }
  setBackdrop(backdrop())
  table.pieces.onland = (p, hard) => knock((table.pieces.design.size[p.type].h - 0.8) / 0.95, hard ? 1 : 0.4)
  table.stage.inset = () => (matchMedia('(max-width: 820px), (max-height: 560px)').matches ? 0 : 252)
  table.stage.resize()
  looks.condition()
  looks.knights(false)
  table.arrange(game.chess, false)
  table.stage.view(side, 'seat', 0, false)
  sync()
  if (import.meta.env.DEV || location.hash === '#debug') Object.assign(window, { staunton: { table, maia, game: () => game, perform, begin } })
  loading.classList.add('gone')
  fetch(`${import.meta.env.BASE_URL}openings.tsv`)
    .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
    .then((text) => {
      book = parseBook(text)
      showOpening()
    })
    .catch((e) => console.warn(`The names of openings could not be loaded: ${e.message}`))
  if (!started) return openNewGame()
  if (game.settings.elo < ENGINE_LEVEL || (game.settings.watch && game.settings.playerElo < ENGINE_LEVEL)) void maia.load().catch(() => undefined)
  void reply()
}
void open()
