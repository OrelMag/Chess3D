// Presses whatever can be pressed, in no order but always the same one for a seed, and looks for errors, freezes, a board
// that no longer shows its game, and memory that only grows.  Nothing here leaves this machine: the brokers are cut off.
// node tools/stress.mjs <url> monkey [seed] [steps]      a page pressed at random
// node tools/stress.mjs <url> soak [rounds]              the same round over and over, with the memory after each
// node tools/stress.mjs <url> long                       a very long game of chess, and one of go on 19×19
// node tools/stress.mjs <url> race [seconds] [first]     everything done while the computer thinks, at chess and go
// node tools/stress.mjs <url> storage                    damaged and full storage, a big library, two tabs
import { chromium } from 'playwright-core'
const [, , base, kind = 'monkey', ...rest] = process.argv
const url = base + '#debug'
const drawing = { win32: ['--use-angle=d3d11', '--enable-gpu'], darwin: ['--use-angle=metal', '--enable-gpu'] }[process.platform] ?? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const b = await chromium.launch({ channel: 'chrome', args: [...drawing, '--ignore-gpu-blocklist', '--mute-audio', '--js-flags=--expose-gc'] })
let problems = 0
const wrong = (...a) => (problems++, console.log('PROBLEM', ...a))
async function open(how = {}, seen = {}, trail = []) {
  const c = await b.newContext({ viewport: { width: 1200, height: 800 }, acceptDownloads: true, ...how })
  await c.routeWebSocket(/.*/, (ws) => ws.close())
  await c.addInitScript((seen) => {
    if (location.protocol === 'about:' || sessionStorage.stressed) return
    sessionStorage.stressed = 1
    for (const [k, v] of Object.entries(seen)) localStorage.setItem(k, v)
  }, seen)
  const p = await c.newPage()
  p.setDefaultTimeout(15000)
  const say = (what) => wrong(what, '\n   after', trail.slice(-12).join(' > '))
  p.on('console', (m) => m.type() === 'error' && !/WebSocket/.test(m.text()) && say('console: ' + m.text().slice(0, 400)))
  p.on('pageerror', (e) => say('error: ' + (e.stack ?? e.message).slice(0, 700)))
  p.on('crash', () => say('the page crashed'))
  p.on('dialog', (d) => d.dismiss())
  return { c, p }
}
// a first visit opens New game a moment after the page is there
const ready = (p, first = true) => p.waitForFunction((first) => window.staunton?.table && (!first || document.querySelector('#new-game[open]')), first, { timeout: 30000 })
/** what the board shows against what the game holds; null when they agree */
const compare = () => {
  const s = window.staunton, g = s.go()
  if (g) {
    s.Go.restore(JSON.parse(JSON.stringify(g.save())))
    if (g.result || g.counting) return null
    const { stones } = s.table.goban
    const has = [stones.b.count, stones.w.count].join(), should = [1, 2].map((v) => g.board.filter((x) => x === v).length).join()
    return has === should ? null : `stones on the board ${has}, in the game ${should}`
  }
  const shown = s.table.pieces.all.filter((q) => q.square).map((q) => q.color + q.type + q.square).sort().join()
  const held = s.game().chess.board().flat().filter(Boolean).map((q) => q.color + q.type + q.square).sort().join()
  return shown === held ? null : `men on the board ${shown}\n   in the game ${held}`
}

