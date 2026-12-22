/**
 * The 3D scene taken down altogether while the go network reads on an iPhone's card, and set up again after: a still
 * picture of it stands in its place meanwhile. Nothing is left on the card but the empty context (`Stage.pack`), and
 * the canvases the boards are painted in are kept as compressed pictures. So far only the site's test does this
 * (`&cycle`), to find out whether the 3D board can stand beside the network after all (docs/iphone-gpu.md).
 */
import { Texture, type Material, type Object3D } from 'three'
import type { Table } from './table'

/** every canvas a thing in the scene wears, with the textures made from it; `shown` tells those in sight */
function canvases(table: Table) {
  const found = new Map<HTMLCanvasElement, { textures: Set<Texture>; shown: boolean }>()
  const look = (o: Object3D, shown: boolean) => {
    const m = (o as Object3D & { material?: Material | Material[] }).material
    for (const material of m ? [m].flat() : []) {
      const uniforms = (material as Material & { uniforms?: Record<string, { value: unknown }> }).uniforms ?? {}
      for (const t of [...Object.values(material), ...Object.values(uniforms).map((u) => u?.value)]) {
        if (!(t instanceof Texture) || !(t.image instanceof HTMLCanvasElement)) continue
        const kept = found.get(t.image) ?? { textures: new Set<Texture>(), shown: false }
        kept.textures.add(t)
        kept.shown ||= shown
        found.set(t.image, kept)
      }
    }
  }
  table.stage.scene.traverse((o) => look(o, false))
  table.stage.scene.traverseVisible((o) => look(o, true))
  return found
}

export class Pack {
  private still = new Image()
  private address = ''
  /** the canvases emptied, each with its picture; those out of sight have none, and stay empty */
  private kept = new Map<HTMLCanvasElement, { textures: Set<Texture>; w: number; h: number; blob: Blob | null }>()
  /** pictures already compressed, as a board is painted once and packed at every turn */
  private pressed = new Map<HTMLCanvasElement, { version: number; blob: Blob }>()
  constructor(private table: Table) {
    this.still.alt = ''
    this.still.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none'
  }

  async away() {
    const { stage } = this.table
    const picture = await stage.still()
    const address = URL.createObjectURL(picture)
    this.still.src = address
    await this.still.decode()
    stage.renderer.domElement.after(this.still)
    if (this.address) URL.revokeObjectURL(this.address)
    this.address = address
    for (const [canvas, { textures, shown }] of canvases(this.table)) {
      if (!canvas.width || !canvas.height) continue
      const version = Math.max(...[...textures].map((t) => t.version))
      let blob = this.pressed.get(canvas)?.version === version ? this.pressed.get(canvas)!.blob : null
      if (shown && !blob) blob = await new Promise<Blob | null>((done) => canvas.toBlob(done))
      if (shown && !blob) continue // it could not be kept, so it stays as it is
      this.kept.set(canvas, { textures, w: canvas.width, h: canvas.height, blob })
    }
    stage.pack()
    for (const canvas of this.kept.keys()) canvas.width = canvas.height = 0
  }

  async back() {
    for (const [canvas, { textures, w, h, blob }] of this.kept) {
      if (!blob) continue
      const picture = await createImageBitmap(blob)
      canvas.width = w
      canvas.height = h
      canvas.getContext('2d')!.drawImage(picture, 0, 0)
      picture.close()
      for (const t of textures) t.needsUpdate = true
      this.pressed.set(canvas, { version: Math.max(...[...textures].map((t) => t.version)), blob })
      this.kept.delete(canvas)
    }
    this.table.stage.unpack()
    // the still picture goes once the scene has been drawn beneath it
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame)
    this.still.remove()
  }
}
