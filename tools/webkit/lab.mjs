// Memory of Safari's processes, second by second, while the go network reads beside the site.
// Runs on a Mac (.github/workflows/webkit-lab.yml):  node tools/webkit/lab.mjs sim|mac SECONDS OUTDIR [variant ...]
// A simulator does not end a page that takes too much, as an iPhone does, but its WebKit is the phone's own.
import { execFileSync, spawnSync } from 'node:child_process'
import { appendFileSync, createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'

const [where, seconds, out, ...asked] = process.argv.slice(2)
const VARIANTS = {
  alone: 'gpu-test.html#lab',
  site: '#site-test&lab',
  untouched: '#site-test&lab&nohold&nothrift',
  noscene: '#site-test&lab&noscene',
  spin: '#site-test&lab&noscene&spin',
  light: '#site-test&lab&noscene&light',
  real: '#site-test&lab&noscene&real&game',
  cpu: '#site-test&lab&cpu&game',
  late: '#site-test&lab&late=25',
  capture: '#site-test&lab&capture&nonudge',
  // from the page that photographs the go board to the one that plays, loaded again or by way of hop.html
  again: '?hand=again#debug',
  hop: '?hand=hop#debug',
  lost: '#site-test&lab&lost',
  bare: '#site-test&lab&bare',
  stow: '#site-test&lab&stow',
  empty: '#site-test&lab&stow&empty',
  small: '#site-test&lab&stow&empty&small',
  gone: '#site-test&lab&stow&empty&small&gone',
  game: '#site-test&lab&game',
  steadygame: '#site-test&lab&game&nohold&nothrift',
}
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' }
mkdirSync(out, { recursive: true })
let last = null
/** when the page was asked for: a simulator just started takes a minute to open Safari */
let opened = 0
const DIST = process.env.DIST ?? 'dist'
const PORT = 5199
/** plays the visitor for `again` and `hop`: waits for the service worker, then begins a game of go with the card on */
const VISITOR = `<script>if (/[?&]hand=/.test(location.search)) {
  localStorage.setItem('staunton.kataGpuChoice', 'on')
  if (/again/.test(location.search)) localStorage.setItem('staunton.noHop', '1')
  setInterval(() => {
    const s = window.staunton
    navigator.sendBeacon('report', JSON.stringify({ looks: 0, ms: performance.now(), where: crossOriginIsolated ? 'isolated' : 'not isolated', phase: document.body?.classList.contains('flat') ? 'PLAYING, pictured ' + !!s?.table.pictured : s ? 'with the scene' : 'loading' }))
    if (!s || document.body.classList.contains('flat')) return
    if (!crossOriginIsolated) { if (navigator.serviceWorker.controller && performance.now() > 8000) location.reload(); return }
    if (sessionStorage.begun || performance.now() < 5000) return
    sessionStorage.begun = 1
    s.enterGo(new s.Go({ size: 19, scoring: 'area', komi: 7.5 }))
  }, 500)
}</script>`
createServer((q, a) => {
  const path = decodeURIComponent(new URL(q.url, 'http://x').pathname)
  if (path.endsWith('/report')) {
    let body = ''
    q.on('data', (d) => (body += d)).on('end', () => {
      try {
        last = JSON.parse(body)
      } catch {}
      a.end()
    })
    return
  }
  const file = join(DIST, path.endsWith('/') ? path + 'index.html' : path)
  if (!existsSync(file) || !statSync(file).isFile()) return void a.writeHead(404).end()
  if (extname(file) === '.html') opened ||= Date.now()
  a.setHeader('content-type', TYPES[extname(file)] ?? 'application/octet-stream')
  a.setHeader('cache-control', 'no-store')
  // isolated as the service worker makes the site, but for the page between two of its own
  if (/^(again|hop)$/.test(asked[0]) && !path.endsWith('/hop.html'))
    for (const [k, v] of [['cross-origin-opener-policy', 'same-origin'], ['cross-origin-embedder-policy', 'require-corp'], ['cross-origin-resource-policy', 'same-origin']]) a.setHeader(k, v)
  // a Mac with a touch screen is what the site takes for an iPad
  if (where === 'mac' && extname(file) === '.html')
    return void a.end(readFileSync(file, 'utf8').replace('<head>', '<head><script>Object.defineProperty(navigator,"maxTouchPoints",{get:()=>5})</script>' + VISITOR))
  createReadStream(file).pipe(a)
}).listen(PORT)

const run = (cmd, ...args) => spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 26, timeout: 60_000 })
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
const close = () => (where === 'sim' ? run('xcrun', 'simctl', 'terminate', 'booted', 'com.apple.mobilesafari') : run('killall', 'Safari'))
const open = (url) => (where === 'sim' ? run('xcrun', 'simctl', 'openurl', 'booted', url) : run('open', '-a', 'Safari', url))
const processes = () =>
  execFileSync('ps', ['-axo', 'pid=,comm='], { encoding: 'utf8' })
    .split('\n')
    .map((l) => /^\s*(\d+)\s+(.*)$/.exec(l))
    .filter((m) => m && /WebKit\.(WebContent|GPU)|WebKit\.(WebContent|GPU)\S*$/.test(m[2]))
    .map((m) => ({ pid: m[1], kind: /GPU/.test(m[2]) ? 'gpu' : 'page' }))
