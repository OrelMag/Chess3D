/**
 * Camera, light and picture.
 *
 * While something moves, each frame stands alone: multisampled, with filtered shadows.
 * Once the scene is still, frames are accumulated.  Each one shifts the pixel grid,
 * the point on the lens and the point on the window a little, and their average is
 * what a camera would record: shadows that soften with distance, a shallow depth of
 * field and edges without stairs.  After enough samples nothing is drawn at all.
 */
import {
  ACESFilmicToneMapping,
  DirectionalLight,
  EquirectangularReflectionMapping,
  FloatType,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  NearestFilter,
  OrthographicCamera,
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
  type Texture,
} from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { Board } from './board'

const SAMPLES = 160
const ABOVE = new Plane(new Vector3(0, 1, 0), 0)
/** lens radius as a share of the viewing distance */
const LENS = 0.0024
const WINDOW = 0.13
const VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'

const halton = (i: number, base: number) => {
  let f = 1
  let r = 0
  while (i > 0) {
    f /= base
    r += f * (i % base)
    i = Math.floor(i / base)
  }
  return r
}
const disc = (i: number, b1: number, b2: number): [number, number] => {
  const r = Math.sqrt(halton(i, b1))
  const a = 2 * Math.PI * halton(i, b2)
  return [r * Math.cos(a), r * Math.sin(a)]
}

