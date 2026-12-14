import { Maia } from './engine/maia'
import { describeLevel, ELO_STEP, ENGINE_LEVEL, MIN_ELO } from './engine/levels'
import { choose, thinkingTime, type Minds } from './engine/opponent'
import { browserStockfish, isMate, mateIn } from './engine/stockfish'
import { Game, other, type Color, type Result, type SavedGame, type Settings, type TimeControl } from './game'
import { SIZE } from './scene/layout'
import { Table } from './scene/table'
import type { TimberName } from './scene/wood'
import { knock, setSound, wakeSound } from './sound'

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const button = (id: string) => $<HTMLButtonElement>(id)
const dialog = (id: string) => $<HTMLDialogElement>(id)
const chosen = (name: string) => document.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)!.value

// ---- what the browser remembers ------------------------------------------------
interface Preferences {
  elo: number
  side: string
  time: string
  set: string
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
const prefs: Preferences = { elo: 1200, side: 'w', time: 'none', set: 'boxwood/ebony', evaluation: false, sound: true, ...read<Preferences>('staunton.prefs') }
const savePrefs = () => write('staunton.prefs', prefs)
const timbers = () => prefs.set.split('/') as [TimberName, TimberName]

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
let despair = 0

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const t = setTimeout(resolve, ms)
    signal.addEventListener('abort', () => (clearTimeout(t), resolve()), { once: true })
  })

// ---- the game -------------------------------------------------------------------
function begin(settings: Settings) {
  thinking?.abort()
  game = new Game(settings)
  started = true
  despair = 0
  side = settings.player
  say(null)
  table.arrange(game.chess)
  table.mark({})
  table.stage.view(side, 'seat', performance.now())
  sync()
  void reply()
}

function perform(uci: string, animate = true) {
  const move = game.play(uci)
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
  if (!started || game.result || game.playersTurn || thinking) return
  const mine = game
  const control = (thinking = new AbortController())
  const { signal } = control
  sync()
  const asked = performance.now()
  let pause = 2000
  try {
    const choice = await choose(minds, mine.chess.fen(), mine.settings.elo, mine.settings.playerElo, Math.random, signal)
    if (signal.aborted || game !== mine) return
    const clock = mine.clock && { left: mine.clock[mine.turn] / 1000, increment: mine.settings.time!.increment }
    pause = thinkingTime(choice.doubt, mine.ply, clock) * 1000 - (performance.now() - asked)
    if (pause > 0) await sleep(pause, signal)
    if (signal.aborted || game !== mine || mine.result) return
    // people resign lost games, though beginners play on to mate
    despair = choice.hope < 0.04 ? despair + 1 : 0
    if (despair >= 4 && mine.settings.elo >= 1000 && mine.settings.elo < ENGINE_LEVEL && mine.ply > 30) {
      mine.finish({ winner: mine.settings.player, reason: 'resignation' })
      sync()
      finish()
      return
    }
    thinking = null
    perform(choice.uci)
  } catch (e) {
    if (signal.aborted || game !== mine || mine.result) return
    console.error(e)
    say('The opponent could not find a move. Take back or start a new game.')
  } finally {
    if (thinking === control) thinking = null
    if (game === mine) sync()
  }
}