if (kind === 'monkey') {
  let seed = Number(rest[0] ?? 1), steps = Number(rest[1] ?? 400)
  const next = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  const below = (n) => Math.floor(next() * n)
  const trail = []
  const { p } = await open({}, {}, trail)
  // through the main menu, as a visitor comes
  await p.goto(base + '#menu&debug')
  await p.waitForSelector('#menu[open]')
  const slowest = []
  for (let i = 0; i < steps; i++) {
    const roll = next()
    let what
    try {
      if (roll < 0.02) (what = 'reload'), await p.reload(), await p.waitForSelector('#menu[open], dialog[open]')
      else if (roll < 0.06) { const [w, h] = [[1200, 800], [390, 844], [844, 390], [320, 480], [1900, 1000]][below(5)]; what = `size ${w}×${h}`; await p.setViewportSize({ width: w, height: h }) }
      else if (roll < 0.12) (what = ['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Escape', 'Enter', 'Tab'][below(7)]), await p.keyboard.press(what)
      else if (roll < 0.3) { const v = p.viewportSize(), x = below(v.width), y = below(v.height); what = `mouse ${x},${y}`; await p.mouse.click(x, y, { button: next() < 0.1 ? 'right' : 'left' }) }
      else if (roll < 0.5) what = await p.evaluate(([r, q]) => {
        const s = window.staunton, g = s?.go()
        if (!s?.table || document.querySelector('#menu[open]')) return 'nothing'
        // a dialog is left the way its own buttons leave it
        const over = document.querySelector('dialog[open]')
        if (over) { const out = over.querySelector('#new-start, .actions .primary, .actions button'); out?.click(); return 'left ' + over.id }
        const box = document.querySelector(g ? '#go-typed-move' : '#typed-move')
        const from = g ? [...g.board.keys()].filter((n) => g.legal(n)).map((n) => g.name(n)) : s.game().chess.moves()
        const m = q < 0.1 ? 'nonsense' : from[Math.floor(r * from.length)]
        if (!m || !box) return 'nothing'
        box.value = m
        box.dispatchEvent(new Event('input', { bubbles: true }))
        box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
        box.closest('form')?.requestSubmit()
        return 'typed ' + m
      }, [next(), next()])
      else what = await p.evaluate((r) => {
        const top = [...document.querySelectorAll('dialog[open]')].at(-1)
        const all = [...(top ?? document).querySelectorAll('button, input[type=radio], input[type=checkbox], input[type=range], select, summary, #moves li, #library-list .game')]
          // a file chooser and the invitation to a friend are other tests' work
          .filter((e) => !e.disabled && e.checkVisibility({ visibilityProperty: true }) && !(e.value === 'online') && !/(file|^setup-open|^go-sgf-open|photo-save|share|export|backup)/.test(e.id))
        const e = all[Math.floor(r * all.length)]
        if (!e) return 'nothing'
        if (e.type === 'range') { e.value = String(Number(e.min) + r * (e.max - e.min)); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })) }
        else if (e.tagName === 'SELECT') { e.selectedIndex = Math.floor(r * 997) % e.options.length; e.dispatchEvent(new Event('change', { bubbles: true })) }
        else e.click()
        return (e.id || e.name + '=' + e.value || '') + (e.id ? '' : ' ' + e.textContent.trim().slice(0, 20))
      }, next())
    } catch (e) { wrong(`step ${i} (${what}): ${e.message.slice(0, 300)}`); break }
    trail.push(`${i}:${what}`)
    const t = Date.now()
    await p.waitForTimeout(next() < 0.7 ? 20 : 300)
    // a page that stands still does not answer
    if (await Promise.race([p.evaluate(() => 0), new Promise((d) => setTimeout(() => d(1), 45000))])) { wrong('the page stopped answering after', trail.slice(-8).join(' > ')); break }
    slowest.push([Date.now() - t - 20, trail.at(-1)])
    if (i % 20 === 19) {
      // at rest, with no dialog over it and at the latest move, the board shows its game
      const state = await p.evaluate(async (compare) => {
        if (!window.staunton?.table || document.querySelector('#menu[open]')) return null
        for (const id of ['latest', 'go-latest']) { const e = document.getElementById(id); if (e && !e.disabled && e.checkVisibility()) e.click() }
        const f = eval('(' + compare + ')')
        let said = null
        for (let k = 0; k < 40; k++) { await new Promise((d) => setTimeout(d, 100)); try { said = f() } catch (e) { said = 'cannot be kept: ' + e.message } if (!said) return null }
        return said
      }, compare.toString())
      if (state) wrong(state, '\n   after', trail.slice(-25).join(' > ')), await p.screenshot({ path: `.shots/stress-${rest[0] ?? 1}-${i}.png` })
    }
  }
  slowest.sort((a, b) => b[0] - a[0])
  console.log(`monkey ${rest[0] ?? 1}: ${trail.length} steps, ${trail.filter((t) => /typed (?!nonsense)/.test(t)).length} moves typed, ${trail.filter((t) => /new-start|menu-resume|puzzle|problem/.test(t)).length} games begun, ${new Set(trail.map((t) => t.replace(/^\d+:|\d+/g, ''))).size} different things done, slowest answers`, slowest.slice(0, 4).map(([ms, w]) => `${ms} ms ${w}`).join(', '))
}

