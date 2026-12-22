/** What the board stands on.  Settings are built from this list; each surface is downloaded when it is first chosen. */
import { RepeatWrapping, SRGBColorSpace, TextureLoader, type Texture } from 'three'

export interface Surface {
  name: string
  /** `textures/surface_<file>_color.webp` and `_normal.webp`; none for the table that comes with the background */
  file?: string
  /** dyes the photograph: cloth is kept grey for this */
  tint: number
  /** its colour as it looks laid, for the settings, where the photograph has a colour of its own */
  sample?: string
  roughness: number
  /** times the photograph is laid across the table top */
  repeat: number
  /** depth of the weave or the grain */
  relief: number
}

export const SURFACES = {
  background: { name: 'As the background', tint: 0xffffff, roughness: 1, repeat: 4, relief: 1 },
  oak: { name: 'Dark oak', file: 'oak', tint: 0xa0805f, sample: '#4b3526', roughness: 0.5, repeat: 3, relief: 0.6 },
  baize: { name: 'Green baize', file: 'baize', tint: 0x3a7d48, roughness: 1, repeat: 14, relief: 1 },
  linen: { name: 'Linen', file: 'linen', tint: 0xd3c6ab, roughness: 1, repeat: 10, relief: 1 },
  stone: { name: 'Marble', file: 'stone', tint: 0x9c9a98, roughness: 0.3, repeat: 2, relief: 0.3 },
} satisfies Record<string, Surface>
export type SurfaceName = keyof typeof SURFACES
export const isSurface = (s: string): s is SurfaceName => Object.hasOwn(SURFACES, s)

export interface SurfaceMaps {
  map: Texture
  normal: Texture
}

const base = import.meta.env.BASE_URL
const loaded = new Map<string, Promise<SurfaceMaps>>()

/** Downloads a surface once; a failed download may be tried again. */
export function lay(surface: Surface, anisotropy: number): Promise<SurfaceMaps> {
  const file = surface.file!
  let maps = loaded.get(file)
  if (!maps) {
    const images = new TextureLoader().setPath(`${base}textures/`)
    maps = Promise.all([images.loadAsync(`surface_${file}_color.webp`), images.loadAsync(`surface_${file}_normal.webp`)]).then(([map, normal]) => {
      map.colorSpace = SRGBColorSpace
      for (const t of [map, normal]) {
        t.wrapS = t.wrapT = RepeatWrapping
        t.repeat.setScalar(surface.repeat)
        t.anisotropy = anisotropy
      }
      return { map, normal }
    })
    maps.catch(() => loaded.delete(file))
    loaded.set(file, maps)
  }
  return maps
}