/** [now, peak] in MB */
function footprint(pid) {
  const r = run('sudo', 'footprint', '-p', pid)
  const mb = (m) => (m ? Math.round(Number(m[1]) * { KB: 1 / 1024, MB: 1, GB: 1024, B: 0 }[m[2]]) : null)
  return [mb(/Footprint: ([\d.]+) (B|KB|MB|GB)/.exec(r.stdout)), mb(/phys_footprint_peak: ([\d.]+) (B|KB|MB|GB)/.exec(r.stdout)), r]
}
for (const name of asked.length ? asked : Object.keys(VARIANTS)) {
  close()
  await sleep(5000)
  last = null
  opened = 0
  const url = `http://localhost:${PORT}/${VARIANTS[name] ?? name}`
  const o = open(url)
  if (o.status) console.log(o.stderr)
  console.log(`\n=== ${name}  ${url}`)
  for (let i = 0; !opened && i < 180; i++) await sleep(1000)
  if (!opened) console.log('error: the page was never opened')
  const began = opened || Date.now()
  let detailed = 0
  while (Date.now() - began < seconds * 1000) {
    const t = (Date.now() - began) / 1000
    const found = processes().map((p) => ({ ...p, f: footprint(p.pid) }))
    const text = found.filter((p) => (p.f[0] ?? 0) > 40 || p.f[0] === null).map((p) => `${p.kind} ${p.pid}: ${p.f[0]} (peak ${p.f[1]})`).join('  ')
    const line = `${t.toFixed(1).padStart(5)} s  ${text}  | ${last ? `${last.looks} looks, gpu ${last.gpu ?? last.where}, ${Math.round(last.ms)} ms, ${last.phase ?? ''}` : 'no word'}`
    console.log(line)
    appendFileSync(join(out, `${name}.txt`), line + '\n')
    // what the memory is, a few times a run
    if (t > [3, 8, 15, 30, 50][detailed]) {
      detailed++
      for (const p of found) if ((p.f[0] ?? 0) > 40) writeFileSync(join(out, `${name}-${Math.round(t)}s-${p.kind}-${p.pid}.txt`), p.f[2].stdout)
      if (!found.some((p) => p.f[0])) console.log(found[0]?.f[2].stderr ?? 'no processes')
    }
    await sleep(700)
  }
  if (where === 'sim') run('xcrun', 'simctl', 'io', 'booted', 'screenshot', join(out, `${name}.png`))
  else run('screencapture', '-x', join(out, `${name}.png`))
  console.log('last word:', JSON.stringify(last)?.slice(0, 1500))
}
close()
process.exit()