if (kind === 'soak') {
  const rounds = Number(rest[0] ?? 30)
  const trail = []
  const { c, p } = await open({}, {}, trail)
  const cdp = await c.newCDPSession(p)
  await p.goto(url); await ready(p)
  const pick = (name, v) => p.evaluate(([name, v]) => { const all = [...document.querySelectorAll(`input[name="${name}"]`)]; all.length && all[v % all.length].click() }, [name, v])
  const all = []
  for (let i = 0; i < rounds; i++) {
    trail.push('round ' + i)
    await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); staunton.begin({ elo: 600, playerElo: 600, player: 'w', local: true, time: { minutes: 3, increment: 2 } }); for (const m of 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 e1g1 f6e4'.split(' ')) staunton.perform(m) })
    await p.waitForTimeout(500)
    await p.click('#settings-open')
    const radios = await p.evaluate(() => [...new Set([...document.querySelectorAll('#settings input[type=radio]')].filter((e) => !/^go|view/.test(e.name)).map((e) => e.name))])
    for (const name of radios) await pick(name, i), await p.waitForTimeout(60)
    await p.keyboard.press('Escape'); await p.waitForTimeout(1200)
    await p.evaluate(() => { const g = new staunton.Go({ size: [9, 13, 19][Math.floor(Math.random() * 3)], scoring: 'area', komi: 7.5 }); for (let k = 0; k < 40; k++) { const all = [...g.board.keys()].filter((q) => g.legal(q)); if (all.length) g.play(all[(k * 7) % all.length]) } staunton.enterGo(g) })
    await p.waitForTimeout(800)
    await p.click('#library-open'); await p.waitForTimeout(300); await p.keyboard.press('Escape')
    await p.evaluate(() => document.querySelector('#view').click()); await p.waitForTimeout(400); await p.evaluate(() => document.querySelector('#view').click()); await p.waitForTimeout(400)
    // the library's own rows grow with its games, up to forty: they are no leak
    await p.evaluate(() => document.querySelector('#library-list').replaceChildren())
    for (let k = 0; k < 2; k++) await cdp.send('HeapProfiler.collectGarbage')
    const { nodes, documents, jsEventListeners } = await cdp.send('Memory.getDOMCounters')
    const m = await p.evaluate(() => { const i = staunton.table.stage.renderer.info; return { heap: Math.round(performance.memory.usedJSHeapSize / 1e6), geometries: i.memory.geometries, textures: i.memory.textures, programs: i.programs.length } })
    all.push({ ...m, nodes, jsEventListeners })
    console.log(JSON.stringify({ round: i, ...all.at(-1) }))
  }
  // the first rounds fill what is kept for later; from the middle on nothing may reach higher than before
  const third = Math.floor(rounds / 3)
  const highest = (from, to, k) => Math.max(...all.slice(from, to).map((m) => m[k]))
  if (third > 2) for (const [k, spare] of [['heap', 8], ['geometries', 2], ['textures', 4], ['programs', 3], ['nodes', 25], ['jsEventListeners', 4]]) {
    const [was, now] = [highest(third, 2 * third, k), highest(2 * third, rounds, k)]
    if (now > was + spare) wrong(`${k} keeps growing: at most ${was} in the middle rounds, ${now} in the last`)
  }
}

