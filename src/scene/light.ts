/**
 * Two pictures drawn beside the go network by the site's test (`sitetest.ts`), to find out on an iPhone whether a 3D
 * board can stand beside it at all (docs/iphone-gpu.md). Neither page ever makes the site's own scene.
 *
 * `spin` is as little as WebGL can do: a triangle turning on a small canvas. A page that dies with it dies of WebGL and
 * WebGPU being used together. `LightBoard` is a go board as light as one that still looks 3D can be: one picture for
 * the wood, one small shadow map, the browser's own smoothing of edges, and none of the stage's averaging, mirror and
 * half-float pictures. A page that lives with the first and dies with the second dies of the second's weight.
 *
 * `RealBoard` is the board a game would have: the site's own board, stones and bowls (`Goban`), in the light of its
 * room and with its soft shadow, drawn by a renderer as light as the second's, and only when something changes.
 */
import {
  ACESFilmicToneMapping,
  BasicShadowMap,
  BoxGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  TextureLoader,
  WebGLRenderer,
  type Texture,
} from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { Go } from '../go'
import { BACKDROPS } from './backdrop'
import { ACROSS, ALONG, Goban, gobanSize } from './goban'
import { STONE } from './pile'
import { ROOMS } from './rooms'
import { installShadows, SHADOW_FAR, SHADOW_HALF, SHADOW_NEAR, WHOLE_WINDOW } from './shadow'

/** something drawn at every frame, with the frames counted: a page that stood still would prove nothing */
export interface Drawn {
  canvas: HTMLCanvasElement
  readonly frames: number
  show(go: Go): void
}

/** Draws at every frame the browser gives; a frame `draw` left out, by saying false, is not counted. */
function every(draw: (ms: number) => void | false) {
  const count = { frames: 0 }
  const frame = (ms: number) => {
    requestAnimationFrame(frame)
    if (draw(ms) !== false) count.frames++
  }
  requestAnimationFrame(frame)
  return count
}

