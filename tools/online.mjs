// node tools/online.mjs [url] [folder for screenshots] [relay]: two players in two separate browser contexts (so they keep separate games)
// play chess and go online through the real dialogs: invitation, the reply coming back by itself, moves, clocks, a draw offer,
// a reload and reconnection, resignation, rematch, at go passes, dead stones and the count both agree to, and a friend whose
// browser is killed. With `relay` the browsers are kept from reaching each other directly, so everything goes through the brokers.
import { chromium } from 'playwright-core'
import { inflateRawSync } from 'node:zlib'
const url = process.argv[2] ?? 'http://localhost:5199/'
const shots = process.argv[3] || undefined
const relayOnly = process.argv[4] === 'relay'
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] })
const open = async (name, browser = b) => {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 } })
  // moves are typed, in the part of the menu that More opens
  await ctx.addInitScript(() => { const k = 'staunton.prefs', v = JSON.parse(localStorage.getItem(k) ?? '{}'); if (v.more === undefined) localStorage.setItem(k, JSON.stringify({ ...v, more: true })) })
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(url).origin })
  // no way out but a relay, and no relay given: as two phones on mobile networks that let no direct connection through
  if (relayOnly)
    await ctx.addInitScript(() => {
      const Real = RTCPeerConnection
      window.RTCPeerConnection = function (config) {
        return new Real({ ...config, iceTransportPolicy: 'relay' })
      }
      window.RTCPeerConnection.prototype = Real.prototype
    })
  const p = await ctx.newPage()
  p.on('pageerror', (e) => console.log(name, 'PAGEERROR', e.message))
  p.on('console', (m) => m.type() === 'error' && console.log(name, 'console', m.text().slice(0, 300)))
  return p
}
const ok = (cond, what) => {
  if (!cond) throw new Error(`FAILED: ${what}`)
  console.log('ok -', what)
}
const A = await open('A')
const B = await open('B')
// #debug lays the page open to the test, also on a built site; an invitation carries it as &debug
await A.goto(`${url}#debug`)
await A.waitForFunction(() => window.staunton)
await A.locator('#new-game[open]').waitFor()

async function connect(host, guest) {
  await host.locator('#online-link').waitFor()
  await host.waitForFunction(() => document.querySelector('#online-link').value.includes('#join='), null, { timeout: 15000 })
  const link = await host.inputValue('#online-link')
  console.log('invitation length', link.length)
  // two pages on one machine connect without STUN: the invitation shows whether its servers answered
  const code = link.split('#join=')[1].replace(/-/g, '+').replace(/_/g, '/')
  const sdp = JSON.parse(inflateRawSync(Buffer.from(code, 'base64')).toString()).sdp
  if (!relayOnly) ok(/typ srflx/.test(sdp), 'the invitation holds an address from the STUN servers')
  await guest.goto(`${link}&debug`)
  await guest.waitForFunction(() => window.staunton)
  await guest.locator('#online[open]').waitFor()
  console.log('guest sees:', await guest.textContent('#online-what'))
  const asked = Date.now()
  await guest.click('#online-accept')
  // nobody pastes anything: the reply goes back through the brokers by itself
  await host.waitForFunction(() => !document.querySelector('#online').open, null, { timeout: 25000 })
  await guest.waitForFunction(() => !document.querySelector('#online').open, null, { timeout: 25000 })
  ok((await host.textContent('#online-state')) === 'Connected to your friend.', 'host connected')
  ok((await guest.textContent('#online-state')) === 'Connected to your friend.', 'guest connected')
  console.log(`connected ${((Date.now() - asked) / 1000).toFixed(1)} s after Accept`)
  return link
}
const type = async (p, move) => {
  await p.fill('#typed-move', move)
  await p.press('#typed-move', 'Enter')
}
const plyIs = (p, n) => p.waitForFunction((n) => staunton.game().ply === n, n, { timeout: 10000 })