if (kind === 'race') {
  // without a clock a move at the start takes at most some three and a half seconds (`thinkingTime`)
  const WAIT = 5000
  const trail = []
  const { p } = await open({}, {}, trail)
  await p.goto(url); await ready(p)
  const chess = (elo) => p.evaluate((elo) => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); staunton.begin({ elo, playerElo: 1200, player: 'w', time: null }) }, elo)
  const go = () => p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); staunton.enterGo(new staunton.Go({ size: 9, scoring: 'area', komi: 7.5, computer: { w: '5k' } })) })
  // typed, as a player would: `perform` moves a man without asking the opponent for an answer
  const type = (id, name) => p.evaluate(([id, name]) => { const box = document.getElementById(id); box.value = name; box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); box.closest('form')?.requestSubmit() }, [id, name])
  const stone = (name) => type('go-typed-move', name), man = (name) => type('typed-move', name)
  // both opponents are downloaded and have answered once before anything is raced
  await chess(1500); await man('e4'); await p.waitForFunction(() => staunton.game().ply === 2, null, { timeout: 60000 })
  await go(); await stone('E5'); await p.waitForFunction(() => staunton.go().moves.length === 2, null, { timeout: 60000 })
  const press = (id) => p.evaluate((id) => { const e = document.getElementById(id); if (!e.disabled && e.checkVisibility()) e.click() }, id)
  // a game in the library to open meanwhile
  await p.evaluate(() => { staunton.begin({ elo: 600, playerElo: 600, player: 'w', local: true, time: null }); for (const m of ['f2f3', 'e7e5', 'g2g4', 'd8h4']) staunton.perform(m) })
  const deeds = {
    'a game of the library': async () => (await press('library-open'), await p.locator('#library-list .game', { hasText: 'checkmate' }).first().click(), [4, 4]),
    'take back': async (g) => (await press(g ? 'go-back' : 'back'), [0, 2]),
    'resign': async (g) => (await press(g ? 'go-resign' : 'resign'), [1, 2]),
    'new game': async () => (await press('new'), await p.waitForTimeout(30), await press('new-start'), [0, 1]),
    'chess again': async () => (await chess(1500), [0, 0]),
    'chess at the top level': async () => (await chess(3200), [0, 0]),
    'go': async () => (await go(), [0, 0]),
    'look back': async () => (await p.keyboard.press('ArrowLeft'), await p.keyboard.press('End'), [1, 2]),
    'hint': async (g) => (await press(g ? 'go-suggest' : 'hint'), [1, 2]),
    '2D and back': async () => (await press('view'), await press('view'), [1, 2]),
    'load again': async () => (await p.reload(), await ready(p, false), [1, 2]),
  }
  const until = Date.now() + Number(rest[0] ?? 55) * 1000
  const first = Number(rest[1] ?? 0)
  let n = first, thinking = 0
  for (; Date.now() < until; n++) {
    const g = n % 2 === 1, [name, deed] = Object.entries(deeds)[Math.floor(n / 2) % Object.keys(deeds).length]
    g ? await go() : await chess([1500, 2300, 3200][n % 3])
    trail.push(`${g ? 'go' : 'chess'}: ${name}`)
    g ? await stone('E5') : await man('e4')
    await p.waitForTimeout([0, 20, 120, 400][n % 4])
    if ((await p.evaluate(() => staunton.go()?.moves.length ?? staunton.game().ply)) === 1) thinking++
    const [least, most] = await deed(g)
    // longer than the computer takes over a move, so that an answer to the game before would have come
    await p.waitForTimeout(least === most || name === 'new game' ? WAIT : 1300)
    const [made, said] = await p.evaluate((compare) => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); const g = staunton.go(); let said; try { said = eval('(' + compare + ')')() } catch (e) { said = e.message } return [g ? g.moves.length : staunton.game().ply, said] }, compare.toString())
    if (made < least || made > most) wrong(`${trail.at(-1)}: ${made} moves, not ${least} to ${most}`)
    if (said) { await p.waitForTimeout(1500); const again = await p.evaluate(compare); if (again) wrong(trail.at(-1), again) }
  }
  console.log(`${n - first} races, in ${thinking} the computer was still thinking`)
}

