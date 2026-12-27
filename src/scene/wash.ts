/** Whose the board is likely to be, as a soft tint over it: dark where Black's, pale where White's, clear where open. */
import { inPage } from './slab'

/** pixels to a space between two lines */
const CELL = 12
const soft = (v: number) => {
  const t = Math.max(0, Math.min(1, (Math.abs(v) - 0.2) / 0.6))
  return t * t * (3 - 2 * t)
}
/** How strongly a place is tinted, from 0 to 1, between the points: `leaning` is 1 where it is surely Black's and -1 where White's. */
export function tintAt(leaning: ArrayLike<number>, n: number, x: number, y: number): number {
  const [u, v] = [x, y].map((q) => Math.max(0, Math.min(n - 1, q)))
  const [i, j] = [Math.min(n - 2, Math.floor(u)), Math.min(n - 2, Math.floor(v))]
  const [s, t] = [u - i, v - j]
  const at = (a: number, b: number) => leaning[b * n + a]
  const mean = (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t
  return Math.sign(mean) * soft(mean)
}
/**
 * The tint as a picture of the points and half a space around them, White's side at the top. The 3D scene mixes light,
 * not the colours of a screen: with `light` the tint looks there as it does on a canvas.
 */
export function wash(leaning: ArrayLike<number>, n: number, light = false): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = c.height = n * CELL
  const g = inPage(c)
  const picture = g.createImageData(c.width, c.height)
  for (let py = 0, k = 0; py < c.height; py++)
    for (let px = 0; px < c.width; px++, k += 4) {
      const [x, y] = [(px + 0.5) / CELL - 0.5, n - 0.5 - (py + 0.5) / CELL]
      // it fades out beyond the outer lines
      const beyond = Math.max(-x, x - n + 1, -y, y - n + 1, 0)
      const t = tintAt(leaning, n, x, y) * (1 - 2 * beyond)
      const much = t > 0 ? 0.47 * t : -0.62 * t
      const alpha = !light ? much : t > 0 ? 1 - (1 - much) ** 2.2 : much * 0.8
      picture.data.set(t > 0 ? [14, 16, 30, 255 * alpha] : [255, 255, 255, 255 * alpha], k)
    }
  g.putImageData(picture, 0, 0)
  return c
}
