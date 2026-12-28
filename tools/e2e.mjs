// Plays the built site with a real mouse.  node tools/e2e.mjs http://localhost:5198/chess/ [parts]
// The parts (chess, games, draws, watch, phone, go, views, library, openings, endgames, lessons, golessons, teacher, teacherphone, chessteacher, chessteacherphone, whynot, whynotmove, proverbs, coachcard, goaids, dialogs, coach, coachphone, pawns, goendgames, rules, offline, menu, menusettings, menuphone, menuturn) need nothing of one another, so several runs can share them out:
// node tools/e2e.mjs <url> go,phone. Without a name every part is played, one after the other.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const url = process.argv[2] + '#debug'
const PARTS = ['chess', 'games', 'draws', 'watch', 'phone', 'go', 'views', 'library', 'openings', 'endgames', 'lessons', 'golessons', 'teacher', 'teacherphone', 'chessteacher', 'chessteacherphone', 'whynot', 'whynotmove', 'proverbs', 'coachcard', 'goaids', 'dialogs', 'coach', 'coachphone', 'pawns', 'goendgames', 'rules', 'offline', 'menu', 'menusettings', 'menuphone', 'menuturn']
const parts = process.argv[3]?.split(',') ?? PARTS
for (const name of parts) assert.ok(PARTS.includes(name), `There is no part ${name}: ${PARTS.join(', ')}`)
const plays = (name) => parts.includes(name)
// Chrome draws on the graphics card of a computer or of GitHub's Macs; on Linux on the processor, many times slower
const drawing = { win32: ['--use-angle=d3d11', '--enable-gpu'], darwin: ['--use-angle=metal', '--enable-gpu'] }[process.platform] ?? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const b = await chromium.launch({ channel: 'chrome', args: [...drawing, '--ignore-gpu-blocklist', '--mute-audio'] })
// moves are typed all through, in the part of the menu that More opens
const opened = () => { if (location.protocol === 'about:') return; const k = 'staunton.prefs', v = JSON.parse(localStorage.getItem(k) ?? '{}'); if (v.more === undefined) localStorage.setItem(k, JSON.stringify({ ...v, more: true })) }
const fresh = async (how) => { const c = await b.newContext(how); await c.addInitScript(opened); return c }
const context = await fresh({ viewport: { width: 1400, height: 800 } })
let p = await context.newPage()
const problems = []
const watch = (p) => {
  p.on('console', (m) => m.type() === 'error' && problems.push(m.text().slice(0, 600)))
  p.on('pageerror', (e) => problems.push(e.message))
  // a page left while it still fetches something has not failed
  p.on('requestfailed', (r) => r.failure()?.errorText !== 'net::ERR_ABORTED' && problems.push('failed ' + r.url()))
}
watch(p)
const step = (s) => console.log('ok', s)
// Presses New game's button and waits until its game has begun: the dialog is shut a moment before it says so, and a game a
// check began in between was replaced by the dialog's
const startNew = async (press) => {
  const closed = p.evaluate(() => new Promise((done) => document.querySelector('#new-game').addEventListener('close', () => done(), { once: true })))
  await p[press]('#new-start')
  await closed
}
const at = (sq, y = 0) => p.evaluate(([sq, y]) => {
  const { stage, pieces } = staunton.table
  const v = pieces.all[0].position.clone().set(sq.charCodeAt(0) - 97 - 3.5, y, 4.5 - Number(sq[1])).project(stage.camera)
  return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight]
}, [sq, y])
const click = async (sq, y) => p.mouse.click(...(await at(sq, y)))
const plies = () => p.evaluate(() => staunton.game().ply)
const until = (n) => p.waitForFunction((n) => staunton.game().ply >= n, n, { timeout: 90000 })
const quiet = () => p.waitForFunction(() => !staunton.table.pieces.moving && staunton.game().playersTurn, null, { timeout: 30000 })
// a board let go glides on, for seconds on a slow machine: wait until it stands before noting where it is
const atRest = () => p.evaluate(async () => { const { controls } = staunton.table.stage; let was = [], calm = 0
  for (const end = performance.now() + 15000; calm < 6 && performance.now() < end; ) { await new Promise(requestAnimationFrame); const now = [controls.target.x, controls.target.z, controls.getDistance()]; calm = now.every((v, k) => Math.abs(v - was[k]) < 1e-4) ? calm + 1 : 0; was = now }
  if (calm < 6) throw new Error('the board never came to rest') })
const standing = () => p.evaluate(() => staunton.table.pieces.all.filter((q) => q.square).map((q) => q.color + q.type + q.square).sort().join())
/** A game on the table, for a part that is not played after the first one. */
const sitDown = async () => {
  await p.goto(url); await p.waitForSelector('#new-game[open]')
  await p.evaluate(() => { document.querySelector('#new-game').close(); staunton.begin({ elo: 600, playerElo: 600, player: 'w', time: null }) })
}

if (plays('chess')) {
await p.goto(url)
await p.waitForSelector('#new-game[open]')
await p.waitForFunction(() => document.querySelector('#loading').classList.contains('gone'))
await p.screenshot({ path: '.shots/e-new.png' })
await p.locator('#level').fill('1500')
assert.equal(await p.textContent('#level-name'), 'Club player')
await p.click('text=Start game')

await p.waitForTimeout(1200)

await click('e2', 0.4)
await p.screenshot({ path: '.shots/e-selected.png' })
await click('e4')
assert.equal(await plies(), 1)
step('click to move')
const t = Date.now()
await until(2)
assert.equal(await p.evaluate(() => staunton.maia.state), 'ready')
step(`Maia answered ${await p.evaluate(() => staunton.game().history[1].san)} after ${Date.now() - t} ms, download included`)

await quiet()
const [x1, y1] = await at('g1', 0.3)
const [x2, y2] = await at('f3', 0.32)
await p.mouse.move(x1, y1); await p.mouse.down(); await p.mouse.move((x1 + x2) / 2, (y1 + y2) / 2, { steps: 6 }); await p.mouse.move(x2, y2, { steps: 6 }); await p.mouse.up()
assert.equal(await p.evaluate(() => staunton.game().history[2]?.san), 'Nf3')
step('drag to move')
await until(4); await quiet()
await p.fill('#typed-move', 'Bc4'); await p.keyboard.press('Enter')
if ((await plies()) !== 5) { console.log('   Bc4 blocked here, playing a3'); await p.fill('#typed-move', 'a3'); await p.keyboard.press('Enter') }
assert.equal(await plies(), 5)
step('typed move')
await until(6); await quiet()
await p.click('#hint')
await p.waitForFunction(() => document.querySelector('#advice').textContent.startsWith('Consider'))
step('hint: ' + (await p.textContent('#advice')))
await p.click('#back')
assert.equal(await plies(), 4)
step('take back')

await p.reload(); await p.waitForFunction(() => window.staunton)
assert.equal(await plies(), 4)
await p.waitForFunction(() => staunton.maia.state === 'ready')
step('reload resumes the game, model from cache')

// a whole position driven through promotion, capture and mate
await p.evaluate(() => {
  staunton.begin({ elo: 600, playerElo: 600, player: 'w', time: { minutes: 3, increment: 2 } })
})
for (const m of 'e2e4 d7d5 e4d5 c7c6 d5c6 a7a6 c6b7 a6a5'.split(' ')) await p.evaluate((m) => { if (staunton.game().ply < 8) staunton.perform(m) }, m)
await p.waitForTimeout(1600); await quiet()
await click('b7', 0.3); await click('a8', 0.4)
await p.waitForSelector('#promotion[open]')
await p.click('#promotion >> text=Queen'); await until(9)
assert.match(await p.evaluate(() => staunton.game().history[8].san), /bxa8=Q/)
step('capture with promotion')
// a timed game has the chess clock on the table, its running side's button up
assert.equal(await p.evaluate(() => staunton.table.clock.group.visible), true)
step('the chess clock stands beside the board')
await p.waitForTimeout(2500)
await p.screenshot({ path: '.shots/e-promo.png' })
await p.evaluate(() => {
  staunton.begin({ elo: 600, playerElo: 600, player: 'w', time: null })
  for (const m of 'e2e4 e7e5 d1h5 b8c6 f1c4 g8f6 h5f7'.split(' ')) staunton.perform(m)
})
assert.equal(await p.textContent('#you-state'), 'Checkmate. You win')
assert.equal(await p.evaluate(() => staunton.table.clock.group.visible), false)
await p.waitForFunction(() => staunton.table.stage.settled, null, { timeout: 40000 })
await p.screenshot({ path: '.shots/e-mate.png' })
step('checkmate')

// looking back through the finished game, then going over it
const end = await standing()
await p.keyboard.press('ArrowLeft')
assert.notEqual(await standing(), end)
await p.keyboard.press('Home')
assert.match(await standing(), /wpe2/)
assert.equal(await p.isDisabled('#earlier'), true)
await p.click('#latest')
assert.equal(await standing(), end)
step('stepping through the game')
assert.equal(await p.textContent('#opening strong'), "King's Pawn Game")
step('opening: ' + (await p.textContent('#opening')))
await p.click('#review')
await p.waitForFunction(() => document.querySelector('#advice').textContent.startsWith('You:'), null, { timeout: 60000 })
const verdict = await p.textContent('#advice')
assert.equal(await p.textContent('#moves .blunder'), 'Nf6??')
// every move has its sign, and the report opens with both sides' accuracy
assert.equal(await p.locator('#moves button .mark').count(), await p.locator('#moves button').count())
await p.click('#analysis-open')
assert.match(await p.textContent('#accuracy'), /\d+\.\d.*\d+\.\d/)
await p.click('#analysis .primary')
await p.click('#moves .blunder')
await p.waitForFunction(() => /Nf6 is a blunder.*players rated 600|Nf6 is a blunder.*rated 600 plays/.test(document.querySelector('#advice').textContent))
await p.waitForTimeout(2500)
await p.screenshot({ path: '.shots/e-review.png' })
assert.match(await standing(), /bnf6/)
// with a second mistake there would be three buttons here: all stay within the panel
assert.deepEqual(await p.evaluate(() => { const next = document.querySelector('#next-fault'), was = next.hidden; next.hidden = false; const edge = document.querySelector('#panel').getBoundingClientRect().right; const out = [...document.querySelectorAll('#reviewing button:not([hidden])')].filter((b) => b.getBoundingClientRect().right > edge).map((b) => b.id); next.hidden = was; return out }), [])
await p.click('#better')
assert.doesNotMatch(await standing(), /bnf6/)
step(`review: ${verdict} ${await p.textContent('#advice')}`)

// the game goes on while the player looks back
await p.evaluate(() => staunton.begin({ elo: 600, playerElo: 600, player: 'w', time: null }))
await p.evaluate(() => staunton.perform('e2e4'))
await p.keyboard.press('ArrowLeft')
await p.evaluate(() => staunton.perform('e7e5'))
assert.match(await standing(), /bpe5.*wpe4/)
await p.keyboard.press('ArrowLeft')
await click('d2', 0.4); await click('d4')
assert.equal(await plies(), 2)
await p.keyboard.press('End')
step('a new move brings the board back to the present')

// the other set, chosen in the settings, is picked up and remembered like the first
await p.evaluate(() => staunton.begin({ elo: 2650, playerElo: 2600, player: 'w', time: null }))
await p.click('#settings-open'); await p.check('input[value=dubrovnik]'); await p.keyboard.press('Escape')
await p.waitForFunction(() => staunton.table.pieces.design.name === 'Dubrovnik')
await p.waitForTimeout(1500)
await click('g1', 1); await click('f3')
assert.equal(await p.evaluate(() => staunton.game().history[0]?.san), 'Nf3')
await until(2)
await p.reload(); await p.waitForFunction(() => window.staunton)
assert.equal(await p.evaluate(() => staunton.table.pieces.design.name), 'Dubrovnik')
step('the other set')

// the Lewis men are figures on oblong bases: a click on the body of one still picks it up
await p.evaluate(() => staunton.begin({ elo: 2650, playerElo: 2600, player: 'w', time: null }))
await p.click('#settings-open'); await p.check('input[value=lewis]'); await p.keyboard.press('Escape')
await p.waitForFunction(() => staunton.table.pieces.design.name === 'Lewis')
await p.waitForTimeout(1500)
await click('g1', 1.2); await click('f3')
assert.equal(await p.evaluate(() => staunton.game().history[0]?.san), 'Nf3')
step('the Lewis set')

// playing Black: the opponent opens
await p.evaluate(() => staunton.begin({ elo: 2650, playerElo: 2600, player: 'b', time: null }))
await until(1)
step('Stockfish opens with ' + (await p.evaluate(() => staunton.game().history[0].san)))
await p.evaluate(() => staunton.begin({ elo: 2400, playerElo: 2400, player: 'b', time: null }))
await until(1)
step('2400 opens with ' + (await p.evaluate(() => staunton.game().history[0].san)))

}
if (plays('games')) {
if (!plays('chess')) await sitDown()
// two people at one board, which turns to whoever is to move
const facing = (side) => p.waitForFunction((side) => {
  const { stage, pieces } = staunton.table
  return !pieces.moving && Math.sign(stage.camera.position.z) === side && Math.abs(Math.sin(stage.controls.getAzimuthalAngle())) < 1e-3
}, side, { timeout: 20000 })
await p.click('#new'); await p.check('input[value=local]')
assert.equal(await p.isVisible('#level'), false)
await p.click('#new-start'); await facing(1); await p.waitForTimeout(1000)
await click('e2', 0.4); await click('e4'); await facing(-1)
await click('e7', 0.4); await click('e5'); await facing(1)
assert.equal(await plies(), 2)
assert.equal(await p.textContent('#you-state'), 'Your move')
await p.click('#back'); await facing(-1)
assert.equal(await plies(), 1)
await p.click('#resign')
assert.equal(await p.textContent('#you-state'), 'Black resigns. White wins')
step('two people, the board turning')

// a finished game from a file, still there with its review after a reload
const load = async (text) => {
  await p.click('#new'); await p.click('#setup summary')
  await p.setInputFiles('#setup-file', { name: 'game.pgn', mimeType: 'text/plain', buffer: Buffer.from(text) })
  await p.waitForFunction(() => document.querySelector('#setup-note').textContent)
}
await load('4k3/8/8/8/8/8/4R3/4K3 w - - 0 1')
await p.click('#new-start')
assert.equal(await p.textContent('#setup-note'), 'Black is in check, but it is not their move.')
assert.equal(await p.isVisible('#new-game'), true)
await p.click('#new-cancel')
await load('[Event "Café"]\n[White "Ann"]\n[Black "Bo"]\n[BlackElo "900"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0')
await p.click('text=Open game')
await p.waitForFunction(() => document.querySelector('#rival-name').textContent === 'Black: Bo') // the dialog closes a moment after the click
assert.equal(await p.textContent('#you-state'), 'Checkmate. White wins')
await p.click('#review')
await p.waitForFunction(() => document.querySelector('#advice').textContent.startsWith('White:'), null, { timeout: 60000 })
await p.reload(); await p.waitForFunction(() => window.staunton)
assert.equal(await p.textContent('#you-state'), 'Checkmate. White wins')
await p.waitForFunction(() => !staunton.table.pieces.moving)
await p.click('#moves .blunder')
assert.match(await p.textContent('#advice'), /Nf6 is a blunder/)
step('a loaded game and its review survive a reload')

// a position of one's own against the opponent, who is to move
await load('4k3/4p3/8/8/8/8/4P3/4K3 b - - 0 30')
await p.check('input[value=play]'); await p.check('input[name=side][value=w]'); await p.click('#new-start')
await until(1); await quiet()
assert.match(await p.textContent('#moves'), /^30\.…/)
assert.equal((await standing()).split(',').length, 4)
await p.waitForTimeout(1200)
await click('e1', 0.5); await click('d1')
assert.equal(await p.evaluate(() => staunton.game().history[1]?.san), 'Kd1')
await p.reload(); await p.waitForFunction(() => window.staunton)
assert.match(await p.evaluate(() => staunton.game().pgn()), /FEN "4k3/)
step('playing on from a position')

// a puzzle through the dialog: a wrong move is taken back, the line solves it, a reload keeps it
await p.click('#new'); await p.check('input[value=puzzle]')
await p.locator('#puzzle-level').fill('1500')
await p.click('text=Start puzzle')
const turn = () => p.waitForFunction(() => staunton.game().settings.puzzle && staunton.game().playersTurn, null, { timeout: 30000 })
await turn()
const line = await p.evaluate(() => staunton.game().settings.puzzle.line)
assert.equal(await p.isVisible('#evaluation'), false)
await p.reload(); await p.waitForFunction(() => window.staunton); await turn()
const wrong = await p.evaluate((want) => staunton.game().chess.moves({ verbose: true }).find((m) => m.lan !== want && !m.san.includes('#')).lan, line[1])
await p.fill('#typed-move', wrong); await p.press('#typed-move', 'Enter')
await p.waitForFunction(() => /not the move/.test(document.querySelector('#advice').textContent))
await turn()
for (let i = 1; i < line.length; i += 2) {
  await p.waitForFunction((n) => staunton.game().playersTurn && staunton.game().ply === n, i, { timeout: 30000 })
  await p.fill('#typed-move', line[i]); await p.press('#typed-move', 'Enter')
}
await p.waitForFunction(() => document.querySelector('#you-state').textContent === 'Solved')
await p.screenshot({ path: '.shots/e-puzzle.png' })
step('puzzle: ' + (await p.textContent('#advice')))
await p.click('#earlier'); await p.click('#play-on')
await p.waitForFunction(() => !staunton.game().settings.puzzle)
assert.equal(await p.isVisible('#next-puzzle'), false)
step('a solved puzzle played on as a game')

}
if (plays('draws')) {
// the computer is offered draws: it takes one when it is worse, refuses when it is better, and may be asked while it thinks
const hall = await fresh({ viewport: { width: 1200, height: 860 } })
p = await hall.newPage(); watch(p)
await sitDown()
const from = (start, elo = 2650) => p.evaluate(([start, elo]) => staunton.begin({ elo, playerElo: 2600, player: 'w', time: null, start }), [start, elo])
const type = async (m) => { await p.fill('#typed-move', m); await p.press('#typed-move', 'Enter') }
const says = (r) => p.waitForFunction((r) => new RegExp(r).test(document.querySelector('#advice').textContent), r, { timeout: 30000 })
const agreed = () => p.waitForFunction(() => staunton.game().result?.reason === 'agreement', null, { timeout: 30000 })
const label = () => p.textContent('#draw')
await from('6k1/5ppp/8/8/8/8/5PPP/3QR1K1 w - - 0 40') // White is a queen and a rook up
assert.equal(await label(), 'Offer draw'); assert.equal(await p.isDisabled('#draw'), true)
await type('h3'); await until(2)
await p.click('#draw'); await agreed()
step('draws: taken by a computer that is losing')
await from('3qr1k1/5ppp/8/8/8/8/5PPP/6K1 w - - 0 40')
await type('h3'); await until(2)
if (await p.evaluate(() => !staunton.game().result)) { await p.click('#draw'); assert.equal(await label(), 'Draw offered'); await says('declines') }
assert.equal(await p.isDisabled('#draw'), true)
await p.click('#back'); await type('g3'); await until(2)
assert.equal(await p.isDisabled('#draw'), true) // not asked again by taking a move back
step('draws: refused by one that is winning')
await from('6k1/5ppp/8/8/8/8/5PPP/3QR1K1 w - - 0 40')
await type('h3'); await p.click('#draw'); await agreed()
assert.equal(await p.evaluate(() => staunton.game().ply), 1)
step('draws: asked while it thinks')
// a wall of pawns that nobody passes: after some even moves the computer offers one itself, and playing on turns it down
await from('4k3/8/1p1p1p1p/pPpPpPpP/P1P1P1P1/8/8/4K3 w - - 0 60')
const walk = ['Kf2', 'Kg3', 'Kh3', 'Kh2', 'Kg1', 'Kf1', 'Ke2', 'Kd3', 'Kc3', 'Kb3']
let k = 0
for (; k < walk.length && (await label()) !== 'Accept draw'; k++) {
  await type(walk[k]); await until(2 * k + 2)
  await p.waitForFunction(() => staunton.game().playersTurn || staunton.game().result); await p.waitForTimeout(100)
}
assert.equal(await label(), 'Accept draw'); await says('offers a draw')
assert.ok(await p.evaluate(() => { const edge = document.querySelector('#panel').getBoundingClientRect().right; return [...document.querySelectorAll('.playing button:not([hidden])')].every((b) => b.getBoundingClientRect().right <= edge) }), 'a button runs out of the panel')
await p.screenshot({ path: '.shots/e-draw.png' })
await type(walk[k]); assert.equal(await label(), 'Offer draw')
await until(2 * k + 2); await p.waitForFunction(() => staunton.game().playersTurn)
await p.click('#draw'); await agreed()
step('draws: offered by the computer, turned down, then agreed')
}

if (plays('watch')) {
if (!plays('chess') && !plays('games') && !plays('draws')) await sitDown()
// two artificial players, set up through the dialog
await p.click('#new'); await p.check('input[value=watch]')
await p.locator('#white-level').fill('1100'); await p.locator('#level').fill('2650')
assert.equal(await p.textContent('#white-level-name'), 'Casual player')
assert.equal(await p.textContent('#level-name'), 'Stockfish')
await p.screenshot({ path: '.shots/e-watch-new.png' })
await p.click('text=Start game'); await p.click('#pace')
await until(6)
assert.equal(await p.isVisible('#hint'), false)
await p.click('#pause')
const held = await plies()
await p.waitForTimeout(2500)
assert.equal(await plies(), held)
await p.screenshot({ path: '.shots/e-watch.png' })
await p.click('#flip'); await p.click('#pause'); await until(held + 2)
step('two artificial players, paused and resumed')
await p.evaluate(() => staunton.begin({ elo: 2650, playerElo: 600, player: 'w', watch: true, time: null }))
await p.waitForFunction(() => staunton.game().result, null, { timeout: 180000 })
step('watched to the end: ' + (await p.textContent('#you-state')) + ` after ${await plies()} half-moves`)

}
if (plays('phone')) {
const phone = await fresh({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
p = await phone.newPage(); watch(p)
await p.goto(url); await p.waitForSelector('#new-game[open]'); await p.waitForTimeout(800)
await p.screenshot({ path: '.shots/m-new.png' })
await p.click('text=Start game'); await p.waitForTimeout(1200)
await p.touchscreen.tap(...(await at('d2', 0.4))); await p.touchscreen.tap(...(await at('d4')))
await until(2); await quiet()
await p.waitForTimeout(2500)
await p.screenshot({ path: '.shots/m-play.png' })
await p.click('#panel-toggle'); await p.waitForTimeout(300)
await p.screenshot({ path: '.shots/m-panel.png' })
step('phone: tap to move')
// a pinch in 2D zooms even when its first finger lands on one's own man; one finger still drags a man, or slides the board
await p.click('#view'); await p.waitForFunction(() => staunton.table.pieces.flat)
await p.evaluate(() => staunton.begin({ elo: 600, playerElo: 600, player: 'w', local: true, time: null })); await p.click('#panel-toggle'); await p.waitForTimeout(1500)
const hands = await phone.newCDPSession(p)
const fingers = async (type, ...points) => { await hands.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) }); await p.waitForTimeout(20) }
const seen = () => p.evaluate(() => { const { controls } = staunton.table.stage; return { far: controls.getDistance(), x: controls.target.x, z: controls.target.z, held: staunton.table.selected } })
const [ax, ay] = await at('e2'), first = await seen()
await fingers('touchStart', [ax, ay]); await fingers('touchStart', [ax, ay], [ax + 40, ay])
for (let i = 1; i <= 10; i++) await fingers('touchMove', [ax - 6 * i, ay], [ax + 40 + 6 * i, ay])
await fingers('touchEnd'); await p.waitForTimeout(700)
const pinched = await seen()
assert.ok(pinched.far < first.far * 0.7, `a pinch begun on a man took the view from ${first.far} to ${pinched.far}`)
assert.deepEqual([await plies(), pinched.held], [0, null])
await p.evaluate(() => document.querySelector('#top').click()); await p.waitForTimeout(1200)
const drag = async (from, to, after = 700) => { await fingers('touchStart', from); for (let i = 1; i <= 8; i++) await fingers('touchMove', from.map((v, k) => v + ((to[k] - v) * i) / 8)); await fingers('touchEnd'); await p.waitForTimeout(after) }
await drag(await at('e5'), await at('d4'))
assert.ok((await seen()).z !== 0 && (await plies()) === 0, 'one finger does not slide the board')
await atRest(); const rest = await seen()
// looked at before the board turns to Black, 0.65 s after the move
await drag(await at('e2'), await at('e4', 0.32), 200)
assert.equal(await p.evaluate(() => staunton.game().history.at(-1)?.san), 'e4')
assert.ok(Math.hypot((await seen()).x - rest.x, (await seen()).z - rest.z) < 0.05, 'the board slid under a man being dragged')
// the men taken lie by the taker, the dearest first, and the side ahead has its lead beside its name
await p.evaluate(() => { for (const m of 'd7d5 e4d5 d8d5 b1c3 d5a5 d1g4 c8g4'.split(' ')) staunton.perform(m) }); await p.waitForTimeout(700)
assert.deepEqual([await p.textContent('#you-lead'), await p.textContent('#rival-lead')], ['', '+9'])
assert.deepEqual(await p.evaluate(() => { const { pieces } = staunton.table; return [pieces.all.filter((q) => !q.square).map((q) => q.color + q.type).sort().join(), staunton.table.rim.group.visible] }), ['bp,wp,wq', true])
step('phone: the 2D board pinched, slid and played on')
// go in 2D: on a crowded board the first tap aims, and the button, or a second tap there, places the stone
await p.evaluate(() => { const g = new staunton.Go({ size: 19, scoring: 'area', komi: 7.5 }); g.play('Q16'); staunton.enterGo(g, false) }); await p.waitForTimeout(600)
if ((await p.textContent('#view')) === '2D') await p.evaluate(() => document.querySelector('#view').click())
await p.waitForTimeout(1200); await p.waitForFunction(() => !staunton.table.stage.glide && document.querySelector('#loading').classList.contains('gone'))
const tapGo = async (name) => { const { x, y } = await p.evaluate((name) => staunton.table.goban.onPage(staunton.go().parse(name), staunton.table, true), name); await p.touchscreen.tap(x, y); await p.waitForTimeout(250) }
const goMoves = () => p.evaluate(() => staunton.go().moves.join(' '))
await tapGo('D4'); assert.equal(await goMoves(), 'Q16'); assert.equal(await p.textContent('#aim-place'), 'Place at D4')
await tapGo('E4'); await p.tap('#aim-place'); assert.equal(await goMoves(), 'Q16 E4')
await tapGo('D16'); await tapGo('D16'); assert.equal(await goMoves(), 'Q16 E4 D16'); assert.equal(await p.isVisible('#aim-place'), false)
// with a finger: Draw, a stroke, and the stones are left alone
await p.evaluate(() => document.querySelector('#arrows').click())
{
  const [a, z] = await p.evaluate(() => ['K10', 'N13'].map((n) => { const { x, y } = staunton.table.goban.onPage(staunton.go().parse(n), staunton.table, true); return [x, y] }))
  await fingers('touchStart', a); for (let i = 1; i <= 6; i++) await fingers('touchMove', a.map((v, k) => v + ((z[k] - v) * i) / 6)); await fingers('touchEnd'); await p.waitForTimeout(200)
}
assert.equal(await p.locator('#sketch polygon').count(), 1); assert.equal(await goMoves(), 'Q16 E4 D16')
await p.screenshot({ path: '.shots/m-sketch.png' })
step('phone: a stone aimed at first on a 19×19 board in 2D')

}
if (plays('go')) {
// go: two players on a 9×9 board, clicked with the mouse, counted, kept over a reload, and chess back again
const goTable = await fresh({ viewport: { width: 1400, height: 800 } })
p = await goTable.newPage(); watch(p)
await p.goto(url); await p.waitForSelector('#new-game[open]'); await p.waitForTimeout(500)
await p.check('input[name=game][value=go]')
await p.check('input[name=go-size][value="9"]')
await p.check('input[name=go-who][value="people"]')
await p.screenshot({ path: '.shots/e-go-new.png' })
await p.click('#new-start'); await p.waitForTimeout(1500)
// the first time, the go board takes a moment, behind a curtain
await p.waitForFunction(() => document.querySelector('#loading').classList.contains('gone'), null, { timeout: 20000 }); await p.waitForTimeout(800)
const point = (name) => p.evaluate((name) => {
  const { stage, goban } = staunton.table
  const [x, z] = goban.centre(staunton.go().parse(name))
  const v = stage.camera.position.clone().set(x, 0, z).project(stage.camera)
  return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight]
}, name)
const moves = () => p.evaluate(() => staunton.go().moves.join(' '))
for (const name of ['E5', 'D5', 'E5', 'C3']) {
  await p.mouse.move(...(await point(name)))
  await p.mouse.click(...(await point(name)))
  await p.waitForTimeout(250)
}
// the second E5 met a stone, and was no move
assert.equal(await moves(), 'E5 D5 C3')
// the stones came out of the bowls: 41 and 40 to begin with, two of Black's played and one of White's
await p.waitForTimeout(600)
assert.deepEqual(await p.evaluate(() => { const { loose, stones } = staunton.table.goban; return [loose.b.count, loose.w.count, stones.b.count, stones.w.count] }), [39, 39, 2, 1])
step('go: click to place a stone')
// looking back: the board shows move 2, a click plays nothing, and End comes back to the game
await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(300)
assert.match(await p.textContent('#go-summary'), /^Move 2 of 3/)
assert.equal(await p.isVisible('#go-play-on'), true)
await p.mouse.click(...(await point('G7'))); await p.waitForTimeout(250)
assert.equal(await moves(), 'E5 D5 C3')
await p.keyboard.press('End'); await p.waitForTimeout(300)
assert.equal(await p.isVisible('#go-play-on'), false)
step('go: looking back, the game waits')
// a phone turned on its side and back: the whole board is in view each time, from as far as before
const far = () => p.evaluate(() => staunton.table.stage.camera.position.length())
const turnTo = async (width, height) => { await p.setViewportSize({ width, height }); await p.waitForTimeout(2000); return far() }
const upright = await turnTo(390, 844), across = await turnTo(844, 390)
for (const [w, h, was] of [[390, 844, upright], [844, 390, across]]) { const d = await turnTo(w, h); assert.ok(Math.abs(d - was) < 0.5, `${w}×${h}: seen from ${d}, from ${was} before`) }
for (const corner of ['A1', 'J1', 'A9', 'J9']) { const [x, y] = await point(corner); assert.ok(x > 0 && x < 844 && y > 0 && y < 390, `${corner} is out of the picture`) }
await turnTo(1400, 800)
step('go: turned on its side and back, the whole board stays in view')
await p.click('#go-pass'); await p.click('#go-pass')
assert.equal(await p.isVisible('#go-count'), true)
await p.click('#go-done')
assert.match(await p.textContent('#go-summary'), /wins by/)
await p.waitForTimeout(1500)
await p.screenshot({ path: '.shots/e-go-counted.png' })
step('go: two passes, counted')
await p.reload(); await p.waitForFunction(() => window.staunton?.go())
assert.equal(await p.evaluate(() => [staunton.go().moves.length, staunton.go().result?.reason].join()), '5,points')
assert.equal(await p.evaluate(() => document.body.classList.contains('go')), true)
// the chessmen are put away, and must leave no shade on the go board
assert.equal(await p.evaluate(() => staunton.table.pieces.group.visible), false)
await p.click('#top'); await p.waitForTimeout(2500)
await p.screenshot({ path: '.shots/e-go-reload.png' })
await p.click('#top')
step('go: kept over a reload')
// against the computer as White: it opens, answers a stone, and take back returns to the player's turn
await p.click('#new'); await p.check('input[name=game][value=go]'); await p.check('input[name=go-who][value="computer"]'); await p.check('input[name=go-colour][value="w"]')
await p.click('#new-start')
await p.waitForFunction(() => staunton.go().moves.length === 1, null, { timeout: 120000 })
const free = await p.evaluate(() => { const g = staunton.go(); return ['C3', 'G7', 'C7'].find((n) => g.legal(g.parse(n))) })
await p.mouse.move(...(await point(free))); await p.mouse.click(...(await point(free)))
await p.waitForFunction(() => staunton.go().moves.length === 3, null, { timeout: 60000 })
assert.equal(await p.evaluate(() => staunton.go().moves[1]), free)
await p.click('#go-back')
assert.equal(await p.evaluate(() => [staunton.go().moves.length, staunton.go().turn].join()), '1,w')
// a network quietly moved to the processor plays on, ten times slower: say so here
if (await p.evaluate(async () => { const a = await navigator.gpu?.requestAdapter(); return !!a && !a.isFallbackAdapter && !a.info?.isFallbackAdapter })) assert.equal(await p.evaluate(() => staunton.goPlayer.gpu), true, 'the go network is not on the graphics card')
step('go: the computer opens, answers, and take back waits for the player')
// the computer against itself: it plays on alone, and Pause stops it
await p.click('#new'); await p.check('input[name=game][value=go]'); await p.check('input[name=go-who][value="computer"]'); await p.check('input[name=go-colour][value="none"]')
await p.click('#new-start')
await p.waitForFunction(() => staunton.go()?.moves.length >= 3, null, { timeout: 60000 })
assert.equal(await p.isVisible('#go-pass'), false)
await p.click('#go-pause')
const stopped = await p.evaluate(() => staunton.go().moves.length)
await p.waitForTimeout(3000)
assert.equal(await p.evaluate(() => staunton.go().moves.length), stopped)
step('go: the computer plays itself, and pauses')
// a timed game against the computer: its clock runs while it thinks, and a flag that falls ends the game for good
await p.click('#new'); await p.check('input[name=game][value=go]'); await p.check('input[name=go-colour][value="b"]'); await p.selectOption('#go-time', '5+10')
await p.click('#new-start'); await p.waitForTimeout(600)
assert.equal(await p.textContent('#you-clock'), '5:00')
for (const [i, name] of ['E5', 'C3', 'G3', 'C7', 'G7', 'E3', 'E7'].entries()) {
  if (i > 3) break
  const spot = await p.evaluate((name) => { const g = staunton.go(); return g.legal(g.parse(name)) ? name : g.name([...g.board.keys()].find((q) => g.legal(q))) }, name)
  await p.fill('#go-typed-move', spot); await p.press('#go-typed-move', 'Enter')
  await p.waitForFunction((n) => staunton.go().moves.length === n, 2 * i + 2, { timeout: 60000 })
}
const timed = await p.evaluate(() => { const c = staunton.go().clock; return { ...c.save(), running: c.running } })
assert.equal(timed.running, 'b')
assert.ok(timed.w.main > 300_000 && timed.w.main < 330_000, `the computer has ${timed.w.main} ms`)
await p.reload(); await p.waitForFunction(() => window.staunton?.go())
const later = await p.evaluate(() => staunton.go().clock.save().b.main)
assert.ok(later <= timed.b.main && later > timed.b.main - 8000, `${timed.b.main} ms before the reload, ${later} after`)
await p.evaluate(() => staunton.go().clock.set({ b: { main: 300, periods: 0, period: 0 }, w: { main: 9000, periods: 0, period: 0 } }))
await p.waitForFunction(() => /Black ran out of time/.test(document.querySelector('#go-summary').textContent))
assert.equal(await p.isDisabled('#go-back'), true)
step('go: a timed game against the computer, lost on time')
await p.click('#new'); await p.selectOption('#go-time', 'none'); await p.check('input[name=game][value=chess]'); await p.check('input[value=local]'); await p.click('#new-start')
await p.waitForTimeout(1200)
assert.deepEqual(await p.evaluate(() => [document.body.classList.contains('go'), staunton.table.goban.group.visible, staunton.table.board.mesh.visible, staunton.table.pieces.group.visible]), [false, false, true, true])
await click('e2', 0.4); await click('e4')
assert.equal(await plies(), 1)
step('go: chess comes back to the table')

