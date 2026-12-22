/**
 * The wood of a go board, painted as a block sawn from one log: straight grain on the top, the same years running
 * over the edge and down the end grain that faces each player, and the broad figure of the long sides.
 * Every line is one year's late wood, listed once, so the faces agree wherever they meet.
 */

/** The woods a go board can be made of. Settings are built from this list. */
export const GO_WOODS = {
  kaya: { name: 'Kaya', colour: [238, 193, 116], contrast: 1.5, bands: '232, 186, 132', grain: '176, 100, 38', lines: 1, ink: 'rgba(18, 12, 8, 0.9)' },
  red: { name: 'Deep red', colour: [122, 42, 30], contrast: 2.0, bands: '190, 120, 110', grain: '80, 20, 14', lines: 0.9, ink: 'rgba(10, 4, 2, 0.94)' },
} satisfies Record<string, Wood>
interface Wood {
  name: string
  colour: number[]
  /** how strongly the veneer's own figure shows */
  contrast: number
  /** the tints, multiplied in, of the broad bands and of the years' lines */
  bands: string
  grain: string
  /** how strongly the years show */
  lines: number
  ink: string
}
export type GoWood = keyof typeof GO_WOODS
export const isGoWood = (s: string): s is GoWood => Object.hasOwn(GO_WOODS, s)

type Picture = CanvasImageSource & { width: number; height: number }

/** Deterministic noise, so a board looks the same on every visit. */
const randoms = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}
const sheet = (w: number, h: number) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return { c, g: c.getContext('2d', { willReadFrequently: true })! }
}

/** The maple veneer dyed, its figure deepened, with its fibres running down the picture, or across it. */
export function dye(maple: Picture, w: number, h: number, wood: Pick<Wood, 'colour' | 'contrast'>, across = false): HTMLCanvasElement {
  const { c, g } = sheet(w, h)
  if (across) g.drawImage(maple, 0, 0, w, h)
  else {
    g.save()
    g.translate(w / 2, h / 2)
    g.rotate(Math.PI / 2)
    g.drawImage(maple, -h / 2, -w / 2, h, w)
    g.restore()
  }
  const picture = g.getImageData(0, 0, w, h)
  const d = picture.data
  let mean = 0
  for (let i = 0; i < d.length; i += 4) mean += d[i] + d[i + 1] + d[i + 2]
  mean /= (d.length / 4) * 3
  const [R, G, B] = wood.colour
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.max(0.5, 1 + wood.contrast * ((d[i] + d[i + 1] + d[i + 2]) / 3 / mean - 1))
    d[i] = R * v ** 0.8
    d[i + 1] = G * v
    d[i + 2] = B * v ** 1.25
  }
  g.putImageData(picture, 0, 0)
  return c
}

/** the side of the top's picture, and the height of the pictures of the sides, in pixels */
const TOP = 2048
const DEEP = 288
/** how far a year leans across the thickness of the block, and how much more it leans further down */
const LEAN = -0.2
const BEND = -0.0006

