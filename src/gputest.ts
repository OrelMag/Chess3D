/**
 * `gpu-test.html`: the go network on the graphics card with nothing else on the page, to find out on an iPhone what
 * runs Safari out of memory: positions read one after another, or the network started afresh. Its progress is kept
 * as it goes, as a page Safari reloads can say nothing at the time. It drives the worker itself, not `GoAI`, so that
 * a crash here never turns off the site's own Settings › Graphics card.
 */
import { encode, PRO, toGrid } from './engine/kata'
import type { KataReply, KataRequest } from './engine/kata.worker'
import { Go, type GoSize } from './go'

const MODEL = 'kata/human-sized.onnx'
const MODEL_BYTES = 27_342_539
const KEY = 'staunton.gpuTest'
/** positions after which a run that never crashed is over */
const ENOUGH = 3000

interface Run {
  size: number
  fresh: number
  looks: number
  starts: number
  began: number
  at: number
  done: boolean
  ms: number
  where: string
  /** whether the network let go of the card before each worker was ended */
  release: boolean
  /** whether the network is started again in the same worker, which is never ended, once it has let go of the card */
  same?: boolean
  /** what the run was doing when last kept: a run cut short says which step Safari ended it in */
  phase: string
}

const $ = (id: string) => document.getElementById(id)!
const choice = (name: string) => (document.querySelector(`input[name=${name}]:checked`) as HTMLInputElement).value
const log = (s: string) => ($('log').textContent = `${new Date().toLocaleTimeString()}  ${s}\n` + $('log').textContent)
const keep = (r: Run) => {
  if (/^#lab\b/.test(location.hash)) navigator.sendBeacon('report', JSON.stringify(r))
  try {
    localStorage.setItem(KEY, JSON.stringify(r))
  } catch {
    // nothing kept: the run goes on, though a crash will not be remembered
  }
}
const describe = (r: Run) =>
  `${r.looks} positions on ${r.size}×${r.size}, ${r.starts} start${r.starts === 1 ? '' : 's'} of the network` +
  `${r.fresh ? ` (afresh every ${r.fresh}${r.same ? ', letting go of the card and starting again in the same worker' : r.release ? ', letting go of the card first' : ''})` : ''}, ${Math.round((r.at - r.began) / 1000)} s, ${r.where}, last look ${Math.round(r.ms)} ms` +
  (r.done ? '' : `, ended while ${r.phase}`)

// what happened last time: a run not finished and not stopped is one that Safari ended
try {
  const last = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Run | null
  if (last) {
    $('last').hidden = false
    $('last').textContent = last.done ? `Last run finished: ${describe(last)}.` : `Last run was cut short, most likely by the page being reloaded: ${describe(last)}.`
  }
} catch {
  // nothing to show
}

let stopped = false
let worker: Worker | undefined

/** Asks the worker to free the network's memory on the card, and waits for it, for ten seconds at most. */
function letGo(w: Worker): Promise<void> {
  return new Promise((done) => {
    const timer = setTimeout(done, 10_000)
    w.onmessage = ({ data }: MessageEvent<KataReply>) => {
      if (data.type !== 'released') return
      clearTimeout(timer)
      done()
    }
    w.postMessage({ type: 'release' } satisfies KataRequest)
  })
}

/**
 * Starts the network on the card, in a new worker that ends any before it, or with `same` again in the worker it
 * ran in, which keeps onnxruntime's hold on the card; resolves with where it runs.
 */
async function start(r: Run): Promise<string> {
  if (worker && (r.release || r.same)) {
    r.phase = 'letting go of the card'
    keep(r)
    await letGo(worker)
  }
  const again = worker && r.same
  r.phase = !r.starts ? 'starting the network' : again ? 'starting the network again in the same worker' : 'ending the worker and starting a new one'
  keep(r)
  if (!again) {
    worker?.terminate()
    worker = new Worker(new URL('./engine/kata.worker.ts', import.meta.url), { type: 'module' })
  }
  const w = worker!
  return new Promise<string>((resolve, reject) => {
    w.onerror = (e) => reject(new Error(e.message || 'the worker failed'))
    w.onmessage = ({ data }: MessageEvent<KataReply>) => {
      if (data.type === 'progress') $('state').textContent = `Fetching the network… ${Math.round(data.fraction * 100)}%`
      else if (data.type === 'ready') resolve(data.gpu ? 'on the graphics card' : 'on the processor')
      else if (data.type === 'failed') reject(new Error(data.message))
    }
    const model = new URL(import.meta.env.BASE_URL + MODEL, location.href).href
    w.postMessage({ type: 'load', model, bytes: MODEL_BYTES, cache: 'staunton-kata', fresh: false, gpu: true, threads: false } satisfies KataRequest)
  })
}

let asked = 0
function think(go: Go): Promise<Extract<KataReply, { type: 'thought' }>> {
  const id = ++asked
  const inputs = encode(go, PRO)
  return new Promise((resolve, reject) => {
    worker!.onmessage = ({ data }: MessageEvent<KataReply>) => {
      if (data.type === 'thought' && data.id === id) resolve(data)
      else if (data.type === 'error' && data.id === id) reject(new Error(data.message))
    }
    worker!.onerror = (e) => reject(new Error(e.message || 'the worker failed'))
    worker!.postMessage({ type: 'think', id, ...inputs } satisfies KataRequest, [inputs.spatial.buffer, inputs.global.buffer, inputs.meta.buffer])
  })
}

/** The network's own favourite legal move, so that each position is new; a finished game starts again. */
function advance(go: Go, policy: Float32Array): Go {
  const n = go.size
  let best = -1
  // the network answers on the whole 19×19 grid
  for (let p = 0; p < n * n; p++) if (go.legal(p) && (best < 0 || policy[toGrid(p, n)] > policy[toGrid(best, n)])) best = p
  if (best < 0 || !go.play(best)) go.play('pass')
  return go.moves.length > n * n * 1.5 || (go.moves.at(-1) === 'pass' && go.moves.at(-2) === 'pass') ? fresh(n) : go
}
const fresh = (size: number) => new Go({ size: size as GoSize, scoring: 'area', komi: 7.5 })

async function run() {
  stopped = false
  $('go').toggleAttribute('disabled', true)
  $('stop').toggleAttribute('disabled', false)
  $('log').textContent = ''
  const how = choice('fresh')
  const r: Run = {
    size: Number(choice('size')),
    fresh: parseInt(how),
    release: how.endsWith('r'),
    same: how.endsWith('s'),
    looks: 0,
    starts: 0,
    began: Date.now(),
    at: Date.now(),
    done: false,
    ms: 0,
    where: '',
    phase: 'starting',
  }
  keep(r)
  let go = fresh(r.size)
  try {
    while (!stopped && r.looks < ENOUGH) {
      if (!r.starts || (r.fresh && r.looks % r.fresh === 0)) {
        $('state').textContent = `Starting the network${r.starts ? ' afresh' : ''}…`
        const began = performance.now()
        r.where = await start(r)
        r.phase = 'reading positions'
        r.starts++
        log(`network started ${r.where} (${r.starts}) in ${Math.round(performance.now() - began)} ms`)
        keep(r)
        if (r.where !== 'on the graphics card') log('the graphics card was refused, so this run tests the processor')
      }
      const t = performance.now()
      const answer = await think(go)
      r.ms = performance.now() - t
      r.looks++
      r.at = Date.now()
      go = advance(go, answer.policy)
      // kept at every look, so a crash says exactly how far it got: a look takes far longer than the writing
      keep(r)
      if (r.looks % 100 === 0) log(`${r.looks} positions, last ${Math.round(r.ms)} ms`)
      $('state').textContent = `${r.looks} positions · ${r.starts} start${r.starts === 1 ? '' : 's'} · ${Math.round(r.ms)} ms a look`
    }
    r.done = true
    keep(r)
    $('state').textContent = `${stopped ? 'Stopped' : 'Finished'}: ${describe(r)}.`
  } catch (e) {
    r.done = true
    keep(r)
    $('state').textContent = `Failed after ${r.looks} positions: ${e instanceof Error ? e.message : e}`
  } finally {
    worker?.terminate()
    worker = undefined
    $('go').toggleAttribute('disabled', false)
    $('stop').toggleAttribute('disabled', true)
  }
}

// `#lab`: begins by itself and tells the server how it goes, for a machine with nobody at it (`tools/webkit`)
if (/^#lab\b/.test(location.hash)) void run()
$('go').addEventListener('click', () => void run())
$('stop').addEventListener('click', () => (stopped = true))
