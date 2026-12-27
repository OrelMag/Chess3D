/**
 * The chessmen as flat figures, for the board in 2D: from straight above, turned men are only circles.
 * They are the figures of the guide (`public/pieces`), painted once into pictures for the board.
 */
import { CanvasTexture, SRGBColorSpace, type Texture } from 'three'
import { inPage } from './slab'

/** the side of a figure's picture, in pixels: sharp when a square fills much of the screen */
const SIZE = 512
export type Figures = Map<string, Texture>
/** The sets of figures. Settings are built from this list. */
export const FIGURES = { staunty: { name: 'Staunty' }, governor: { name: 'Governor' } }
export type FigureSet = keyof typeof FIGURES
export const isFigureSet = (s: string): s is FigureSet => Object.hasOwn(FIGURES, s)

async function paint(set: FigureSet, name: string): Promise<Texture> {
  const answer = await fetch(`${import.meta.env.BASE_URL}pieces/${set}/${name}.svg`)
  if (!answer.ok) throw new Error(`The figure ${name} could not be loaded: ${answer.status}`)
  // the files give no size, without which some browsers draw nothing
  const text = (await answer.text()).replace(/<svg [^>]*>/, (tag) => tag.replace(/ (width|height)="[^"]*"/g, '').replace('<svg ', `<svg width="${SIZE}" height="${SIZE}" `))
  const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }))
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const c = document.createElement('canvas')
    c.width = c.height = SIZE
    inPage(c).drawImage(image, 0, 0, SIZE, SIZE)
    const t = new CanvasTexture(c)
    t.colorSpace = SRGBColorSpace
    t.anisotropy = 4
    return t
  } finally {
    URL.revokeObjectURL(url)
  }
}

const made = new Map<FigureSet, Promise<Figures>>()
/** The figures by colour and man, as `wn`; downloaded when first asked for, and again after a failure. */
export function figures(set: FigureSet): Promise<Figures> {
  let all = made.get(set)
  if (!all) {
    const names = ['w', 'b'].flatMap((c) => ['p', 'n', 'b', 'r', 'q', 'k'].map((t) => c + t))
    all = Promise.all(names.map(async (n) => [n, await paint(set, n[0] + n[1].toUpperCase())] as const)).then((painted) => new Map(painted))
    made.set(set, all)
    all.catch(() => made.delete(set))
  }
  return all
}