// ---- chess, A white with a clock ----
await A.click('label:has(> input[name="game"][value="chess"])')
await A.click('label:has(> input[name="mode"][value="online"])')
await A.click('label:has(> input[name="side"][value="w"])')
await A.click('label:has(> input[name="time"][value="3+2"])')
if (shots) await A.screenshot({ path: shots + '/dialog.png' })
await A.click('#new-start')
await connect(A, B)
ok(await B.evaluate(() => staunton.game().settings.player) === 'b', 'guest plays black')
// B cannot move out of turn
ok(await B.isDisabled('#typed-move'), 'guest cannot type a move in white’s turn')
await type(A, 'e4')
await plyIs(B, 1)
await type(B, 'e5')
await plyIs(A, 2)
await type(A, 'Nf3')
await plyIs(B, 3)
await A.waitForTimeout(1500)
await type(B, 'Nc6')
await plyIs(A, 4)
const clocks = await Promise.all([A, B].map((p) => p.evaluate(() => staunton.game().clock)))
console.log('clocks', JSON.stringify(clocks))
ok(Math.abs(clocks[0].b - clocks[1].b) < 300, 'both pages agree on black’s clock')
ok(clocks[0].b < 180_000 + 2000 - 1000, 'black’s thinking time was charged')
if (shots) await B.screenshot({ path: shots + '/guest-chess.png' })
// draw offered and declined by playing on
await A.click('#draw')
await B.waitForFunction(() => document.querySelector('#draw').textContent === 'Accept draw')
ok(true, 'guest sees the draw offer')
await type(A, 'Bc4')
await plyIs(B, 5)
ok(await B.evaluate(() => document.querySelector('#draw').textContent) === 'Accept draw', 'the offer stands after the offerer moves')
await type(B, 'Bc5')
await plyIs(A, 6)
ok(await A.evaluate(() => document.querySelector('#draw').textContent) === 'Offer draw', 'the offer lapsed when black played on')
ok(await B.evaluate(() => document.querySelector('#draw').textContent) === 'Offer draw', 'and on black’s page too')
// a reload on the guest's side, and a reconnection
await B.evaluate(() => (location.hash = '#debug'))
await B.reload()
await B.waitForFunction(() => window.staunton)
await A.waitForFunction(() => document.querySelector('#online-state').textContent === 'Not connected to your friend.', null, { timeout: 20000 })
ok(true, 'host sees the friend leave')
ok(await A.isDisabled('#typed-move'), 'host cannot move while the friend is away')
await A.click('#online-reconnect')
await connect(A, B)
ok(await B.evaluate(() => staunton.game().ply) === 6, 'guest kept the game through the reload')
await type(A, 'd3')
await plyIs(B, 7)
// black resigns
await B.click('#resign')
await A.waitForFunction(() => staunton.game().result?.reason === 'resignation')
ok(await A.evaluate(() => staunton.game().result.winner) === 'w', 'host wins by resignation')
// rematch, colours swapped
await A.click('#rematch')
await B.waitForFunction(() => document.querySelector('#rematch').textContent === 'Accept rematch')
await B.click('#rematch')
await A.waitForFunction(() => staunton.game().ply === 0 && staunton.game().settings.player === 'b')
await B.waitForFunction(() => staunton.game().ply === 0 && staunton.game().settings.player === 'w')
ok(true, 'rematch with the colours swapped')
await type(B, 'd4')
await plyIs(A, 1)
ok(true, 'the rematch is played')

