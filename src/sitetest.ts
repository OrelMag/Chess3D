/**
 * `#site-test`: the go network reads on the card position after position, as the professional does, beside the site
 * itself, with the go board on the table. On an iPhone the network alone (gpu-test.html) read 1807 positions while
 * a game in the site was reloaded after 17; this finds which part of the site runs Safari out of memory.
 *
 * `#site-test&lost`: the 3D scene's graphics context is given up first, so that none of the scene's memory on the
 * card is left. A page that still dies then runs out of its ordinary memory, not the card's.
 *
 * `#site-test&bare`: as `lost`, and the canvases the boards and woods are painted in, and any bitmaps, are emptied too,
 * the hidden chess board's among them: a canvas keeps its pixels whether the graphics context is there or not.
 *
 * It starts only when asked, as Safari loads a page that died at the same address, and keeps its count at every look
 * (`staunton.siteTest`). Start turns the card on and loads the page again, so that the network is started once in it,
 * as a second start had Safari reload the page. The saved go game is not restored meanwhile (`main.ts`), so the test's
 * looks are the network's only ones; it is not touched either.
 */
import { firstThought, PRO } from './engine/kata'
import type { GoPlayer } from './engine/goai'
import { Go } from './go'
import type { Stones, Table } from './scene/table'
import { Texture, type Material, type Object3D } from 'three'

const KEY = 'staunton.siteTest'
/** set by Start for the page loaded next, which runs the test; gone at once, so that a crash does not run it again */
const RUN = 'staunton.siteTestRun'
const ENOUGH = 3000

interface Run {
  lost: boolean
  bare?: boolean
  looks: number
  began: number
  at: number
  gpu: boolean
  done: boolean
  ms: number
  /** networks started in the page, and the most looks asked for at once */
  starts?: number
  most?: number
}

const keep = (r: Run) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(r))
  } catch {
    // nothing kept: a crash will not be remembered
  }
}
const describe = (r: Run) =>
  `${r.looks} positions on 19×19 ${r.gpu ? 'on the graphics card' : 'on the processor'}, ${r.bare ? 'the 3D scene and its canvases given up' : r.lost ? 'the 3D scene given up' : 'the 3D scene as in a game'}, ` +
  `${Math.round((r.at - r.began) / 1000)} s, last look ${Math.round(r.ms)} ms` +
  (r.starts ? `, ${r.starts} start${r.starts === 1 ? '' : 's'} of the network, at most ${r.most} look${r.most === 1 ? '' : 's'} asked at once` : '')

export function siteTest(o: { table: Table; goPlayer: GoPlayer; stones: Stones; chooseGraphics: (on: boolean) => void }) {
  const bare = /(^#|&)bare\b/.test(location.hash)
  const lost = bare || /(^#|&)lost\b/.test(location.hash)
  // a dialog of its own, shown over the site's, which are closed: the page opens New game at first, over everything
  const box = document.createElement('dialog')
  box.id = 'site-test'
  box.style.cssText =
    'margin:12px auto auto;max-width:520px;padding:14px 16px;border:0;border-radius:10px;background:#1d1510ee;color:#f2e6d3;font:16px/1.5 system-ui,sans-serif'
  const last = (() => {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Run | null
    } catch {
      return null
    }
  })()
  const before = last ? `<p style="margin:0 0 10px">Last run ${last.done ? 'finished' : 'was cut short, most likely by the page being reloaded'}: ${describe(last)}.</p>` : ''
  box.innerHTML = `${before}<p style="margin:0 0 10px">The go network reads on the graphics card beside the site, ${bare ? 'with the 3D scene and its canvases given up first' : lost ? 'with the 3D scene given up first' : 'with the 3D scene as in a game'}.</p><button style="font:inherit;padding:8px 16px;border:0;border-radius:8px;background:#dcae62;color:#17100c">Start</button> <span></span>`
  document.body.append(box)
  let run = false
  try {
    run = sessionStorage.getItem(RUN) === '1'
    sessionStorage.removeItem(RUN)
  } catch {
    // Start then asks again
  }
  const show = () => {
    for (const d of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) if (d !== box) d.close()
    if (!box.open) box.showModal()
  }
  show()
  // New game opens some time after the page is ready: until Start, the test stays on top
  const watch = setInterval(show, 300)
  const state = box.querySelector('span')!
  const button = box.querySelector('button')!
  o.table.playGo(19, o.stones)
  o.table.stage.disturb()
  button.onclick = () => {
    o.chooseGraphics(true)
    try {
      sessionStorage.setItem(RUN, '1')
    } catch {
      // nothing to carry over: the test runs in this page
      return void begin()
    }
    location.reload()
  }
  if (run) void begin()
  async function begin() {
    clearInterval(watch)
    button.remove()
    if (lost) {
      // after a moment, so that the go board has been drawn and its pictures made, as in a game
      await new Promise((done) => setTimeout(done, 1500))
      o.table.stage.renderer.forceContextLoss()
      if (bare) empty(o.table)
    }
    const r: Run = { lost, bare, looks: 0, began: Date.now(), at: Date.now(), gpu: false, done: false, ms: 0 }
    keep(r)
    let g = new Go({ size: 19, scoring: 'area', komi: 7.5 })
    try {
      while (r.looks < ENOUGH) {
        const t = performance.now()
        const reading = await o.goPlayer.think(g, PRO)
        r.ms = performance.now() - t
        r.looks++
        r.at = Date.now()
        r.gpu = o.goPlayer.gpu
        r.starts = o.goPlayer.starts
        r.most = o.goPlayer.mostAsked
        keep(r)
        state.textContent = `${r.looks} positions ${r.gpu ? 'on the graphics card' : 'on the processor'}, ${Math.round(r.ms)} ms a look`
        const move = firstThought(g, reading)
        if (!g.play(move) || g.moves.length > 400 || (g.moves.at(-1) === 'pass' && g.moves.at(-2) === 'pass')) g = new Go({ size: 19, scoring: 'area', komi: 7.5 })
      }
      state.textContent = `Finished: ${describe(r)}.`
    } catch (e) {
      state.textContent = `Failed after ${r.looks} positions: ${e instanceof Error ? e.message : e}`
    }
    r.done = true
    keep(r)
  }
}

/** Empties every canvas and bitmap a material in the scene draws from, hidden things' included. */
function empty(table: Table) {
  table.stage.scene.traverse((o) => {
    const m = (o as Object3D & { material?: Material | Material[] }).material
    for (const material of m ? (Array.isArray(m) ? m : [m]) : []) {
      const uniforms = (material as Material & { uniforms?: Record<string, { value: unknown }> }).uniforms ?? {}
      const slots = [...Object.values(material), ...Object.values(uniforms).map((u) => u?.value)]
      for (const t of slots) {
        if (!(t instanceof Texture)) continue
        const image = t.image as unknown
        if (image instanceof HTMLCanvasElement) image.width = image.height = 0
        if (typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap) image.close()
      }
    }
  })
}