if (kind === 'long') {
  const { p } = await open()
  await p.goto(url); await ready(p)
  const r = await p.evaluate(async () => {
    document.querySelector('#new-game').close()
    let s = 7
    const dice = (n) => (s = (Math.imul(s, 1103515245) + 12345) >>> 0, Math.floor((s / 4294967296) * n))
    const time = async (n, one) => { const all = []; for (let i = 0; i < n; i++) { const t = performance.now(); if (one(i) === false) break; all.push(performance.now() - t); await new Promise(requestAnimationFrame) } const mean = (a) => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1); return `${all.length} moves, ms a move: first tenth ${mean(all.slice(0, all.length / 10))}, last tenth ${mean(all.slice(-all.length / 10))}, worst ${Math.max(...all).toFixed(0)}` }
    staunton.begin({ elo: 600, playerElo: 600, player: 'w', local: true, time: { minutes: 90, increment: 30 } })
    const chess = await time(700, () => { const g = staunton.game(); if (g.result) return false; const m = g.chess.moves({ verbose: true }); const calm = m.filter((x) => !x.captured); staunton.perform((calm.length ? calm : m)[dice((calm.length ? calm : m).length)].lan) })
    staunton.enterGo(new staunton.Go({ size: 19, scoring: 'area', komi: 7.5 }))
    await new Promise((d) => setTimeout(d, 3000))
    const box = document.querySelector('#go-typed-move')
    const go = await time(450, () => { const g = staunton.go(); const all = [...g.board.keys()].filter((q) => g.legal(q)); if (!all.length) return false; const before = g.moves.length; box.value = g.name(all[dice(all.length)]); box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); box.closest('form')?.requestSubmit(); return g.moves.length > before })
    return { chess, go, result: staunton.game().result }
  })
  console.log(r)
  await p.waitForTimeout(1500)
  const bad = await p.evaluate(compare)
  if (bad) wrong(bad)
  const t = Date.now(); await p.reload(); await ready(p, false); console.log('loaded again in', Date.now() - t, 'ms,', await p.evaluate(() => staunton.go()?.moves.length), 'moves')
}

