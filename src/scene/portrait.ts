/**
 * Photographs of the 3D go board, for a page that may not make the 3D scene: on an iPhone with the go network on the
 * graphics card (docs/iphone-gpu.md). A page with the scene, and no network, takes them of the player's own board,
 * stones and room, and keeps them in the browser's cache; the page that plays, which has the network and no scene,
 * draws the game from them (`flat.ts`).
 *
 * Each stone is cut out of photographs with stones on every other point, so that none touches another: where the same
 * photograph with black and with white stones differs there is stone, and where both are darker than the bare board
 * there is shadow. A cut-out laid over the bare board gives the photograph back.
 */
import { Vector3 } from 'three'
import type { GoSize } from '../go'
import type { Table } from './table'

const CACHE = 'staunton-portrait'
/** changed when the pictures are made differently, so that old ones are taken again */
const VERSION = 6
/** pixels of the photographs, and of the board drawn from them, to a CSS pixel: the screen's own, or the board looks blurred beside the page's letters */
export const density = () => Math.min(3, devicePixelRatio || 1)
/** samples averaged in each photograph */
const SAMPLES = 36
/** half the side of a cut-out, in steps between two points */
const REACH = 0.86

export interface Portrait {
  key: string
  size: GoSize
  /** the page the photographs were taken for, in CSS pixels */
  w: number
  h: number
  /** each point on the page: where it is on the wood, how far up its stone's top is, and the step to its neighbour */
  points: { x: number; y: number; up: number; step: number }[]
  /** how much flatter than wide a circle on the board looks */
  tilt: number
  /** the side of a cut-out in the sheets, in pixels */
  cell: number
}
export interface Pictures extends Portrait {
  board: ImageBitmap
  black: ImageBitmap
  white: ImageBitmap
}
const address = (name: string) => new URL(`portrait/${name}`, location.href).href
/** as many shapes of page as a phone has, upright and sideways, with its browser's bars and without: photographs are kept for each */
export const SHAPES = 6
/** Whether photographs taken for one page fit another: laid over it they lose a sliver at two edges at most. */
export const fits = (w: number, h: number, pw: number, ph: number) => Math.abs(w / h / (pw / ph) - 1) <= 0.04
/** The descriptions kept, the oldest first. */
async function portraits(cache: Cache) {
  const found: { name: string; about: Portrait }[] = []
  for (const { url } of await cache.keys()) {
    const name = url.match(/portrait\/about-(\d+x\d+)$/)?.[1]
    const about = name && (await cache.match(url))
    if (name && about) found.push({ name, about: await about.json() })
  }
  return found
}

/** Whether photographs are kept for `key`, for a page of this shape or of any. */
export async function photographed(key: string, shape?: [number, number]): Promise<boolean> {
  try {
    return (await portraits(await caches.open(CACHE))).some(({ about }) => about.key === `${VERSION} ${key}` && (!shape || fits(about.w, about.h, ...shape)))
  } catch {
    return false
  }
}
/** The photographs kept for `key`, if they fit a page of this shape. */
export async function kept(key: string, w: number, h: number): Promise<Pictures | null> {
  try {
    const cache = await caches.open(CACHE)
    const off = (p: Portrait) => Math.abs(p.w / p.h / (w / h) - 1)
    const fit = (await portraits(cache)).filter(({ about }) => about.key === `${VERSION} ${key}` && fits(about.w, about.h, w, h)).sort((a, b) => off(a.about) - off(b.about))[0]
    if (!fit) return null
    const { name, about } = fit
    const [board, black, white] = await Promise.all(
      ['board', 'black', 'white'].map(async (n) => createImageBitmap(await (await cache.match(address(`${n}-${name}`)))!.blob())),
    )
    return { ...about, board, black, white }
  } catch {
    return null // taken again
  }
}

const file = (c: HTMLCanvasElement, type: string) => new Promise<Blob>((done, fail) => c.toBlob((b) => (b ? done(b) : fail(new Error('A picture could not be kept'))), type, 0.95))
const sheet = (w: number, h: number) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return { c, g: c.getContext('2d', { willReadFrequently: true })! }
}