/** The three pictures of a board of this wood: its top without the lines, the end grain and the long side. */
export function slab(maple: Picture, wood: Wood): { top: HTMLCanvasElement; end: HTMLCanvasElement; side: HTMLCanvasElement } {
  const rnd = randoms(19)
  // the years from one long side to the other: close together in lean years, further apart in good ones
  const years: { x: number; wide: number; dark: number }[] = []
  const bands: { x: number; wide: number; dark: number }[] = []
  for (let x = -TOP * 0.1, wide = 0; x < TOP * 1.1; x += wide) bands.push({ x, wide: (wide = 40 + rnd() * 170), dark: rnd() * 0.42 })
  for (let x = -TOP * 0.1, gap = 9; x < TOP * 1.1; x += gap * (0.75 + rnd() * 0.5)) {
    if (rnd() < 0.07) gap = 5 + rnd() * 11
    years.push({ x, wide: 0.9 + rnd() * 2.1, dark: (0.12 + rnd() * 0.24) * wood.lines })
  }

  const top = dye(maple, TOP, TOP, wood)
  const t = top.getContext('2d')!
  t.globalCompositeOperation = 'multiply'
  // neighbouring years wander together, and come back at both ends, where the end grain takes them up
  const wander = (x: number, v: number) => {
    const phase = x / 310
    return 7 * (Math.sin(2 * Math.PI * v + phase) - Math.sin(phase)) + 2.5 * Math.sin(4 * Math.PI * v) * Math.sin(phase * 2.3)
  }
  const strip = (x: number, wide: number) => {
    t.beginPath()
    for (let i = 0; i <= 32; i++) t.lineTo(x + wander(x, i / 32), (i / 32) * TOP)
    for (let i = 32; i >= 0; i--) t.lineTo(x + wide + wander(x, i / 32), (i / 32) * TOP)
    t.fill()
  }
  for (const b of bands) {
    t.fillStyle = `rgba(${wood.bands}, ${b.dark})`
    strip(b.x, b.wide)
  }
  for (const y of years) {
    // early wood darkens slowly towards the line, and stops short after it
    t.fillStyle = `rgba(${wood.grain}, ${y.dark * 0.3})`
    strip(y.x - y.wide * 1.6, y.wide * 1.6)
    t.fillStyle = `rgba(${wood.grain}, ${y.dark})`
    strip(y.x, y.wide)
  }
  t.globalCompositeOperation = 'source-over'

  // the ends drink more oil than the top, so they are darker, and show the years cut across
  const deep = wood.colour.map((v, i) => v * [0.93, 0.88, 0.8][i])
  const end = dye(maple, TOP, DEEP, { colour: deep, contrast: wood.contrast * 0.35 }, true)
  const e = end.getContext('2d')!
  e.globalCompositeOperation = 'multiply'
  const across = (x: number, wide: number) => {
    e.beginPath()
    for (let i = 0; i <= 12; i++) {
      const y = (i / 12) * DEEP
      e.lineTo(x + LEAN * y + BEND * y * y, y)
    }
    for (let i = 12; i >= 0; i--) {
      const y = (i / 12) * DEEP
      e.lineTo(x + wide + LEAN * y + BEND * y * y, y)
    }
    e.fill()
  }
  for (const b of bands) {
    e.fillStyle = `rgba(${wood.bands}, ${b.dark})`
    across(b.x, b.wide)
  }
  for (const y of years) {
    e.fillStyle = `rgba(${wood.grain}, ${Math.min(0.7, y.dark * 1.5)})`
    across(y.x, y.wide * 1.25)
  }
  // open pores
  for (let i = 0; i < 9000; i++) {
    e.fillStyle = `rgba(${wood.grain}, ${0.1 + rnd() * 0.25})`
    e.fillRect(rnd() * TOP, rnd() * DEEP, 1, 1)
  }

  // the long sides meet the leaning years at a narrow angle: few lines, broad and wavering
  const side = dye(maple, TOP, DEEP, { colour: wood.colour.map((v, i) => v * [0.92, 0.88, 0.84][i]), contrast: wood.contrast }, true)
  const s = side.getContext('2d')!
  s.globalCompositeOperation = 'multiply'
  for (let y = -30, n = 0; y < DEEP + 30; y += 9 + rnd() * 34, n++) {
    const wide = 1.2 + rnd() * 4
    const [a, b, c] = [rnd() * 6, rnd() * 6, 6 + rnd() * 9]
    const line = (u: number) => y + c * Math.sin(u * 5 + n * 0.35 + a * 0.2) + c * 0.4 * Math.sin(u * 13 + b * 0.3)
    s.fillStyle = `rgba(${wood.grain}, ${(0.16 + rnd() * 0.24) * wood.lines})`
    s.beginPath()
    for (let i = 0; i <= 64; i++) s.lineTo((i / 64) * TOP, line(i / 64))
    for (let i = 64; i >= 0; i--) s.lineTo((i / 64) * TOP, line(i / 64) + wide)
    s.fill()
  }
  return { top, end, side }
}
