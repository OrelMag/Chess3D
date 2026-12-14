// Plays the built site with a real mouse.  node tools/e2e.mjs http://localhost:5198/chess/
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const url = process.argv[2] + '#debug'
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] })
const context = await b.newContext({ viewport: { width: 1400, height: 800 } })
let p = await context.newPage()
const problems = []
const watch = (p) => {
  p.on('console', (m) => m.type() === 'error' && problems.push(m.text().slice(0, 600)))
  p.on('pageerror', (e) => problems.push(e.message))
  p.on('requestfailed', (r) => problems.push('failed ' + r.url()))
}
watch(p)
const step = (s) => console.log('ok', s)
await p.goto(url)
await p.waitForSelector('#new-game[open]')
await p.waitForFunction(() => document.querySelector('#loading').classList.contains('gone'))
await p.screenshot({ path: '.shots/e-new.png' })
await p.locator('#level').fill('1500')
assert.equal(await p.textContent('#level-name'), 'Club player')
await p.click('text=Start game')

const at = (sq, y = 0) => p.evaluate(([sq, y]) => {
  const { stage, pieces } = staunton.table
  const v = pieces.all[0].position.clone().set(sq.charCodeAt(0) - 97 - 3.5, y, 4.5 - Number(sq[1])).project(stage.camera)
  return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight]
}, [sq, y])
const click = async (sq, y) => p.mouse.click(...(await at(sq, y)))
const plies = () => p.evaluate(() => staunton.game().ply)
const until = (n) => p.waitForFunction((n) => staunton.game().ply >= n, n, { timeout: 90000 })
const quiet = () => p.waitForFunction(() => !staunton.table.pieces.moving && staunton.game().playersTurn, null, { timeout: 30000 })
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
await p.waitForTimeout(1600)
await click('b7', 0.3); await click('a8', 0.4)
await p.waitForSelector('#promotion[open]')
await p.click('#promotion >> text=Queen'); await until(9)
assert.match(await p.evaluate(() => staunton.game().history[8].san), /bxa8=Q/)
step('capture with promotion')
await p.waitForTimeout(2500)
await p.screenshot({ path: '.shots/e-promo.png' })
await p.evaluate(() => {
  staunton.begin({ elo: 600, playerElo: 600, player: 'w', time: null })
  for (const m of 'e2e4 e7e5 d1h5 b8c6 f1c4 g8f6 h5f7'.split(' ')) staunton.perform(m)
})
assert.equal(await p.textContent('#you-state'), 'Checkmate. You win')
await p.waitForFunction(() => staunton.table.stage.settled, null, { timeout: 40000 })
await p.screenshot({ path: '.shots/e-mate.png' })
step('checkmate')

// playing Black: the opponent opens
await p.evaluate(() => staunton.begin({ elo: 2650, playerElo: 2600, player: 'b', time: null }))
await until(1)
step('Stockfish opens with ' + (await p.evaluate(() => staunton.game().history[0].san)))
await p.evaluate(() => staunton.begin({ elo: 2400, playerElo: 2400, player: 'b', time: null }))
await until(1)
step('2400 opens with ' + (await p.evaluate(() => staunton.game().history[0].san)))

const phone = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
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
assert.deepEqual(problems, [])
await b.close()
console.log('all passed')