if (kind === 'storage') {
  const game = { settings: { elo: 600, playerElo: 600, player: 'w', time: null, local: true }, moves: ['e2e4', 'e7e5'], clock: null, result: null }
  const go = { settings: { size: 9, scoring: 'area', komi: 7.5 }, moves: ['E5', 'D4'], dead: [], counting: false, result: null }
  const j = JSON.stringify
  const cases = {
    'not JSON': { 'staunton.prefs': '{', 'staunton.game': 'x', 'staunton.go': '[' },
    'other types': { 'staunton.prefs': '5', 'staunton.game': '"x"', 'staunton.go': '7' },
    'lists': { 'staunton.prefs': '[]', 'staunton.game': '[]', 'staunton.go': '[]' },
    'empty objects': { 'staunton.prefs': '{}', 'staunton.game': '{}', 'staunton.go': '{}' },
    'an impossible chess move': { 'staunton.game': j({ ...game, moves: ['e2e5'] }) },
    'a chess game without settings': { 'staunton.game': j({ moves: ['e2e4'] }) },
    'an impossible go move': { 'staunton.go': j({ ...go, moves: ['E5', 'E5'] }) },
    'a go board of 7 lines': { 'staunton.go': j({ ...go, settings: { ...go.settings, size: 7 } }) },
    'preferences nobody offers': { 'staunton.prefs': j({ elo: 'x', side: 'q', mode: 'zz', time: '7+7', set: 'a/b', board: 'nope', design: 'none', backdrop: 'nope', room: 'nope', surface: 'nope', goBoard: 'nope', goStones: 'nope', chessView: 'x', goView: 'y', goRank: 'zz', goSize: 8, coach: 'q', goCoach: 'q', figures: 'nope' }) },
    'preferences null': { 'staunton.prefs': j(Object.fromEntries('elo side mode time set board design backdrop condition knights room surface goBoard goStones goSize goRank coach goCoach seen learnt goSolved chessCourse goCourse'.split(' ').map((k) => [k, null]))) },
    'learning damaged': { 'staunton.lessons': '[1]', 'staunton.openings': '"x"', 'staunton.endgames': '3', 'staunton.chessIdeas': '[]', 'staunton.goIdeas': '"q"', 'staunton.binned': '{"a":1}', 'staunton.goAside': '{}' },
  }
  const waiting = Object.entries(cases)
  const one = async ([name, seen]) => {
    const { c, p } = await open({}, seen, [name])
    try {
      await p.goto(url); await p.waitForFunction(() => window.staunton?.table, null, { timeout: 25000 })
      await p.waitForTimeout(800)
      // a game of each kind can still be begun, and Settings, the library and New game open
      for (const id of ['settings-open', 'library-open', 'new']) { await p.evaluate((id) => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); document.getElementById(id).click() }, id); await p.waitForTimeout(250); if (!(await p.evaluate(() => !!document.querySelector('dialog[open]')))) wrong(name, id, 'opened nothing') }
      await p.click('#new-start'); await p.waitForTimeout(400)
      const said = await p.evaluate(compare); if (said) wrong(name, said)
      console.log('ok', name)
    } catch (e) { wrong(name, e.message.slice(0, 300)) }
    await c.close()
  }
  // four at a time: a graphics card has room for no more scenes
  await Promise.all([1, 2, 3, 4].map(async () => { while (waiting.length) await one(waiting.shift()) }))
  const trail = ['full storage']
  const { c, p } = await open({}, {}, trail)
  await p.goto(url); await ready(p)
  await p.evaluate(() => { document.querySelector('#new-game').close(); let s = 'x'.repeat(1 << 20); for (let i = 0; s.length; ) try { localStorage.setItem('fill' + i++, s) } catch { s = s.slice(0, s.length >> 1) } staunton.begin({ elo: 600, playerElo: 600, player: 'w', local: true, time: null }); for (const m of ['e2e4', 'e7e5', 'g1f3']) staunton.perform(m) })
  await p.waitForTimeout(500); let said = await p.evaluate(compare); if (said) wrong(said); else console.log('ok full storage')
  await p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('fill')).forEach((k) => localStorage.removeItem(k)))
  trail.push('library of 3000 games')
  // the site makes its database the first time it is asked for
  await p.click('#library-open'); await p.waitForTimeout(500); await p.keyboard.press('Escape')
  await p.evaluate(async (entries) => {
    const db = await new Promise((d) => { const r = indexedDB.open('staunton', 1); r.onsuccess = () => d(r.result) })
    const t = db.transaction('games', 'readwrite')
    for (let i = 0; i < 3000; i++) { const e = structuredClone(entries[i % 2]); e.id = 'big' + i; e.when = 1.7e12 + i * 1e6; e.saved.settings.entry = e.id; t.objectStore('games').put(e) }
    await new Promise((d) => (t.oncomplete = d))
  }, [
    { game: 'chess', moves: 4, names: { w: 'You', b: 'Maia 600' }, you: 'w', board: 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR', saved: { settings: { elo: 600, playerElo: 600, player: 'w', time: null }, moves: ['f2f3', 'e7e5', 'g2g4', 'd8h4'], clock: null, result: { winner: 'b', reason: 'checkmate' } } },
    { game: 'go', moves: 3, names: { b: 'You', w: 'White' }, you: 'b', board: '0'.repeat(81), saved: { settings: { size: 9, scoring: 'area', komi: 7.5, computer: { w: '5k' } }, moves: ['E5', 'D4', 'C3'], dead: [], counting: false, result: { winner: 'b', reason: 'resignation' } } },
  ])
  const t = Date.now(); await p.click('#library-open'); await p.waitForSelector('#library-list .game', { timeout: 60000 })
  console.log(`a library of 3000 games opened in ${Date.now() - t} ms, ${await p.locator('#library-list .game').count()} rows,`, await p.evaluate(() => document.querySelectorAll('*').length), 'elements')
  const t2 = Date.now(); await p.locator('#library-list .game').nth(30).click(); await p.waitForTimeout(100); console.log('a game of it opened in', Date.now() - t2, 'ms')
  trail.push('two tabs')
  const q = await c.newPage(); q.on('pageerror', (e) => wrong('second tab: ' + e.message)); await q.goto(url); await ready(q, false); await q.waitForTimeout(500)
  for (let i = 0; i < 10; i++) for (const x of [p, q]) await x.evaluate((i) => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); staunton.begin({ elo: 600, playerElo: 600, player: 'w', local: true, time: null }); for (const m of ['f2f3', 'e7e5', 'g2g4', 'd8h4']) staunton.perform(m) }, i)
  await p.waitForTimeout(800); await p.reload(); await ready(p, false)
  const n = await p.evaluate(async () => { const db = await new Promise((d) => { const r = indexedDB.open('staunton', 1); r.onsuccess = () => d(r.result) }); return new Promise((d) => { const r = db.transaction('games').objectStore('games').count(); r.onsuccess = () => d(r.result) }) })
  // twenty finished in the two tabs, and perhaps the one of the full storage, left at three half-moves (too short to keep)
  console.log('two tabs finished 20 games; the library holds', n - 3000, 'more'); if (n - 3000 < 20) wrong('games were lost between two tabs')
}
await b.close()
console.log(problems ? `${problems} problems` : 'no problems')
process.exit(problems ? 1 : 0)
