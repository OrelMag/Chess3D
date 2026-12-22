/**
 * The light go board as it lived two phone runs of ten minutes (`&first` of the site's test), kept as it was: the board
 * of a game (`live.ts`) grew out of it, and died from chess where this one was never tried. For telling the two apart
 * only (docs/iphone-gpu.md); it goes once that is known.
 */
import { ACESFilmicToneMapping, BasicShadowMap, DirectionalLight, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, TextureLoader, WebGLRenderer, type Texture } from 'three'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import type { Go } from '../go'
import { BACKDROPS } from './backdrop'
import { Goban } from './goban'
import { every, type Drawn } from './light'
import { ROOMS } from './rooms'
import { installShadows, SHADOW_FAR, SHADOW_HALF, SHADOW_NEAR, WHOLE_WINDOW } from './shadow'

/** the pixels of the board's picture to a unit of the board, some 1200 across: half the stage's on a phone */
const FINE = 150
/** the view turns for this long, then stands still for as long, in milliseconds */
const TURNING = 10_000

export class FirstBoard implements Drawn {
  readonly canvas = document.createElement('canvas')
  private goban: Goban
  private count: { frames: number }
  get frames() {
    return this.count.frames
  }

  static async open() {
    const from = `${import.meta.env.BASE_URL}textures/`
    const [maple, room] = await Promise.all([new TextureLoader().loadAsync(`${from}white_maple_veneer_color.webp`), new HDRLoader().loadAsync(from + ROOMS.day.file)])
    return new FirstBoard(maple, room)
  }

  private constructor(maple: Texture, hdr: Texture) {
    this.canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%'
    document.body.append(this.canvas)
    installShadows(true)
    const r = new WebGLRenderer({ canvas: this.canvas, antialias: true, stencil: false })
    r.toneMapping = ACESFilmicToneMapping
    r.toneMappingExposure = ROOMS.day.exposure
    r.shadowMap.enabled = true
    r.shadowMap.type = BasicShadowMap
    r.shadowMap.autoUpdate = false
    r.setPixelRatio(Math.min(devicePixelRatio, 1.75))
    r.setSize(innerWidth, innerHeight, false)

    const scene = new Scene()
    scene.background = BACKDROPS.blue.colour
    const pmrem = new PMREMGenerator(r)
    scene.environment = pmrem.fromEquirectangular(hdr).texture
    scene.environmentIntensity = ROOMS.day.glow
    scene.environmentRotation.y = ROOMS.day.turn
    pmrem.dispose()
    hdr.dispose()
    const light = new DirectionalLight(ROOMS.day.colour, ROOMS.day.strength)
    light.position.copy(ROOMS.day.from)
    light.castShadow = true
    light.shadow.mapSize.setScalar(1024)
    Object.assign(light.shadow.camera, { left: -SHADOW_HALF, right: SHADOW_HALF, top: SHADOW_HALF, bottom: -SHADOW_HALF, near: SHADOW_NEAR, far: SHADOW_FAR })
    light.shadow.bias = -0.0006
    light.shadow.normalBias = 0.024
    light.shadow.radius = WHOLE_WINDOW
    const goban = (this.goban = new Goban(maple, FINE, 4))
    const tall = innerWidth < innerHeight
    goban.placeBowls(tall)
    const table = new Mesh(new PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: BACKDROPS.blue.colour!, roughness: 0.9 }))
    table.position.y = -goban.half.h
    table.receiveShadow = true
    scene.add(light, goban.group, table)
    // the pictures of the wood are on the card once drawn, and the page need not keep a second copy
    goban.group.traverse((o) => {
      const { material } = o as Mesh
      for (const m of material ? [material].flat() : []) {
        const { map } = m as MeshStandardMaterial
        if (map?.image instanceof HTMLCanvasElement) map.onUpdate = () => ((map.image as HTMLCanvasElement).width = (map.image as HTMLCanvasElement).height = 0)
      }
    })

    const camera = new PerspectiveCamera(32, innerWidth / innerHeight, 1, 100)
    const half = Math.tan((camera.fov * Math.PI) / 360)
    const { x, z } = goban.half
    // the board's corners stay in the picture however it is turned
    const far = Math.hypot(x, z) / (half * Math.min(1, camera.aspect)) + 1
    let turned = 0
    let last = 0
    let drawn = false
    this.count = every((ms) => {
      const turning = Math.floor(ms / TURNING) % 2 === 0
      // a pause of the page is not a jump of the view
      if (turning) turned += Math.min(50, ms - last)
      last = ms
      const moved = goban.update(performance.now())
      if (drawn && !turning && !moved) return false
      drawn = true
      if (moved) r.shadowMap.needsUpdate = true
      goban.shade()
      const a = 0.6 * Math.sin(turned / 2500)
      camera.position.set(Math.sin(a) * far * 0.45, far * 0.9, Math.cos(a) * far * 0.45)
      camera.lookAt(0, 0, 0)
      r.render(scene, camera)
    })
    r.shadowMap.needsUpdate = true
  }

  show(g: Go) {
    this.goban.show({ size: g.size, board: g.board, last: g.last, dead: new Set(), owner: null, taken: g.taken }, performance.now(), true, true)
  }
}