await goTable.close()
}
if (plays('views')) {
// the 2D board, chosen in Settings: another page, with the game kept, and the 3D one back again
const above = await fresh({ viewport: { width: 1200, height: 800 } })
p = await above.newPage(); watch(p)
await p.goto(url); await p.waitForSelector('#new-game[open]')
await p.check('input[name=game][value=go]'); await p.check('input[name=go-size][value="9"]'); await p.check('input[name=go-who][value="people"]')
await p.click('#new-start'); await p.waitForTimeout(800)
const eye = () => p.evaluate(() => { const { controls, camera } = staunton.table.stage; return { far: controls.getDistance(), polar: controls.getPolarAngle(), up: controls.getAzimuthalAngle(), x: controls.target.x, z: controls.target.z } })
const spot = (name) => p.evaluate((name) => { const { x, y } = staunton.table.goban.onPage(staunton.go().parse(name), staunton.table, true); return [x, y] }, name)
const stones = () => p.evaluate(() => staunton.go().moves.join(' '))
/** The board in 2D is slid by a drag, which plays nothing, zoomed with the wheel about the pointer, and brought back whole. */
const slides = async (from, count) => {
  const before = await count()
  await p.waitForFunction(() => !staunton.table.stage.glide); await atRest()
  const whole = await eye()
  assert.ok(whole.polar < 0.01, `the 2D board is seen from ${whole.polar}`)
  await p.mouse.move(...from); await p.mouse.wheel(0, -500)
  await p.waitForFunction((far) => staunton.table.stage.controls.getDistance() < far * 0.95, whole.far, { timeout: 15000 }).catch(() => assert.fail('the wheel does not zoom')); await atRest()
  const near = await eye()
  await p.mouse.down(); await p.mouse.move(from[0] - 60, from[1] - 40, { steps: 6 }); await p.mouse.up(); await atRest()
  const slid = await eye()
  assert.ok(Math.hypot(slid.x - near.x, slid.z - near.z) > 0.3 && slid.polar < 0.01, 'a drag does not slide the board')
  assert.equal(await count(), before, 'sliding the board played a move')
  return whole
}
const whole = async (was) => {
  assert.equal(await p.textContent('#top'), 'Whole board')
  // between two people the board also turns by itself, a moment after a move
  await p.click('#top'); await p.waitForTimeout(1200); await p.waitForFunction(() => !staunton.table.stage.glide)
  const now = await eye()
  assert.ok(Math.abs(now.far - was.far) < 0.05 && Math.hypot(now.x, now.z) < 0.02, 'the whole board does not come back')
}
await p.click('#settings-open'); await p.click('#tab-board'); await p.check('input[name=go-view][value="2d"]')
await p.evaluate(() => document.querySelector('#settings').close()); await p.waitForTimeout(1200)
const goWhole = await slides(await spot('D6'), stones)
await p.click('#arrows'); assert.equal(await p.getAttribute('#arrows', 'aria-pressed'), 'true')
{
  const [from, to] = [await spot('E5'), await spot('E6')]
  await p.mouse.move(...from); await p.mouse.down(); await p.mouse.move(...to, { steps: 5 }); await p.mouse.up()
}
assert.equal(await p.locator('#sketch polygon').count(), 1); assert.equal(await stones(), '')
const file = p.waitForEvent('download'); await p.click('#diagram-save'); await (await file).saveAs('.shots/e-go-diagram.png')
await p.click('#arrows')
await p.mouse.click(...(await spot('E5'))); await p.waitForTimeout(300)
assert.equal(await stones(), 'E5'); assert.equal(await p.locator('#sketch polygon').count(), 0)
await whole(goWhole); await p.screenshot({ path: '.shots/e-go-2d.png' })
await p.reload(); await p.waitForFunction(() => window.staunton?.go()); await p.waitForTimeout(500)
assert.ok((await eye()).polar < 0.01, 'the 2D board is not kept over a reload')
// without its bowls the board is larger, the stones taken are counted by the names, and a stone still comes down on its point
const pick = async (tab, input) => { await p.click('#settings-open'); await p.click(`#tab-${tab}`); await p.check(input); await p.evaluate(() => document.querySelector('#settings').close()); await p.waitForTimeout(1300) }
const roomy = (await eye()).far
await pick('board', '#go-bare')
assert.ok((await eye()).far < roomy, 'the board without bowls is no larger'); assert.equal(await p.textContent('#you-lead'), '0 taken')
assert.equal(await p.evaluate(() => staunton.table.goban.bowls.b.bowl.visible), false)
await p.mouse.click(...(await spot('E6'))); await p.waitForTimeout(600); assert.equal(await stones(), 'E5 E6'); await p.click('#go-back'); await p.waitForTimeout(400)
// Who is ahead: a tint in 2D, squares in 3D
await p.click('#go-estimate'); await p.waitForFunction(() => /dark where/.test(document.querySelector('#go-estimated').textContent), null, { timeout: 60000 })
const tinted = () => p.evaluate(() => [!!staunton.table.goban.washed?.visible, !!staunton.table.goban.view.owner].join())
assert.equal(await tinted(), 'true,false')
await p.click('#view'); await p.waitForTimeout(1200)
assert.equal(await tinted(), 'false,true'); await p.click('#go-estimate'); assert.equal(await tinted(), 'false,false')
assert.ok((await eye()).polar > 0.3); assert.equal(await stones(), 'E5')
assert.equal(await p.evaluate(() => staunton.table.goban.bowls.b.bowl.visible), true)
step('go: the 2D board slides and zooms, and the 3D one comes back with the game kept')
// chess has a choice of its own: flat figures, clicked and dragged to their squares, upright from either side
await p.evaluate(() => staunton.begin({ elo: 600, playerElo: 600, player: 'w', local: true, time: { minutes: 5, increment: 0 } })); await p.waitForTimeout(1200)
assert.deepEqual(await p.evaluate(() => [staunton.table.pieces.flat, staunton.table.clock.group.visible]), [false, true])
await p.click('#view'); await p.waitForFunction(() => staunton.table.pieces.flat); await p.waitForTimeout(1200)
assert.equal(await p.evaluate(() => staunton.table.clock.group.visible), false)
const chessWhole = await slides(await at('d4'), plies)
// the right button draws: an arrow, a ring, and the same again takes it away; the drawing slides with the board
const drag2 = async (from, to, button = 'right') => { await p.mouse.move(...from); await p.mouse.down({ button }); await p.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 4 }); await p.mouse.move(...to, { steps: 4 }); await p.mouse.up({ button }); await p.waitForTimeout(50) }
const drawn = () => p.evaluate(() => [document.querySelectorAll('#sketch polygon').length, document.querySelectorAll('#sketch circle').length].join())
await atRest(); const stood = await eye()
await drag2(await at('g1'), await at('f3')); await drag2(await at('e4'), await at('e4')); assert.equal(await drawn(), '1,1')
await drag2(await at('e4'), await at('e4')); assert.equal(await drawn(), '1,0')
{ const now = await eye(); assert.ok(Math.hypot(now.x - stood.x, now.z - stood.z) < 0.01 && Math.abs(now.far - stood.far) < 0.01, 'drawing moved the board') }
assert.equal(await plies(), 0)
const over = async (sq) => { const [x, y] = await at(sq); const r = await p.evaluate(() => { const { x, y, right, bottom } = document.querySelector('#sketch polygon').getBoundingClientRect(); return { x, y, right, bottom } }); return x > r.x - 9 && x < r.right + 9 && y > r.y - 9 && y < r.bottom + 9 }
assert.ok(await over('f3'), 'the arrow is not over its square')
await drag2(await at('d4'), [(await at('d4'))[0] + 50, (await at('d4'))[1] + 30], 'left'); await p.waitForTimeout(500)
assert.equal(await drawn(), '1,0'); assert.ok(await over('f3'), 'the arrow does not slide with the board')
// the position as a picture, the drawing with it
const saved = p.waitForEvent('download'); await p.click('#diagram-save'); const chessPicture = await saved
assert.match(chessPicture.suggestedFilename(), /^chess-diagram-0\.png$/); await chessPicture.saveAs('.shots/e-chess-diagram.png')
await click('e2'); await click('e4'); assert.equal(await plies(), 1)
await p.waitForTimeout(1500)
await whole(chessWhole)
// other figures, and a plain board that gives way to the wooden one in 3D
await pick('pieces', 'input[name=figure-set][value=governor]'); await pick('board', 'input[name=plain-board][value=green]')
assert.deepEqual(await p.evaluate(() => [staunton.table.board.look.plain, staunton.table.board.glossy, staunton.table.pieces.flat]), ['green', false, true])
await p.waitForTimeout(1500); await p.screenshot({ path: '.shots/e-chess-plain.png' })
// two people share the board, which turns to the one to move: the figures stand upright for Black
await p.waitForFunction(() => Math.abs(Math.abs(staunton.table.stage.controls.getAzimuthalAngle()) - Math.PI) < 0.01)
assert.ok(await p.evaluate(() => Math.abs(staunton.table.pieces.up - staunton.table.stage.controls.getAzimuthalAngle()) < 0.01))
await p.mouse.move(...(await at('e7'))); await p.mouse.down(); await p.mouse.move(...(await at('e6', 0.32)), { steps: 5 }); await p.mouse.move(...(await at('e5', 0.32)), { steps: 5 }); await p.mouse.up()
assert.equal(await p.evaluate(() => staunton.game().history.at(-1).san), 'e5')
await p.waitForTimeout(2500); await p.screenshot({ path: '.shots/e-chess-2d.png' })
await p.click('#view'); await p.waitForTimeout(1200)
assert.deepEqual(await p.evaluate(() => [staunton.table.pieces.flat, staunton.table.clock.group.visible, staunton.game().ply, staunton.table.board.look.plain ?? 'wood', staunton.table.board.glossy]), [false, true, 2, 'wood', true])
await p.evaluate(() => { const g = new staunton.Go({ size: 9, scoring: 'area', komi: 7.5 }); g.play('E5'); staunton.enterGo(g) }); await p.waitForTimeout(1200)
step('chess: the 2D board with flat figures, slid, zoomed, turned and played on')

// a problem through the dialog, with the game set aside: a move in none of its lines is taken back, the right ones solve it
await p.click('#new'); await p.check('input[name=go-who][value=problem]'); await p.check('input[name=go-level][value=easy]'); await p.click('#new-start')
await p.waitForFunction(() => staunton.go().settings.problem && !document.querySelector('#go-problem-answer').disabled)
const linesHere = () => p.evaluate(async () => (await (await fetch('goproblems.json')).json()).find((q) => q.id === staunton.go().settings.problem.id))
const lines = await linesHere()
const home = (b) => !!b.ok || (b.k ?? []).some(home)
const enter = async (m) => { await p.fill('#go-typed-move', m); await p.press('#go-typed-move', 'Enter') }
// a hint marks three points, one of them right, and typing a letter opens the place for a move
await p.evaluate(() => { document.activeElement.blur(); document.querySelector('#more').open = false })
await p.keyboard.press('d'); assert.equal(await p.evaluate(() => document.activeElement.id), 'go-typed-move')
await enter(['K10', 'A19', 'T19', 'A1'].find((m) => ![...lines.b, ...lines.w].includes(m) && !lines.k.some((b) => b.m === m)))
await p.waitForFunction(() => /none of this problem/.test(document.querySelector('#advice').textContent) && !staunton.go().moves.length)
const solve = async (lines) => {
  for (let next = lines.k, n = 0; next?.length; ) {
    const mine = next.find(home)
    await enter(mine.m); n++
    if (mine.ok) break
    await p.waitForFunction((n) => staunton.go().moves.length === n, ++n)
    const answer = await p.evaluate(() => staunton.go().moves.at(-1))
    next = mine.k.find((b) => b.m === answer).k
  }
  await p.waitForFunction(() => /^Solved/.test(document.querySelector('#go-problem-note').textContent))
}
await solve(lines)
await p.reload(); await p.waitForFunction(() => /^Solved/.test(document.querySelector('#go-problem-note').textContent))
assert.match(await p.textContent('#go-problem-count'), /^1 of 140/)
// after a wrong try it does not count as one in a row; the next, solved at the first try, does
const inARow = () => p.evaluate(() => JSON.parse(localStorage.getItem('staunton.prefs')).goStreak)
assert.equal(await inARow(), 0)
await p.screenshot({ path: '.shots/e-go-problem.png' })
await p.click('#go-problem-next'); await p.waitForFunction((id) => staunton.go().settings.problem.id !== id, lines.id)
const second = await linesHere(); await solve(second); assert.equal(await inARow(), 1)
await p.click('#go-problem-next'); await p.waitForFunction((id) => staunton.go().settings.problem.id !== id, second.id)
await p.click('#go-problem-hint'); await p.waitForFunction(() => staunton.table.goban.view.liberties?.length === 3)
await p.screenshot({ path: '.shots/e-go-hint.png' })
assert.equal(await p.evaluate(() => staunton.go().settings.problem.missed), true)
// the answer shown, then found by the player after all, is no longer only shown
await p.click('#go-problem-answer'); await p.waitForFunction(() => /^The answer/.test(document.querySelector('#go-problem-note').textContent), null, { timeout: 60000 })
await p.click('#go-problem-again')
assert.equal(await p.evaluate(() => staunton.go().settings.problem.done), undefined)
await p.click('#go-problem-leave'); await p.waitForFunction(() => !staunton.go().settings.problem)
assert.equal(await p.evaluate(() => staunton.go().moves.join(' ')), 'E5')
step(`go: problem ${lines.id} solved, and back to the game set aside`)
// chess straight after a problem: the camera, close to the problem's corner, comes back to the whole board
await p.click('#new'); await p.check('input[name=go-who][value=problem]'); await p.click('#new-start')
await p.waitForFunction(() => staunton.go().settings.problem && Math.hypot(...staunton.table.stage.controls.target.toArray()) > 0.3)
await p.click('#new'); await p.check('input[name=game][value=chess]'); await p.check('input[value=local]'); await p.click('#new-start')
await p.waitForTimeout(1500)
assert.ok(await p.evaluate(() => Math.hypot(...staunton.table.stage.controls.target.toArray()) < 0.01), 'the camera still looks at the problem')
await click('e2', 0.4); await click('e4')
assert.equal(await plies(), 1)
step('go: chess after a problem, seen whole')
// a window drawn narrower by its edge, a little at a time: never without its picture, and every square in it in the end
await p.evaluate(() => {
  const scene = document.querySelector('#scene'), g = Object.assign(document.createElement('canvas'), { width: 8, height: 8 }).getContext('2d')
  window.painted = []
  // told of a new size after the stage is, and before the browser paints
  const seen = new ResizeObserver(() => { g.clearRect(0, 0, 8, 8); g.drawImage(scene, 0, 0, 8, 8); painted.push(g.getImageData(4, 4, 1, 1).data[3]) })
  seen.observe(scene)
})
await p.waitForTimeout(300); await p.evaluate(() => (painted = []))
for (let width = 1200; width >= 700; width -= 20) { await p.setViewportSize({ width, height: 800 }); await p.waitForTimeout(20) }
await p.waitForTimeout(500)
assert.ok(await p.evaluate(() => painted.length > 5 && painted.every((alpha) => alpha === 255)), 'the picture is gone while the window changes size')
for (const sq of ['a1', 'h1']) { const [x] = await at(sq); assert.ok(x > 40 && x < 660, `${sq} lies at ${x} in a window 700 wide`) }
// on a laptop's screen, with More open in the menu, the list of moves is still there
await p.setViewportSize({ width: 1280, height: 650 }); await p.waitForTimeout(300)
assert.ok(await p.evaluate(() => document.querySelector('#more').open && document.querySelector('#moves').clientHeight > 80), 'no list of moves is left in the menu')
await p.setViewportSize({ width: 1200, height: 800 })
step('a window made narrower little by little keeps its picture and every square of the board')
// pictures painted on the card are gone when its driver starts again, as after sleep: all that the scene wears, chess and go in 3D
// and 2D by now, is painted in the page's memory
assert.deepEqual(await p.evaluate(() => {
  const on = new Set()
  staunton.table.stage.scene.traverse((o) => { for (const m of [o.material ?? []].flat()) for (const [name, t] of Object.entries(m)) {
    const c = t?.isTexture && t.image
    // one of this size was never painted on
    if (c instanceof HTMLCanvasElement && !(c.width === 300 && c.height === 150) && !c.getContext('2d').getContextAttributes().willReadFrequently) on.add(`${name} ${c.width}x${c.height}`)
  } })
  return [...on]
}), [], 'pictures painted on the card')
step('every picture painted for the scene outlives the card')