export class Stage {
  readonly scene = new Scene()
  readonly camera = new PerspectiveCamera(30, 1, 0.5, 120)
  readonly renderer: WebGLRenderer
  readonly controls: OrbitControls
  private board?: Board
  private light = new DirectionalLight(0xffeed6, 3.5)
  private sunAt = new Vector3(-7.2, 9.2, -5.2)
  private frame: WebGLRenderTarget
  private mirror: WebGLRenderTarget
  private history: [WebGLRenderTarget, WebGLRenderTarget]
  private quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private quad = new Mesh(new PlaneGeometry(2, 2))
  private blend = new ShaderMaterial({
    uniforms: { fresh: { value: null }, old: { value: null }, share: { value: 1 } },
    vertexShader: VERTEX,
    fragmentShader:
      'uniform sampler2D fresh, old; uniform float share; varying vec2 vUv; void main() { gl_FragColor = vec4(mix(texture2D(old, vUv).rgb, min(texture2D(fresh, vUv).rgb, vec3(24.0)), share), 1.0); }',
    depthTest: false,
    depthWrite: false,
  })
  private develop = new ShaderMaterial({
    uniforms: { picture: { value: null }, aspect: { value: 1 } },
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `
      uniform sampler2D picture; uniform float aspect; varying vec2 vUv;
      float noise(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      void main() {
        vec3 c = texture2D(picture, vUv).rgb;
        vec2 d = (vUv - 0.5) * vec2(min(aspect, 1.6), 1.0);
        c *= 1.0 - 0.42 * smoothstep(0.25, 1.0, dot(d, d) * 1.9);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += (noise(gl_FragCoord.xy) - 0.5) / 255.0;
      }`,
    depthTest: false,
    depthWrite: false,
  })
  private samples = 0
  private scale: number
  private slow = 0
  private last = 0
  private glide: { from: Vector3; to: Vector3; start: number; length: number } | null = null
  private shadowsStale = true
  readonly modest: boolean
  /** CSS pixels at the right covered by the panel; the board is centred in the rest */
  inset: () => number = () => 0

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false })
    const r = this.renderer
    this.modest = matchMedia('(pointer: coarse)').matches || r.capabilities.maxTextureSize < 8192
    this.scale = Math.min(devicePixelRatio, this.modest ? 1.75 : 2)
    r.toneMapping = ACESFilmicToneMapping
    r.toneMappingExposure = 1.06
    r.outputColorSpace = SRGBColorSpace
    r.shadowMap.enabled = true
    r.shadowMap.type = PCFShadowMap
    r.shadowMap.autoUpdate = false
    r.info.autoReset = true

    const float = r.extensions.has('EXT_color_buffer_float') ? FloatType : HalfFloatType
    this.frame = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4, minFilter: LinearFilter, magFilter: LinearFilter })
    this.mirror = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: this.modest ? 0 : 4, generateMipmaps: true, minFilter: LinearMipmapLinearFilter })
    const accumulation = () => new WebGLRenderTarget(1, 1, { type: float, depthBuffer: false, minFilter: NearestFilter, magFilter: NearestFilter })
    this.history = [accumulation(), accumulation()]
    this.quad.frustumCulled = false

    this.light.castShadow = true
    this.light.position.copy(this.sunAt)
    this.light.shadow.mapSize.setScalar(this.modest ? 2048 : 4096)
    Object.assign(this.light.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 32 })
    this.light.shadow.bias = -0.0004
    this.light.shadow.normalBias = 0.012
    this.scene.add(this.light, this.light.target)

    this.controls = new OrbitControls(this.camera, canvas)
    Object.assign(this.controls, {
      enableDamping: true,
      dampingFactor: 0.07,
      enablePan: false,
      minDistance: 7,
      maxDistance: 44,
      minPolarAngle: 0.02,
      maxPolarAngle: 1.42,
      rotateSpeed: 0.6,
    })
    this.controls.target.set(0, 0, 0)
    this.controls.addEventListener('change', () => this.refresh())
    this.controls.addEventListener('start', () => (this.glide = null))
    new ResizeObserver(() => this.resize()).observe(canvas)
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault())
    canvas.addEventListener('webglcontextrestored', () => ((this.shadowsStale = true), this.refresh()))
  }

  setRoom(hdr: Texture) {
    hdr.mapping = EquirectangularReflectionMapping
    const pmrem = new PMREMGenerator(this.renderer)
    this.scene.environment = pmrem.fromEquirectangular(hdr).texture
    pmrem.dispose()
    this.scene.background = hdr
    this.scene.backgroundBlurriness = 0.045
    this.scene.backgroundIntensity = 0.5
    this.scene.environmentIntensity = 0.55
    // turn the room so that its tall window stands where the key light comes from
    const turn = Math.PI * 0.25 - Math.atan2(this.sunAt.z, this.sunAt.x)
    this.scene.environmentRotation.y = this.scene.backgroundRotation.y = turn
  }

  setBoard(board: Board) {
    this.board = board
    this.scene.add(board.mesh, board.table)
    board.mirror.map.value = this.mirror.texture
    board.mirror.on.value = 1
  }

  /** Call when anything other than the camera changed. */
  disturb() {
    this.shadowsStale = true
    this.refresh()
  }
  private refresh() {
    this.samples = 0
  }

  /** Distance at which the whole board fits the window. */
  private fit(polar: number): number {
    const c = this.camera.clone()
    const wide = this.camera.aspect > 1.25 ? 6 : 4.9 // room for the captured men, if there is any
    const corners = [[-wide, 0, 4.9], [wide, 0, 4.9], [-4.9, 0, -4.9], [4.9, 0, -4.9], [-3.5, 1.75, -3.5], [3.5, 1.75, -3.5]].map((p) => new Vector3(...p))
    let [near, far] = [6, 60]
    for (let i = 0; i < 24; i++) {
      const d = (near + far) / 2
      c.position.setFromSphericalCoords(d, polar, 0)
      c.lookAt(0, 0, 0)
      c.updateMatrixWorld()
      const fits = corners.every((p) => {
        const q = p.clone().project(c)
        return q.x > -0.96 && q.x < 0.96 - (2 * this.inset()) / this.renderer.domElement.clientWidth && Math.abs(q.y) < 0.9
      })
      if (fits) far = d
      else near = d
    }
    return far
  }

  view(side: 'w' | 'b', kind: 'seat' | 'top', now: number, animate = true) {
    const polar = kind === 'top' ? 0.03 : this.camera.aspect < 0.8 ? 0.6 : 0.9
    const azimuth = side === 'w' ? 0 : Math.PI
    const to = new Vector3(this.fit(polar), polar, azimuth)
    if (!animate) {
      this.glide = null
      return this.place(to)
    }
    const from = new Vector3(this.controls.getDistance(), this.controls.getPolarAngle(), this.controls.getAzimuthalAngle())
    while (to.z - from.z > Math.PI) to.z -= 2 * Math.PI
    while (to.z - from.z < -Math.PI) to.z += 2 * Math.PI
    this.glide = { from, to, start: now, length: 900 }
  }
  private place({ x: distance, y: polar, z: azimuth }: Vector3) {
    this.camera.position.setFromSphericalCoords(distance, polar, azimuth).add(this.controls.target)
    this.controls.update()
    this.refresh()
  }

  resize() {
    const canvas = this.renderer.domElement
    const { clientWidth: w, clientHeight: h } = canvas
    if (!w || !h) return
    const before = this.camera.aspect
    this.renderer.setPixelRatio(this.scale)
    this.renderer.setSize(w, h, false)
    const size = this.renderer.getDrawingBufferSize(new Vector2())
    this.frame.setSize(size.x, size.y)
    this.history.forEach((t) => t.setSize(size.x, size.y))
    this.mirror.setSize(size.x >> 1, size.y >> 1)
    this.camera.aspect = w / h
    this.aim(0, 0)
    this.develop.uniforms.aspect.value = w / h
    if (Math.abs(before - this.camera.aspect) > 0.15) {
      const polar = this.controls.getPolarAngle()
      this.place(new Vector3(this.fit(polar), polar, this.controls.getAzimuthalAngle()))
    }
    this.refresh()
  }

  /** Points the film: shifted for the panel, and by a fraction of a pixel (dx, dy). */
  private aim(dx: number, dy: number) {
    const { x: w, y: h } = this.renderer.getDrawingBufferSize(new Vector2())
    this.camera.setViewOffset(w, h, (this.inset() / 2) * this.renderer.getPixelRatio() + dx, dy, w, h)
  }

  private pass(material: ShaderMaterial, target: WebGLRenderTarget | null) {
    this.quad.material = material
    this.renderer.setRenderTarget(target)
    this.renderer.render(this.quad, this.quadCamera)
  }

  /** Draws the men upside down beneath the board, for the lacquer to show. */
  private reflect() {
    const board = this.board
    if (!board) return
    const c = this.camera.clone()
    // reflecting the world instead of the camera keeps the winding; cameras copy well
    const flip = new Matrix4().makeScale(1, -1, 1)
    const e = new Vector3()
    const t = new Vector3()
    this.camera.getWorldDirection(t).add(e.copy(this.camera.position))
    c.position.copy(e).applyMatrix4(flip)
    c.up.set(0, 1, 0).applyQuaternion(this.camera.quaternion).applyMatrix4(flip)
    c.lookAt(t.applyMatrix4(flip))
    c.updateMatrixWorld()
    c.projectionMatrix.copy(this.camera.projectionMatrix)
    // seen from below, left and right change places
    c.projectionMatrix.elements[8] *= -1
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
    board.mirror.matrix.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse)

    const { background } = this.scene
    this.scene.background = null
    board.mesh.visible = board.table.visible = false
    this.renderer.clippingPlanes = [ABOVE]
    this.renderer.setRenderTarget(this.mirror)
    this.renderer.setClearColor(0, 0)
    this.renderer.clear()
    this.renderer.render(this.scene, c)
    this.renderer.clippingPlanes = []
    board.mesh.visible = board.table.visible = true
    this.scene.background = background
  }

  private shoot(now: number) {
    const r = this.renderer
    const still = this.samples > 0
    const n = this.samples
    const eye = this.camera.position.clone()
    if (still) {
      this.aim(halton(n, 2) - 0.5, halton(n, 3) - 0.5)
      // slide over the lens and shear the view so that the focal plane stays put
      const [dx, dy] = disc(n, 5, 7).map((v) => v * LENS * this.controls.getDistance())
      const focus = this.controls.getDistance() * 0.985
      this.camera.translateX(dx)
      this.camera.translateY(dy)
      const p = this.camera.projectionMatrix.elements
      p[8] -= (p[0] * dx) / focus
      p[9] -= (p[5] * dy) / focus
      this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert()
      const [lx, ly] = disc(n, 2, 3)
      const side = new Vector3(0, 1, 0).cross(this.sunAt).normalize()
      const up = this.sunAt.clone().cross(side).normalize()
      const reach = this.sunAt.length() * WINDOW
      this.light.position.copy(this.sunAt).addScaledVector(side, lx * reach * 0.8).addScaledVector(up, ly * reach * 1.2)
      this.light.shadow.radius = 1.2
      r.shadowMap.needsUpdate = true
    } else {
      this.light.position.copy(this.sunAt)
      this.light.shadow.radius = 5
      r.shadowMap.needsUpdate = this.shadowsStale || this.last === 0
      this.shadowsStale = false
    }
    this.camera.updateMatrixWorld()
    this.reflect()
    r.setRenderTarget(this.frame)
    r.render(this.scene, this.camera)
    if (still) {
      this.camera.position.copy(eye)
      this.aim(0, 0)
      this.camera.updateMatrixWorld()
      this.shadowsStale = true
    }

    const [older, newer] = this.history
    this.blend.uniforms.fresh.value = this.frame.texture
    this.blend.uniforms.old.value = older.texture
    // the first few jittered frames fade in over the moving picture instead of replacing it
    this.blend.uniforms.share.value = still ? 1 / n : 1
    if (n === 1) this.blend.uniforms.share.value = 0.5
    this.pass(this.blend, newer)
    this.history.reverse()
    this.develop.uniforms.picture.value = newer.texture
    this.pass(this.develop, null)
    this.samples++
    this.last = now
  }

  /** One display frame. `busy` says the pieces are moving. */
  tick(now: number, busy: boolean) {
    if (this.glide) {
      const t = Math.min(1, (now - this.glide.start) / this.glide.length)
      const k = t * t * (3 - 2 * t)
      this.place(new Vector3().lerpVectors(this.glide.from, this.glide.to, k))
      if (t === 1) this.glide = null
    } else this.controls.update()
    if (busy) this.disturb()
    if (this.samples > SAMPLES) return
    const interval = now - this.last
    const moving = this.samples === 0
    this.shoot(now)
    // a machine that cannot keep up while things move gets fewer pixels
    if (moving && interval < 200) {
      this.slow = interval > 30 ? this.slow + 1 : Math.max(0, this.slow - 0.5)
      if (this.slow > 24 && this.scale > 0.8) {
        this.slow = 0
        this.scale = Math.max(0.8, this.scale * 0.8)
        this.resize()
      }
    }
  }

  get settled(): boolean {
    return this.samples > SAMPLES
  }
}
