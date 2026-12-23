/**
 * The chessmen as flat figures, for the board in 2D: from straight above, turned men are only circles.
 * They are the figures of the guide (`public/pieces/staunty`), painted once into pictures for the board.
 */
import { CanvasTexture, SRGBColorSpace, type Texture } from 'three'

/** the side of a figure's picture, in pixels: sharp when a square fills much of the screen */
const SIZE = 512
export type Figures = Map<string, Texture>

async function paint(name: string): Promise<Texture> {
  const answer = await fetch(`${import.meta.env.BASE_URL}pieces/staunty/${name}.svg`)
  if (!answer.ok) throw new Error(`The figure ${name} could not be loaded: ${answer.status}`)
  // the files give no size, without which some browsers draw nothing
  const text = (await answer.text()).replace('<svg ', `<svg width="${SIZE}" height="${SIZE}" `)
  const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }))
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const c = document.createElement('canvas')
    c.width = c.height = SIZE
    c.getContext('2d')!.drawImage(image, 0, 0, SIZE, SIZE)
    const t = new CanvasTexture(c)
    t.colorSpace = SRGBColorSpace
    t.anisotropy = 4
    return t
  } finally {
    URL.revokeObjectURL(url)
  }
}

let made: Promise<Figures> | null = null
/** The figures by colour and man, as `wn`; downloaded when first asked for, and again after a failure. */
export function figures(): Promise<Figures> {
  if (!made) {
    const names = ['w', 'b'].flatMap((c) => ['p', 'n', 'b', 'r', 'q', 'k'].map((t) => c + t))
    made = Promise.all(names.map(async (n) => [n, await paint(n[0] + n[1].toUpperCase())] as const)).then((all) => new Map(all))
    made.catch(() => (made = null))
  }
  return made
}