const outcome = (r: Result): string => {
  const me = game.settings.player
  if (r.winner === null) return r.reason === 'agreement' ? 'Draw agreed' : r.reason === 'time' ? 'Draw: time ran out, but mate was impossible' : `Draw by ${r.reason}`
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

function finish() {
  thinking?.abort()
  thinking = null
  const r = game.result!
  if (r.winner && r.reason !== 'time') table.topple(other(r.winner))
  openPanel(true)
}

// ---- advice ---------------------------------------------------------------------
let evaluating: AbortController | null = null
function evaluate() {
  evaluating?.abort()
  $('evaluation').hidden = !prefs.evaluation
  if (!prefs.evaluation || !started) return
  if (game.result) return showScore(game.result.winner === null ? 0 : game.result.winner === 'w' ? 1e5 : -1e5, outcomeScore(game.result))
  const control = (evaluating = new AbortController())
  const sign = game.turn === 'w' ? 1 : -1
  const show = (score: number) => {
    if (control.signal.aborted) return
    const s = score * sign
    showScore(s, isMate(s) ? `M${Math.abs(mateIn(s))}` : `${s > 0 ? '+' : s < 0 ? '−' : ''}${Math.abs(s / 100).toFixed(1)}`)
  }
  adviser
    .search(game.chess.fen(), { movetime: 700, signal: control.signal, onUpdate: ([l]) => l.depth > 7 && show(l.score) })
    .then(([l]) => l && show(l.score))
    .catch(() => undefined)
}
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
  const last = game.history.at(-1)
  const check = game.chess.inCheck() && !game.result ? game.chess.findPiece({ type: 'k', color: game.turn })[0] : null
  table.mark({ last: last && [last.from, last.to], check })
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
function showRival() {
  const { elo } = game.settings
  const level = describeLevel(elo)
  $('rival-name').textContent = elo >= ENGINE_LEVEL ? level.name : `${level.name}, ${level.label}`
  let state = ''
  if (started && !game.result && !game.playersTurn) {
    const arriving = elo < ENGINE_LEVEL && maia.state === 'loading'
    state = !arriving ? 'Thinking…' : maia.progress < 1 ? `On the way: ${Math.round(maia.progress * 100)}% downloaded` : 'Sitting down…'
  } else if (maia.state === 'failed' && elo < ENGINE_LEVEL) state = 'Maia could not be loaded. Stockfish is playing at this rating.'
  $('rival-state').textContent = state
}
function sync() {
  showRival()
  showClocks()
  $('you-state').textContent = game.result ? outcome(game.result) : !started ? '' : !game.playersTurn ? '' : game.chess.inCheck() ? 'You are in check' : 'Your move'

  const list = $('moves')
  const { history } = game
  list.replaceChildren()
  for (let i = 0; i < history.length; i += 2) {
    const li = document.createElement('li')
    for (const text of [`${i / 2 + 1}.`, history[i].san, history[i + 1]?.san ?? '']) li.append(Object.assign(document.createElement('span'), { textContent: text }))
    if (i + 2 >= history.length) li.children[history[i + 1] ? 2 : 1].className = 'now'
    list.append(li)
  }
  list.scrollTop = list.scrollHeight

  button('hint').disabled = !started || !game.playersTurn
  button('back').disabled = !started || !game.canTakeBack
  button('resign').disabled = !started || !!game.result || game.ply < 1
  $<HTMLInputElement>('typed-move').disabled = !started || !game.playersTurn
  refreshMarks()
  write('staunton.game', started ? game.save() : null)
  if (game.ply !== evaluated.ply || game !== evaluated.game) {
    evaluated = { game, ply: game.ply }
    evaluate()
  }
}
let evaluated: { game: Game | null; ply: number } = { game: null, ply: -1 }

function openPanel(open: boolean) {
  $('panel').classList.toggle('open', open)
  $('panel-toggle').setAttribute('aria-expanded', String(open))
}

// ---- controls -------------------------------------------------------------------
const level = $<HTMLInputElement>('level')
Object.assign(level, { min: String(MIN_ELO), max: String(ENGINE_LEVEL), step: String(ELO_STEP) })
function showLevel() {
  const d = describeLevel(Number(level.value))
  $('level-elo').textContent = d.label
  $('level-name').textContent = d.name
  $('level-detail').textContent = d.detail
  level.setAttribute('aria-valuetext', `${d.label}, ${d.name}`)
}
level.addEventListener('input', showLevel)

function openNewGame() {
  level.value = String(prefs.elo)
  showLevel()
  for (const [name, value] of [['side', prefs.side], ['time', prefs.time]])
    document.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`).forEach((i) => (i.checked = i.value === value))
  button('new-cancel').hidden = !started
  dialog('new-game').returnValue = ''
  dialog('new-game').showModal()
}
dialog('new-game').addEventListener('cancel', (e) => !started && e.preventDefault())
dialog('new-game').addEventListener('close', () => {
  if (dialog('new-game').returnValue !== 'start') return started ? undefined : openNewGame()
  wakeSound()
  Object.assign(prefs, { elo: Number(level.value), side: chosen('side'), time: chosen('time') })
  savePrefs()
  const [minutes, increment] = prefs.time.split('+').map(Number)
  const time: TimeControl | null = prefs.time === 'none' ? null : { minutes, increment }
  const player: Color = prefs.side === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : (prefs.side as Color)
  if (prefs.elo < ENGINE_LEVEL) void maia.load().catch(() => undefined)
  openPanel(false)
  begin({ elo: prefs.elo, playerElo: Math.min(prefs.elo, 2600), player, time })
})

button('new').onclick = openNewGame
button('hint').onclick = () => void hint()
button('back').onclick = () => {
  thinking?.abort()
  thinking = null
  despair = 0
  game.takeBack()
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
button('flip').onclick = () => {
  side = other(side)
  table.stage.view(side, 'seat', performance.now())
}
let above = false
button('top').onclick = () => {
  above = !above
  button('top').textContent = above ? 'Seat view' : 'Top view'
  table.stage.view(side, above ? 'top' : 'seat', performance.now())
}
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
document.querySelectorAll<HTMLInputElement>('input[name$="-wood"]').forEach((i) => {
  i.checked = timbers().includes(i.value as TimberName)
  i.onchange = () => {
    prefs.set = `${chosen('white-wood')}/${chosen('black-wood')}`
    savePrefs()
    table.setTimbers(...timbers())
  }
})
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

maia.onchange = showRival
setInterval(() => {
  if (!game.clock || game.result) return
  if (game.tick()) {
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
      { movesFrom: (s) => (started && game.playersTurn ? game.movesFrom(s) : []), play: (m, dragged) => void playerMoves(m, dragged) },
      timbers(),
      (f) => loading.style.setProperty('--done', String(f)),
    )
  } catch (e) {
    console.error(e)
    loading.querySelector('span')!.textContent = 'The board could not be shown. This page needs WebGL 2 and a working connection. Reload to try again.'
    return
  }
  table.pieces.onland = (p, hard) => knock((SIZE[p.type].h - 0.8) / 0.95, hard ? 1 : 0.4)
  table.stage.inset = () => (matchMedia('(max-width: 820px), (max-height: 560px)').matches ? 0 : 252)
  table.stage.resize()
  table.arrange(game.chess, false)
  table.stage.view(side, 'seat', 0, false)
  sync()
  if (import.meta.env.DEV || location.hash === '#debug') Object.assign(window, { staunton: { table, maia, game: () => game, perform, begin } })
  loading.classList.add('gone')
  if (!started) return openNewGame()
  if (game.settings.elo < ENGINE_LEVEL) void maia.load().catch(() => undefined)
  void reply()
}
void open()