// ---- go, 9x9, A plays black ----
await A.click('#new')
await A.click('label:has(> input[name="game"][value="go"])')
await A.click('label:has(> input[name="go-size"][value="9"])')
await A.click('label:has(> input[name="go-who"][value="online"])')
await A.click('label:has(> input[name="go-colour"][value="b"])')
await A.selectOption('#go-time', '5/3x20')
if (shots) await A.screenshot({ path: shots + '/go-dialog.png' })
await A.click('#new-start')
await connect(A, B)
ok(await B.evaluate(() => staunton.go().settings.online.me) === 'w', 'guest plays white at go')
ok(await B.evaluate(() => staunton.go().clock?.time.periods) === 3, 'the time came with the invitation')
const goType = async (p, move) => {
  await p.fill('#go-typed-move', move)
  await p.press('#go-typed-move', 'Enter')
}
const movesAre = (p, n) => p.waitForFunction((n) => staunton.go().moves.length === n, n, { timeout: 10000 })
await goType(A, 'E5')
await movesAre(B, 1)
await goType(A, 'D4').catch(() => undefined)
ok(await A.evaluate(() => staunton.go().moves.length) === 1, 'black cannot play twice')
await goType(B, 'C3')
await movesAre(A, 2)
await goType(A, 'G7')
await movesAre(B, 3)
await goType(B, 'C7')
await movesAre(A, 4)
const goClocks = await Promise.all([A, B].map((p) => p.evaluate(() => { const c = staunton.go().clock; return { ...c.save(), running: c.running } })))
ok(goClocks.every((c) => c.running === 'b') && goClocks[0].w.main < 300_000 && Math.abs(goClocks[0].w.main - goClocks[1].w.main) < 5, 'both pages show the time white’s own page measured')
await A.click('#go-pass')
await movesAre(B, 5)
await B.click('#go-pass')
await movesAre(A, 6)
await A.waitForFunction(() => staunton.go().counting)
ok(await B.evaluate(() => staunton.go().counting), 'both are counting')
// A marks white's C7 dead, and B sees it
await A.evaluate(() => staunton.stones.place(staunton.go().parse('C7')))
await B.waitForFunction(() => staunton.go().dead.size > 0)
ok(await A.evaluate(() => [...staunton.go().dead].sort().join()) === await B.evaluate(() => [...staunton.go().dead].sort().join()), 'both pages mark the same stones')
ok(true, 'the friend sees the stone marked dead')
if (shots) await A.screenshot({ path: shots + '/go-counting.png' })
await A.click('#go-done')
ok((await A.textContent('#go-done')) === 'Waiting for your friend', 'host waits for the friend to agree')
await B.click('#go-done')
await A.waitForFunction(() => staunton.go().result?.reason === 'points')
await B.waitForFunction(() => staunton.go().result?.reason === 'points')
const results = await Promise.all([A, B].map((p) => p.evaluate(() => JSON.stringify(staunton.go().result))))
ok(results[0] === results[1], 'both count the same result ' + results[0])
if (shots) await B.screenshot({ path: shots + '/guest-go.png' })
// a rematch, in which white (now the host) runs out of time
await A.click('#rematch')
await B.waitForFunction(() => document.querySelector('#rematch').textContent === 'Accept rematch')
await B.click('#rematch')
await A.waitForFunction(() => staunton.go().moves.length === 0 && staunton.go().settings.online.me === 'w')
await goType(B, 'E5')
await movesAre(A, 1)
await goType(A, 'C3')
await movesAre(B, 2)
await goType(B, 'G5')
await movesAre(A, 3)
await A.evaluate(() => staunton.go().clock.set({ b: { main: 1000, periods: 3, period: 20000 }, w: { main: 0, periods: 1, period: 600 } }))
await B.waitForFunction(() => staunton.go().result?.reason === 'time', null, { timeout: 10000 })
ok((await A.evaluate(() => staunton.go().result?.winner)) === 'b' && (await B.evaluate(() => staunton.go().result.winner)) === 'b', 'white’s flag falls on both pages')

// ---- a friend who vanishes without a word: their browser is killed, as a phone that sleeps goes silent ----
// a browser of its own, whose process can be killed
const server = await chromium.launchServer({ channel: 'chrome', args: ['--mute-audio'] })
const other = await chromium.connect(server.wsEndpoint())
const C = await open('C', other)
await A.click('#new')
await A.click('label:has(> input[name="game"][value="chess"])')
await A.click('label:has(> input[name="mode"][value="online"])')
await A.click('label:has(> input[name="side"][value="w"])')
await A.click('label:has(> input[name="time"][value="10+5"])')
await A.click('#new-start')
const lastLink = await connect(A, C)
await type(A, 'e4')
await plyIs(C, 1)
await type(C, 'e5')
await plyIs(A, 2)
server.process().kill('SIGKILL')
const killed = Date.now()
await A.waitForFunction(() => document.querySelector('#online-state').textContent.includes('interrupted'), null, { timeout: 20000 })
console.log(`interruption noticed after ${((Date.now() - killed) / 1000).toFixed(1)} s`)
ok(await A.isDisabled('#typed-move'), 'no move while the friend is silent')
const before = await A.evaluate(() => staunton.game().clock.w)
await A.waitForTimeout(3000)
ok((await A.evaluate(() => staunton.game().clock.w)) === before, 'the clocks wait')
// the game waits for the friend, as for a phone gone to sleep, and a new invitation can be sent meanwhile
ok(!(await A.isHidden('#online-reconnect')), 'Reconnect is offered while the friend is away')
ok((await A.evaluate(() => staunton.game().result)) === null, 'the game is still on')

// ---- the friend opens the same invitation again on a new page, as when a phone threw their tab away ----
const D = await open('D')
await D.goto(`${lastLink}&debug`)
await D.waitForFunction(() => window.staunton)
await D.locator('#online[open]').waitFor()
await D.click('#online-accept')
await A.waitForFunction(() => document.querySelector('#online-state').textContent === 'Connected to your friend.', null, { timeout: 20000 })
await D.waitForFunction(() => !document.querySelector('#online').open, null, { timeout: 20000 })
await plyIs(D, 2)
ok(true, 'the new page takes up the game where it was')
await type(A, 'Nf3')
await plyIs(D, 3)
await type(D, 'Nc6')
await plyIs(A, 4)
ok(true, 'moves go both ways with the new page')

console.log('ALL PASSED')
await b.close()
