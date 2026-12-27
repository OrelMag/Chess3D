/**
 * The letters and numbers around a board in 2D, upright for whoever sits at the near side. On a real board the far ones
 * are turned to the player there, and so upside down on the page. They lie on four strips just over the frame.
 */
import { CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three'
import { sharpen } from './fine'
import { inPage } from './slab'

/** pixels to a unit */
const FINE = 200

export interface Lettering {
  /** half the width and depth of the board, and the width of the strip along its edge */
  x: number
  z: number
  band: number
  /** what is written, and where on the board */
  labels: [text: string, x: number, z: number][]
  /** the height of the letters */
  high: number
  colour: string
}

export class Rim {
  readonly group = new Group()
  private drawn = ''
  constructor() {
    this.group.visible = false
  }
  /** Writes them for the side at the bottom of the page; `key` names the lettering. Says whether anything changed. */
  write(key: string, side: 'w' | 'b', of: () => Lettering): boolean {
    if (key + side === this.drawn) return false
    this.drawn = key + side
    this.clear()
    const { x, z, band, labels, high, colour } = of()
    const turn = side === 'w' ? 1 : -1
    this.group.rotation.y = side === 'w' ? 0 : Math.PI
    for (const [cx, cz, w, h] of [[0, z - band / 2, 2 * x, band], [0, band / 2 - z, 2 * x, band], [band / 2 - x, 0, band, 2 * z], [x - band / 2, 0, band, 2 * z]]) {
      const here = labels.map(([text, u, v]) => [text, u * turn - cx, v * turn - cz] as const).filter(([, u, v]) => Math.abs(u) < w / 2 && Math.abs(v) < h / 2)
      if (!here.length) continue
      const c = document.createElement('canvas')
      ;[c.width, c.height] = [Math.round(w * FINE), Math.round(h * FINE)]
      const g = inPage(c)
      g.fillStyle = colour
      g.font = `600 ${high * FINE}px "Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      for (const [text, u, v] of here) g.fillText(text, (u + w / 2) * FINE, (v + h / 2) * FINE)
      const map = new CanvasTexture(c)
      map.colorSpace = SRGBColorSpace
      map.anisotropy = 4
      const mesh = new Mesh(new PlaneGeometry(w, h).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map, transparent: true, depthWrite: false }))
      mesh.material.onBeforeCompile = sharpen
      mesh.position.set(cx, 0.004, cz)
      this.group.add(mesh)
    }
    return true
  }
  private clear() {
    for (const m of this.group.children as Mesh<PlaneGeometry, MeshBasicMaterial>[]) {
      m.geometry.dispose()
      m.material.map?.dispose()
      m.material.dispose()
    }
    this.group.clear()
  }
}
