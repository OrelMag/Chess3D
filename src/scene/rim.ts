/**
 * The letters and numbers of the chess board in 2D: along the bottom and the left of the page only, and upright for
 * whoever sits at the near side. A real board has them twice, the far ones upside down.
 */
import { CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three'
import { FRAME } from './layout'

/** pixels to a square */
const FINE = 192

export class Rim {
  readonly group = new Group()
  private strips: { c: HTMLCanvasElement; map: CanvasTexture; down: boolean }[] = []
  private drawn = ''
  constructor() {
    this.group.visible = false
    for (const down of [false, true]) {
      const [w, h] = down ? [FRAME, 8] : [8, FRAME]
      const c = document.createElement('canvas')
      ;[c.width, c.height] = [w * FINE, h * FINE]
      const map = new CanvasTexture(c)
      map.colorSpace = SRGBColorSpace
      map.anisotropy = 4
      const mesh = new Mesh(new PlaneGeometry(w, h).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map, transparent: true, depthWrite: false }))
      mesh.position.set(down ? -4 - FRAME / 2 : 0, 0.004, down ? 0 : 4 + FRAME / 2)
      this.group.add(mesh)
      this.strips.push({ c, map, down })
    }
  }
  /** Writes them for the side at the bottom of the page, in a colour given as red, green and blue; says whether they changed. */
  write(side: 'w' | 'b', colour: string): boolean {
    const key = side + colour
    if (key === this.drawn) return false
    this.drawn = key
    this.group.rotation.y = side === 'w' ? 0 : Math.PI
    for (const { c, map, down } of this.strips) {
      const g = c.getContext('2d')!
      g.clearRect(0, 0, c.width, c.height)
      g.fillStyle = `rgb(${colour})`
      g.font = `600 ${0.27 * FINE}px "Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      for (let i = 0; i < 8; i++) {
        const along = (i + 0.5) * FINE
        if (down) g.fillText(String(side === 'w' ? 8 - i : i + 1), c.width / 2, along)
        else g.fillText('abcdefgh'[side === 'w' ? i : 7 - i], along, c.height / 2)
      }
      map.needsUpdate = true
    }
    return true
  }
}