export function spin(): Drawn {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  canvas.style.cssText = 'position:fixed;left:50%;bottom:40px;width:128px;height:128px;margin-left:-64px'
  document.body.append(canvas)
  const gl = canvas.getContext('webgl2')
  if (!gl) throw new Error('There is no WebGL 2')
  const program = gl.createProgram()
  for (const [type, text] of [
    [gl.VERTEX_SHADER, '#version 300 es\nuniform float a;void main(){float t=a+float(gl_VertexID)*2.0944;gl_Position=vec4(cos(t)*.9,sin(t)*.9,0,1);}'],
    [gl.FRAGMENT_SHADER, '#version 300 es\nprecision mediump float;out vec4 c;void main(){c=vec4(.86,.68,.38,1);}'],
  ] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, text)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('The triangle could not be made')
  gl.useProgram(program)
  const angle = gl.getUniformLocation(program, 'a')
  const count = every((ms) => {
    gl.clearColor(0.1, 0.07, 0.05, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform1f(angle, ms / 700)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  })
  return { canvas, show: () => undefined, get frames() { return count.frames } }
}

const N = 19
/** the board's thickness */
const DEEP = 0.7

/** The top of the board, 1024 pixels wide: a warm wood with a straight grain, the lines and the star points. */
function top(): CanvasTexture {
  const { w, d } = gobanSize(N)
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = Math.round((1024 * d) / w)
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.fillStyle = '#dfb16a'
  g.fillRect(0, 0, c.width, c.height)
  for (let x = 0; x < c.width; x += 5) {
    g.fillStyle = `rgba(140, 84, 34, ${0.05 + 0.07 * Math.abs(Math.sin(x * 12.9898))})`
    g.fillRect(x, 0, 2, c.height)
  }
  const px = c.width / w
  const at = (i: number, step: number, side: number) => (side / 2 + (i - (N - 1) / 2) * step) * px
  g.fillStyle = 'rgba(18, 12, 8, 0.9)'
  for (let i = 0; i < N; i++) {
    g.fillRect(at(i, ACROSS, w) - 0.75, at(0, ALONG, d), 1.5, at(N - 1, ALONG, d) - at(0, ALONG, d))
    g.fillRect(at(0, ACROSS, w), at(i, ALONG, d) - 0.75, at(N - 1, ACROSS, w) - at(0, ACROSS, w), 1.5)
  }
  for (const x of [3, 9, 15])
    for (const y of [3, 9, 15]) {
      g.beginPath()
      g.arc(at(x, ACROSS, w), at(y, ALONG, d), 4.5, 0, 7)
      g.fill()
    }
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 4
  // the card has it now, and the page need not keep a second copy
  t.onUpdate = () => (c.width = c.height = 0)
  return t
}

export class LightBoard implements Drawn {
  readonly canvas = document.createElement('canvas')
  private renderer: WebGLRenderer
  private scene = new Scene()
  private camera = new PerspectiveCamera(32, 1, 1, 100)
  private stones: Record<'b' | 'w', InstancedMesh>
  private count: { frames: number }
  get frames() {
    return this.count.frames
  }

  constructor() {
    this.canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%'
    document.body.append(this.canvas)
    const r = (this.renderer = new WebGLRenderer({ canvas: this.canvas, antialias: true, stencil: false }))
    r.toneMapping = ACESFilmicToneMapping
    r.shadowMap.enabled = true
    r.shadowMap.type = PCFShadowMap
    // drawn again only when a stone is played: the light stands still
    r.shadowMap.autoUpdate = false
    r.setPixelRatio(Math.min(devicePixelRatio, 1.75))
    r.setSize(innerWidth, innerHeight, false)
    this.scene.background = new Color('#2a1d14')
    const room = new RoomEnvironment()
    const pmrem = new PMREMGenerator(r)
    this.scene.environment = pmrem.fromScene(room, 0.04).texture
    this.scene.environmentIntensity = 0.45
    room.dispose()
    pmrem.dispose()

    const { w, d } = gobanSize(N)
    const light = new DirectionalLight('#fff1dc', 2.6)
    light.position.set(-7, 12, -5)
    light.castShadow = true
    light.shadow.mapSize.setScalar(1024)
    Object.assign(light.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 2, far: 30 })
    light.shadow.normalBias = 0.02
    this.scene.add(light)
    const wood = new MeshStandardMaterial({ color: '#c8954f', roughness: 0.55 })
    const face = new MeshStandardMaterial({ map: top(), roughness: 0.5 })
    const block = new Mesh(new BoxGeometry(w, DEEP, d), [wood, wood, face, wood, wood, wood])
    block.position.y = -DEEP / 2
    const table = new Mesh(new PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: '#5a3c28', roughness: 0.7 }))
    table.position.y = -DEEP
    for (const m of [block, table]) m.castShadow = m.receiveShadow = true
    this.scene.add(block, table)
    const stones = (c: 'b' | 'w', color: string, roughness: number) => {
      const { d, h } = STONE[c]
      const m = new InstancedMesh(new SphereGeometry(1, 24, 12).scale(d / 2, h / 2, d / 2).translate(0, h / 2, 0), new MeshStandardMaterial({ color, roughness }), N * N)
      m.count = 0
      m.castShadow = m.receiveShadow = true
      m.frustumCulled = false
      this.scene.add(m)
      return m
    }
    this.stones = { b: stones('b', '#17181a', 0.42), w: stones('w', '#eeeae0', 0.28) }

    // far enough that the whole board is in the picture, upright or not, whichever way it is turned
    this.camera.aspect = innerWidth / innerHeight
    this.camera.updateProjectionMatrix()
    const half = Math.tan((this.camera.fov * Math.PI) / 360)
    const far = Math.hypot(w, d) / 2 / (half * Math.min(1, this.camera.aspect)) + 1
    r.shadowMap.needsUpdate = true
    this.count = every((ms) => {
      // as a player turning the board without a pause, the most a game would ask
      const a = 0.6 * Math.sin(ms / 4000)
      this.camera.position.set(Math.sin(a) * far * 0.6, far * 0.8, Math.cos(a) * far * 0.6)
      this.camera.lookAt(0, 0, 0)
      r.render(this.scene, this.camera)
    })
  }

  show({ board }: Go) {
    const at = new Matrix4()
    const counts = { b: 0, w: 0 }
    for (let p = 0; p < N * N; p++) {
      if (!board[p]) continue
      const c = board[p] === 1 ? 'b' : 'w'
      at.makeTranslation(((p % N) - (N - 1) / 2) * ACROSS, 0, (Math.floor(p / N) - (N - 1) / 2) * ALONG)
      this.stones[c].setMatrixAt(counts[c]++, at)
    }
    for (const c of ['b', 'w'] as const) {
      this.stones[c].count = counts[c]
      this.stones[c].instanceMatrix.needsUpdate = true
    }
    this.renderer.shadowMap.needsUpdate = true
  }
}

/** the pixels of the board's picture to a unit of the board, some 1200 across: half the stage's on a phone */
const FINE = 150
/** the view turns for this long, then stands still for as long, in milliseconds */
const TURNING = 10_000

export class RealBoard implements Drawn {
  readonly canvas = document.createElement('canvas')
  private goban: Goban
  private count: { frames: number }
  get frames() {
    return this.count.frames
  }

  static async open() {
    const from = `${import.meta.env.BASE_URL}textures/`
    const [maple, room] = await Promise.all([new TextureLoader().loadAsync(`${from}white_maple_veneer_color.webp`), new HDRLoader().loadAsync(from + ROOMS.day.file)])
    return new RealBoard(maple, room)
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