// an iPhone with the network on the graphics card, and the live board asked for: go is played on it, in a page that never makes the whole
// scene, which had the browser end the page (docs/iphone-gpu.md); chess brings the scene back
const small = await fresh({ viewport: { width: 402, height: 714 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0.1 Mobile/15E148 Safari/604.1' })
p = await small.newPage(); watch(p)
await p.addInitScript(() => {
  delete WebAssembly.Suspending // a phone without JSPI, where the network cannot stand beside the scene
  if (!localStorage.getItem('staunton.kataGpuChoice')) localStorage.setItem('staunton.kataGpuChoice', 'on')
  if (!localStorage.getItem('staunton.goLive')) localStorage.setItem('staunton.goLive', '"on"')
  const make = HTMLCanvasElement.prototype.getContext
  window.scenes = 0
  HTMLCanvasElement.prototype.getContext = function (kind, ...r) { if (/webgl/.test(kind)) window.scenes++; return make.call(this, kind, ...r) }
})
await p.goto(url); await p.waitForSelector('#new-game[open]')
await p.check('input[name=game][value=go]'); await p.check('input[name=go-size][value="9"]'); await p.check('input[name=go-who][value="people"]')
// a slow machine was still tapping when the board turned to White
await p.uncheck('#go-turning'); await p.click('#new-start')
const on = (kind) => p.waitForFunction((kind) => (kind ? document.body.classList.contains(kind) : !/\b(live|flat)\b/.test(document.body.className)) && window.staunton && staunton.table.stage.settled !== false && document.querySelector('#loading').classList.contains('gone'), kind, { timeout: 45000 })
const tap = async (name) => {
  const { x, y } = await p.evaluate((name) => staunton.table.goban.onPage(staunton.go().parse(name), staunton.table, true), name)
  await p.touchscreen.tap(x, y); await p.waitForTimeout(250)
}
const played = () => p.evaluate(() => staunton.go().moves.join(' '))
await on('live'); await p.waitForTimeout(600)
await tap('E5')
await p.screenshot({ path: '.shots/e-go-live.png' })
// turned by hand and from above, a tap still finds its point
await p.evaluate(() => { const { camera, controls } = staunton.table.stage; camera.position.applyAxisAngle(camera.up, 0.7); controls.update() })
await p.waitForTimeout(200); await tap('C3')
await p.screenshot({ path: '.shots/e-go-live-turned.png' })
await p.evaluate(() => document.querySelector('#top').click()); await p.waitForTimeout(1200); await tap('G7')
assert.equal(await played(), 'E5 C3 G7')
assert.equal(await p.evaluate(() => staunton.table.board), undefined, 'the live page made the chess board')
// the browser takes the scene's graphics away, as a phone does to a page put aside, and gives them back
const bright = async () => {
  const shot = (await p.screenshot({ clip: { x: 100, y: 250, width: 200, height: 200 } })).toString('base64')
  return p.evaluate(async (shot) => {
    const i = new Image(); i.src = `data:image/png;base64,${shot}`; await i.decode()
    const c = document.createElement('canvas'); c.width = c.height = 20
    const g = c.getContext('2d'); g.drawImage(i, 0, 0, 20, 20)
    return g.getImageData(0, 0, 20, 20).data.reduce((a, b) => a + b, 0) / 1600
  }, shot)
}
const before = await bright()
await p.evaluate(async () => {
  const lose = staunton.table.stage.renderer.getContext().getExtension('WEBGL_lose_context')
  lose.loseContext(); await new Promise((r) => setTimeout(r, 400)); lose.restoreContext()
})
await p.waitForTimeout(1500)
assert.ok(Math.abs((await bright()) - before) < 6, 'the live board does not come back after its graphics were lost')
step('go: the live board on an iPhone’s graphics card, turned, from above, and after its graphics were lost')
// Settings: the 2D board and back, on the same page
const choose = (view) => p.evaluate((view) => { document.querySelector('#settings').showModal(); document.querySelector(`input[name=go-view][value="${view}"]`).click(); document.querySelector('#settings').close() }, view)
await choose('2d'); await p.waitForTimeout(1200); await on('live')
assert.ok(await p.evaluate(() => staunton.table.stage.controls.getPolarAngle() < 0.01), 'the live board is not in 2D')
await choose('3d'); await p.waitForTimeout(1200); await on('live')
assert.equal(await played(), 'E5 C3 G7')
// a page that died with the network beside the live board: photographs in its place, the card still on
await p.evaluate(() => {
  const mark = `trying ${sessionStorage.getItem('staunton.tab')}`
  addEventListener('pagehide', () => { localStorage.setItem('staunton.kataGpu', mark); localStorage.setItem('staunton.goBoard-2', 'live') })
})
await p.reload()
await p.waitForFunction(() => document.body.classList.contains('flat') && window.staunton?.go() && staunton.table.pictured, null, { timeout: 45000 })
await p.waitForTimeout(400)
{
  const { x, y } = await p.evaluate(() => staunton.table.place(staunton.go().parse('C7')))
  await p.touchscreen.tap(x, y); await p.waitForTimeout(200)
}
assert.equal(`${await played()} ${await p.evaluate(() => `${window.scenes} ${document.querySelector('#go-gpu').checked}`)}`, 'E5 C3 G7 C7 0 true')
await p.screenshot({ path: '.shots/e-go-flat.png' })
// and with nothing asked for, as visitors have it, the photographs are what go is played on
await p.evaluate(() => { localStorage.setItem('staunton.goLive', '"off"'); localStorage.removeItem('staunton.goBoard-2') })
await p.reload()
await p.waitForFunction(() => document.body.classList.contains('flat') && window.staunton?.go() && staunton.table.pictured, null, { timeout: 45000 })
assert.match(await p.evaluate(() => document.querySelector('#go-gpu-note').textContent), /photographs of the 3D one/)
// turned by hand the board is drawn, without WebGL, and a tap still finds its point; a captured stone goes to the lid
const pictured = () => p.evaluate(() => !!staunton.table.pictured)
const still = () => p.waitForFunction(() => !staunton.table.stage.glide && !staunton.table.goban.motions.length)
await p.evaluate(() => staunton.enterGo(new staunton.Go({ size: 9, scoring: 'area', komi: 7.5 }), false))
await p.waitForTimeout(1300); await tap('E5'); await still()
await p.evaluate(() => { const { camera, controls } = staunton.table.stage; camera.position.applyAxisAngle(camera.up, 0.6); controls.update() })
await p.waitForTimeout(150)
assert.equal(await pictured(), false, 'the photographs stay though the view was turned')
await tap('E4'); await still()
await p.screenshot({ path: '.shots/e-go-drawn.png' })
// from the side the lines are as plain as from the seat: they once faded away there
{
  const lines = await p.evaluate(async () => {
    const { stage, goban } = staunton.table
    const { camera, controls } = stage
    const was = camera.position.clone()
    const frames = async () => { for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame) }
    const canvas = document.querySelector('#scene')
    /** how much darker the darkest pixel around a line's middle is than the wood in the middle of a square */
    const seen = () => {
      const k = canvas.width / canvas.clientWidth
      const light = (x, z, r) => {
        const v = was.clone().set(x, 0, z).project(camera)
        const [px, py] = [((v.x + 1) / 2) * canvas.width, ((1 - v.y) / 2) * canvas.height].map(Math.round)
        const d = canvas.getContext('2d').getImageData(px - r, py - r, 2 * r + 1, 2 * r + 1).data
        const all = []; for (let i = 0; i < d.length; i += 4) all.push(d[i] + d[i + 1] + d[i + 2])
        return Math.min(...all) / 3
      }
      const [a, b, c] = [30, 31, 39].map((q) => goban.centre(q))
      const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
      const wood = light(...mid(b, c), 1)
      return [mid(a, b), mid(a, c)].map((m) => Math.round(wood - light(...m, Math.ceil(k))))
    }
    const all = {}
    for (const turn of [0, 0.25, 0.5, 0.75]) {
      camera.position.setFromSphericalCoords(was.length(), 1, turn * 2 * Math.PI); controls.update(); await frames()
      all[turn] = seen()
    }
    camera.position.copy(was); controls.update(); await frames()
    return all
  })
  for (const [turn, darker] of Object.entries(lines)) assert.ok(darker.every((d) => d > 25), `lines missing on the drawn go board: ${turn} of a turn, ${JSON.stringify(lines)}`)
  step(`go: the drawn board's lines from every side ${JSON.stringify(lines)}`)
}
for (const m of ['A1', 'D5', 'B1', 'F5', 'C1', 'E6']) { await tap(m); await still() }
assert.equal(await played(), 'E5 E4 A1 D5 B1 F5 C1 E6')
assert.deepEqual(await p.evaluate(() => [staunton.go().taken.w, staunton.table.goban.loose.w.lid.length, staunton.table.goban.stones().standing.length]), [1, 1, 7])
await p.evaluate(() => document.querySelector('#top').click()); await p.waitForTimeout(1300); await tap('G7'); await still()
assert.equal(await pictured(), false)
await p.screenshot({ path: '.shots/e-go-drawn-top.png' })
await p.evaluate(() => document.querySelector('#top').click()); await p.waitForFunction(() => staunton.table.pictured)
await p.waitForTimeout(500); await p.screenshot({ path: '.shots/e-go-seat.png' })
// in 2D it is drawn from straight above on the same page, where a finger slides it and plays nothing; and back to the photographs
await p.evaluate(() => document.querySelector('#view').click()); await p.waitForTimeout(1300)
assert.equal(await pictured(), false)
{
  const touch = await small.newCDPSession(p)
  const finger = (type, ...points) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) })
  const before = await played()
  await finger('touchStart', [170, 350], [230, 350]); for (let i = 1; i <= 8; i++) await finger('touchMove', [170 - 6 * i, 350], [230 + 6 * i, 350]); await finger('touchEnd')
  await finger('touchStart', [200, 300]); for (let i = 1; i <= 8; i++) await finger('touchMove', [200 + 5 * i, 300 + 8 * i]); await finger('touchEnd'); await p.waitForTimeout(900)
  assert.ok(await p.evaluate(() => { const { target } = staunton.table.stage.controls; return Math.hypot(target.x, target.z) > 0.3 }), 'a finger does not slide the 2D board')
  assert.equal(await played(), before)
  await p.screenshot({ path: '.shots/e-go-drawn-2d.png' })
  await tap('D6'); await still()
  assert.equal(await played(), `${before} D6`)
}
await p.evaluate(() => document.querySelector('#view').click()); await p.waitForFunction(() => staunton.table.pictured, null, { timeout: 45000 })
assert.equal(await p.evaluate(() => window.scenes), 0, 'the page made a WebGL context')
// turned on its side the board is drawn by hand and the page is not loaded again, which it once was for ever; back upright the photographs return
{
  let loads = 0
  const count = (f) => f === p.mainFrame() && loads++
  p.on('framenavigated', count)
  const before = await played()
  for (let i = 0; i < 2; i++) {
    await p.setViewportSize({ width: 874, height: 402 }); await p.waitForTimeout(3500)
    assert.equal(await pictured(), false)
    await p.screenshot({ path: '.shots/e-go-sideways.png' })
    await p.setViewportSize({ width: 402, height: 714 }); await p.waitForTimeout(2500)
    assert.equal(await pictured(), true, 'upright again, the photographs are gone')
  }
  assert.equal(loads, 0, 'the phone was turned and the page loaded again')
  assert.equal(await played(), before)
  p.off('framenavigated', count)
}
await p.evaluate(() => staunton.begin({ elo: 1500, playerElo: 1500, player: 'w', time: null }))
await on(null); await p.waitForFunction(() => window.staunton?.table.pieces.all?.length === 32)
step('go: photographs on an iPhone’s graphics card, the board drawn by hand once turned, the phone on its side and back, and chess in 3D after it')
}
// for the parts that begin in the main menu
const front = `${process.argv[2]}#menu&debug`
const table = () => p.waitForFunction(() => window.staunton && document.querySelector('#loading').classList.contains('gone'), null, { timeout: 45000 })
if (plays('menu')) {
// the main menu, which a page begins with: the tools' own pages go past it, unless their address asks for it
const desk = await fresh({ viewport: { width: 1200, height: 800 } })
p = await desk.newPage(); watch(p)
await p.goto(front); await p.waitForSelector('#menu[open]')
assert.equal(await p.isVisible('#menu-resume'), false)
await p.waitForTimeout(1500); await p.screenshot({ path: '.shots/e-menu.png' })
await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await p.waitForTimeout(200)
assert.equal(await p.isVisible('#menu[open]'), true, 'the menu closed over nothing')
// New game over it, given up and taken
await p.click('#menu-lessons'); assert.equal(await p.textContent('#new-start'), 'Start lesson'); await p.click('#new-cancel')
await p.click('#menu-go'); assert.equal(await p.isVisible('#go-section'), true); await p.click('#new-cancel')
assert.equal(await p.isVisible('#menu[open]'), true)
await p.click('#menu-chess'); await p.check('input[name=mode][value=local]'); await p.check('input[name=time][value="3+2"]'); await p.click('#new-start')
await table(); assert.equal(await p.isVisible('#menu[open]'), false)
assert.equal(await p.evaluate(() => staunton.game().settings.local), true)
await p.evaluate(() => { for (const m of ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6']) staunton.perform(m) })
await p.click('#menu-open'); assert.match(await p.textContent('#menu-resume'), /Chess/); await p.click('#menu-resume')
assert.equal(await p.isVisible('#menu[open]'), false)
step('menu: a first visit, New game from it and back, and the menu during a game')
// loaded again, the game waits in the menu and no time runs
await p.reload(); await p.waitForSelector('#menu-resume:not([hidden])')
const left = () => p.evaluate(() => staunton.game().clock.w)
const kept = await p.evaluate(() => JSON.parse(localStorage.getItem('staunton.game')).clock.w)
await p.waitForTimeout(5000); await p.screenshot({ path: '.shots/e-menu-resume.png' })
await p.click('#menu-resume'); await table()
assert.ok(kept - (await left()) < 4000, `the menu took ${kept - (await left())} ms off the clock`)
assert.equal(await plies(), 6)
step('menu: a timed game goes on with the time it had')
// keys pressed before there is a board: they once took the menu back a move, the board not with it
await p.reload({ waitUntil: 'commit' }); await p.waitForSelector('#menu-resume:not([hidden])')
await p.evaluate(() => { document.querySelector('#menu-resume').click(); for (const key of ['ArrowLeft', 'Home']) document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })) })
await table(); assert.equal(await p.evaluate(() => `${document.querySelector('#app').inert} ${document.querySelector('#app').classList.contains('past')}`), 'false false')
assert.equal(await p.textContent('#moves .now'), 'Nf6')
step('menu: keys pressed behind the curtain do nothing')
// a puzzle that cannot be fetched, and a game of the library, taken from the menu
await p.reload(); await p.waitForSelector('#menu[open]')
await p.click('#menu-puzzles'); await p.click('#new-start'); await p.waitForFunction(() => window.staunton?.game().settings.puzzle)
// a slow machine was still writing the game down when the page was loaded again
await p.waitForFunction(() => new Promise((done) => { const r = indexedDB.open('staunton'); r.onsuccess = () => { const q = r.result.transaction('games').objectStore('games').getAll(); q.onsuccess = () => { r.result.close(); done(q.result.some((g) => g.moves === 6)) } } }), null, { polling: 200 })
await p.reload(); await p.waitForSelector('#menu[open]')
await p.click('#menu-library'); await p.waitForSelector('#library[open]'); await p.keyboard.press('Escape')
assert.equal(await p.isVisible('#menu[open]'), true)
await p.click('#menu-library'); await p.locator('#library-list button').first().click(); await p.waitForFunction(() => window.staunton?.game().ply === 6)
await p.reload(); await p.waitForSelector('#menu[open]')
await p.route('**/goproblems.json', (r) => r.fulfill({ status: 500 }))
await p.click('#menu-puzzles'); await p.check('input[name=game][value=go]'); await p.click('#new-start')
await p.waitForFunction(() => /could not be fetched/.test(document.querySelector('#menu-note').textContent))
problems.splice(0, problems.length, ...problems.filter((x) => !/500/.test(x)))
await p.unroute('**/goproblems.json')
step('menu: puzzles and the library from it, and what went wrong said there')
// a game gone over from the menu, where no board has fetched the openings: its book moves are known all the same
await p.evaluate((e) => new Promise((done) => { const r = indexedDB.open('staunton'); r.onsuccess = () => { const t = r.result.transaction('games', 'readwrite'), s = t.objectStore('games'); s.clear(); s.put(e); t.oncomplete = () => { r.result.close(); done() } } }), { id: 'm1', game: 'chess', when: 1.7e12, moves: 10, names: { w: 'Maia 1500', b: 'You' }, you: 'b', board: '8/8/8/8/8/8/8/8',
  saved: { settings: { elo: 1500, playerElo: 1500, player: 'b', time: null, entry: 'm1' }, moves: 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 f8c5 c2c3 d7d6'.split(' '), clock: null, result: { winner: 'w', reason: 'resignation' } } })
await p.reload(); await p.waitForSelector('#menu[open]')
await p.click('#menu-library'); await p.click('#library-review')
await p.waitForFunction(() => new Promise((done) => { const r = indexedDB.open('staunton'); r.onsuccess = () => { const q = r.result.transaction('games').objectStore('games').get('m1'); q.onsuccess = () => { r.result.close(); done(q.result.review?.labels[0] === 'book') } } }), null, { timeout: 60000, polling: 500 })
step('menu: games gone over from it, with their openings')
// a go record from the menu: how it ended is said once its board is there
await p.reload(); await p.waitForSelector('#menu[open]')
await p.click('#menu-go'); await p.check('input[name=go-who][value=people]'); await p.click('#go-file summary'); await p.fill('#go-sgf', '(;GM[1]FF[4]SZ[9]KM[7.5]RE[B+3.5];B[ee];W[cc];B[gg];W[cg])'); await p.click('#new-start')
await table(); await p.waitForFunction(() => /^The record ends with Black/.test(document.querySelector('#advice').textContent))
// a review of a few book moves is over, and lets its helpers go, before their engines have come down
problems.splice(0, problems.length, ...problems.filter((x) => !/^failed .*stockfish.*single\.(js|wasm)$/.test(x)))
step('menu: a go record opened from it')

}
if (plays('menusettings')) {
// Settings from the menu, with no board made yet: every choice is taken, for chess and for go, and the board made after wears it
const desk = await fresh({ viewport: { width: 1200, height: 800 } })
p = await desk.newPage(); watch(p)
await p.goto(front); await p.waitForSelector('#menu[open]'); await p.waitForTimeout(2500)
const every = () => p.evaluate(() => { let n = 0; for (const i of document.querySelectorAll('#settings input')) { if (i.name === 'settings-game' || i.disabled) continue; i.click(); n++; if (i.type === 'checkbox') i.click() } return n })
await p.click('#menu-settings'); assert.equal(await p.isVisible('#settings-games'), true); await Promise.all([p.waitForEvent('download'), p.click('#export-stl')]); await p.click('#tab-play'); assert.equal(await p.isVisible('#copy-pgn'), false); await p.click('#tab-pieces'); assert.equal(await p.isVisible('#designs'), true)
assert.ok((await every()) > 40)
await p.evaluate(() => { for (const [n, v] of [['design', 'german'], ['backdrop', 'evening'], ['chess-view', '3d'], ['go-view', '3d'], ['board', 'walnut']]) document.querySelector(`input[name="${n}"][value="${v}"]`)?.click() })
await p.check('input[name=settings-game][value=go]'); assert.equal(await p.isVisible('#go-stones'), true); assert.equal(await p.isVisible('#designs'), false)
await p.click('#settings .primary'); assert.equal(await p.isVisible('#menu[open]'), true); await p.waitForFunction(() => !document.body.classList.contains('go'))
await p.click('#menu-chess'); await p.click('#new-start'); await table(); await p.waitForTimeout(1500)
assert.deepEqual(await p.evaluate(() => { const t = staunton.table, k = JSON.parse(localStorage.getItem('staunton.prefs')); return [t.wantedSet, k.design, t.wanted, k.backdrop] }).then(([a, b, c, d]) => [a === b, c === d]), [true, true])
await p.screenshot({ path: '.shots/e-menu-settings.png' })
await p.click('#settings-open'); assert.equal(await p.isVisible('#settings-games'), false); await p.click('#tab-play'); assert.equal(await p.isVisible('#copy-pgn'), true); await p.click('#settings .primary')
step('menu: Settings from it, before there is a board')
}
if (plays('menuphone') || plays('menuturn')) {
// an iPhone with the network on the graphics card: every choice in the menu is one page, or one handing over where the board is to be photographed
const phone = await fresh({ viewport: { width: 402, height: 714 }, screen: { width: 402, height: 874 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0.1 Mobile/15E148 Safari/604.1' })
p = await phone.newPage(); watch(p)
await p.addInitScript(() => {
  if (location.protocol === 'about:') return // between two visits, where nothing can be kept
  delete WebAssembly.Suspending // a phone without JSPI, where the network cannot stand beside the scene
  // and a slow one: what the library is given must be written down before the page goes
  Object.defineProperty(IDBRequest.prototype, 'onsuccess', { set(f) { this.addEventListener('success', (e) => setTimeout(() => f.call(this, e), 150)) } })
  if (!localStorage.getItem('staunton.kataGpuChoice')) localStorage.setItem('staunton.kataGpuChoice', 'on')
  const make = HTMLCanvasElement.prototype.getContext
  window.scenes = 0
  HTMLCanvasElement.prototype.getContext = function (kind, ...r) { if (/webgl/.test(kind)) window.scenes++; return make.call(this, kind, ...r) }
})
let loads = []
p.on('framenavigated', (f) => f === p.mainFrame() && loads.push(/hop/.test(f.url()) ? 'hop' : 'page'))
const menu = async () => { await p.goto('about:blank'); await p.goto(front); await p.waitForSelector('#menu[open]'); await p.waitForTimeout(600); loads = [] }
const worn = () => p.waitForFunction(() => window.staunton?.go() && document.body.classList.contains('flat') && staunton.table.pictured && document.querySelector('#loading').classList.contains('gone'), null, { timeout: 60000 })
const settled = async () => { await p.waitForTimeout(3000); return loads.filter((l) => l === 'page').length }
const small = async (size) => { await p.click('#menu-go'); await p.check('input[name=game][value=go]'); await p.check(`input[name=go-size][value="${size}"]`); await p.check('input[name=go-who][value="people"]'); await p.click('#new-start') }
if (plays('menuphone')) {
await menu(); await p.screenshot({ path: '.shots/e-menu-phone.png' })
assert.equal(await p.evaluate(() => window.scenes), 0, 'the menu made a 3D scene')
await p.tap('#menu-settings'); await p.tap('#settings-games label:nth-child(2)'); await p.tap('#tab-play'); await p.waitForSelector('#go-gpu-row:not([hidden])')
await p.screenshot({ path: '.shots/e-menu-phone-settings.png' })
await p.evaluate(() => { document.querySelector('#go-gpu').click(); document.querySelector('#go-gpu').click() }); await p.tap('#settings .primary'); await p.waitForTimeout(500)
assert.deepEqual(await p.evaluate(() => [document.querySelector('#menu').open, document.querySelector('#go-gpu').checked, window.scenes]), [true, true, 0]); assert.equal(loads.length, 0, 'Settings over the menu loaded the page')
await small(9); await worn()
assert.equal(await settled(), 1, 'a first game of go loaded the page more than once')
await menu(); await p.setViewportSize({ width: 740, height: 340 }); await p.waitForTimeout(400); await p.screenshot({ path: '.shots/e-menu-sideways.png' })
assert.ok(await p.evaluate(() => document.querySelector('#menu-settings').getBoundingClientRect().bottom <= innerHeight), 'Settings lies below a phone on its side')
await p.setViewportSize({ width: 402, height: 714 })
await menu(); await p.click('#menu-resume'); await worn()
assert.equal(await settled(), 0, 'going on with go loaded the page again')
await menu(); await small(9); await worn()
assert.equal(await settled(), 0, 'a new game of go loaded the page again')
await menu(); await p.click('#menu-chess'); await p.click('#new-start'); await table()
assert.equal(await settled(), 0, 'chess after go loaded the page again')
assert.equal(await p.evaluate(() => !staunton.go() && staunton.table.pieces.all.length), 32)
// during a game of go: chess needs another page, which starts the game chosen and does not ask for it again
await menu(); await small(9); await worn(); await p.evaluate(() => { for (const m of 'E5 C3 G7 C7 D6 G3'.split(' ')) staunton.go().play(m) })
await p.tap('#panel-toggle'); await p.waitForTimeout(400); await p.tap('#menu-open')
await p.click('#menu-chess'); await p.check('input[name=mode][value=local]'); await p.click('#new-start')
await p.waitForFunction(() => window.staunton && !staunton.go() && staunton.game().settings.local && document.querySelector('#loading').classList.contains('gone'), null, { timeout: 45000 })
assert.equal(await p.evaluate(() => document.querySelectorAll('dialog[open]').length), 0, 'the game chosen was asked for again')
assert.equal(await p.evaluate(() => new Promise((done) => { indexedDB.open('staunton').onsuccess = (e) => { const all = e.target.result.transaction('games').objectStore('games').getAll(); all.onsuccess = () => done(all.result.filter((g) => g.game === 'go' && g.moves === 6).length) } })), 1, 'the game of go left for chess is not in the library')
// nor does a chess game that waited under the go board take the place of one with a friend
await p.evaluate(() => ['e2e4', 'e7e5'].forEach((m) => staunton.perform(m)))
await menu(); await small(9); await worn(); await p.tap('#panel-toggle'); await p.waitForTimeout(400); await p.tap('#menu-open')
await p.click('#menu-chess'); await p.check('input[name=mode][value=online]'); await p.click('#new-start')
await p.waitForSelector('#new-game[open]', { timeout: 45000 }); assert.equal(await p.isChecked('input[name=mode][value=online]'), true)
// an invitation opened in the tab of a page that only knows go is answered by a page that can play either game (here one that is no invitation)
await menu(); await small(9); await worn(); loads = []
await p.evaluate(() => { location.hash = '#join=none&debug' }); await p.waitForSelector('#online[open]', { timeout: 45000 })
assert.equal(await p.evaluate(() => document.body.classList.contains('flat')), false, 'an invitation is answered on a page that must be loaded again for chess')
step('menu: on an iPhone, one page for each choice')
// one with JSPI plays both games in the scene, which is therefore begun behind the menu; and the go network before the first move is answered
{
  const able = await fresh({ viewport: { width: 402, height: 714 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0.1 Mobile/15E148 Safari/604.1' })
  const q = await able.newPage(); watch(q)
  await q.addInitScript(() => { if (location.protocol !== 'about:') localStorage.setItem('staunton.kataGpuChoice', 'on'); const make = HTMLCanvasElement.prototype.getContext; window.scenes = 0; HTMLCanvasElement.prototype.getContext = function (kind, ...r) { if (/webgl/.test(kind)) window.scenes++; return make.call(this, kind, ...r) } })
  await q.goto(front); await q.waitForSelector('#menu[open]'); await q.waitForFunction(() => window.scenes === 1, null, { timeout: 10000 })
  await q.tap('#menu-go'); await q.check('input[name=game][value=go]'); await q.check('input[name=go-who][value=computer]'); await q.check('input[name=go-colour][value=b]'); await q.tap('#new-start')
  await q.waitForFunction(() => window.staunton?.go() && !staunton.go().moves.length && staunton.goPlayer.state === 'ready', null, { timeout: 90000 })
  assert.equal(await q.evaluate(() => window.scenes), 1, 'the scene was made twice')
  // a game of go gone over from the menu: its network is let go after it, and the next game's has its steps captured
  await q.goto('about:blank'); await q.goto(front); await q.waitForSelector('#menu[open]')
  await q.tap('#menu-library'); await q.waitForSelector('#library[open]'); await q.waitForTimeout(500)
  await q.evaluate(() => new Promise((done) => { const r = indexedDB.open('staunton'); r.onsuccess = () => { const t = r.result.transaction('games', 'readwrite'); t.objectStore('games').put({ id: 'over', game: 'go', when: 1.7e12, moves: 12, names: { b: 'You', w: 'Computer' }, you: 'b', board: '.........'.repeat(9), size: 9, saved: { settings: { size: 9, scoring: 'area', komi: 7, computer: { w: '15k' }, entry: 'over' }, moves: 'E5 C3 G7 C7 D6 G3 F4 C5 D4 E3 F3 D3'.split(' '), dead: [], counting: false, result: { winner: 'b', reason: 'resignation' } } }); t.oncomplete = done } }))
  await q.evaluate(() => document.querySelector('#library').close()); await q.tap('#menu-library'); await q.waitForSelector('#library-review:not([hidden])'); await q.tap('#library-review')
  await q.waitForFunction(() => /^Gone over/.test(document.querySelector('#library-note').textContent), null, { timeout: 90000 }); await q.evaluate(() => document.querySelector('#library').close())
  await q.tap('#menu-go'); await q.check('input[name=game][value=go]'); await q.check('input[name=go-who][value=computer]'); await q.check('input[name=go-colour][value=w]'); await q.tap('#new-start')
  await q.waitForFunction(() => window.staunton?.go()?.moves.length && staunton.goPlayer.state === 'ready', null, { timeout: 90000 })
  assert.deepEqual(await q.evaluate(() => [staunton.goPlayer.gpu, staunton.goPlayer.captured]), [true, true], 'the network a game was gone over with from the menu plays on uncaptured')
  await able.close()
  // the scene's download refused once behind the menu: it is made when a game is chosen
  const unlucky = await fresh({ viewport: { width: 402, height: 714 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0.1 Mobile/15E148 Safari/604.1' })
  const u = await unlucky.newPage(); let refused = 0
  await u.route(/staunton\.glb/, (r) => (refused ? r.continue() : (refused++, r.abort())))
  await u.goto(front); await u.waitForSelector('#menu[open]'); await u.waitForTimeout(3000); assert.equal(refused, 1, 'the scene was not begun behind the menu')
  await u.tap('#menu-chess'); await u.tap('#new-start')
  await u.waitForFunction(() => window.staunton?.table.pieces.all.length === 32 && document.querySelector('#loading').classList.contains('gone'), null, { timeout: 30000 })
  await unlucky.close()
}
step('menu: on an iPhone with JSPI, the scene begun behind it, and the go network before the first move')
}
if (plays('menuturn')) {
// turned once, the other shape is known, and the next page that photographs does both
await menu(); await small(9); await worn()
await p.setViewportSize({ width: 874, height: 340 }); await p.waitForTimeout(3000)
await menu(); await p.screenshot({ path: '.shots/e-menu-sideways.png' })
await p.click('#menu-resume'); await worn(); assert.equal(await settled(), 1)
await p.screenshot({ path: '.shots/e-go-sideways-pictured.png' })
await p.setViewportSize({ width: 402, height: 714 }); await worn(); assert.equal(await settled(), 1)
await menu(); await small(13); await worn(); assert.equal(await settled(), 1)
await p.setViewportSize({ width: 874, height: 340 }); await p.waitForTimeout(500); await worn(); assert.equal(await settled(), 1, 'turned, the page was loaded again')
// photographs that cannot be kept: drawn by hand, and no page after page
await p.addInitScript(() => { if (location.protocol !== 'about:') Cache.prototype.put = () => Promise.reject(new Error('full')) })
await menu(); await small(19); await p.waitForFunction(() => window.staunton?.go()?.size === 19 && document.body.classList.contains('flat'), null, { timeout: 60000 })
assert.ok((await settled()) <= 1, 'without photographs the page is loaded over and over')
await menu(); await p.click('#menu-resume'); await p.waitForFunction(() => window.staunton?.go()); assert.equal(await settled(), 0)
step('menu: photographs for both ways to hold the phone, and none at all, without more pages')
}
}
if (plays('library')) {
// the library: games finished and left, chess and go, opened again, deleted and brought back, and saved as a file
const shelf = await fresh({ viewport: { width: 1200, height: 860 }, acceptDownloads: true })
p = await shelf.newPage(); watch(p)
await sitDown()
await p.click('#library-open'); await p.waitForSelector('#library[open]')
assert.equal(await p.isVisible('#library-empty'), true)
await p.keyboard.press('Escape')
const played = (settings, moves) => p.evaluate(([settings, moves]) => { staunton.begin(settings); for (const m of moves.split(' ')) staunton.perform(m) }, [settings, moves])
await played({ elo: 1500, playerElo: 1500, player: 'w', local: true, time: null }, 'e2e4 e7e5 d1h5 b8c6 f1c4 g8f6 h5f7')
await p.click('#review'); await p.waitForFunction(() => /^White:/.test(document.querySelector('#advice').textContent), null, { timeout: 60000 })
await played({ elo: 1500, playerElo: 1500, player: 'w', local: true, time: null }, 'd2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5')
await p.evaluate(() => {
  const g = new staunton.Go({ size: 9, scoring: 'area', komi: 7.5, names: { b: 'Ann', w: 'Bo' } })
  for (const m of 'E5 C3 G7 C7 pass pass'.split(' ')) g.play(m)
  staunton.enterGo(g)
})
await p.click('#go-done')
const rows = () => p.evaluate(() => [...document.querySelectorAll('#library-list .game')].map((r) => r.querySelector('b').textContent + ' ' + r.querySelector('strong').textContent))
await p.click('#library-open'); await p.waitForSelector('#library-list .game')
assert.deepEqual(await rows(), ['White won Ann – Bo', 'Unfinished Two players', 'White won Two players'])
await p.waitForTimeout(400)
await p.screenshot({ path: '.shots/e-library.png' })
step('library: games finished and left, chess and go')
// the unfinished one goes on where it was, and is finished in its own place
await p.click('#library-list li:nth-child(2) .game'); await p.waitForTimeout(500)
assert.equal(await plies(), 7)
await p.fill('#typed-move', 'Be7'); await p.press('#typed-move', 'Enter')
assert.equal(await plies(), 8)
await p.click('#resign')
// deleted while it stands on the table, it stays deleted at the next step through it, until Undo
await p.click('#library-open'); await p.waitForSelector('#library-list .game')
await p.locator('#library-list li', { hasText: 'resignation' }).locator('.bin').click(); await p.keyboard.press('Escape')
await p.click('#earlier'); await p.click('#library-open'); await p.waitForTimeout(400)
assert.ok(!(await rows()).includes('Black won Two players'), 'a deleted game came back')
await p.evaluate(() => localStorage.removeItem('staunton.binned')); await p.keyboard.press('Escape'); await p.click('#latest')
await p.reload(); await p.waitForFunction(() => window.staunton)
await p.click('#library-open'); await p.waitForSelector('#library-list .game')
assert.deepEqual((await rows()).sort(), ['Black won Two players', 'White won Ann – Bo', 'White won Two players'])
step('library: an unfinished game taken up again, finished, and kept over a reload')
// a finished one brings its review, and playing on from it leaves it as it was
await p.locator('#library-list .game', { hasText: 'checkmate' }).click()
await p.waitForFunction(() => document.querySelector('#moves .blunder'))
assert.equal(await p.isVisible('#analysis-open'), true)
await p.click('#earlier'); await p.click('#earlier'); await p.click('#play-on')
assert.equal(await p.evaluate(() => staunton.game().settings.entry), undefined)
await p.click('#library-open'); await p.waitForSelector('#library-list .game')
assert.equal((await rows()).length, 3)
await p.locator('#library-list li', { hasText: 'Ann' }).locator('.bin').click()
await p.waitForFunction(() => document.querySelectorAll('#library-list .game').length === 2)
await p.click('#library-note button'); await p.waitForFunction(() => document.querySelectorAll('#library-list .game').length === 3)
const [file] = await Promise.all([p.waitForEvent('download'), p.click('#library-pgn')])
assert.match(await (await import('node:fs/promises')).readFile(await file.path(), 'utf8'), /Bg5 Be7 0-1[^]*Qxf7# 1-0/)
step('library: a review comes back, a deleted game too, and chess games are saved as PGN')
// one's own mistakes come back: the move of the game is refused, another good one accepted, and the review's own at go
const kept = (e) => p.evaluate((e) => new Promise((done) => { const r = indexedDB.open('staunton'); r.onsuccess = () => { const t = r.result.transaction('games', 'readwrite'); t.objectStore('games').put(e); t.oncomplete = done } }), e)
await kept({ id: 't1', game: 'chess', when: 1.7e12, moves: 7, names: { w: 'Maia 1500', b: 'You' }, you: 'b', board: '8/8/8/8/8/8/8/8',
  saved: { settings: { elo: 1500, playerElo: 1500, player: 'b', time: null, entry: 't1' }, moves: 'e2e4 e7e5 d1h5 b8c6 f1c4 g8f6 h5f7'.split(' '), clock: null, result: { winner: 'w', reason: 'checkmate' } },
  review: { scores: [0, 0, 0, 0, 0, 0, 1e5, 1e5], labels: ['best', 'best', 'good', 'best', 'best', 'blunder', 'best'], faults: [{ ply: 6, by: 'b', san: 'Nf6', uci: 'g8f6', fen: '', verdict: 'blunder', better: { uci: 'g7g6', san: 'g6' } }] } })
const goMove = (colour, move, label, better) => ({ colour, move, label, lost: better ? 20 : 0, before: 0.6, after: 0.4, better, why: '' })
await kept({ id: 't2', game: 'go', when: 1.7e12, moves: 5, names: { w: 'Computer, 10 kyu', b: 'You' }, you: 'b', board: '0'.repeat(81),
  saved: { settings: { size: 9, scoring: 'area', komi: 7.5, entry: 't2', computer: { w: '10k' } }, moves: ['E5', 'C5', 'A1', 'C7', 'G7'], dead: [], counting: false, result: { winner: 'w', reason: 'resignation' } },
  review: { white: [0.5, 0.5, 0.5, 0.7, 0.7, 0.7], moves: [goMove('b', 'E5', 'best', null), goMove('w', 'C5', 'best', null), goMove('b', 'A1', 'blunder', 'D7'), goMove('w', 'C7', 'best', null), goMove('b', 'G7', 'best', null)] } })
await p.keyboard.press('Escape')
await p.click('#library-open'); await p.waitForFunction(() => /^2 of your mistakes/.test(document.querySelector('#library-due').textContent))
await p.waitForTimeout(300); await p.screenshot({ path: '.shots/e-lessons.png' })
await p.click('#library-practise')
const mine = () => p.waitForFunction(() => staunton.game().settings.puzzle?.lesson && staunton.game().playersTurn && staunton.game().ply === 1, null, { timeout: 30000 })
await mine()
assert.equal(await p.textContent('#rival-name'), 'Against Maia 1500')
await p.fill('#typed-move', 'Nf6'); await p.press('#typed-move', 'Enter')
await p.waitForFunction(() => /what you played in the game/.test(document.querySelector('#advice').textContent), null, { timeout: 30000 }); await mine()
await p.fill('#typed-move', 'Qe7'); await p.press('#typed-move', 'Enter')
await p.waitForFunction(() => /^Found, though not at the first try.*Qe7 is as good/.test(document.querySelector('#advice').textContent), null, { timeout: 30000 })
await p.click('#next-puzzle'); await p.waitForFunction(() => staunton.go()?.settings.problem?.lesson)
await p.fill('#go-typed-move', 'A1'); await p.press('#go-typed-move', 'Enter')
await p.waitForFunction(() => /^Not good enough/.test(document.querySelector('#go-problem-note').textContent), null, { timeout: 90000 })
assert.doesNotMatch(await p.textContent('#go-problem-note'), /D7|would play/)
await p.waitForTimeout(1200); await p.screenshot({ path: '.shots/e-lesson-go.png' })
await p.click('#go-problem-again'); await p.fill('#go-typed-move', 'D7'); await p.press('#go-typed-move', 'Enter')
await p.waitForFunction(() => /^Found\. It will come back/.test(document.querySelector('#go-problem-note').textContent))
await p.click('#library-open'); await p.waitForFunction(() => /^None of your mistakes/.test(document.querySelector('#library-due').textContent))
step('library: mistakes practised, chess and go, and put off until later')
// everything in one file, and into another browser: games, reviews and what was practised; the second time adds nothing
const [saved] = await Promise.all([p.waitForEvent('download'), p.click('#library-backup')])
assert.match(saved.suggestedFilename(), /^grand-strategy-backup-\d{4}-\d\d-\d\d\.json$/)
const had = (await rows()).sort(), known = await p.evaluate(() => localStorage.getItem('staunton.lessons'))
const second = await fresh({ viewport: { width: 1200, height: 860 } })
p = await second.newPage(); watch(p)
// a first visit: New game covers the menu, and leads to the library itself
await p.goto(url); await p.waitForSelector('#new-game[open]')
await p.click('#new-library'); await p.waitForSelector('#library-empty:not([hidden])')
const restore = async (file, says) => { await p.setInputFiles('#library-file', file); await p.waitForFunction((s) => new RegExp(s).test(document.querySelector('#library-note').textContent), says) }
await restore({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') }, 'not a backup')
assert.deepEqual(await rows(), [])
await restore(await saved.path(), `^Restored ${had.length} games, and your progress\\.$`)
assert.deepEqual((await rows()).sort(), had)
assert.deepEqual(JSON.parse(await p.evaluate(() => localStorage.getItem('staunton.lessons'))), JSON.parse(known))
await p.waitForTimeout(300); await p.screenshot({ path: '.shots/e-backup.png' })
await restore(await saved.path(), 'here already')
await p.reload(); await p.waitForFunction(() => window.staunton)
await p.waitForSelector('#new-game[open]'); await p.click('#new-library'); await p.waitForSelector('#library-list .game')
assert.deepEqual((await rows()).sort(), had)
await p.locator('#library-list .game', { hasText: 'checkmate' }).first().click(); await p.waitForFunction(() => document.querySelector('#moves .blunder'))
assert.equal(await p.evaluate(() => !!document.querySelector('dialog[open]')), false)
step('library: everything saved in one file and restored in another browser')
// a timed game left for one of go waits with its clock stopped, and is not lost on time meanwhile
await played({ elo: 1500, playerElo: 1500, player: 'w', local: true, time: { minutes: 0.05, increment: 0 } }, 'e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4')
await p.evaluate(() => staunton.enterGo(new staunton.Go({ size: 9, scoring: 'area', komi: 7.5 }))); await p.waitForTimeout(3500)
await played({ elo: 1500, playerElo: 1500, player: 'w', local: true, time: null }, 'a2a3')
await p.click('#library-open'); await p.waitForSelector('#library-list .game')
assert.match((await rows())[0], /^Unfinished/, 'the game left for go was lost on time')
step('library: a timed game left for go is not lost on time')
// two tabs, which keep the game on the table in one place: neither takes the other's away
{
  const both = await fresh({ viewport: { width: 1200, height: 860 } })
  const kept = (t) => t.evaluate(() => new Promise((done) => { const r = indexedDB.open('staunton'); r.onsuccess = () => { const q = r.result.transaction('games').objectStore('games').getAll(); q.onsuccess = () => { r.result.close(); done(q.result.map((g) => g.saved.moves.join(' ')).sort()) } } }))
  const place = (t) => t.evaluate(() => JSON.parse(localStorage.getItem('staunton.game')).moves.length)
  // one tab hears of what another kept a moment later
  const heard = async (t, game, moves) => { await t.waitForFunction(([k, moves]) => JSON.parse(localStorage.getItem(k))?.moves.join(' ') === moves, [`staunton.${game}`, moves], { polling: 100 }); await t.waitForTimeout(300) }
  const [mine, theirs, longer] = ['e2e4 e7e5 g1f3 b8c6 f1b5 a7a6', 'd2d4 d7d5 c2c4 e7e6 b1c3 g8f6', 'd2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7']
  const play = (t, moves, fresh) => t.evaluate(([moves, fresh]) => { if (fresh) staunton.begin({ elo: 1500, playerElo: 1500, player: 'w', local: true, time: null }); for (const m of moves.split(' ')) staunton.perform(m) }, [moves, fresh])
  const tab = async () => { const t = await both.newPage(); watch(t); await t.goto(url); await t.waitForFunction(() => window.staunton?.table); return t }
  const one = await tab()
  await play(one, mine, true); await one.waitForTimeout(300)
  const two = await tab()
  await play(two, theirs, true); await play(two, 'c1g5 f8e7'); await heard(one, 'game', longer); await two.close()
  await one.bringToFront(); await play(one, 'b5a4'); await one.waitForTimeout(800)
  assert.ok((await kept(one)).includes(longer), `the game of the other tab is gone: ${JSON.stringify(await kept(one))}`)
  // the same game in both, played on in one: the other does not put it back as it goes
  const three = await tab(); assert.equal(await three.evaluate(() => staunton.game().ply), 7)
  await play(three, 'g8f6 e1g1'); await heard(one, 'game', `${mine} b5a4 g8f6 e1g1`); await one.reload(); await one.waitForFunction(() => window.staunton?.table)
  assert.equal(await place(three), 9, 'a tab left behind put the game back')
  assert.equal(await one.evaluate(() => staunton.game().ply), 9)
  // and at go
  const go = (t, moves, fresh) => t.evaluate(([moves, fresh]) => { const g = fresh ? new staunton.Go({ size: 9, scoring: 'area', komi: 7.5 }) : staunton.go(); for (const m of moves.split(' ')) g.play(m); staunton.enterGo(g) }, [moves, fresh])
  await go(one, 'E5 C3 G7 C7 D6 G3', true); await heard(three, 'go', 'E5 C3 G7 C7 D6 G3'); await go(three, 'E4 C3 G7 C7 D6 G3', true); await go(three, 'F4'); await heard(one, 'go', 'E4 C3 G7 C7 D6 G3 F4'); await three.close()
  await one.bringToFront(); await go(one, 'E3'); await one.waitForTimeout(800)
  const left = await kept(one)
  assert.ok(left.includes('E4 C3 G7 C7 D6 G3 F4'), `the game of go of the other tab is gone: ${JSON.stringify(left)}`)
  assert.equal(new Set(left).size, left.length, `a game stands twice in the library: ${JSON.stringify(left)}`)
  await both.close()
}
step('library: two tabs keep both their games')
}
if (plays('openings')) {
// an opening: its moves from memory, then sound ones against Maia; a slip is taken back, and a reload goes on from there
const drill = await fresh({ viewport: { width: 1200, height: 860 } })
p = await drill.newPage(); watch(p)
await p.goto(url); await p.waitForSelector('#new-game[open]')
await p.check('input[value=opening]'); await p.selectOption('#opening-choice', 'caro-classical')
assert.match(await p.textContent('#opening-line'), /^1\. e4 c6 2\. d4 d5/)
assert.equal(await p.isVisible('#sides'), false)
await p.waitForTimeout(300); await p.screenshot({ path: '.shots/e-openings.png' })
await p.click('#new-start')
const mine = (ply) => p.waitForFunction((ply) => staunton.game().ply === ply && staunton.game().settings.training.settled >= ply - 1 && staunton.game().playersTurn, ply, { timeout: 20000 })
const type = async (san) => { await p.fill('#typed-move', san); await p.press('#typed-move', 'Enter') }
await mine(1); await type('e5')
await p.waitForFunction(() => /^e5 leaves the Caro-Kann/.test(document.querySelector('#advice').textContent)); await mine(1)
let ply = 1
for (const san of ['c6', 'd5', 'dxe4', 'Bf5']) { await type(san); await mine((ply += 2)) }
assert.match(await p.textContent('#advice'), /^That is the Caro-Kann Defense: Classical Variation/)
await p.waitForTimeout(700); await p.screenshot({ path: '.shots/e-opening.png' })
step('openings: a move that is not the opening’s is taken back, and the line stands')
// which blunder is there to make depends on what Maia played
await type(await p.evaluate(() => ['Bh3', 'Bc2', 'Bxe4', 'Qxd4'].find((san) => staunton.game().chess.moves().some((m) => m.replace('+', '') === san))))
await p.waitForFunction(() => /better\.$/.test(document.querySelector('#advice').textContent), null, { timeout: 20000 }); await mine(9)
await p.reload(); await p.waitForFunction(() => document.querySelector('#loading').classList.contains('gone')); await mine(9)
for (ply = 11; ply <= 21; ply += 2) { await p.click('#solution'); await mine(ply) }
await p.click('#solution')
await p.waitForFunction(() => /at the first try/.test(document.querySelector('#advice').textContent), null, { timeout: 20000 })
assert.match(await p.textContent('#advice'), /3 of 11 moves/)
await p.waitForTimeout(700); await p.screenshot({ path: '.shots/e-opening-over.png' })
assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('staunton.openings'))['caro-classical'].times), 1)
step('openings: a poor move is taken back, a reload goes on, and the moves are counted at the end')
await p.click('#play-on'); await p.waitForFunction(() => !staunton.game().settings.training && staunton.game().ply >= 23 && staunton.game().playersTurn, null, { timeout: 20000 })
assert.equal(await p.isVisible('#back'), true)
step('openings: played on as a game')
// a corner sequence at go: a move that is not in it is taken back, White answers, each move says what it is for, and the end counts
await p.click('#new'); await p.check('input[name=game][value=go]'); await p.check('input[name=go-who][value=corner]')
await p.selectOption('#go-corner', 'attach'); await p.check('input[name=go-corner-side][value=hold]')
await p.waitForTimeout(300); await p.screenshot({ path: '.shots/e-corners.png' })
await p.click('#new-start'); await p.waitForFunction(() => staunton.go()?.settings.problem?.corner)
const point = async (m) => { await p.fill('#go-typed-move', m); await p.press('#go-typed-move', 'Enter') }
const black = (n) => p.waitForFunction((n) => staunton.go().moves.length === n && !document.querySelector('#go-typed-move').disabled, n, { timeout: 15000 })
/** the point of the sequence at these distances from the edges, in the corner it was laid in: the way is the site's own */
const spot = (x, y) => p.evaluate(([x, y]) => {
  const { way } = staunton.go().settings.problem.corner
  let [a, b] = [x - 1, y - 1]
  if (way & 1) a = 18 - a
  if (way & 2) b = 18 - b
  if (way & 4) [a, b] = [b, a]
  return 'ABCDEFGHJKLMNOPQRST'[a] + (b + 1)
}, [x, y])
await black(0); await point('K10')
await p.waitForFunction(() => /not the move of this sequence/.test(document.querySelector('#advice').textContent) && !staunton.go().moves.length, null, { timeout: 15000 })
await point(await spot(3, 5)); await black(2)
assert.match(await p.textContent('#go-problem-note'), /attachment underneath.*hane stops it/)
// on a phone, with the menu closed, it is read over the table
await p.setViewportSize({ width: 390, height: 844 }); assert.equal(await p.isVisible('#told'), true)
await p.setViewportSize({ width: 1400, height: 800 }); assert.equal(await p.isVisible('#told'), false)
await p.reload(); await p.waitForFunction(() => document.querySelector('#loading').classList.contains('gone')); await black(2)
await point(await spot(3, 4)); await black(4)
await p.waitForTimeout(900); await p.screenshot({ path: '.shots/e-corner.png' })
await point(await spot(6, 4))
await p.waitForFunction(() => /^That is the sequence.*extension/.test(document.querySelector('#go-problem-note').textContent), null, { timeout: 15000 })
assert.match(await p.textContent('#go-problem-count'), /^1 of 14 found/)
await p.click('#go-problem-next'); await p.waitForFunction(() => !staunton.go().moves.length)
await p.click('#go-problem-answer'); await p.waitForFunction(() => /^The whole sequence/.test(document.querySelector('#go-problem-note').textContent), null, { timeout: 20000 })
step('openings: a corner sequence at go, found and then shown')
}

if (plays('endgames')) {
const ends = await fresh({ viewport: { width: 1200, height: 860 } })
p = await ends.newPage(); watch(p)
await p.goto(url); await p.waitForSelector('#new-game[open]')
await p.check('input[name=mode][value=endgame]'); await p.selectOption('#endgame-choice', 'sixth')
assert.equal(await p.textContent('#endgame-goal'), 'White to play and win.')
await p.click('#new-start'); await p.waitForFunction(() => staunton.game().settings.endgame?.id === 'sixth')
const say = async (san) => { await p.fill('#typed-move', san); await p.press('#typed-move', 'Enter') }
await say('Kd5')
await p.waitForFunction(() => /lets the win slip/.test(document.querySelector('#advice').textContent), null, { timeout: 30000 })
await p.waitForFunction(() => staunton.game().ply === 0 && staunton.game().playersTurn)
step('endgames: a move that lets the win slip is taken back')
await p.click('#hint'); await p.waitForFunction(() => /^Consider Kd6|^Consider Kf6/.test(document.querySelector('#advice').textContent), null, { timeout: 30000 })
assert.deepEqual(await p.evaluate(() => staunton.table.board.arrows.value[0].toArray().slice(0, 2)), [4.5, 5.5])
step('a hint is an arrow on the board')
await say('Kd6'); await until(2)
await p.reload(); await p.waitForFunction(() => window.staunton?.game().playersTurn)
assert.equal(await p.evaluate(() => staunton.game().settings.endgame.missed.length), 2)
for (let i = 0; i < 12 && !(await p.evaluate(() => staunton.game().settings.endgame.over)); i++) {
  const n = await plies()
  await p.click('#hint'); await p.waitForFunction(() => /^Consider/.test(document.querySelector('#advice').textContent), null, { timeout: 30000 })
  await say(/^Consider (\S+?)\.(\s|$)/.exec(await p.textContent('#advice'))[1])
  await p.waitForFunction((n) => staunton.game().settings.endgame.over || (staunton.game().ply >= n + 2 && staunton.game().playersTurn), n, { timeout: 30000 })
}
assert.match(await p.textContent('#advice'), /^The pawn is through/)
assert.equal(await p.textContent('#next-puzzle'), 'Next endgame')
step('endgames: won after a reload, and the next one offered')
for (const [tab, part] of [['room', 'backdrops'], ['play', 'sound'], ['board', 'boards'], ['pieces', 'designs']]) {
  if (tab === 'room') await p.click('#settings-open')
  await p.click(`#tab-${tab}`); assert.ok(await p.locator(`#${part}`).isVisible(), part)
}
await p.keyboard.press('Escape')
step('settings: each part opens')
}
// ---- lessons, at chess and at go
const title = () => p.textContent('#course-title')
const done = () => p.waitForFunction(() => document.querySelector('#course').classList.contains('done'), null, { timeout: 15000 })
/** goes to the next step, from one that is done or not */
const next = async () => { const was = await title(); await p.click('#course-next'); await p.waitForFunction((was) => document.querySelector('#course-title').textContent !== was, was) }
/** makes every move a lesson asks for */
const solve = async () => {
  for (;;) {
    await p.waitForFunction(() => document.querySelector('#course').classList.contains('done') || !document.querySelector('#course-show').disabled, null, { timeout: 15000 })
    if (await p.evaluate(() => document.querySelector('#course').classList.contains('done'))) return
    await p.click('#course-show')
  }
}
if (plays('lessons')) {
const desk = await fresh({ viewport: { width: 1400, height: 800 } })
p = await desk.newPage(); watch(p)
// first lessons: a wrong move is taken back with a hint, a reload stays at the step, and every step can be done to the end
await p.goto(url); await p.waitForSelector('#new-game[open]')
await p.waitForFunction(() => document.querySelector('#loading').classList.contains('gone'))
await p.click('#chess-lessons')
await p.waitForTimeout(1500); await p.screenshot({ path: '.shots/e-course.png' })
// a letter opens the place to type a move; the arrow keys, which step through a game, leave a lesson alone
await p.keyboard.press('e'); assert.equal(await p.evaluate(() => document.activeElement.id), 'typed-move')
await p.fill('#typed-move', ''); await p.evaluate(() => document.activeElement.blur())
await click('d2', 0.3); await click('d4')
await p.waitForFunction(() => /e2/.test(document.querySelector('#course-hint').textContent) && !staunton.game().ply, null, { timeout: 15000 })
await quiet(); await click('e2', 0.3); await click('e4'); await done()
await p.keyboard.press('ArrowLeft'); assert.equal(await p.evaluate(() => document.querySelector('#app').classList.contains('past')), false)
await next(); await p.reload(); await p.waitForFunction(() => document.querySelector('#loading').classList.contains('gone'))
assert.equal(await title(), 'The pawn takes sideways')
step('lessons: a wrong move is taken back with a hint, and a reload stays at the step')
// another tab of the site, open since before: what it keeps of its own does not undo what was learnt here
{
  const other = await desk.newPage(); watch(other)
  await other.goto(url); await other.waitForFunction(() => window.staunton?.table)
  await solve()
  const kept = () => p.evaluate(() => { const { learnt, chessCourse } = JSON.parse(localStorage.getItem('staunton.prefs')); return `${learnt.length} ${chessCourse}` })
  // one tab hears of what another kept a moment later, on a slow machine after more than a click
  await other.waitForFunction(() => JSON.parse(localStorage.getItem('staunton.prefs')).learnt.length === 2, null, { polling: 100 }); await other.waitForTimeout(300)
  await other.evaluate(() => document.querySelector('#sound').click()); assert.equal(await kept(), '2 2', 'another tab forgot the lesson')
  await other.evaluate(() => document.querySelector('#sound').click()); await other.close(); await p.bringToFront()
  step('lessons: learnt in one tab, known in the other')
}
const seen = [await title()]
for (;;) {
  await solve()
  if (seen.at(-1) === 'Checkmate') { await p.waitForTimeout(1500); await p.screenshot({ path: '.shots/e-course-mate.png' }) }
  if ((await p.textContent('#course-next')) === 'Tactics') break
  await next(); seen.push(await title())
}
assert.equal(seen.length, 16)
step('lessons: all of the first ones')
// on to tactics: what a lesson is about is pointed out, then what the move attacks
await next()
assert.match(await p.textContent('#course-count'), /^Tactics, lesson 1 of 15/)
const pointed = () => p.evaluate(() => [staunton.table.board.arrows.value.filter((v) => v.lengthSq()).length, staunton.table.board.marks.filter((v) => v === 128).length])
for (let i = 1; i < 15; i++) {
  await solve()
  await next()
  if (i === 2) {
    assert.equal(await title(), 'The royal fork'); assert.deepEqual(await pointed(), [0, 2])
    await p.click('#course-watch'); await p.waitForFunction(() => document.querySelector('#course-watch').textContent === 'Try it yourself', null, { timeout: 30000 })
    await p.click('#course-watch'); await p.waitForFunction(() => !staunton.game().ply && !document.querySelector('#course-show').disabled)
    await p.click('#course-show'); await p.waitForFunction(() => staunton.table.board.arrows.value.filter((v) => v.lengthSq()).length === 2)
  }
}
await solve(); assert.equal(await p.textContent('#course-next'), 'Strategy')
step('lessons: all of tactics')
await next(); for (let i = 1; i < 12; i++) { await solve(); await next() }
await solve(); assert.equal(await p.textContent('#course-next'), 'Play a game')
await p.click('#course-next'); await p.check('input[name=mode][value=lesson]')
assert.equal(await p.textContent('#lesson-done'), 'All of 12 done.')
await p.check('input[name=book][value=tactics]'); await p.selectOption('#lesson-choice', '5'); await p.click('#new-start')
await p.waitForFunction(() => document.querySelector('#course-title').textContent === 'The pin')
// a rule is said in the card
await quiet(); await p.waitForTimeout(1500); await click('b5', 0.4); await click('e5')
await p.waitForFunction(() => /bishop does not move like that/.test(document.querySelector('#course-hint').textContent))
step('lessons: all of strategy, and one chosen from the list')
}

if (plays('golessons')) {
const table = await fresh({ viewport: { width: 1400, height: 800 } })
p = await table.newPage(); watch(p)
await p.goto(url); await p.waitForSelector('#new-game[open]')
await p.waitForFunction(() => document.querySelector('#loading').classList.contains('gone'))
await p.check('input[name=game][value=go]'); await p.click('#go-lessons')
await p.waitForFunction(() => staunton.go()?.settings.problem?.course)
const steps = [await title()]
for (;;) {
  if (steps.length === 2) {
    await p.fill('#go-typed-move', 'A1'); await p.press('#go-typed-move', 'Enter')
    await p.waitForFunction(() => /fourth/.test(document.querySelector('#course-hint').textContent) && !staunton.go().moves.length, null, { timeout: 15000 })
    await p.screenshot({ path: '.shots/e-course-go.png' })
  }
  await p.click('#course-show'); await done()
  if ((await p.textContent('#course-next')) === 'Tactics') break
  await next(); steps.push(await title())
}
assert.equal(steps.length, 11)
// ladders and the rest: White answers, a wrong move takes back only itself, and a ko taken back too soon is explained in the card
await next(); assert.match(await p.textContent('#course-count'), /^Tactics, lesson 1 of 12/)
const stone = async (at) => { await p.fill('#go-typed-move', at); await p.press('#go-typed-move', 'Enter') }
const moves = (n) => p.waitForFunction((n) => staunton.go().moves.length === n && !document.querySelector('#course-show').disabled, n, { timeout: 15000 })
assert.equal(await p.evaluate(() => staunton.table.goban.labels), true)
/** the numbers on the go board, with which are moves already taken off again or still to come */
const numbers = () => p.evaluate(() => [...document.querySelectorAll('#go-letters i')].map((i) => i.textContent + (i.className.includes('step') ? '*' : '')).sort((a, b) => parseInt(a) - parseInt(b)))
for (let i = 1; i < 12; i++) {
  if ((await title()) === 'The ladder') {
    // watched to the end it stays on the board as a diagram, and does not count as done
    await p.click('#course-watch'); await p.waitForFunction(() => document.querySelector('#course-watch').textContent === 'Try it yourself', null, { timeout: 40000 })
    const shown = await numbers(); assert.equal(shown.length, 15); assert.equal(shown.filter((n) => n.endsWith('*')).length, 7)
    assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('staunton.prefs')).learnt.some((l) => /ladder$/.test(l))), false)
    await p.waitForTimeout(1200); await p.screenshot({ path: '.shots/e-ladder-shown.png' })
    await p.click('#course-watch'); await p.waitForFunction(() => !staunton.go().moves.length && !document.querySelector('#go-letters i'))
    await stone('C5'); await moves(2); await stone('G7'); await p.waitForTimeout(300); await moves(2)
    assert.match(await p.textContent('#course-hint'), /two liberties/)
    await p.screenshot({ path: '.shots/e-ladder.png' })
    // with More open the menu once lay over the card's buttons; in a lower window than this one's, as letters are wider on a Mac
    for (const height of [800, 640]) {
      await p.setViewportSize({ width: 1400, height }); await p.waitForTimeout(200)
      const [card, menu, more] = await p.evaluate(() => [document.querySelector('#course').getBoundingClientRect().bottom, document.querySelector('#panel').getBoundingClientRect().top, document.querySelector('#more').open])
      assert.ok(more && card <= menu, `at ${height} the menu begins at ${menu}, over the card that ends at ${card}`)
    }
    await p.screenshot({ path: '.shots/e-ladder-low.png' }); await p.setViewportSize({ width: 1400, height: 800 })
  }
  await solve()
  if ((await title()) === 'The snapback') assert.deepEqual(await numbers(), ['1,3', '2*'])
  if ((await title()) === 'Life without eyes') { assert.deepEqual(await numbers(), ['1', '2*', '3*']); await p.waitForTimeout(1500); await p.screenshot({ path: '.shots/e-seki.png' }) }
  await next()
}
assert.equal(await title(), 'A threat for the ko')
await stone('F5'); await moves(2); await stone('D8'); await moves(4); await stone('F5')
await p.waitForFunction(() => /ko straight back/.test(document.querySelector('#course-hint').textContent))
await solve(); step('lessons: all of tactics at go, with ladders and a ko')
await next(); for (let i = 1; i < 10; i++) { await solve(); await next() }
await solve(); assert.equal(await p.textContent('#course-next'), 'Play a game')
await p.click('#course-next'); await p.check('input[name=go-who][value=lesson]')
assert.equal(await p.textContent('#go-lesson-done'), 'All of 10 done.')
await p.check('input[name=go-book][value=gotactics]'); await p.selectOption('#go-lesson-choice', '4'); await p.click('#new-start')
await p.waitForFunction(() => document.querySelector('#course-title').textContent === 'The net')
await p.reload(); await p.waitForFunction(() => document.querySelector('#loading').classList.contains('gone')); assert.equal(await title(), 'The net')
await p.waitForTimeout(900); await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(1200)
await p.screenshot({ path: '.shots/e-course-phone.png' })
await p.setViewportSize({ width: 1400, height: 800 }); await p.click('#new')
await p.check('input[name=game][value=chess]'); await p.check('input[value=play]'); await p.click('#new-start')
await p.waitForFunction(() => !document.body.classList.contains('course') && document.querySelector('#course').hidden)
assert.equal(await p.isVisible('#resign'), true)
step('lessons: shape at go, one chosen from the list, and then a game with its own controls')
}

// ---- the go teacher: a session of every kind of step, and what it says afterwards
const front2 = process.argv[2] + '#menu&debug'
const card = () => p.evaluate(() => Object.fromEntries(['count', 'title', 'text', 'hint', 'show', 'next'].map((k) => [k, document.querySelector(`#course-${k}`).textContent])))
const kept = () => p.evaluate(() => JSON.parse(localStorage.getItem('staunton.teacher')))
const curtain = () => p.waitForFunction(() => window.staunton?.go() && document.querySelector('#loading').classList.contains('gone'), null, { timeout: 60000 })
/** the task on the board is the one the session stands at */
const onTask = (kind) => p.waitForFunction((kind) => { const s = JSON.parse(localStorage.getItem('staunton.teacher') ?? '{}').session; return s?.tasks[s.at]?.kind === kind && window.staunton?.go()?.settings.taught === `${s.id}/${s.at}` }, kind, { timeout: 30000 })
const learn = async (topic) => {
  if (!(await p.evaluate(() => document.querySelector('#teacher').open))) {
    if (!(await p.evaluate(() => document.querySelector('#menu').open))) await p.evaluate(() => document.querySelector('#menu-open').click())
    await p.click('#menu-teacher')
  }
  await p.check('input[name=teacher-game][value=go]'); await p.evaluate(() => (document.querySelector('#teacher-choose').open = true)); await p.selectOption('#teacher-topic', topic); await p.click('#teacher-start'); await curtain()
}
/** leaves out steps until one of this kind */
const skipTo = async (kind) => { for (let i = 0; i < 12; i++) { const { session: s } = await kept(); if (s.tasks[s.at].kind === kind) return onTask(kind); await onTask(s.tasks[s.at].kind); await p.click('#course-next') } assert.fail(`no ${kind} in the session`) }
const place = async (at) => { await p.fill('#go-typed-move', at); await p.press('#go-typed-move', 'Enter') }
/** Show me, as often as the step asks for a move */
const shown = async () => { for (let i = 0; i < 40; i++) { if (await p.evaluate(() => document.querySelector('#course').classList.contains('done'))) return; await p.evaluate(() => { const b = document.querySelector('#course-show'); if (!b.disabled && !b.hidden && staunton.go().turn === 'b') b.click() }); await p.waitForTimeout(500) } assert.fail(`never done: ${JSON.stringify(await card())}`) }
if (plays('teacher')) {
const desk = await fresh({ viewport: { width: 1400, height: 800 } })
p = await desk.newPage(); watch(p)
await p.goto(front2); await p.waitForSelector('#menu[open]'); await p.click('#menu-teacher'); await p.check('input[name=teacher-game][value=go]')
assert.match(await p.textContent('#teacher-next-name'), /^Taking stones$/)
await p.check('input[name=teacher-stage][value=rules]'); assert.match(await p.textContent('#teacher-next-name'), /^From which side/)
await p.screenshot({ path: '.shots/e-teacher.png' })
await learn('net'); await onTask('lesson')
assert.deepEqual([(await card()).title, (await card()).count], ['The net', 'The net: 1 of 6'])
await place('E6'); await shown(); assert.equal((await card()).next, 'Go on')
assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('staunton.prefs')).goTacticsCourse), 0, 'the teacher moved the place in the lessons')
await p.click('#course-next'); await onTask('drill')
// the stones it is about are marked, a wrong move is taken back with a hint, and the first word on it stands
assert.ok((await p.evaluate(() => [...document.querySelectorAll('#go-letters i')].filter((i) => i.textContent === '△').length)) > 0, 'no stone is marked')
await p.screenshot({ path: '.shots/e-teacher-drill.png' })
const drill = await p.evaluate(() => { const g = staunton.go(); const near = ['A1', 'J9', 'A9', 'J1', 'E5', 'A5', 'J5', 'E1', 'E9']; return near.find((m) => !g.why(g.parse(m))) })
await place(drill); await p.waitForFunction(() => document.querySelector('#course-hint').textContent && !staunton.go().moves.length, null, { timeout: 15000 })
await shown(); assert.equal((await kept()).session.tasks[1].how, 'helped')
await p.screenshot({ path: '.shots/e-teacher-drill-done.png' })
step('teacher: a lesson and an exercise, a wrong move taken back')
await learn('killing'); await skipTo('problem')
assert.match((await card()).text, /^Black to play\./); assert.equal((await card()).title, 'Kill the group')
await p.waitForTimeout(1200); await p.screenshot({ path: '.shots/e-teacher-problem.png' })
await p.click('#course-watch'); await p.waitForFunction(() => /marked in blue/.test(document.querySelector('#course-hint').textContent))
await shown(); assert.equal((await card()).next, 'Go on')
const at = (await kept()).session.at; assert.equal((await kept()).session.tasks[at].how, 'helped')
assert.equal(await p.evaluate(() => document.querySelector('#panel').classList.contains('open')), false)
step('teacher: a problem of the collection, with a hint and its answer')
await learn('opening'); await skipTo('corner'); await shown(); await p.waitForTimeout(600); await p.screenshot({ path: '.shots/e-teacher-corner.png' })
await learn('ending'); await skipTo('endgame'); await shown()
step('teacher: a corner sequence and an endgame')
// the game: once it is over the teacher says what it held, and the rank goes down after a loss
await learn('net'); await skipTo('game'); await p.waitForTimeout(500)
assert.equal(await p.isVisible('#course'), false); assert.equal(await p.textContent('#teacher-on'), 'To the teacher')
assert.deepEqual(await p.evaluate(() => [staunton.go().settings.computer.w, staunton.go().settings.coach]), ['18k', 'why'])
await p.evaluate(() => { const g = staunton.Go.restore({ ...staunton.go().save(), moves: 'C5 D5 C6 H8 D4 G7 E4 H2 J5 J9 A9 A1'.split(' ') }); staunton.enterGo(g, false) })
await p.click('#go-resign'); await p.waitForSelector('#teacher[open]', { timeout: 20000 })
await p.waitForFunction(() => /found one chance/.test(document.querySelector('#teacher-game-said').textContent), null, { timeout: 60000 })
await p.waitForTimeout(400); await p.screenshot({ path: '.shots/e-teacher-after.png' })
const then = await kept(); assert.equal(then.rank, '19k'); assert.equal(then.session.settled, true)
assert.match(await p.textContent('#teacher-start'), /Next session/)
await p.click('#teacher-game-said button'); await p.waitForFunction(() => /^Move 8 of/.test(document.querySelector('#go-summary').textContent))
step('teacher: after the game, the chance it held for a net is shown on the board')
}

if (plays('teacherphone')) {
const hand = await fresh({ viewport: { width: 402, height: 714 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0.1 Mobile/15E148 Safari/604.1' })
p = await hand.newPage(); watch(p)
await p.goto(front2); await p.waitForSelector('#menu[open]'); await p.waitForTimeout(400); await p.screenshot({ path: '.shots/e-teacher-phone-menu.png' })
assert.ok(await p.evaluate(() => document.querySelector('#menu-settings').getBoundingClientRect().bottom <= innerHeight), 'the menu does not fit a phone')
// a game of the player's own waits through the whole session
await p.click('#menu-go'); await p.check('input[name=go-size][value="9"]'); await p.check('input[name=go-who][value=people]'); await p.click('#new-start'); await curtain()
await p.evaluate(() => { const g = staunton.go(); g.play('E5'); g.play('C3'); g.play('G7'); staunton.enterGo(g, false) })
await learn('taking'); await onTask('lesson'); await p.waitForTimeout(1200)
const box = await p.evaluate(() => { const r = document.querySelector('#course').getBoundingClientRect(); return [r.left, r.right, r.bottom, innerWidth] })
assert.ok(box[0] >= 0 && box[1] <= box[3] && box[2] < 300, `the card covers the board: ${box}`)
await p.screenshot({ path: '.shots/e-teacher-phone.png' })
await skipTo('drill'); await p.waitForTimeout(900); await p.screenshot({ path: '.shots/e-teacher-phone-drill.png' })
// the page loaded again, as Safari does with one long in the background: the step is on the board, and the teacher goes on with it
const was = await card(); await p.goto('about:blank'); await p.goto(front2); await p.waitForSelector('#menu[open]')
await p.click('#menu-teacher'); await p.waitForTimeout(300); await p.screenshot({ path: '.shots/e-teacher-phone-steps.png' })
assert.equal(await p.textContent('#teacher-start'), 'Go on'); await p.click('#teacher-start'); await curtain(); await onTask('drill')
assert.deepEqual(await card(), was)
await shown(); await p.click('#course-next'); step('teacher on a phone: a page loaded again goes on with the step')
await skipTo('game'); assert.equal(await p.evaluate(() => staunton.go().settings.capture), 1)
await p.waitForTimeout(500); await p.screenshot({ path: '.shots/e-teacher-phone-game.png' })
await p.evaluate(() => document.querySelector('#teacher-on').click()); await p.click('#teacher-skip'); await p.waitForTimeout(300)
assert.match(await p.textContent('#teacher-start'), /Next session/); await p.screenshot({ path: '.shots/e-teacher-phone-after.png' })
await p.click('#teacher-game'); await p.waitForFunction(() => staunton.go().moves.join() === 'E5,C3,G7' && !staunton.go().settings.taught)
assert.equal(await p.isVisible('#course'), false)
step('teacher on a phone: the player’s own game waits through the session')
await p.close()
// with the go network on the phone's graphics card, on phones that can keep it beside the scene and on those that cannot
for (const jspi of [true, false]) {
  const card2 = await fresh({ viewport: { width: 402, height: 714 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0.1 Mobile/15E148 Safari/604.1' })
  p = await card2.newPage(); watch(p)
  await p.addInitScript((jspi) => { if (location.protocol === 'about:') return; if (!jspi) delete WebAssembly.Suspending; if (!localStorage.getItem('staunton.kataGpuChoice')) localStorage.setItem('staunton.kataGpuChoice', 'on') }, jspi)
  // a board not photographed yet has the page hand over once, and the step has to come through that
  const settledOn = async (kind) => { await onTask(kind); if (!jspi) { await p.waitForFunction(() => window.staunton?.go() && document.body.classList.contains('flat') && staunton.table.pictured && document.querySelector('#loading').classList.contains('gone'), null, { timeout: 60000 }); await p.waitForTimeout(500) } await curtain(); await onTask(kind) }
  await p.goto(front2); await p.waitForSelector('#menu[open]'); await learn('killing'); await settledOn('lesson'); await shown(); await p.click('#course-next')
  await p.waitForTimeout(600); for (let i = 0; i < 4 && (await kept()).session.tasks[(await kept()).session.at].kind !== 'problem'; i++) { await settledOn((await kept()).session.tasks[(await kept()).session.at].kind); await p.click('#course-next'); await p.waitForTimeout(300) } await settledOn('problem'); await p.waitForTimeout(1500); await shown()
  await p.screenshot({ path: `.shots/e-teacher-card-${jspi ? 'scene' : 'flat'}.png` })
  await skipTo('game'); await settledOn('game')
  await p.waitForFunction(() => staunton.goPlayer.state !== 'loading' && !document.querySelector('dialog[open]'), null, { timeout: 60000 }); await p.evaluate(() => { const g = staunton.go(); g.play('E5'); staunton.enterGo(g, false) })
  await p.waitForFunction(() => staunton.go().moves.length >= 2, null, { timeout: 90000 })
  assert.equal(await p.evaluate(() => document.body.classList.contains('flat')), !jspi)
  step(`teacher on a phone's graphics card, ${jspi ? 'beside the scene' : 'from photographs'}: a lesson, a problem and a game`); await p.close()
}
}


// ---- the chess teacher: a session of every kind of step, and what it says afterwards
const chessKept = () => p.evaluate(() => JSON.parse(localStorage.getItem('staunton.chessTeacher')))
const chessCurtain = () => p.waitForFunction(() => window.staunton && !staunton.go() && document.querySelector('#loading').classList.contains('gone'), null, { timeout: 60000 })
/** the task on the board is the one the session stands at */
const chessTask = (kind) => p.waitForFunction((kind) => { const s = JSON.parse(localStorage.getItem('staunton.chessTeacher') ?? '{}').session; return s?.tasks[s.at]?.kind === kind && window.staunton?.game().settings.taught === `${s.id}/${s.at}` }, kind, { timeout: 30000 })
const learnChess = async (topic) => {
  if (!(await p.evaluate(() => document.querySelector('#teacher').open))) {
    if (!(await p.evaluate(() => document.querySelector('#menu').open))) await p.evaluate(() => document.querySelector('#menu-open').click())
    await p.click('#menu-teacher')
  }
  await p.check('input[name=teacher-game][value=chess]'); await p.evaluate(() => (document.querySelector('#teacher-choose').open = true)); await p.selectOption('#teacher-topic', topic); await p.click('#teacher-start'); await chessCurtain()
}
const chessSkipTo = async (kind) => { for (let i = 0; i < 12; i++) { const { session: s } = await chessKept(); if (s.tasks[s.at].kind === kind) return chessTask(kind); await chessTask(s.tasks[s.at].kind); await p.click('#course-next') } assert.fail(`no ${kind} in the session`) }
/** Show me, as often as the step asks for a move */
const chessShown = async () => { for (let i = 0; i < 120; i++) { if (await p.evaluate(() => document.querySelector('#course').classList.contains('done'))) return; await p.evaluate(() => { const b = document.querySelector('#course-show'); if (!b.disabled && !b.hidden) b.click() }); await p.waitForTimeout(400) } assert.fail(`never done: ${JSON.stringify(await card())}`) }
const typeMove = async (san) => { await p.fill('#typed-move', san); await p.press('#typed-move', 'Enter') }
const howNow = async () => { const { session: s } = await chessKept(); return s.tasks[s.at].how }
if (plays('chessteacher')) {
const desk = await fresh({ viewport: { width: 1400, height: 800 } })
p = await desk.newPage(); watch(p)
await p.goto(front2); await p.waitForSelector('#menu[open]'); await p.click('#menu-teacher')
assert.deepEqual([await p.textContent('#teacher-title'), await p.textContent('#teacher-next-name')], ['Chess teacher', 'Pawns, rooks and bishops'])
await p.screenshot({ path: '.shots/e-chessteacher.png' })
// one dialog for both games, each with a memory of its own
await p.check('input[name=teacher-game][value=go]'); assert.deepEqual([await p.textContent('#teacher-title'), await p.textContent('#teacher-next-name')], ['Go teacher', 'Taking stones'])
await p.check('input[name=teacher-game][value=chess]'); await p.check('input[name=teacher-stage][value=rules]'); assert.equal(await p.textContent('#teacher-next-name'), 'Forks')
await learnChess('skewer'); await chessTask('lesson'); assert.deepEqual([(await card()).title, (await card()).count], ['The skewer', 'Skewers: 1 of 6'])
await chessShown(); assert.equal((await card()).next, 'Go on'); assert.equal(await howNow(), 'helped')
const before = await p.evaluate(() => JSON.parse(localStorage.getItem('staunton.prefs')))
assert.equal(before.tacticsCourse, 0, 'the teacher moved the place in the lessons')
await p.click('#course-next'); await chessTask('puzzle')
// a wrong move is taken back and named, and the first word on the exercise stands
await p.waitForFunction(() => !document.querySelector('#course-show').disabled)
const wrong = await p.evaluate(() => { const g = staunton.game(); return g.chess.moves({ verbose: true }).find((m) => m.lan !== g.settings.puzzle.line[g.ply] && !m.san.includes('#')).san })
await typeMove(wrong); await p.waitForFunction(() => /is not the move\. Try again\./.test(document.querySelector('#course-hint').textContent) && !document.querySelector('#course-show').disabled, null, { timeout: 15000 })
await p.click('#course-watch'); await p.waitForFunction(() => /^Move the /.test(document.querySelector('#course-hint').textContent))
await p.screenshot({ path: '.shots/e-chessteacher-puzzle.png' })
await chessShown(); assert.match((await card()).text, / is right\. It /); assert.equal(await howNow(), 'helped')
assert.equal(await p.evaluate(() => document.querySelector('#panel').classList.contains('open')), false, 'the menu lies over the card')
await p.click('#course-next'); await chessTask('puzzle')
// done by the player alone
for (let i = 0; i < 6 && !(await howNow()); i++) {
  await p.waitForFunction(() => !document.querySelector('#course-show').disabled || document.querySelector('#course').classList.contains('done'))
  if (await howNow()) break
  const n = await plies(); await typeMove(await p.evaluate(() => { const g = staunton.game(); return g.chess.moves({ verbose: true }).find((m) => m.lan === g.settings.puzzle.line[g.ply]).san }))
  await p.waitForFunction((n) => staunton.game().ply > n, n)
}
assert.equal(await howNow(), 'clean')
const after = await p.evaluate(() => JSON.parse(localStorage.getItem('staunton.prefs')))
assert.deepEqual([after.streak, after.seen, after.puzzle], [before.streak, before.seen, before.puzzle], 'the teacher touched the puzzles')
step('chess teacher: a lesson and exercises, a wrong move taken back')
await learnChess('begin'); await chessSkipTo('opening'); await chessShown(); assert.equal((await card()).next, 'Go on')
await p.screenshot({ path: '.shots/e-chessteacher-opening.png' })
step('chess teacher: an opening')
await learnChess('race'); await chessSkipTo('endgame'); assert.equal((await card()).title, 'King before the pawn')
await typeMove('Kd5'); await p.waitForFunction(() => /lets the win slip/.test(document.querySelector('#course-hint').textContent), null, { timeout: 30000 })
await p.waitForFunction(() => !staunton.game().ply && staunton.game().playersTurn)
for (let i = 0; i < 14 && !(await howNow()); i++) {
  const n = await plies()
  await p.click('#course-watch'); await p.waitForFunction(() => /^Consider/.test(document.querySelector('#course-hint').textContent), null, { timeout: 30000 })
  await typeMove(/^Consider (\S+?)\.(\s|$)/.exec(await p.textContent('#course-hint'))[1])
  await p.waitForFunction((n) => document.querySelector('#course').classList.contains('done') || (staunton.game().ply >= n + 2 && staunton.game().playersTurn), n, { timeout: 30000 })
}
assert.equal(await howNow(), 'helped'); assert.match((await card()).text, /^The pawn is through/); assert.equal((await card()).next, 'Go on')
assert.equal(await p.evaluate(() => document.querySelector('#panel').classList.contains('open')), false)
await p.screenshot({ path: '.shots/e-chessteacher-endgame.png' })
step('chess teacher: an endgame, with a slip and hints')
// the game: its own coach stops at a blunder though the player has none, and afterwards the teacher says what came up
await learnChess('fork'); await chessSkipTo('game'); await p.waitForTimeout(300)
assert.equal(await p.isVisible('#course'), false); assert.equal(await p.textContent('#teacher-on'), 'To the teacher')
assert.deepEqual(await p.evaluate(() => [staunton.game().settings.elo, staunton.game().settings.coach, JSON.parse(localStorage.getItem('staunton.prefs')).coach]), [700, 'why', 'off'])
await p.evaluate(() => { const { taught } = staunton.game().settings; staunton.begin({ elo: 700, playerElo: 700, player: 'w', time: null, coach: 'why', taught }); for (const m of ['f2f3', 'e7e5']) staunton.perform(m) })
await typeMove('g4'); await p.waitForFunction(() => !document.querySelector('#coach').hidden && /mate/.test(document.querySelector('#coach-said').textContent), null, { timeout: 60000 })
await p.click('#coach-back'); await p.waitForFunction(() => staunton.game().ply === 2 && staunton.game().playersTurn)
await p.evaluate(() => (staunton.game().learnt = { seen: [{ before: '', idea: 'fork', how: 'missed' }, { before: 'f2f3 e7e5', idea: 'fork', how: 'alone' }, { before: 'f2f3', idea: 'mate', how: 'missed' }] }))
await p.click('#resign'); await p.waitForSelector('#teacher[open]', { timeout: 20000 }); await p.waitForTimeout(300)
assert.match(await p.textContent('#teacher-game-said'), /found 2 chances for this idea in your game\. You used 1\. Move 1: forks and double attacks/); assert.match(await p.textContent('#teacher-game-said'), /The coach also saw: mates to be found \(missed 1\)/)
await p.screenshot({ path: '.shots/e-chessteacher-after.png' })
const end = await chessKept(); assert.equal(end.step, 3); assert.equal(end.session.settled, true)
await p.click('#teacher-game-said button'); await p.waitForFunction(() => document.querySelector('#app').classList.contains('past'))
step('chess teacher: after the game, what came up and where')
// a new player's game: the computer has left its queen out, and answers

await p.evaluate(() => document.querySelector('#teacher-on').click()); await p.evaluate(() => (document.querySelector('#teacher-choose').open = true)); await p.check('input[name=teacher-stage][value=first]'); await learnChess('mate'); await chessSkipTo('game')
assert.equal(await p.evaluate(() => staunton.game().chess.get('d8') ?? null), null, 'the computer has its queen'); assert.match(await p.textContent('#advice'), /without its queen/)
await typeMove('e4'); await p.waitForFunction(() => staunton.game().ply === 2 && staunton.game().playersTurn, null, { timeout: 90000 })
await p.screenshot({ path: '.shots/e-chessteacher-odds.png' })
step('chess teacher: a game without the computer’s queen, which it answers')
}

if (plays('chessteacherphone')) {
const iphone = { viewport: { width: 402, height: 714 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0.1 Mobile/15E148 Safari/604.1' }
p = await (await fresh(iphone)).newPage(); watch(p)
await p.goto(front2); await p.waitForSelector('#menu[open]')
assert.ok(await p.evaluate(() => document.querySelector('#menu-settings').getBoundingClientRect().bottom <= innerHeight), 'the menu does not fit a phone')
// a game of the player's own, too short for the library, waits through the whole session
await p.click('#menu-chess'); await p.click('#new-start'); await chessCurtain(); await p.evaluate(() => { staunton.begin({ elo: 1000, playerElo: 1000, player: 'w', time: null }); for (const m of ['e2e4', 'e7e5']) staunton.perform(m) })
await learnChess('lines'); await chessTask('lesson'); await p.waitForTimeout(1200)
const box = await p.evaluate(() => { const r = document.querySelector('#course').getBoundingClientRect(); return [r.left, r.right, r.bottom, innerWidth] })
assert.ok(box[0] >= 0 && box[1] <= box[3] && box[2] < 300, `the card covers the board: ${box}`)
await chessSkipTo('puzzle'); await p.waitForFunction(() => !document.querySelector('#course-show').disabled); await p.waitForTimeout(500); await p.screenshot({ path: '.shots/e-chessteacher-phone.png' })
// the page loaded again, as Safari does with one long in the background
const was = await card(); await p.goto('about:blank'); await p.goto(front2); await p.waitForSelector('#menu[open]'); await p.click('#menu-teacher'); await p.waitForTimeout(300)
await p.screenshot({ path: '.shots/e-chessteacher-phone-steps.png' })
assert.equal(await p.textContent('#teacher-start'), 'Go on'); await p.click('#teacher-start'); await chessCurtain(); await chessTask('puzzle'); await p.waitForFunction(() => !document.querySelector('#course-show').disabled)
assert.deepEqual(await card(), was); await chessShown(); await p.click('#course-next')
step('chess teacher on a phone: a page loaded again goes on with the step')
await chessSkipTo('game'); assert.deepEqual(await p.evaluate(() => [staunton.game().settings.pawns, staunton.game().chess.fen().split(' ')[0]]), ['gentle', '4k3/pppppppp/8/8/8/8/PPPPPPPP/4K3']);
await p.click('#panel-toggle'); await typeMove('e4'); await p.waitForFunction(() => staunton.game().ply === 2, null, { timeout: 30000 }); await p.click('#panel-toggle'); await p.waitForTimeout(500); await p.screenshot({ path: '.shots/e-chessteacher-phone-game.png' })
await p.evaluate(() => document.querySelector('#teacher-on').click()); await p.click('#teacher-skip'); await p.waitForTimeout(300); assert.match(await p.textContent('#teacher-start'), /Next session/)
await p.click('#teacher-game'); await p.waitForFunction(() => staunton.game().history.map((m) => m.lan).join() === 'e2e4,e7e5' && !staunton.game().settings.taught); assert.equal(await p.isVisible('#course'), false)
step('chess teacher on a phone: the player’s own game waits through the session'); await p.close()
// chosen from a page that go has to itself, which has no chess board: the session comes through the page being loaded again
p = await (await fresh(iphone)).newPage(); watch(p)
await p.addInitScript(() => { if (location.protocol === 'about:') return; delete WebAssembly.Suspending; if (!localStorage.getItem('staunton.kataGpuChoice')) localStorage.setItem('staunton.kataGpuChoice', 'on') })
await p.goto(front2); await p.waitForSelector('#menu[open]'); await learn('taking'); await p.waitForFunction(() => window.staunton?.go() && document.body.classList.contains('flat') && staunton.table.pictured && document.querySelector('#loading').classList.contains('gone'), null, { timeout: 60000 }); await p.waitForTimeout(500)
await learnChess('pin').catch((e) => { if (!/context was destroyed|navigation/i.test(e.message)) throw e }); await chessCurtain(); await chessTask('lesson'); assert.equal((await card()).title, 'The pin'); await chessShown()
assert.equal(await p.evaluate(() => document.body.classList.contains('flat')), false)
step('chess teacher on a phone: begun from a page that only go has'); await p.close()
}


if (plays('whynotmove')) {
// ---- Why not this move?: a move is weighed and played out, and nothing is played until it is wished
for (const phone of [false, true]) {
  const table = await fresh(phone ? { viewport: { width: 402, height: 714 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0.1 Mobile/15E148 Safari/604.1' } : { viewport: { width: 1280, height: 800 } })
  p = await table.newPage(); watch(p)
  await p.goto(url); await p.waitForSelector('#new-game[open]'); await p.waitForFunction(() => document.querySelector('#loading').classList.contains('gone'))
  // Black is about to be mated on f7
  await p.evaluate(() => { document.querySelector('#new-game').close(); staunton.begin({ elo: 1200, playerElo: 1200, player: 'b', time: null, start: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3' }) })
  await p.waitForFunction(() => staunton.game().playersTurn); await p.waitForTimeout(1500)
  if (phone) await p.click('#panel-toggle')
  await p.click('#why-not'); assert.match(await p.textContent('#trying-said'), /^Which move are you thinking of\?/); assert.equal(await p.evaluate(() => document.querySelector('#panel').classList.contains('open')) && phone, false)
  const press = async (sq) => { const [x, y] = await at(sq); await (phone ? p.touchscreen.tap(x, y) : p.mouse.click(x, y)) }
  await press('g8'); await p.waitForTimeout(200); await press('f6')
  await p.waitForFunction(() => / Nf6\. It allows mate at once: Qxf7#\. Your winning chances would go from/.test(document.querySelector('#trying-said').textContent), null, { timeout: 30000 })
  assert.equal(await plies(), 0, 'the move was played')
  if (phone) assert.ok((await p.evaluate(() => document.querySelector('#trying').getBoundingClientRect().bottom)) <= (await at('e8'))[1] && (await at('e1'))[1] > (await p.evaluate(() => document.querySelector('#trying').getBoundingClientRect().bottom)), 'the card covers the board')
  await p.waitForTimeout(700); await p.screenshot({ path: `.shots/e-whynotmove${phone ? '-phone' : ''}.png` })
  const men = () => p.evaluate(() => ['f6', 'g8', 'f7', 'h5'].map((s) => { const m = staunton.table.pieces.at(s); return m ? `${m.color}${m.type}` : '-' }).join())
  const was = await men()
  await p.click('#trying-line'); await p.waitForFunction(() => staunton.table.pieces.at('f7')?.type === 'q', null, { timeout: 9000 })
  assert.equal(await p.textContent('#trying-said'), '3… Nf6 4. Qxf7#'); await p.waitForTimeout(800); await p.screenshot({ path: `.shots/e-whynotmove-line${phone ? '-phone' : ''}.png` })
  await p.click('#trying-line'); await p.waitForTimeout(800); assert.equal(await men(), was, 'the men did not go back')
  // the better move, seen played on and then played
  await p.click('#trying-better'); const better = /^Better: (\S+)$/.exec(await p.textContent('#trying-better'))[1]; await p.waitForTimeout(1500)
  assert.equal(await p.textContent('#trying-play'), `Play ${better}`); await p.click('#trying-play')
  assert.equal(await p.evaluate(() => staunton.game().history[0].san), better); assert.equal(await p.isVisible('#trying'), false)
  await p.waitForFunction(() => staunton.game().ply === 2 && staunton.game().playersTurn, null, { timeout: 60000 })
  // a typed move is only weighed too, and closing puts everything back
  if (phone) await p.click('#panel-toggle')
  await p.click('#why-not'); if (phone) await p.click('#panel-toggle')
  await p.fill('#typed-move', 'a6'); await p.press('#typed-move', 'Enter'); if (phone) await p.click('#panel-toggle')
  await p.waitForFunction(() => / a6\. .*chances/.test(document.querySelector('#trying-said').textContent), null, { timeout: 30000 }); assert.equal(await plies(), 2)
  await p.click('#trying-line'); await p.waitForTimeout(500); await p.click('#trying-close'); assert.equal(await p.isVisible('#trying'), false)
  assert.equal(await p.evaluate(() => { const g = staunton.game().chess, t = staunton.table.pieces; return [...'abcdefgh'].flatMap((f) => [1, 2, 3, 4, 5, 6, 7, 8].map((r) => f + r)).filter((s) => (g.get(s)?.type ?? null) !== (t.at(s)?.type ?? null)).join() }), '', 'the men do not stand as in the game')
  // no such help in an exercise
  await p.evaluate(() => staunton.begin({ elo: 600, playerElo: 600, player: 'w', time: null, course: { step: 0, book: 'tactics' }, start: 'r4rk1/ppp2ppp/3b4/8/6n1/2NB4/PPP2PPP/R2Q1RK1 w - - 0 1' })); await p.waitForTimeout(400)
  assert.equal(await p.evaluate(() => document.querySelector('#why-not').hidden), true)
  step(`chess: why not this move?${phone ? ' on a phone' : ''}`); await p.close()
}
// with the coach asking questions: one that comes while a move is thought of waits, and a move seen here was not found alone
for (const [name, viewport] of [['', { width: 1280, height: 800 }], [' on a phone on its side', { width: 714, height: 402 }]]) {
  p = await (await fresh(name ? { viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0.1 Mobile/15E148 Safari/604.1' } : { viewport })).newPage(); watch(p)
  await p.goto(url); await p.waitForSelector('#new-game[open]'); await p.waitForFunction(() => document.querySelector('#loading').classList.contains('gone'))
  // the coach is this game's own, as in the teacher's
  await p.evaluate(() => { document.querySelector('#new-game').close(); staunton.begin({ elo: 1200, playerElo: 1200, player: 'w', time: null, coach: 'why' }, { start: 'r2qk2r/1p2bp2/p2pp1p1/8/4b2P/4B3/PPPQB3/2K3RR w kq - 0 18', moves: [], result: null, turn: 'w', games: 1 }) })
  await p.evaluate(() => document.querySelector('#why-not').click())
  await p.waitForFunction(() => staunton.asked()?.game === staunton.game(), null, { timeout: 60000 }); await p.waitForTimeout(400)
  assert.deepEqual([await p.isVisible('#trying'), await p.isVisible('#coach')], [true, false], 'the question lies over the card')
  await p.click('#trying-close'); await p.waitForFunction(() => !document.querySelector('#coach').hidden); await p.evaluate(() => document.querySelector('#why-not').click()); await p.waitForTimeout(300)
  if (name) {
    // every man of the player's can be pressed beside the card
    const under = await p.evaluate(() => { const { stage, pieces } = staunton.table; return staunton.game().chess.board().flat().filter((m) => m?.color === 'w').map((m) => { const v = pieces.all[0].position.clone().set(m.square.charCodeAt(0) - 97 - 3.5, 0, 4.5 - Number(m.square[1])).project(stage.camera); return [m.square, document.elementFromPoint(((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight)?.tagName] }).filter(([, on]) => on !== 'CANVAS') })
    assert.deepEqual(under, [], 'the card covers men that are to be moved')
  }
  const [x, y] = await at('a2'), [u, v] = await at('a3'); await (name ? p.touchscreen.tap(x, y) : p.mouse.click(x, y)); await p.waitForTimeout(250); await (name ? p.touchscreen.tap(u, v) : p.mouse.click(u, v))
  await p.waitForFunction(() => / a3\. /.test(document.querySelector('#trying-said').textContent) && !document.querySelector('#trying-better').hidden, null, { timeout: 30000 }); await p.waitForTimeout(500)
  await p.screenshot({ path: `.shots/e-whynotmove-${name ? 'sideways' : 'coach'}.png` })
  await p.click('#trying-better'); await p.waitForTimeout(400); await p.click('#trying-play'); assert.equal(await p.evaluate(() => staunton.game().history[0].san), 'Qd4')
  await p.waitForFunction(() => staunton.game().learnt?.seen.length, null, { timeout: 30000 }); assert.deepEqual(await p.evaluate(() => staunton.game().learnt.seen.map((s) => s.how)), ['shown'])
  step(`chess: why not this move?, beside the coach's questions${name}`); await p.close()
}
}


if (plays('whynot')) {
// ---- Why not here?: a point asked about is weighed against the best one, both are shown played on, and nothing is played until it is wished
for (const phone of [false, true]) {
  const table = await fresh(phone ? { viewport: { width: 402, height: 714 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0.1 Mobile/15E148 Safari/604.1' } : { viewport: { width: 1280, height: 800 } })
  p = await table.newPage(); watch(p)
  await p.goto(url); await p.waitForSelector('#new-game[open]'); await p.waitForFunction(() => document.querySelector('#loading').classList.contains('gone'))
  // White's stone can be caught in a net, and Black thinks of the far corner
  await p.evaluate(() => { document.querySelector('#new-game').close(); const g = new staunton.Go({ size: 9, scoring: 'area', komi: 7.5 }); for (const m of 'C5 D5 C6 H8 D4 G7 E4 H2'.split(' ')) g.play(m); staunton.enterGo(g, false) })
  const press = async (name) => { const [x, y] = await p.evaluate((name) => { const g = staunton.go(), at = staunton.table.goban.onPage(g.parse(name), staunton.table, true); return [at.x, at.y] }, name); await (phone ? p.touchscreen.tap(x, y) : p.mouse.click(x, y)) }
  const said = () => p.textContent('#trying-said')
  const weighed = (at) => p.waitForFunction((at) => document.querySelector('#trying-said').textContent.includes(`${at}.`) && !document.querySelector('#trying-play').hidden, at, { timeout: 90000 })
  // the curtain comes back for a moment while the go board is first set up
  await p.waitForTimeout(1000); await p.waitForFunction(() => document.querySelector('#loading').classList.contains('gone')); await p.waitForTimeout(500); await p.evaluate(() => document.querySelector('#go-try').click())
  assert.match(await said(), /^Which move are you thinking of/)
  await press('J9'); await weighed('J9')
  assert.equal(await p.evaluate(() => staunton.go().moves.length), 8, 'a move asked about was played')
  assert.match(await said(), /points|chances/); assert.equal(await p.isVisible('#trying-better'), true)
  await p.waitForTimeout(500); await p.screenshot({ path: `.shots/e-why-${phone ? 'phone' : 'desk'}.png` })
  await p.click('#trying-better'); await p.waitForFunction(() => /^Better: /.test(document.querySelector('#trying-better').textContent), null, { timeout: 60000 }); await p.waitForTimeout(300); await p.screenshot({ path: `.shots/e-why-${phone ? 'phone' : 'desk'}-better.png` })
  assert.match(await p.textContent('#trying-better'), /^Better: [A-J]\d$/)
  await p.click('#trying-better')
  // played on at once, or on a slow device when it is asked for
  await p.click('#trying-line'); await p.waitForFunction(() => document.querySelectorAll('#go-letters i').length > 3, null, { timeout: 60000 }); await p.screenshot({ path: `.shots/e-why-${phone ? 'phone' : 'desk'}-line.png` }); await p.click('#trying-line')
  await press('E6'); await weighed('E6'); assert.match(await said(), /^\S* ?E6\. /)
  await p.click('#trying-play'); assert.equal(await p.evaluate(() => staunton.go().moves.at(-1)), 'E6'); assert.equal(await p.isVisible('#trying'), false)
  // asked again and closed, the board plays as before
  await p.waitForTimeout(600); await p.evaluate(() => document.querySelector('#go-try').click()); await p.click('#trying-close'); await press('G3')
  await p.waitForFunction(() => staunton.go().moves.at(-1) === 'G3'); await p.close()
  step(`go: why not here, ${phone ? 'on a phone' : 'with a mouse'}`)
}
}

if (plays('proverbs')) {
// ---- proverbs from the go coach: as the first hint, and after a costly move, with a mind for what is known already
for (const phone of [false, true]) {
  const table = await fresh(phone ? { viewport: { width: 402, height: 714 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } })
  p = await table.newPage(); watch(p)
  await p.goto(url); await p.waitForSelector('#new-game[open]'); await p.waitForFunction(() => document.querySelector('#loading').classList.contains('gone'))
  const sit = (moves, size, them) => p.evaluate(([moves, size, them]) => { document.querySelector('#new-game').close(); const g = new staunton.Go({ size, scoring: 'area', komi: 7.5, computer: { [them]: '15k' }, coach: 'why' }); for (const m of moves.split(' ')) g.play(m); staunton.enterGo(g, false) }, [moves, size, them])
  const known = (n) => p.evaluate((n) => { const m = JSON.parse(localStorage.getItem('staunton.goIdeas') ?? '{}'); if (n !== undefined) localStorage.setItem('staunton.goIdeas', JSON.stringify({ ...m, 'proverb/cut': n })); return m['proverb/cut'] }, n)
  const say = (m) => p.evaluate((m) => { const i = document.querySelector('#go-typed-move'); i.value = m; i.form.requestSubmit() }, m)
  const MISTAKE = 'E5 G3 G5 C3 E3 C7 E7 C5 G2 F2 H3 H2 J2 G1 H4 E2 F3 F4 G4 G2 E4 D2 C8 D8'
  await sit(MISTAKE, 9, 'w'); await p.waitForTimeout(800); await say('B8')
  await p.waitForSelector('#coach-back:not([hidden])', { timeout: 90000 }); await p.waitForTimeout(400)
  assert.match(await p.textContent('#coach-proverb'), /^“Cut first, think afterwards”: stones that are apart/); assert.equal(await p.isVisible('#coach-proverb'), true)
  assert.doesNotMatch(await p.textContent('#coach-said'), /Ask each turn/); assert.doesNotMatch(await p.textContent('#coach'), /D7/, 'the better move is given away')
  assert.equal(await known(), 0); await p.screenshot({ path: `.shots/e-proverb-${phone ? 'phone' : 'desk'}.png` })
  await p.click('#coach-line'); assert.equal(await p.isVisible('#coach-proverb'), false); await p.click('#coach-line')
  // who has followed it often enough hears the reason alone
  await known(3); await sit(MISTAKE, 9, 'w'); await p.waitForTimeout(500); await say('B8'); await p.waitForSelector('#coach-back:not([hidden])', { timeout: 90000 }); await p.waitForTimeout(300)
  assert.equal(await p.isVisible('#coach-proverb'), false); assert.equal(await known(), 2)
  // before a move: the proverb first, then the place
  await sit('F7 C3 G4 C7 E3 E4 F4 D3 E2 D2 E1', 9, 'b')
  // a machine too slow to play lines on, as GitHub's may be, puts no questions
  if (!(await p.waitForSelector('#coach-hint:not([hidden])', { timeout: 60000 }).catch(() => null))) {
    const look = await p.evaluate(() => staunton.goPlayer.lookAt(9)); assert.ok(look > 150, `no question, though a look takes ${look} ms`)
    await p.close(); step(`go: proverbs from the coach, ${phone ? 'on a phone' : 'on a desk'}, too slow for questions`); continue
  }
  await p.click('#coach-hint')
  assert.match(await p.textContent('#coach-said'), /something bigger\? “Your opponent’s key point/); assert.equal(await p.textContent('#coach-hint'), 'Another hint')
  await p.waitForTimeout(400); await p.screenshot({ path: `.shots/e-proverb-hint-${phone ? 'phone' : 'desk'}.png` })
  await p.click('#coach-hint'); assert.match(await p.textContent('#coach-said'), /somewhere on the E line/); assert.equal(await p.isVisible('#coach-hint'), false)
  await p.close(); step(`go: proverbs from the coach, ${phone ? 'on a phone' : 'on a desk'}`)
}
}

if (plays('coachcard')) {
// ---- the coach's card, shared by chess and go: on a phone it lies on no man and no point, nothing of go is left on it at chess, and what it showed is not counted as found
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0.1 Mobile/15E148 Safari/604.1'
const MISTAKE = 'E5 G3 G5 C3 E3 C7 E7 C5 G2 F2 H3 H2 J2 G1 H4 E2 F3 F4 G4 G2 E4 D2 C8 D8'
for (const [name, viewport] of [['on a computer', { width: 1280, height: 800 }], ['on an upright phone', { width: 402, height: 714 }], ['on a phone on its side', { width: 714, height: 402 }]]) {
  const phone = viewport.width !== 1280
  p = await (await fresh(phone ? { viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: IPHONE } : { viewport })).newPage(); watch(p)
  await p.goto(url); await p.waitForSelector('#new-game[open]'); await p.waitForFunction(() => document.querySelector('#loading').classList.contains('gone')); await p.waitForTimeout(600)
  // closed without a choice, the dialog comes back until a game has begun
  await p.evaluate(() => { document.querySelector('#new-game').close(); setInterval(() => document.querySelector('#new-game[open]')?.close(), 100) })
  const sitGo = (moves, them) => p.evaluate(([moves, them]) => { const g = new staunton.Go({ size: 9, scoring: 'area', komi: 7.5, computer: { [them]: '15k' }, coach: 'why' }); for (const m of moves.split(' ')) g.play(m); staunton.enterGo(g, false) }, [moves, them])
  const sayGo = (m) => p.evaluate((m) => { const i = document.querySelector('#go-typed-move'); i.value = m; i.form.requestSubmit() }, m)
  const card = () => p.waitForFunction(() => !document.querySelector('#coach').hidden, null, { timeout: 60000 })
  const pointsUnder = () => p.evaluate(() => { let n = 0; for (let i = 0; i < 81; i++) { const { x, y } = staunton.table.goban.onPage(i, staunton.table, true); if (document.elementFromPoint(x, y)?.tagName !== 'CANVAS') n++ } return n })
  const menUnder = () => p.evaluate(() => { const { stage, pieces } = staunton.table; return staunton.game().chess.board().flat().filter((m) => m).map((m) => { const v = pieces.all[0].position.clone().set(m.square.charCodeAt(0) - 97 - 3.5, 0.4, 4.5 - Number(m.square[1])).project(stage.camera); return [m.square, document.elementFromPoint(((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight)?.tagName] }).filter(([, on]) => on !== 'CANVAS').map(([s]) => s) })
  await sitGo(MISTAKE, 'w'); await p.waitForTimeout(1000); await sayGo('B8'); await p.waitForSelector('#coach-back:not([hidden])', { timeout: 60000 }); await p.waitForTimeout(1200)
  assert.equal(await p.isVisible('#coach-proverb'), true); if (phone) assert.equal(await pointsUnder(), 0, `the coach's card covers points ${name}`)
  await p.screenshot({ path: `.shots/e-coachcard-go-${viewport.width}.png` })
  // the words stand aside while the line is on the board, and the game is left so
  if (await p.isVisible('#coach-line')) await p.click('#coach-line'); // a slow device plays no lines on
  await p.waitForTimeout(300)
  await p.evaluate(() => staunton.begin({ elo: 1200, playerElo: 1200, player: 'w', time: null, coach: 'why' }, { start: 'rnbqkbnr/pppp1ppp/8/4p3/5P2/8/PPPPP1PP/RNBQKBNR w KQkq - 0 2', moves: [], result: null, turn: 'w', games: 1 }))
  await p.waitForTimeout(800); await p.evaluate(() => { const i = document.querySelector('#typed-move'); i.value = 'g4'; i.form.requestSubmit() })
  await p.waitForSelector('#coach-back:not([hidden])', { timeout: 60000 }); await p.waitForTimeout(1200)
  assert.match(await p.innerText('#coach-said'), /^\S+ g4\. It allows mate at once: Qh4#\. Your winning chances go from/, 'the coach at chess has nothing to say after go')
  assert.deepEqual([await p.isVisible('#coach-proverb'), await p.isVisible('#coach-asked')], [false, false], 'a proverb of go at chess')
  if (phone) assert.deepEqual(await menUnder(), [], `the coach's card covers men ${name}`)
  await p.screenshot({ path: `.shots/e-coachcard-stop-${viewport.width}.png` })
  await p.evaluate(() => staunton.begin({ elo: 1200, playerElo: 1200, player: 'w', time: null, coach: 'why' }, { start: 'r2qk2r/1p2bp2/p2pp1p1/8/4b2P/4B3/PPPQB3/2K3RR w kq - 0 18', moves: [], result: null, turn: 'w', games: 1 }))
  await p.waitForFunction(() => staunton.asked()?.game === staunton.game() && !document.querySelector('#coach').hidden, null, { timeout: 60000 }); await p.waitForTimeout(1000)
  assert.equal(await p.textContent('#coach-hint'), 'Give me a hint'); if (phone) assert.deepEqual(await menUnder(), [], `the coach's question covers men ${name}`)
  if (phone) {
    // the phone is turned while the card is up, and back
    for (const [i, now] of [{ width: viewport.height, height: viewport.width }, viewport].entries()) { await p.setViewportSize(now); await p.waitForTimeout(1800); assert.deepEqual(await menUnder(), [], `the coach's card covers men ${name}, turned ${i ? 'back' : 'over'}`) }
    await sitGo(MISTAKE, 'w'); await p.waitForTimeout(1000); await sayGo('B8'); await p.waitForSelector('#coach-back:not([hidden])', { timeout: 60000 }); await p.waitForTimeout(1200)
    // an old, small phone too
    for (const now of [{ width: viewport.height, height: viewport.width }, viewport, { width: 375, height: 553 }, { width: 553, height: 375 }]) { await p.setViewportSize(now); await p.waitForTimeout(1800); await p.screenshot({ path: `.shots/e-coachcard-turned-${now.width}.png` }); assert.equal(await pointsUnder(), 0, `the coach's card covers points ${name}, turned to ${now.width}×${now.height}`) }
    // where the board was moved from under it, it goes back once the card is gone
    await p.setViewportSize({ width: 375, height: 553 }); await p.waitForTimeout(1500); assert.ok(await p.evaluate(() => staunton.table.stage.lowered > 0)); await p.click('#coach-back'); await p.waitForTimeout(900); assert.equal(await p.evaluate(() => staunton.table.stage.lowered), 0)
  }
  if (!phone && (await p.evaluate(() => staunton.goPlayer.gpu))) {
    // Black asks about a point far from it all, sees the better one and plays that
    await sitGo('F7 C3 G4 C7 E3 E4 F4 D3 E2 D2 E1', 'b'); await p.waitForTimeout(1000); await p.evaluate(() => document.querySelector('#go-try').click()); await sayGo('J9')
    await p.waitForSelector('#trying-better:not([hidden])', { timeout: 60000 }); await p.click('#trying-better'); await p.waitForTimeout(500); await p.click('#trying-play')
    // a busy card may be too slow by now for the coach to be sure of anything
    if (await p.waitForFunction(() => staunton.go().learnt?.seen.length, null, { timeout: 30000 }).catch(() => null)) assert.deepEqual(await p.evaluate(() => staunton.go().learnt.seen.map((s) => s.how)), ['shown'], 'a move shown was counted as found')
    else { const look = await p.evaluate(() => staunton.goPlayer.lookAt(9)); assert.ok(look > 100, `nothing noted of a move shown, though a look takes ${look} ms`) }
  }
  step(`the coach's card ${name}`); await p.close()
}
}

if (plays('goaids')) {
// the aids during play at go: capture go, liberties and ladders on the board, the rules, the coach
const table = await fresh({ viewport: { width: 1280, height: 800 } })
p = await table.newPage(); watch(p)
await p.goto(url); await p.waitForSelector('#new-game[open]')
await p.waitForFunction(() => document.querySelector('#loading').classList.contains('gone'))
const stone = async (at) => { await p.fill('#go-typed-move', at); await p.press('#go-typed-move', 'Enter') }
const press = async (name) => p.mouse.click(...(await p.evaluate((name) => { const g = staunton.go(), at = staunton.table.goban.onPage(g.parse(name), staunton.table, true); return [at.x, at.y] }, name)))
await p.check('input[name=game][value=go]'); await p.check('input[name=go-who][value=capture]')
await p.screenshot({ path: '.shots/e-capture-new.png' }); await p.click('#new-start')
await p.waitForFunction(() => staunton.go()?.settings.capture === 1)
await stone('D3'); await p.waitForFunction(() => staunton.go().moves.length >= 2 || staunton.go().result, null, { timeout: 8000 })
assert.equal(await p.isVisible('#go-pass'), false); assert.equal(await p.isVisible('#go-explaining'), false)
await stone('pass'); assert.match(await p.textContent('#advice'), /Nobody passes/)
await p.click('#new'); await p.check('input[name=go-capture-who][value=people]'); await p.click('#new-start')
await p.waitForFunction(() => !staunton.go().settings.computer && !staunton.go().moves.length)
for (const m of ['D3', 'A1', 'C4']) await stone(m)
await p.waitForFunction(() => /Black takes a stone and wins/.test(document.querySelector('#go-summary').textContent))
step('capture go: against the computer and a friend, without passing')
// a position with a ladder, two people at the board
const lay = (b, w) => p.evaluate(([b, w]) => staunton.enterGo(new staunton.Go({ size: 9, scoring: 'area', komi: 7.5, setup: { b, w }, first: 'b' })), [b, w])
await lay(['B6', 'A5', 'A4'], ['B5']); await p.waitForTimeout(1500)
await press('B5'); await p.waitForFunction(() => /catch it in a ladder from C5/.test(document.querySelector('#advice').textContent))
assert.ok(await p.locator('#go-letters i.step-b').count() > 3)
await p.waitForTimeout(1200); await p.screenshot({ path: '.shots/e-read.png' })
await press('B5'); await p.waitForFunction(() => !document.querySelector('#go-letters i') && document.querySelector('#advice').hidden)
await press('A5'); await p.waitForFunction(() => /2 stones have/.test(document.querySelector('#advice').textContent))
step('go: a pressed group shows its liberties, and a ladder its moves')
await p.click('#rules-open'); assert.match(await p.textContent('#go-rules-now'), /Area counting/); await p.screenshot({ path: '.shots/e-go-rules.png' })
await p.click('#go-rules-aide .primary'); await stone('C5'); await p.click('#go-pass')
assert.match(await p.textContent('#advice'), /passes\. Some \d+ points belong to nobody yet/)
step('go: the rules of the position, and what is open when a side passes')
// the coach: a first stone in the very corner is a costly one
await p.click('#new'); await p.check('input[name=go-who][value=computer]'); await p.check('input[name=go-size][value="9"]'); await p.check('input[name=go-coach][value=all]'); await p.click('#new-start')
await p.waitForFunction(() => staunton.go().settings.computer && !staunton.go().moves.length)
await stone('A1'); await p.waitForSelector('#coach:not([hidden])', { timeout: 60000 })
assert.match(await p.textContent('#coach-said'), /A1\. This cost about \d+ points.*edge gains next to nothing/); assert.equal(await p.evaluate(() => staunton.go().moves.length), 1)
await p.screenshot({ path: '.shots/e-coach.png' })
await p.click('#coach-show'); await p.waitForFunction(() => !staunton.go().moves.length && document.querySelector('#coach').hidden)
assert.match(await p.textContent('#go-suggested'), /instead of A1/)
await stone('A1'); await p.waitForSelector('#coach:not([hidden])', { timeout: 60000 })
await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(1500); await p.screenshot({ path: '.shots/e-coach-phone.png' })
await p.click('#coach-on'); await p.waitForFunction(() => staunton.go().moves.length === 2, null, { timeout: 60000 })
await p.setViewportSize({ width: 1280, height: 800 })
await p.click('#go-back'); await stone('E5'); await p.waitForFunction(() => staunton.go().moves.length === 2, null, { timeout: 60000 })
assert.equal(await p.isVisible('#coach'), false)
step('go: the coach stops at a costly move, shows a better one, and lets a sound move pass')
// with reasons: White answers at B2 where the head of two stones at G5 is the big move, then finds it
await p.click('#new'); await p.check('input[name=go-coach][value=why]'); await p.click('#new-start')
await p.waitForFunction(() => !document.querySelector('#new-game').open && !staunton.go().moves.length); await p.waitForTimeout(1000)
const big = () => p.evaluate(() => { const g = new staunton.Go({ size: 9, scoring: 'area', komi: 7, computer: { b: '15k' } }); for (const m of 'E5 F6 F5 E6 D6 D5 D4 C5 C6 C4 D3 C3 C2'.split(' ')) g.play(m); staunton.enterGo(g) })
// where the device is fast enough, it asks first, and says where to look only when asked
await big()
if (await p.waitForSelector('#coach-hint:not([hidden])', { timeout: 30000 }).catch(() => null)) {
  assert.match(await p.textContent('#coach-said'), /^Must you answer Black’s last move/); await p.screenshot({ path: '.shots/e-ask.png' })
  await p.click('#coach-hint'); if (await p.isVisible('#coach-hint')) await p.click('#coach-hint') // a proverb may come first
  assert.match(await p.textContent('#coach-said'), /Look around/); assert.doesNotMatch(await p.textContent('#coach-said'), /G5/)
  step('go: the coach asks before a move that is easily missed')
}
await stone('B2'); await p.waitForSelector('#coach:not([hidden])', { timeout: 90000 })
const said = await p.textContent('#coach-said'); assert.match(said, /B2\. /)
// a device too slow to play both choices on has the plain coach instead
if (await p.isVisible('#coach-line')) {
assert.match(said, /with the best move\./); assert.doesNotMatch(said, /G5/)
await p.click('#coach-line'); assert.ok(await p.locator('#go-letters i').count() > 3); await p.screenshot({ path: '.shots/e-why.png' })
await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(1500); await p.screenshot({ path: '.shots/e-why-phone.png' }); await p.setViewportSize({ width: 1280, height: 800 })
await p.click('#coach-back'); await p.waitForFunction(() => staunton.go().moves.length === 13 && !document.querySelector('#go-letters i'))
// the question stands again
assert.equal(await p.isVisible('#coach-back'), false)
await stone('G5'); await p.waitForFunction(() => /G5/.test(document.querySelector('#coach-said').textContent) && !document.querySelector('#coach').hidden, null, { timeout: 90000 })
assert.match(await p.textContent('#coach-said'), /G5\. .*Had you played elsewhere/); assert.equal(await p.isVisible('#coach-back'), false)
await p.click('#coach-line'); await p.waitForTimeout(800); await p.screenshot({ path: '.shots/e-why-elsewhere.png' })
await p.click('#coach-on'); await p.waitForFunction(() => staunton.go().moves.length === 15, null, { timeout: 60000 })
step('go: the coach gives reasons, for a costly move and for a good one')
// the game over, the first try is told of though it was taken back, also after a reload, with a lesson that fits
await p.click('#go-resign'); await p.waitForSelector('#go-ideas:not([hidden])')
// where the question came too late, it is told by what the move gave away
assert.match(await p.textContent('#go-ideas'), /(Answering, or playing elsewhere: missed\s1\.Before move 14Lesson: Sente|Areas still open: missed\s1\.Before move 14Lesson: A base at the side)/)
await p.waitForTimeout(600); await p.screenshot({ path: '.shots/e-ideas.png' })
await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(1200); await p.screenshot({ path: '.shots/e-ideas-phone.png' }); await p.setViewportSize({ width: 1280, height: 800 })
await p.reload(); await p.waitForFunction(() => window.staunton?.go()?.result); await p.waitForSelector('#go-ideas:not([hidden])')
await p.click('#go-ideas >> text=Before move 14'); await p.waitForTimeout(300); assert.match(await p.textContent('#go-moves [aria-current]').catch(() => ''), /C2|13/)
const fits = p.locator('#go-ideas button', { hasText: 'Lesson: ' }).first(), lesson = (await fits.textContent()).slice(8)
await fits.click(); await p.waitForSelector('#course:not([hidden])'); assert.equal(await p.textContent('#course-title'), lesson)
step('go: after the game, the ideas missed and the lesson that fits')
// what was found in three games running is no longer asked, but still noted
await p.evaluate(() => localStorage.setItem('staunton.goIdeas', JSON.stringify({ answer: 3 }))); await big()
// worked out all the same, once the network is there again; not where it now runs too slowly for reasons
if (await p.waitForFunction(() => staunton.asked()?.g === staunton.go(), null, { timeout: 45000 }).catch(() => null)) {
await p.waitForTimeout(500); assert.equal(await p.isVisible('#coach'), false, 'the coach asks what the player knows')
await stone('G5'); await p.waitForFunction(() => staunton.go().moves.length === 15, null, { timeout: 60000 })
assert.deepEqual(await p.evaluate(() => staunton.go().learnt.seen.map((s) => [s.idea, s.how, s.hard])), [['answer', 'alone', true]])
await p.click('#go-resign'); assert.match(await p.textContent('#go-ideas'), /found\s1\..*no longer asks/)
step('go: help fades where it is no longer needed')
} else step('go: too slow here to see help fade')
// the same on 19×19: L5 takes seven of Black's stones, which live if White plays elsewhere
await p.evaluate(() => { const g = new staunton.Go({ size: 19, scoring: 'area', komi: 7.5, computer: { b: '15k' } }); for (const m of 'Q3 D4 Q17 D17 R11 C11 R6 K17 N3 H3 M17 O17 O15 P16 Q16 P15 O14 P14 P17 O16 O13 P13 P12 M16 N16 N15 N17 M15 L17 L16 O18 L18 N18 M18 M19 L19 N19 P18 P19 O19 Q18 Q19 R19 P19 S18 O12 N12 O11 M13 Q12 P11 Q11 P10 N10 N9 M10 L10 M9 O10 N11 N8 Q10 L8 M12 N13 L11 L12 M11 L13 K11 J13 L9 K10 J10 K9 K8 J9 M8 L7 M7 N6 M6 L6 M5 M4'.split(' ')) g.play(m); staunton.enterGo(g) })
await stone('L5')
// KataGo's own network, once it is there, is not sure that they would have lived: then nothing is said of it, and the game goes on
const l5 = await p.waitForFunction(() => (/L5\. .*7 stones around L8 likely to be taken\. Had you played elsewhere/.test(document.querySelector('#coach-said').textContent) && !document.querySelector('#coach').hidden ? 'told' : staunton.go().moves.length > 86 && staunton.katago.state === 'ready' ? 'not sure' : ''), null, { timeout: 60000 }).then((h) => h.jsonValue(), () => null)
if (l5) {
  // and a costly one there stops the game, with what follows on the board: a reason that holds with KataGo's own network and without
  await p.evaluate(() => { const g = new staunton.Go({ size: 19, scoring: 'area', komi: 7.5, computer: { w: '15k' } }); for (const m of 'D3 Q16 C5 Q4 D16 F17 C14 D18 C17 J17 R6 R5 Q6 O3 R10 R13 R17 Q17 R16 R15 S15 R14 S14 S13 Q18 P18 R18 T14 S16 O17 M17 M15 K16 K15 J16 H16 J15 K14 H15 G16 G15 F15 F14 E15 E14 D15 C15 D14 D13 E16 E17 F16 E18 D17 C16 F18 C18 E19 J18 K17 K18 L17 L18 L16 N17 N16 N18 M19 N19 L19 P19 O18 O19 H18 O16 P17 Q15 P15 P16 Q14 O15 Q16 P14 Q15 P13 Q12 P12 R11 Q10 Q11 P11 S10 S9 T10 T12 S12 T15 T13 T9 Q13 J3 L4 K5 L5 K6 L6 L7 K4 J4 J5 K7 H5 H7 G6 G3 G7 G8 H8 J8 H9 G9 H10 G10 G14 H14 G13 H13 H12 J13 E13 G12 F13 J12 H11 G11 J11 K11 K10 J10 J9 K9 M7 L10 M8 O5 N5 O6 N6 O7 N7 L2 M2 L3 M3 R3 R4 S3 Q3 Q2 P2 R1 S6 S7 S5 S2 O4 D8 D12 C13 E11 C10 E10 E9 K12 J10 K13 C12 M12 M11 O8 P8 O9 P9 O10 N11 O11 N12 O12 O13 N13 N14 M13 M14 L14 M16 P10'.split(' ')) g.play(m); staunton.enterGo(g) })
  await stone('O14')
  // a card near the limit may have fallen under it since: then the coach still stops, with its short word and no line
  const lined = await p.waitForSelector('#coach-line:not([hidden])', { timeout: 60000 }).catch(() => null)
  if (!lined) {
    const [look, said] = await p.evaluate(() => [staunton.goPlayer.lookAt(19), document.querySelector('#coach').hidden ? '' : document.querySelector('#coach-said').textContent])
    assert.ok(look > 120, `no reason on 19×19, though a look takes ${look} ms`); assert.match(said, /O14\. This cost about \d+ points/)
    step('go: 19×19 reasons once, then too slow for them, and the coach stops all the same')
  } else {
  assert.match(await p.textContent('#coach-said'), /O14\. This cost about \d+ points.*leaves your \d+ stones around/)
  await p.click('#coach-line'); await p.waitForFunction(() => document.querySelectorAll('#go-letters i').length > 3); await p.waitForTimeout(1200); await p.screenshot({ path: '.shots/e-why-19.png' })
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(1500); await p.screenshot({ path: '.shots/e-why-19-phone.png' }); await p.setViewportSize({ width: 1280, height: 800 })
  assert.equal(await p.isVisible('#coach-said'), false); await p.click('#coach-line'); assert.equal(await p.isVisible('#coach-said'), true)
  step('go: the coach gives reasons on 19×19')
  }
} else {
  assert.ok(await p.evaluate(() => !staunton.goPlayer.gpu || staunton.goPlayer.lookAt(19) > 166), 'no reason on 19×19 on a device fast enough')
  step('go: too slow here for reasons on 19×19')
}
} else step('go: too slow here for reasons, so the coach only stops at costly moves')
// by a network of rules, the same on every machine: after a good move at K10 the coach remarks on it, and has a question too
const ruled = async (ms) => {
  await p.evaluate((ms) => {
    const n = staunton.goPlayer
    n.load = () => Promise.resolve(); n.state = 'ready'; n.gpu = true; n.lookAt = () => ms
    n.think = async (go, rank) => {
      const m = go.moves, s = go.turn === 'b' ? 1 : -1, own = new Float32Array(169)
      const lead = (m[0] && m[0] !== 'K10') || (m.length > 2 && !['D10', 'D11'].includes(m[2])) ? -5 : 5
      for (const q of ['L12', 'M12', 'L11', 'M11']) own[go.parse(q)] = m[0] && m[0] !== 'K10' ? -0.9 * s : 0.9 * s
      const want = ['K10', 'C3', rank === '9d' ? 'D10' : 'G2'][m.length], q = want && go.legal(go.parse(want)) ? go.parse(want) : [...own.keys()].find((i) => go.legal(i))
      return { moves: [{ move: q, p: 0.9 }], win: 0.5 + s * lead * 0.05, lead: s * lead, ownership: own }
    }
    staunton.enterGo(new staunton.Go({ size: 13, scoring: 'area', komi: 7.5, computer: { w: '15k' } }))
  }, ms)
  await p.waitForTimeout(500); await stone('K10'); await p.waitForFunction(() => staunton.go().moves.length === 2, null, { timeout: 20000 })
}
await p.goto('about:blank'); await p.goto(url); await p.waitForFunction(() => window.staunton && document.querySelector('#loading').classList.contains('gone')); await p.waitForTimeout(1000)
if (await p.isVisible('#new-game')) { await p.check('input[name=game][value=go]'); await p.check('input[name=go-who][value=computer]'); await p.check('input[name=go-coach][value=why]'); await p.click('#new-start') }
await ruled(20); await p.waitForSelector('#coach-asked:not([hidden])', { timeout: 20000 })
assert.match(await p.textContent('#coach-said'), /K10\. It makes the area/); assert.match(await p.textContent('#coach-asked'), /^Low stones gain little/); assert.equal(await p.isVisible('#coach-hint'), true)
await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(1200); await p.screenshot({ path: '.shots/e-ask-remark-phone.png' })
await p.evaluate(() => (document.querySelector('#go-typed-move').closest('details').open = true)); await p.setViewportSize({ width: 1280, height: 800 })
await stone('D11'); await p.waitForFunction(() => /D11\. Not where strong players look first, but as good/.test(document.querySelector('#coach-said').textContent), null, { timeout: 20000 })
assert.deepEqual(await p.evaluate(() => staunton.go().learnt.seen.map((s) => [s.idea, s.how])), [['area', 'alone'], ['height', 'asked']])
await p.click('#go-resign'); assert.deepEqual(await p.evaluate(() => { const m = JSON.parse(localStorage.getItem('staunton.goIdeas')); return [m['13/height'], m['9/height'], m.height] }), [1, undefined, undefined])
step('go: a question joins the remark on the last move, and an answer as good as the first choice is told so, and counts on that size of board')
// too slow for reasons: said over the board on a phone, where the menu is closed
await ruled(400); await p.setViewportSize({ width: 390, height: 844 }); if (await p.evaluate(() => document.querySelector('#panel').classList.contains('open'))) await p.click('#panel-toggle')
await p.waitForSelector('#told:not([hidden])', { timeout: 20000 })
assert.match(await p.textContent('#told'), /too slow for the coach’s reasons and questions on 13×13/); await p.screenshot({ path: '.shots/e-slow-phone.png' }); await p.setViewportSize({ width: 1280, height: 800 })
step('go: where there are no reasons, the page says so')
}

if (plays('dialogs')) {
// New game: Enter begins the game that is chosen, and a record or position that cannot be read is not passed over
const table = await fresh({ viewport: { width: 1200, height: 860 } })
p = await table.newPage(); watch(p)
await sitDown()
const isNew = () => p.evaluate(() => document.querySelector('#new-game').open)
await p.click('#new'); await p.check('input[name=game][value=go]'); await p.check('input[name=go-who][value=people]')
await p.check('input[name=go-size][value="9"]'); await p.press('input[name=go-size][value="9"]', 'Enter')
await p.waitForFunction(() => staunton.go()?.size === 9)
await p.waitForFunction(() => document.querySelector('#loading').classList.contains('gone'))
await p.click('#new'); await p.click('#go-file summary'); await p.fill('#go-sgf', '(;GM[1]SZ[19];B[pd];W[pd])'); await p.click('#new-start')
assert.equal(await isNew(), true)
await p.click('#new-cancel'); assert.equal(await isNew(), false)
await p.click('#new'); await p.check('input[name=game][value=chess]'); await p.click('#setup summary'); await p.fill('#setup-text', 'nonsense')
await p.click('#new-start'); assert.equal(await isNew(), true)
await p.check('input[name=mode][value=endgame]'); await p.click('#new-start')
await p.waitForFunction(() => staunton.game().settings.endgame && !staunton.go())
await p.setViewportSize({ width: 740, height: 360 }); await p.waitForTimeout(500)
await p.evaluate(() => document.querySelector('#new').click()); await p.waitForTimeout(300)
assert.equal(await p.evaluate(() => document.querySelector('#new-game').scrollTop), 0)
await p.keyboard.press('Escape'); await p.setViewportSize({ width: 1200, height: 860 }); await p.waitForTimeout(500)
step('new game: Enter begins it, Cancel leaves it, and what cannot be read is not passed over')
// a game put aside for a problem and finished from the library is not offered again as it was
await p.evaluate(() => { const g = new staunton.Go({ size: 9, scoring: 'area', komi: 7.5 }); staunton.enterGo(g); for (const m of 'C3 G7 C7 G3 E5 E3 E7'.split(' ')) g.play(m) })
const problem = async () => { await p.click('#new'); await p.check('input[name=game][value=go]'); await p.check('input[name=go-who][value=problem]'); await p.click('#new-start'); await p.waitForFunction(() => staunton.go()?.settings.problem?.id && !document.querySelector('#go-problem-answer').disabled) }
await problem(); assert.equal(await p.isVisible('#go-problem-leave'), true)
await p.click('#library-open'); await p.click('#library-list .game'); await p.waitForFunction(() => staunton.go()?.moves.length === 7)
await p.click('#go-resign'); await problem()
assert.equal(await p.isVisible('#go-problem-leave'), false)
step('go problems: a game finished meanwhile is not offered again as it was')
// the answer plays itself, whatever is touched
await p.click('#go-problem-answer')
assert.equal(await p.evaluate(() => [...staunton.go().board.keys()].some((q) => staunton.stones.touch(q))), false)
step('go problems: nothing is played into the answer')
}

if (plays('coach')) {
// the coach at chess: it stops at a queen given away, shows a better move, lets one play on, and says nothing of a sound move
const desk = await fresh({ viewport: { width: 1280, height: 800 } })
p = await desk.newPage(); watch(p)
await p.goto(url); await p.waitForSelector('#new-game[open]')
await p.waitForFunction(() => document.querySelector('#loading').classList.contains('gone'))
await p.check('input[name=coach][value=all]'); await p.click('#new-start')
const say = async (m) => { await p.waitForFunction(() => !document.querySelector('#typed-move').disabled, null, { timeout: 60000 }); await p.fill('#typed-move', m); await p.press('#typed-move', 'Enter') }
const halted = () => p.waitForSelector('#coach:not([hidden])', { timeout: 60000 })
await say('e4'); await until(2); assert.equal(await p.isVisible('#coach'), false)
await p.evaluate(() => { staunton.begin({ elo: 1200, playerElo: 1200, player: 'w', time: null }, { start: 'rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR w KQkq - 0 3', moves: [], result: null, turn: 'w', games: 1 }) })
await say('Qxh7'); await halted()
assert.match(await p.textContent('#coach-said'), /Qxh7\..*The queen can be taken there: Rxh7\. Your winning chances go from \d+% to \d+%/)
assert.equal(await plies(), 1); await p.screenshot({ path: '.shots/e-chess-coach.png' })
await p.click('#coach-show'); await p.waitForFunction(() => !staunton.game().ply && document.querySelector('#coach').hidden)
assert.match(await p.textContent('#advice'), /was better/)
await say('Qxh7'); await halted(); await p.click('#coach-on'); await until(2)
assert.equal(await p.isVisible('#coach'), false)
step('chess: the coach stops at a costly move, shows a better one, and lets one play on')
// with questions: Qd4 attacks bishop and rook at once, which players of 1200 hardly ever see
await p.click('#new'); await p.check('input[name=coach][value=why]'); await startNew('click'); await p.waitForFunction(() => !document.querySelector('#new-game').open && !staunton.game().ply)
const fork = () => p.evaluate(() => { staunton.begin({ elo: 1200, playerElo: 1200, player: 'w', time: null }, { start: 'r2qk2r/1p2bp2/p2pp1p1/8/4b2P/4B3/PPPQB3/2K3RR w kq - 0 18', moves: [], result: null, turn: 'w', games: 1 }) })
const card = () => p.textContent('#coach-said')
await fork(); await halted(); assert.match(await card(), /^One move here attacks two at once/); assert.equal(await p.isVisible('#coach-back'), false)
await p.screenshot({ path: '.shots/e-chess-ask.png' })
await p.click('#coach-hint'); assert.match(await card(), /your queen on d2/); assert.equal(await p.isVisible('#coach-hint'), false)
await say('Rh2'); await p.waitForSelector('#coach-back:not([hidden])', { timeout: 60000 }); assert.match(await card(), /Rh2\..*winning chances/); assert.doesNotMatch(await card(), /Qd4/)
await p.click('#coach-back'); await p.waitForSelector('#coach-hint', { state: 'attached' }); await halted(); assert.match(await card(), /^One move here/); assert.equal(await p.isVisible('#coach-back'), false)
await say('Qd4'); await p.waitForFunction(() => /Qd4\./.test(document.querySelector('#coach-said').textContent), null, { timeout: 60000 }); await until(2)
assert.match(await card(), /at once/); assert.equal(await p.isVisible('#coach-on'), false); await p.screenshot({ path: '.shots/e-chess-found.png' })
step('chess: the coach asks before a move that is easily missed')
await p.click('#resign'); await p.waitForSelector('#chess-ideas:not([hidden])')
assert.match(await p.textContent('#chess-ideas'), /Forks and double attacks: missed\s1\.Before move 18Lesson: The royal fork/)
await p.waitForTimeout(800); await p.screenshot({ path: '.shots/e-chess-ideas.png' })
await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(1200); await p.screenshot({ path: '.shots/e-chess-ideas-phone.png' }); await p.setViewportSize({ width: 1280, height: 800 })
await p.reload(); await p.waitForFunction(() => window.staunton?.game()?.result); await p.waitForSelector('#chess-ideas:not([hidden])')
await p.click('#chess-ideas >> text=Lesson: The royal fork'); await p.waitForSelector('#course:not([hidden])'); assert.equal(await p.textContent('#course-title'), 'The royal fork')
// what was found in three games running is no longer asked, but still noted
await p.evaluate(() => localStorage.setItem('staunton.chessIdeas', JSON.stringify({ fork: 3 }))); await fork()
await p.waitForFunction(() => staunton.asked()?.game === staunton.game(), null, { timeout: 60000 }); await p.waitForTimeout(300); assert.equal(await p.isVisible('#coach'), false, 'the coach asks what the player knows')
await say('Qd4'); await until(2); await p.click('#resign'); assert.match(await p.textContent('#chess-ideas'), /found\s1\..*no longer asks/)
// a mate given ends the game, and is noted all the same
await p.evaluate(() => staunton.begin({ elo: 1200, playerElo: 1200, player: 'w', time: null }, { start: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', moves: [], result: null, turn: 'w', games: 1 }))
await say('Ra8'); await p.waitForSelector('#chess-ideas:not([hidden])'); assert.match(await p.textContent('#chess-ideas'), /Mates to be found: found\s1\./)
// Stop coaching takes a question off the table too
await p.evaluate(() => localStorage.removeItem('staunton.chessIdeas')); await fork(); await halted(); await p.click('#coach-off'); assert.equal(await p.isVisible('#coach'), false)
// a pawn that can be taken in passing: the coach says so, and the game can be gone over
await p.click('#new'); await p.check('input[name=coach][value=all]'); await startNew('click'); await p.waitForFunction(() => !document.querySelector('#new-game').open && !staunton.game().ply)
await p.waitForTimeout(1000)
await p.evaluate(() => staunton.begin({ elo: 1200, playerElo: 1200, player: 'w', time: null }, { start: '4k3/8/8/8/3p4/8/4P1PP/K7 w - - 0 1', moves: [], result: null, turn: 'w', games: 1 }))
await say('e4'); await halted(); assert.match(await card(), /can be taken in passing/); await p.click('#coach-on'); await until(2)
await p.click('#resign'); await p.click('#review'); await p.waitForFunction(() => /accuracy/.test(document.querySelector('#advice').textContent), null, { timeout: 60000 })
step('chess: after the game, the ideas missed and the lesson that fits; help fades')
}
if (plays('coachphone')) {
// an iPhone that has JSPI, the network on its graphics card: go keeps the whole scene, on the page chess was played on, and the coach
// speaks there, where it once was silent: both games, with a finger
const phone = await fresh({ viewport: { width: 402, height: 714 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0.1 Mobile/15E148 Safari/604.1' })
p = await phone.newPage(); watch(p)
await p.addInitScript(() => { if (location.protocol !== 'about:' && !localStorage.getItem('staunton.kataGpuChoice')) localStorage.setItem('staunton.kataGpuChoice', 'on') })
const card = () => p.textContent('#coach-said')
const shown = (id) => p.waitForSelector(`${id}:not([hidden])`, { timeout: 90000 })
await p.goto(url); await p.waitForSelector('#new-game[open]')
await p.check('input[name=game][value=chess]'); await p.check('input[name=coach][value=all]'); await startNew('tap')
await p.waitForFunction(() => document.querySelector('#loading').classList.contains('gone') && !document.querySelector('#new-game').open)
const at = async (sq) => p.touchscreen.tap(...(await p.evaluate((sq) => { const { stage, pieces } = staunton.table, v = pieces.all[0].position.clone().set(sq.charCodeAt(0) - 97 - 3.5, 0, 4.5 - Number(sq[1])).project(stage.camera); return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight] }, sq)))
await p.evaluate(() => staunton.begin({ elo: 1200, playerElo: 1200, player: 'w', time: null }, { start: 'rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR w KQkq - 0 3', moves: [], result: null, turn: 'w', games: 1 }))
await p.waitForTimeout(2500); await p.waitForFunction(() => !staunton.table.stage.glide && !staunton.table.pieces.moving && staunton.game().playersTurn); await at('h5'); await p.waitForTimeout(300); await at('h7'); await p.waitForFunction(() => staunton.game().ply === 1, null, { timeout: 10000 }); await shown('#coach')
assert.match(await card(), /Qxh7\./); await p.waitForTimeout(500); await p.screenshot({ path: '.shots/e-coach-iphone-chess.png' })
await p.tap('#coach-show'); await p.waitForFunction(() => !staunton.game().ply && document.querySelector('#coach').hidden)
step('chess: the coach on an iPhone')
await p.tap('#panel-toggle'); await p.waitForTimeout(400); await p.screenshot({ path: '.shots/e-drawer.png' }); await p.locator('#settings-open').scrollIntoViewIfNeeded(); await p.tap('#settings-open'); assert.equal(await p.isVisible('#settings[open]'), true); await p.tap('#settings .primary')
const seated = () => p.waitForFunction(() => !/\b(live|flat)\b/.test(document.body.className) && window.staunton?.go() && staunton.table.board && !staunton.table.stage.glide && document.querySelector('#loading').classList.contains('gone'), null, { timeout: 60000 })
let loads = 0
p.on('framenavigated', (f) => f === p.mainFrame() && loads++)
const builds = []
p.on('request', (r) => /ort-.*\.wasm/.test(r.url()) && builds.push(/jspi|asyncify/.exec(r.url())?.[0]))
await p.evaluate(() => document.querySelector('#new').click()); await p.check('input[name=game][value=go]'); await p.check('input[name=go-size][value="9"]'); await p.check('input[name=go-who][value=computer]'); await p.check('input[name=go-colour][value=b]'); await p.check('input[name=go-coach][value=all]')
await p.tap('#new-start'); await seated(); await p.waitForTimeout(1000)
const tap = async (name) => { const { x, y } = await p.evaluate((name) => staunton.table.goban.onPage(staunton.go().parse(name), staunton.table, true), name); await p.touchscreen.tap(x, y) }
const length = (n) => p.waitForFunction((n) => staunton.go().moves.length === n, n, { timeout: 60000 })
await p.waitForFunction(() => staunton.goPlayer.state === 'ready', null, { timeout: 60000 }); assert.equal(await p.evaluate(() => staunton.goPlayer.gpu), true, 'the graphics card is not used')
await tap('A1'); await shown('#coach'); assert.match(await card(), /A1\. This cost about \d+ points/); assert.equal(await p.evaluate(() => staunton.go().moves.length), 1)
await p.waitForTimeout(500); await p.screenshot({ path: '.shots/e-coach-iphone-go.png' })
await p.tap('#panel-toggle'); await p.locator('#settings-open').scrollIntoViewIfNeeded(); await p.tap('#settings-open'); assert.equal(await p.isVisible('#settings[open]'), true); await p.tap('#settings .primary'); assert.equal(await p.isVisible('#coach'), true); await length(1)
await p.tap('#coach-show'); await length(0); assert.equal(await p.isVisible('#coach'), false); await p.waitForTimeout(500); await p.screenshot({ path: '.shots/e-coach-iphone-better.png' })
await tap('A1'); await shown('#coach'); await p.tap('#coach-on'); await length(2)
step('go: the coach stops at a costly move on an iPhone’s graphics card')
// with reasons, or word that the device is too slow for them; and the board turns while it reads
await p.evaluate(() => { document.querySelector('#new').click() }); await p.check('input[name=go-coach][value=why]'); await startNew('tap'); await p.waitForFunction(() => !document.querySelector('#new-game').open && staunton.go() && !staunton.go().moves.length); await seated()
await p.evaluate(() => { const g = new staunton.Go({ size: 9, scoring: 'area', komi: 7, computer: { b: '15k' } }); for (const m of 'E5 F6 F5 E6 D6 D5 D4 C5 C6 C4 D3 C3 C2'.split(' ')) g.play(m); staunton.enterGo(g) })
await p.waitForFunction(() => staunton.go()?.moves.length === 13)
await p.waitForTimeout(3500); await seated(); await p.waitForTimeout(800)
await p.evaluate(() => { const { camera, controls } = staunton.table.stage; camera.position.applyAxisAngle(camera.up, 0.5); controls.update() }); await p.waitForTimeout(300)
await p.screenshot({ path: '.shots/e-coach-iphone-ask.png' })
await tap('B2'); await shown('#coach-back'); assert.match(await card(), /B2\. /)
if (await p.isVisible('#coach-line')) { await p.waitForTimeout(500); await p.screenshot({ path: '.shots/e-coach-iphone-why.png' }); await p.tap('#coach-line'); await p.waitForFunction(() => document.querySelectorAll('#go-letters i').length > 3); await p.waitForTimeout(500); await p.screenshot({ path: '.shots/e-coach-iphone-line.png' }) }
else console.log('   too slow here for reasons')
await p.tap('#coach-back'); await length(13)
step('go: the coach’s reasons on an iPhone’s graphics card, the board turned meanwhile')
// chess again on the same page, the network let go for its engines, and go after it, the network started anew
await p.evaluate(() => staunton.begin({ elo: 1200, playerElo: 1200, player: 'w', time: null }))
await p.waitForFunction(() => !staunton.go() && staunton.table.pieces.all.length === 32 && staunton.goPlayer.state === 'idle', null, { timeout: 30000 })
await p.waitForTimeout(2500); await p.waitForFunction(() => !staunton.table.stage.glide && !staunton.table.pieces.moving && staunton.game().playersTurn); await at('e2'); await p.waitForTimeout(300); await at('e4'); await p.waitForFunction(() => staunton.game().ply === 2, null, { timeout: 60000 })
await p.evaluate(() => { const g = new staunton.Go({ size: 9, scoring: 'area', komi: 7, computer: { w: '15k' } }); g.play('E5'); staunton.enterGo(g) })
await length(2); await seated(); assert.equal(await p.evaluate(() => staunton.goPlayer.gpu), true)
assert.equal(await p.evaluate(() => staunton.table.stage.renderer.getPixelRatio()), 3, 'the board is not drawn with all the screen’s pixels beside the network')
await p.waitForFunction(() => staunton.table.stage.settled, null, { timeout: 20000 })
await p.waitForTimeout(800); await p.screenshot({ path: '.shots/e-go-iphone-scene.png' })
// left for chess while the network is still being started, it is let go once it stands
await p.evaluate(() => staunton.begin({ elo: 1200, playerElo: 1200, player: 'w', time: null })); await p.waitForFunction(() => staunton.goPlayer.state === 'idle')
assert.equal(await p.evaluate(async () => {
  staunton.enterGo(new staunton.Go({ size: 9, scoring: 'area', komi: 7, computer: { w: '15k' } }))
  while (staunton.goPlayer.state !== 'loading') await new Promise((done) => setTimeout(done, 5))
  staunton.begin({ elo: 1200, playerElo: 1200, player: 'w', time: null })
  return staunton.goPlayer.state
}), 'loading')
await p.waitForFunction(() => staunton.goPlayer.state === 'idle' && !staunton.go(), null, { timeout: 60000 })
// nor do looks still wanted of it start it again: the computer's move, waiting for it, and the second look of an explanation
const begun = () => p.evaluate(() => staunton.goPlayer.starts)
const enter = () => p.evaluate(() => { const g = new staunton.Go({ size: 9, scoring: 'area', komi: 7, computer: { w: '15k' } }); g.play('E5'); staunton.enterGo(g) })
const leave = () => p.evaluate(() => staunton.begin({ elo: 1200, playerElo: 1200, player: 'w', time: null }))
let networks = await begun()
await enter(); await p.waitForFunction(() => staunton.goPlayer.state === 'loading'); await leave()
await p.waitForFunction(() => staunton.goPlayer.state === 'idle', null, { timeout: 60000 }); await p.waitForTimeout(2500)
assert.deepEqual([await p.evaluate(() => staunton.goPlayer.state), await begun()], ['idle', networks + 1], 'the network was started again for a game of go already left')
await enter(); await length(2); await p.waitForTimeout(1500); networks = await begun()
await p.evaluate(() => document.querySelector('#go-explain').click()); await leave(); await p.waitForTimeout(4000)
assert.deepEqual([await p.evaluate(() => staunton.goPlayer.state), await begun()], ['idle', networks], 'an explanation of a move at go started the network again during chess')
await p.evaluate(() => { const g = new staunton.Go({ size: 9, scoring: 'area', komi: 7, computer: { w: '15k' } }); g.play('E5'); staunton.enterGo(g) }); await length(2); await seated()
assert.equal(loads, 0, 'chess and go loaded the page again')
assert.deepEqual([...new Set(builds.filter(Boolean))], ['jspi'], 'the usual build of onnxruntime was fetched')
step('go: beside the whole scene on an iPhone’s graphics card, chess before and after it on one page')
// a page that died so, which writes nothing as it goes: photographs in its place, the card still on
await p.evaluate(() => { Storage.prototype.setItem = Storage.prototype.removeItem = () => {} })
await p.reload()
await p.waitForFunction(() => document.body.classList.contains('flat') && window.staunton?.go() && staunton.table.pictured, null, { timeout: 60000 })
assert.match(await p.evaluate(() => `${document.querySelector('#go-gpu').checked} ${document.querySelector('#go-gpu-note').textContent}`), /^true .*The browser ended the page while the 3D board stood beside it/)
step('go: photographs on an iPhone once a page with the scene was ended')
}
if (plays('goendgames')) {
// an endgame of go: a costly move is taken back with its price, a hint and the right moves lead to the count, and the next one comes
const desk = await fresh({ viewport: { width: 1280, height: 800 } })
p = await desk.newPage(); watch(p)
await p.goto(url); await p.waitForSelector('#new-game[open]')
await p.waitForFunction(() => document.querySelector('#loading').classList.contains('gone'))
await p.check('input[name=game][value=go]'); await p.check('input[name=go-who][value=endgame]')
await p.screenshot({ path: '.shots/e-goend-new.png' }); await p.click('#new-start')
await p.waitForFunction(() => staunton.go()?.settings.problem?.endgame && !document.querySelector('#go-problem-hint').disabled)
await p.waitForTimeout(1500); await p.screenshot({ path: '.shots/e-goend.png' })
const stone = async (at) => { await p.fill('#go-typed-move', at); await p.press('#go-typed-move', 'Enter') }
const lines = () => p.evaluate(() => { const at = staunton.problemOf(staunton.go()); let k = at.k; for (const m of staunton.go().moves) k = k.find((b) => b.m === m).k ?? []; return k.map((b) => b.m) })
const right = await lines()
const wrong = await p.evaluate((right) => { const g = staunton.go(); return [...g.board.keys()].map((q) => g.name(q)).find((m) => g.legal(g.parse(m)) && !right.includes(m)) }, right)
await stone(wrong); await p.waitForFunction(() => /^That gives up \d+ points?, so it is taken back/.test(document.querySelector('#advice').textContent) && !staunton.go().moves.length)
await p.click('#go-problem-hint'); await p.waitForFunction(() => staunton.table.goban.view.liberties?.length === 3)
for (;;) {
  const next = await lines()
  await stone(next[0]); const n = await p.evaluate(() => staunton.go().moves.length)
  await p.waitForFunction((n) => /^Solved/.test(document.querySelector('#go-problem-note').textContent) || staunton.go().moves.length > n, n, { timeout: 10000 })
  if (await p.evaluate(() => /^Solved/.test(document.querySelector('#go-problem-note').textContent))) break
}
assert.match(await p.textContent('#go-problem-note'), /Black wins by half a point/)
await p.screenshot({ path: '.shots/e-goend-over.png' })
await p.click('#go-problem-next'); await p.waitForFunction(() => staunton.go().settings.problem.id === '2')
await p.click('#go-problem-answer'); await p.waitForFunction(() => /^The answer/.test(document.querySelector('#go-problem-note').textContent), null, { timeout: 40000 })
step('go: an endgame, a costly move taken back, solved, and the next one shown')
}
if (plays('pawns')) {
// the game of pawns, against the computer and a friend here, and games at odds
const desk = await fresh({ viewport: { width: 1280, height: 900 } })
p = await desk.newPage(); watch(p)
await p.goto(url); await p.waitForSelector('#new-game[open]')
await p.waitForFunction(() => document.querySelector('#loading').classList.contains('gone'))
await p.check('input[name=mode][value=pawns]'); await p.screenshot({ path: '.shots/e-pawns-new.png' })
await p.check('input[name=pawns][value=sharp]'); await p.click('#new-start')
const say = async (m) => { await p.waitForFunction(() => !document.querySelector('#typed-move').disabled, null, { timeout: 30000 }); await p.fill('#typed-move', m); await p.press('#typed-move', 'Enter') }
await p.waitForFunction(() => document.querySelector('#rival-name').textContent === 'Computer, sharp')
await say('e4'); await until(2); await p.waitForTimeout(2500); await p.screenshot({ path: '.shots/e-pawns.png' })
for (const id of ['draw', 'explaining', 'maia-trouble']) assert.equal(await p.isVisible('#' + id), false, id)
await p.click('#hint'); await p.waitForFunction(() => /^Consider /.test(document.querySelector('#advice').textContent))
await p.click('#new'); await p.check('input[name=pawns][value=people]'); assert.equal(await p.isVisible('#sides'), false); await p.click('#new-start')
await p.waitForFunction(() => staunton.game().settings.local && !staunton.game().ply)
for (const m of 'a4 h5 a5 h4 a6 h3 axb7 hxg2'.split(' ')) await say(m)
await say('b8=N'); await p.waitForFunction(() => staunton.game().result?.reason === 'promotion')
assert.match(await p.textContent('#you-state'), /A pawn is across\. White wins/); assert.equal(await p.isVisible('#review'), false)
await p.reload(); await p.waitForFunction(() => /White wins/.test(document.querySelector('#you-state').textContent))
step('chess: the game of pawns, against the computer and a friend here')
await p.click('#new'); await p.check('input[name=mode][value=play]'); await p.check('input[name=side][value=b]')
assert.equal(await p.locator('#odds option[value=time]').isDisabled(), true)
await p.selectOption('#odds', 'queen'); await p.screenshot({ path: '.shots/e-odds-new.png' }); await p.click('#new-start')
await p.waitForFunction(() => /^rnbqkbnr.*RNB1KBNR/.test(staunton.game().settings.start) && staunton.game().ply === 1, null, { timeout: 60000 })
await p.click('#new'); await p.check('input[name=side][value=w]'); await p.check('input[name=time][value="10+5"]')
await p.selectOption('#odds', 'time'); await p.selectOption('#odds-side', 'you'); await p.click('#new-start')
await p.waitForFunction(() => staunton.game().clock?.w === 300000 && staunton.game().clock.b === 600000)
step('chess: odds of a man, and of half the time')
}
if (plays('rules')) {
// the rules aide: why a move is refused, clicked, dragged and typed, and what the rules say of the position
const table = await fresh({ viewport: { width: 1400, height: 800 } })
p = await table.newPage(); watch(p)
await p.goto(url); await p.waitForSelector('#new-game[open]')
await p.waitForFunction(() => document.querySelector('#loading').classList.contains('gone'))
await p.evaluate(() => { document.querySelector('#new-game').close(); staunton.begin({ elo: 600, playerElo: 600, player: 'w', local: true, time: null }) })
await p.waitForTimeout(1500); await quiet()
const said = (r) => p.waitForFunction((r) => new RegExp(r).test(document.querySelector('#advice').textContent), r, { timeout: 5000 })
await click('a1', 0.2); await said('rook cannot move yet')
await click('g1', 0.4); await click('g4'); await said('knight does not move like that')
const [x1, y1] = await at('e2', 0.3), [x2, y2] = await at('e5', 0.32)
await p.mouse.move(x1, y1); await p.mouse.down(); await p.mouse.move((x1 + x2) / 2, (y1 + y2) / 2, { steps: 6 }); await p.mouse.move(x2, y2, { steps: 6 }); await p.mouse.up()
await said('pawn does not move like that')
await p.fill('#typed-move', 'O-O'); await p.press('#typed-move', 'Enter'); await said('bishop on f1 is in the way')
assert.equal(await plies(), 0)
step('rules: a refused move is explained, clicked, dragged and typed')
for (const m of ['e4', 'a6', 'e5', 'd5']) { await p.fill('#typed-move', m); await p.press('#typed-move', 'Enter') }
await p.click('#rules-open')
assert.match(await p.textContent('#rules-now'), /In passing\. The pawn on e5 may take/)
await p.click('input[name=man][value=n]'); assert.match(await p.textContent('#rules-man'), /letter L/)
await p.uncheck('#explain-rules'); await p.screenshot({ path: '.shots/e-rules.png' }); await p.click('#rules .primary')
await quiet(); await p.waitForTimeout(400); await click('a1', 0.2); await p.waitForTimeout(300)
assert.equal(await p.textContent('#advice'), '')
await p.evaluate(() => document.querySelector('#explain-rules').click())
await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(1500)
await click('a1', 0.2); await p.waitForFunction(() => !document.querySelector('#told').hidden)
assert.ok(await p.isVisible('#told')); await p.screenshot({ path: '.shots/e-rules-phone.png' })
step('rules: the position in words, explanations off and on, and said over the table on a phone')
await p.evaluate(() => staunton.table.setDesign('german'))
await p.waitForFunction(() => staunton.table.pieces.design.name === 'German Knight')
step('the German Knight set is put on the board')
}

if (plays('offline')) {
// offline after one visit: the worker keeps the site, and Stockfish plays without a connection
const away = await fresh({ viewport: { width: 1200, height: 800 } })
p = await away.newPage(); watch(p)
await p.goto(url); await p.waitForFunction(() => window.staunton)
await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 60000 })
assert.deepEqual(problems, []) // what went wrong until now, before the line below clears the list
await away.setOffline(true)
// a reply of any kind would mean the connection is still there
assert.equal(await p.evaluate(() => fetch('nothing-' + Math.random()).then(() => 'answered', () => 'refused')), 'refused')
problems.length = 0 // that refusal is reported as a failed load
await p.reload(); await p.waitForFunction(() => window.staunton, null, { timeout: 30000 })
await p.evaluate(() => { document.querySelector('dialog[open]')?.close(); staunton.begin({ elo: 2650, playerElo: 2600, player: 'w', time: null }) })
await p.fill('#typed-move', 'e4'); await p.press('#typed-move', 'Enter')
await p.waitForFunction(() => staunton.game().ply >= 2, null, { timeout: 60000 })
step('offline: the site opens again and Stockfish answers')
// a room and a set chosen now cannot be fetched, and must not keep the game away from the next page either
await p.evaluate(() => { for (const i of ['backdrop"][value="evening', 'design"][value="lewis']) document.querySelector(`input[name="${i}"]`).click() })
await p.waitForFunction(() => /could not be downloaded/.test(document.querySelector('#advice').textContent))
await p.reload(); await p.waitForFunction(() => window.staunton?.table && staunton.game().ply >= 2, null, { timeout: 30000 }).catch(() => assert.fail(`no board: ${problems.at(-1)}`))
await p.waitForFunction(() => /could not be downloaded/.test(document.querySelector('#advice').textContent))
assert.deepEqual(problems.filter((x) => !/Failed to (load|fetch)|^failed .*\/(textures|models)\//.test(x)), []); problems.length = 0
step('offline: a room and a set out of reach leave the usual ones on the table')
}
assert.deepEqual(problems, [])
await b.close()
console.log(parts.length === PARTS.length ? 'all passed' : `passed: ${parts.join(', ')}`)