/** Photographs the go board that stands on the table, and keeps the pictures under `key`. */
export async function portray(table: Table, size: GoSize, key: string, progress: (share: number) => void) {
  const { stage, goban } = table
  const canvas = stage.renderer.domElement
  const [w, h] = [canvas.clientWidth, canvas.clientHeight]
  const n = size
  const none = new Uint8Array(n * n)
  const show = (board: Uint8Array) => {
    goban.show({ size, board, last: -1, dead: new Set(), owner: null, taken: { b: 0, w: 0 } }, performance.now(), false, false)
    // the table's own loop stands still while the shutter is open
    goban.update(performance.now())
    goban.shade()
  }
  /** stones of one colour on every other point, beginning at one of four */
  const some = (colour: 1 | 2, part: number) => none.map((_, p) => ((p % n) % 2 === part % 2 && Math.floor(p / n) % 2 === part >> 1 ? colour : 0))
  goban.steady = true
  goban.showNumbers(null, false)
  goban.suggest(null)
  try {
    show(none)
    const sets = [() => show(none), ...[1, 2].flatMap((c) => [0, 1, 2, 3].map((part) => () => show(some(c as 1 | 2, part))))]
    const [bare, ...shots] = await stage.photographs(w * h * density() ** 2, SAMPLES, sets, progress)
    const scale = bare.width / w
    const at = (x: number, y: number, z: number) => {
      const v = new Vector3(x, y, z).project(stage.camera)
      return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h }
    }
    const { h: tall } = goban.stone
    const points = Array.from(none, (_, p) => {
      const [x, z] = goban.centre(p)
      const [nx, nz] = goban.centre(p % n ? p - 1 : p + 1)
      const [low, high, beside] = [at(x, 0, z), at(x, tall, z), at(nx, 0, nz)]
      return { ...low, up: low.y - high.y, step: Math.hypot(beside.x - low.x, beside.y - low.y) }
    })
    const [ax, az] = goban.centre((n * n - 1) / 2)
    const tilt = Math.abs(at(ax, 0, az + 0.05).y - at(ax, 0, az - 0.05).y) / Math.abs(at(ax + 0.05, 0, az).x - at(ax - 0.05, 0, az).x) || 0.8
    const cell = 2 * Math.ceil(Math.max(...points.map((p) => p.step)) * REACH * scale)
    const cuts = [1, 2].map(() => sheet(cell * n, cell * n))
    for (let p = 0; p < n * n; p++) {
      const part = ((p % n) % 2) + 2 * (Math.floor(p / n) % 2)
      const left = Math.round(points[p].x * scale) - cell / 2
      const top = Math.round((points[p].y - points[p].up / 2) * scale) - cell / 2
      // the next stone up or down stands two rows away, and close by when the board is seen low: up to halfway only
      const row = Math.abs(points[p].y - points[p >= n ? p - n : p + n].y) * scale
      const cut = cuts.map(({ g }) => g.createImageData(cell, cell))
      for (let y = 0; y < cell; y++)
        for (let x = 0; x < cell; x++) {
          const [px, py] = [left + x, top + y]
          if (px < 0 || py < 0 || px >= bare.width || py >= bare.height) continue
          const i = (py * bare.width + px) * 4
          const [black, white] = [shots[part].data, shots[4 + part].data]
          const light = (d: Uint8ClampedArray) => d[i] + d[i + 1] + d[i + 2]
          // stone where the two colours differ, shadow where both are darker than the bare wood
          const stone = Math.min(1, Math.max(0, (light(white) - light(black)) / 3 - 9) / 40)
          for (const [k, shot] of [black, white].entries()) {
            // by the channel most darkened, so that the shadow keeps its warm tint
            let shade = 0
            for (let c = 0; c < 3; c++) shade = Math.max(shade, 1 - (black[i + c] + white[i + c] + 1) / (2 * bare.data[i + c] + 1))
            // fading out towards the edge of the cut-out, so that its square never shows
            const rim = Math.min(1, (cell / 2 - Math.hypot(x + 0.5 - cell / 2, y + 0.5 - cell / 2)) / (cell * 0.09))
            const near = Math.min(1, Math.max(0, (row - Math.abs(y + 0.5 - cell / 2)) / (row * 0.12)))
            const alpha = Math.max(stone, (shade < 0.025 ? 0 : shade) * Math.max(0, rim)) * near
            if (alpha <= 0) continue
            const o = (y * cell + x) * 4
            for (let c = 0; c < 3; c++) cut[k].data[o + c] = (shot[i + c] - (1 - alpha) * bare.data[i + c]) / alpha
            cut[k].data[o + 3] = alpha * 255
          }
        }
      cuts.forEach(({ g }, k) => g.putImageData(cut[k], (p % n) * cell, Math.floor(p / n) * cell))
    }
    const whole = sheet(bare.width, bare.height)
    whole.g.putImageData(bare, 0, 0)
    const about: Portrait = { key: `${VERSION} ${key}`, size, w, h, points, tilt, cell }
    const cache = await caches.open(CACHE)
    const name = `${w}x${h}`
    // those of other boards go, and of this one the oldest shapes
    const same = (await portraits(cache)).filter((p) => p.about.key === about.key && p.name !== name).slice(1 - SHAPES)
    for (const { url } of await cache.keys()) if (!same.some((p) => url.endsWith(`-${p.name}`))) await cache.delete(url)
    // the description last: pictures half kept are then not taken for whole ones
    await cache.put(address(`board-${name}`), new Response(await file(whole.c, 'image/jpeg')))
    await cache.put(address(`black-${name}`), new Response(await file(cuts[0].c, 'image/png')))
    await cache.put(address(`white-${name}`), new Response(await file(cuts[1].c, 'image/png')))
    await cache.put(address(`about-${name}`), new Response(JSON.stringify(about)))
    for (const { c } of [whole, ...cuts]) c.width = c.height = 0
  } finally {
    goban.steady = false
  }
}
