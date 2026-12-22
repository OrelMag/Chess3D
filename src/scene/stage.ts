/**
 * Camera, light and picture.
 *
 * While something moves, each frame stands alone: multisampled, with soft shadows.
 * Once the scene is still, frames are accumulated.  Each one shifts the pixel grid,
 * the point on the lens and the point on the window a little, and their average is
 * what a camera would record: shadows that soften with distance, edges without stairs
 * and, when asked for, a shallow depth of field.  After enough samples nothing is drawn at all.
 *
 * The first samples differ from one another, so they gather out of sight, and the
 * average fades in once it is steady.
 *
 * When something moves again the averaged picture is not thrown away.  If the camera
 * stands still, only what changes between moving frames is changed in it, so the rest
 * of the board stays exactly as it was.  If the camera moves, the last picture is
 * carried along with the surfaces it shows and renewed little by little.  What a piece
 * hid a moment ago is drawn afresh, or the piece would leave a trail.
 */
import {
  ACESFilmicToneMapping,
  BackSide,
  BasicShadowMap,
  DepthTexture,
  DirectionalLight,
  EquirectangularReflectionMapping,
  FloatType,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
  type Object3D,
  OrthographicCamera,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  PMREMGenerator,
  RedFormat,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Spherical,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
  type Texture,
} from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { Backdrop } from './backdrop'
import type { Board } from './board'
import type { Ground } from './ground'
import type { Room } from './rooms'
import { installShadows, SHADOW_FAR, SHADOW_HALF, SHADOW_NEAR, WHOLE_WINDOW, WINDOW } from './shadow'

const SAMPLES = 160
/** samples gathered before any are shown, and the number over which they fade in */
const HIDDEN = 20
const FADE_IN = 50
/** share of the last picture that each frame keeps while the camera moves slowly, and when it moves fast */
const KEEP = [0.82, 0.35]
const ABOVE = new Plane(new Vector3(0, 1, 0), 0)
/** lens radius as a share of the viewing distance */
const LENS = 0.0024
/** samples in a photograph */
const EXPOSURE = 256
/**
 * Most still samples drawn in one display frame, on a phone and elsewhere. One at a time, a shadow took over a second
 * to settle after every move, and longer on slow screens; a card with time to spare draws more, and the picture
 * settles in a fraction of that.
 */
const BURST = [3, 8]
/** a still frame that comes sooner than this, in milliseconds, leaves the card time for another sample; later, one fewer */
const QUICK = 20
const LATE = 28
/** distance in front of the camera, from a depth between 0 and 1 */
const DISTANCE = 'float away(float z, vec2 range) { return range.x * range.y / (range.y - z * (range.y - range.x)); }'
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

/** The textures a mesh's materials wear, uniforms included; pictures drawn into by the stage are not among them. */
function worn(o: Object3D): Texture[] {
  const found: Texture[] = []
  const { material } = o as Mesh
  for (const m of material ? (Array.isArray(material) ? material : [material]) : []) {
    const uniforms = (m as ShaderMaterial).uniforms ?? {}
    for (const v of [...Object.values(m), ...Object.values(uniforms).map((u) => u?.value)])
      if ((v as Texture | undefined)?.isTexture && !(v as { isRenderTargetTexture?: boolean }).isRenderTargetTexture) found.push(v as Texture)
  }
  return found
}
/** the most pixels a phone's picture of the chess board takes, unless 1.75 a point is more */
const PHONE_PIXELS = 2.3e6

export class Stage {
  readonly scene = new Scene()
  readonly camera = new PerspectiveCamera(30, 1, 0.5, 120)
  readonly renderer: WebGLRenderer
  readonly controls: OrbitControls
  private board?: Board
  /** the table the board stands on */
  private table?: Ground
  /** a plain background of a simple stage, tone-mapped as the table that runs into it is; three leaves a plain colour as it is */
  private dome?: Mesh
  private room: Texture | null = null
  /** how bright the room is behind the board */
  private behind = 1
  private ground = true
  private light = new DirectionalLight()
  private sunAt = new Vector3(0, 1, 0)
  private frame: WebGLRenderTarget
  /** the last picture drawn while something moved */
  private live: WebGLRenderTarget
  /** the frame that belonged to the picture at rest */
  private reference: WebGLRenderTarget
  private pictures: WebGLRenderTarget[]
  /** the picture on show, the last one drawn while something moved, and the one from before it moved */
  private shown: WebGLRenderTarget | null = null
  private base: WebGLRenderTarget | null = null
  private rest: WebGLRenderTarget | null = null
  /** world to screen, for the last moving frame */
  private seen = new Matrix4()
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
  private fade = new ShaderMaterial({
    uniforms: { base: { value: null }, still: { value: null }, calm: { value: 0 } },
    vertexShader: VERTEX,
    fragmentShader: 'uniform sampler2D base, still; uniform float calm; varying vec2 vUv; void main() { gl_FragColor = vec4(mix(texture2D(base, vUv).rgb, texture2D(still, vUv).rgb, calm), 1.0); }',
    depthTest: false,
    depthWrite: false,
  })
  /** the camera stands still: bring into the picture at rest only what differs between moving frames */
  private retouch = new ShaderMaterial({
    uniforms: { live: { value: null }, reference: { value: null }, rest: { value: null } },
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `
      uniform sampler2D live, reference, rest; varying vec2 vUv;
      float otherAt(ivec2 at) {
        at = clamp(at, ivec2(0), textureSize(live, 0) - 1);
        vec3 now = texelFetch(live, at, 0).rgb, was = texelFetch(reference, at, 0).rgb;
        vec3 part = abs(now - was) / (max(now, was) + 0.04);
        return smoothstep(0.04, 0.3, max(part.r, max(part.g, part.b)));
      }
      void main() {
        ivec2 at = ivec2(gl_FragCoord.xy);
        vec3 now = texelFetch(live, at, 0).rgb, was = texelFetch(reference, at, 0).rgb;
        // the picture at rest has softer edges than a moving frame, so what went away (the ring on the last stone)
        // leaves its blurred rim behind unless the pixels just beside a clear change are taken from the frame too
        float other = 0.0;
        for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++)
          if (abs(x) + abs(y) < 4) other = max(other, otherAt(at + ivec2(x, y)));
        gl_FragColor = vec4(mix(max(texture2D(rest, vUv).rgb + now - was, 0.0), now, other), 1.0);
      }`,
    depthTest: false,
    depthWrite: false,
  })
  /** how far away everything in the last frame was */
  private past: WebGLRenderTarget
  private measure = new ShaderMaterial({
    uniforms: { depth: { value: null }, range: { value: new Vector2() } },
    vertexShader: VERTEX,
    fragmentShader: `uniform highp sampler2D depth; uniform vec2 range; varying vec2 vUv; ${DISTANCE} void main() { gl_FragColor = vec4(away(texture2D(depth, vUv).r, range), 0.0, 0.0, 1.0); }`,
    depthTest: false,
    depthWrite: false,
  })
  /** the camera moves: carry the last picture along with the surfaces in it */
  private carry = new ShaderMaterial({
    uniforms: { live: { value: null }, depth: { value: null }, last: { value: null }, past: { value: null }, range: { value: new Vector2() }, way: { value: new Matrix4() }, keep: { value: new Vector2() } },
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `
      uniform sampler2D live, last, past; uniform highp sampler2D depth; uniform mat4 way; uniform vec2 range, keep; varying vec2 vUv;
      ${DISTANCE}
      // reading between pixels softens the picture a little each time; this curve does not let that add up
      vec3 crisp(vec2 uv) {
        vec2 size = vec2(textureSize(last, 0)), at = uv * size, mid = floor(at - 0.5) + 0.5, f = at - mid;
        vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f);
        vec2 w12 = w1 + w2, a = (mid - 1.0) / size, b = (mid + w2 / w12) / size, c = (mid + 2.0) / size;
        vec3 sum = texture2D(last, b).rgb * w12.x * w12.y + texture2D(last, vec2(a.x, b.y)).rgb * w0.x * w12.y + texture2D(last, vec2(c.x, b.y)).rgb * w3.x * w12.y
          + texture2D(last, vec2(b.x, a.y)).rgb * w12.x * w0.y + texture2D(last, vec2(b.x, c.y)).rgb * w12.x * w3.y;
        return max(sum / (w12.x * w12.y + (w0.x + w3.x) * w12.y + w12.x * (w0.y + w3.y)), 0.0);
      }
      void main() {
        vec3 now = texture2D(live, vUv).rgb;
        float deep = texture2D(depth, vUv).r;
        vec4 from = way * vec4(vec3(vUv, deep) * 2.0 - 1.0, 1.0);
        vec2 at = from.xy / from.w * 0.5 + 0.5;
        // what the neighbourhood does not contain was hidden before, or has moved
        vec3 mean = vec3(0.0), square = vec3(0.0);
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
          vec3 c = texelFetch(live, clamp(ivec2(gl_FragCoord.xy) + ivec2(x, y), ivec2(0), textureSize(live, 0) - 1), 0).rgb;
          c = c / (1.0 + c);
          mean += c; square += c * c;
        }
        mean /= 9.0;
        vec3 spread = sqrt(max(square / 9.0 - mean * mean, 0.0)) * 1.25 + 0.02;
        // something nearer stood here in the last frame, and this was behind it
        float there = from.w * away(deep, range), nearest = there;
        ivec2 size = textureSize(past, 0), spot = ivec2(at * vec2(size));
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) nearest = min(nearest, texelFetch(past, clamp(spot + ivec2(x, y), ivec2(0), size - 1), 0).r);
        float bare = step(there - nearest, 0.1 + 0.0002 * there * there);
        float pace = smoothstep(1.0, 20.0, length((at - vUv) * vec2(size)));
        vec3 old = crisp(at);
        old = clamp(old / (1.0 + old), max(mean - spread, 0.0), min(mean + spread, 0.995));
        old = old / (1.0 - old);
        float inside = step(0.0, at.x) * step(at.x, 1.0) * step(0.0, at.y) * step(at.y, 1.0) * step(0.0, from.w);
        gl_FragColor = vec4(mix(now, old, mix(keep.x, keep.y, pace) * inside * bare), 1.0);
      }`,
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
  /** still samples drawn in a display frame: see `BURST` */
  private burst = 1
  /** pixels a point of the screen that the card keeps up with: see `ratio` */
  private scale: number
  private slow = 0
  private last = 0
  /** a turn of the camera to a set view, which also brings a panned view back to the middle of the board */
  private glide: { from: Vector3; to: Vector3; start: number; length: number; leanFrom: Vector2; leanTo: Vector2; aimFrom: Vector3; aimTo: Vector3 } | null = null
  private shadowsStale = true
  readonly modest: boolean
  /** the near and far men go a little soft, as through a camera */
  private soft = false
  /** photo mode: the camera roams freely and keeps the player's framing */
  private posing: { position: Vector3; target: Vector3; aspect: number } | null = null
  /** size of the photograph being taken, in pixels */
  private film: { w: number; h: number } | null = null
  /** CSS pixels at the right covered by the panel; the board is centred in the rest */
  inset: () => number = () => 0

  /**
   * A `simple` stage draws each frame once, straight to the page, with the browser's own smoothing of edges and a small
   * shadow map, and nothing at all while nothing changes: no averages, no mirror, none of the pictures kept for them.
   * It is light enough to stand beside the go network on an iPhone's card (`live.ts`).
   */
  constructor(canvas: HTMLCanvasElement, private simple = false) {
    this.renderer = new WebGLRenderer({ canvas, antialias: simple, powerPreference: 'high-performance', stencil: false })
    const r = this.renderer
    this.modest = matchMedia('(pointer: coarse)').matches || r.capabilities.maxTextureSize < 8192
    this.scale = devicePixelRatio
    installShadows(this.modest)
    r.toneMapping = ACESFilmicToneMapping
    r.outputColorSpace = SRGBColorSpace
    r.shadowMap.enabled = true
    r.shadowMap.type = BasicShadowMap
    r.shadowMap.autoUpdate = false
    r.info.autoReset = true

    const float = r.extensions.has('EXT_color_buffer_float') ? FloatType : HalfFloatType
    this.frame = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4, minFilter: LinearFilter, magFilter: LinearFilter, depthTexture: new DepthTexture(1, 1) })
    this.mirror = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: this.modest ? 0 : 4, generateMipmaps: true, minFilter: LinearMipmapLinearFilter })
    const accumulation = () => new WebGLRenderTarget(1, 1, { type: float, depthBuffer: false, minFilter: NearestFilter, magFilter: NearestFilter })
    this.history = [accumulation(), accumulation()]
    const picture = () => new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter })
    ;[this.live, this.reference] = [picture(), picture()]
    this.past = new WebGLRenderTarget(1, 1, { type: HalfFloatType, format: RedFormat, depthBuffer: false, minFilter: NearestFilter, magFilter: NearestFilter })
    this.pictures = [picture(), picture(), picture()]
    this.quad.frustumCulled = false

    this.light.castShadow = true
    this.light.shadow.mapSize.setScalar(simple ? 1024 : this.modest ? 2048 : 4096)
    Object.assign(this.light.shadow.camera, { left: -SHADOW_HALF, right: SHADOW_HALF, top: SHADOW_HALF, bottom: -SHADOW_HALF, near: SHADOW_NEAR, far: SHADOW_FAR })
    this.light.shadow.bias = simple ? -0.0006 : -0.0004
    this.light.shadow.normalBias = simple ? 0.024 : 0.012
    this.scene.add(this.light, this.light.target)

    this.controls = new OrbitControls(this.camera, canvas)
    Object.assign(this.controls, {
      enableDamping: true,
      dampingFactor: 0.07,
      // slides along the table rather than up the screen, so the board stays where it lies
      enablePan: true,
      screenSpacePanning: false,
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
    // sleep or a driver update can wipe the graphics memory: what was drawn into it must be drawn again
    canvas.addEventListener('webglcontextrestored', () => {
      this.shadowsStale = true
      this.shown = this.base = this.rest = null
      this.light.shadow.map?.dispose()
      this.light.shadow.map = null
      this.lightRoom()
      this.refresh()
    })
  }

  /** Moves the board to another room, light and all.  `setBackdrop` decides whether the room is seen. */
  setRoom(room: Room, hdr: Texture) {
    if (this.room === hdr) return
    hdr.mapping = EquirectangularReflectionMapping
    this.room = hdr
    this.lightRoom()
    this.behind = room.behind
    this.scene.backgroundBlurriness = 0.045
    this.scene.environmentIntensity = room.glow
    this.scene.environmentRotation.y = this.scene.backgroundRotation.y = room.turn
    this.sunAt.copy(room.from)
    this.light.color.set(room.colour)
    this.light.intensity = room.strength
    this.renderer.toneMappingExposure = room.exposure
    this.disturb()
  }

  /** Works out the light that the room throws on the set. */
  private lightRoom() {
    if (!this.room) return
    this.scene.environment?.dispose()
    const pmrem = new PMREMGenerator(this.renderer)
    this.scene.environment = pmrem.fromEquirectangular(this.room).texture
    pmrem.dispose()
  }

  setBoard(board: Board) {
    this.board = board
    this.scene.add(board.mesh)
    this.setGround(board.ground)
    board.mirror.map.value = this.mirror.texture
    board.mirror.on.value = board.glossy ? 1 : 0
  }

  setGround(ground: Ground) {
    this.table = ground
    this.scene.add(ground.mesh)
  }

  setBackdrop({ colour, ground }: Backdrop) {
    this.scene.background = colour ?? this.room
    if (this.simple) {
      this.dome ??= new Mesh(new SphereGeometry(90, 24, 12), new MeshBasicMaterial({ side: BackSide, depthWrite: false }))
      this.dome.visible = !!colour
      this.scene.add(this.dome)
      if (colour) {
        ;(this.dome.material as MeshBasicMaterial).color.copy(colour)
        this.scene.background = null
      }
    }
    this.scene.backgroundIntensity = colour ? 1 : this.behind
    this.ground = ground
    if (this.table) {
      this.table.setGround(colour)
      this.table.mesh.visible = ground
    }
    this.refresh()
  }

  /** Call when anything other than the camera changed; `moved` says that its shadow did too. */
  disturb(moved = true) {
    this.shadowsStale ||= moved
    this.refresh()
  }
  private refresh() {
    // a new still picture has come on show since the last movement
    if (this.samples > HIDDEN) this.rest = null
    this.samples = 0
  }

  /** half the width and depth of a board other than the chess board, which the view then fits instead */
  private field: { x: number; z: number; h: number } | null = null
  /** Fits the view to another board from now on (half its width and depth, and its height), or to the chess board with null; the next view makes room. */
  frameBoard(half: { x: number; z: number; h: number } | null) {
    this.field = half
    // a small go board may be seen from closer than the chess board
    if (!this.posing) this.controls.minDistance = this.nearest
  }
  /** the chess board on an upright screen, whose width decides how large it is */
  private get upright() {
    return !this.field && this.camera.aspect < 0.8
  }
  private get nearest() {
    return this.field ? 3 : 7
  }

  /** what else on the table must stay in the picture, such as the chess clock */
  private also: Vector3[] = []
  /** Keeps these points in the picture from now on; the next view or resize makes room for them. */
  frameAlso(points: Vector3[]) {
    this.also = points
  }

  /**
   * Where the board, and whatever else is asked for, falls across the picture from a distance:
   * the outermost points on each side, from -1 to 1 before the picture is shifted.
   */
  private spread(d: number, polar: number, azimuth: number): { left: number; right: number; top: number; bottom: number } {
    const c = this.camera.clone()
    c.clearViewOffset()
    c.position.setFromSphericalCoords(d, polar, azimuth)
    c.lookAt(0, 0, 0)
    c.updateMatrixWorld()
    // an upright phone has no width to spare: the letters stay in the picture and the frame's rim may leave it
    const rim = this.upright ? 4.5 : 4.9
    const wide = this.camera.aspect > 1.25 ? 6 : rim // room for the captured men, if there is any
    const f = this.field
    const corners = (
      f
        ? [[-f.x - 0.4, 0, f.z + 0.4], [f.x + 0.4, 0, f.z + 0.4], [-f.x - 0.4, 0, -f.z - 0.4], [f.x + 0.4, 0, -f.z - 0.4], [-f.x, -f.h, f.z], [f.x, -f.h, f.z], [-f.x, -f.h, -f.z], [f.x, -f.h, -f.z]]
        : [[-wide, 0, rim], [wide, 0, rim], [-rim, 0, -rim], [rim, 0, -rim], [-3.5, 1.75, -3.5], [3.5, 1.75, -3.5]]
    ).map((p) => new Vector3(...p))
    let [left, right, top, bottom] = [Infinity, -Infinity, -Infinity, Infinity]
    for (const p of [...corners, ...this.also]) {
      const q = p.clone().project(c)
      left = Math.min(left, q.x)
      right = Math.max(right, q.x)
      top = Math.max(top, q.y)
      bottom = Math.min(bottom, q.y)
    }
    return { left, right, top, bottom }
  }

  /**
   * Distance at which the whole board, and whatever else is asked for, fits the window as seen from `azimuth`,
   * and how far the picture then leans sideways, as a share of its width, to keep them all beside the panel.
   * Without a clock the board is centred and nothing leans. A go board, which may stand high on its feet, leans up or
   * down as well, so that the whole of it fills the picture; not on an upright screen, whose width decides.
   */
  private fit(polar: number, azimuth = this.controls.getAzimuthalAngle()): { distance: number; lean: Vector2 } {
    const middling = !!this.field && this.camera.aspect > 0.8
    const room = 1.92 - (2 * this.inset()) / this.renderer.domElement.clientWidth
    let [near, far] = [2.5, 60]
    for (let i = 0; i < 24; i++) {
      const d = (near + far) / 2
      const { left, right, top, bottom } = this.spread(d, polar, azimuth)
      if (right - left <= room && (middling ? top - bottom < 1.8 : top < 0.9 && bottom > -0.9)) far = d
      else near = d
    }
    const { left, right, top, bottom } = this.spread(far, polar, azimuth)
    return { distance: far, lean: new Vector2(this.also.length ? (left + right) / 4 : 0, middling ? -(top + bottom) / 4 : 0) }
  }
  /** shares of the picture's width and height by which it leans; see `fit` */
  private lean = new Vector2()
  private setLean(lean: Vector2) {
    this.lean = lean
    this.aim(0, 0)
  }

  view(side: 'w' | 'b', kind: 'seat' | 'top', now: number, animate = true) {
    // the chess board is seen from higher up on an upright screen, where it then fills more of the height
    const polar = kind === 'top' ? 0.03 : this.camera.aspect >= 0.8 ? 0.9 : this.upright ? 0.4 : 0.6
    const azimuth = side === 'w' ? 0 : Math.PI
    const whole = this.fit(polar, azimuth)
    // a part of the board stands in the middle, and nothing beside it needs room
    const aim = this.near ? new Vector3(this.near.x, 0, this.near.z) : new Vector3()
    const lean = this.near ? new Vector2() : whole.lean
    const to = new Vector3(whole.distance * (this.near?.share ?? 1), polar, azimuth)
    if (!animate) {
      this.glide = null
      this.setLean(lean)
      this.controls.target.copy(aim)
      return this.place(to)
    }
    const from = new Vector3(this.controls.getDistance(), this.controls.getPolarAngle(), this.controls.getAzimuthalAngle())
    while (to.z - from.z > Math.PI) to.z -= 2 * Math.PI
    while (to.z - from.z < -Math.PI) to.z += 2 * Math.PI
    this.glide = { from, to, start: now, length: 900, leanFrom: this.lean, leanTo: lean, aimFrom: this.controls.target.clone(), aimTo: aim }
  }
  private near: { x: number; z: number; share: number } | null = null
  /** Looks at a part of the board from now on, about a point and from a share of the distance, or at all of it with null; the next view goes there. */
  focus(near: { x: number; z: number; share: number } | null) {
    this.near = near
  }
  private place({ x: distance, y: polar, z: azimuth }: Vector3) {
    this.camera.position.setFromSphericalCoords(distance, polar, azimuth).add(this.controls.target)
    this.controls.update()
    this.refresh()
  }

  /**
   * Frees the card's copy of every picture worn only by things not shown, such as the chess board's walnut while go
   * is played. three uploads a picture again when it is next drawn, so nothing is lost; an iPhone's card shares the
   * phone's memory, which the go network needs.
   */
  freeHidden() {
    const shown = new Set<Texture>()
    this.scene.traverseVisible((o) => worn(o).forEach((t) => shown.add(t)))
    const hidden = new Set<Texture>()
    this.scene.traverse((o) => worn(o).forEach((t) => shown.has(t) || hidden.add(t)))
    for (const t of hidden) t.dispose()
  }

  /** for the site's test: whether the stage steps aside for the go network at all (`hold`, `thrift`) */
  readonly yields = { hold: true, thrift: true }
  /** set while the still picture is not refined: see `hold` */
  private held = false
  /** the card's memory is to be let go at the next frame held, once a hold */
  private stowing = false
  /** the scene's pictures and textures are off the card, and must be drawn or uploaded again before the next frame */
  private stowed = false
  /** whether the scene's memory on the card is let go now, for the site's test */
  get away(): boolean {
    return this.stowed
  }
  /**
   * Stops drawing, leaving the picture on show, and lets go of the scene's memory on the card, while the go network
   * starts or reads on an iPhone's card. With the scene beside it Safari reloaded the page in the first reading, while
   * the network alone read thousands of positions; holding the picture alone got it to some 140. The textures, the
   * frame, its averages, the pictures it fades between, the mirror and the shadow map (some 170 MB at a phone's size)
   * are freed once the picture is held; three uploads or draws them again when the next frame is drawn. A frame drawn
   * meanwhile, as when the player turns the board, takes them back for the rest of the hold.
   */
  hold(on: boolean) {
    if (this.simple || on === this.held || !this.yields.hold) return
    this.held = on
    this.stowing = on
    if (!on) this.unstow()
  }
  /** when the scene's memory on the card was first let go, in the page's time, for the site's test */
  firstStowed?: number
  private stow() {
    this.stowing = false
    this.stowed = true
    this.firstStowed ??= performance.now()
    for (const t of [this.frame, this.mirror, ...this.history, ...this.pictures, this.live, this.reference, this.past]) t.dispose()
    this.frame.depthTexture?.dispose()
    this.light.shadow.map?.dispose()
    this.light.shadow.map = null
    const textures = new Set<Texture>()
    this.scene.traverse((o) => worn(o).forEach((t) => textures.add(t)))
    for (const t of textures) t.dispose()
    // nothing is drawn while held, and the deletions would wait in WebGL's queue for the next frame meanwhile, the
    // card's memory with them
    this.renderer.getContext().flush()
  }
  /** As after the context is restored: what was drawn into the freed pictures is drawn again. */
  private unstow() {
    if (!this.stowed) return
    this.stowed = false
    this.shadowsStale = true
    this.shown = this.base = this.rest = null
    this.refresh()
  }

  /** the scene taken down altogether (`pack.ts`): nothing is drawn until `unpack` */
  private packed = false
  /** The picture on show, as a file. */
  still(): Promise<Blob> {
    if (!this.shown) this.shoot(performance.now())
    this.develop.uniforms.picture.value = this.shown!.texture
    this.pass(this.develop, null)
    // taken at once, before the browser clears the canvas
    return new Promise((done, fail) => this.renderer.domElement.toBlob((b) => (b ? done(b) : fail(new Error('The picture could not be read'))), 'image/jpeg', 0.93))
  }
  /** Lets go of all the card holds for the scene, shapes, shaders and light included, and of the picture on the page. */
  pack() {
    this.packed = true
    this.stow()
    this.scene.traverse((o) => {
      const { geometry, material } = o as Mesh
      geometry?.dispose()
      for (const m of material ? [material].flat() : []) m.dispose()
    })
    this.scene.environment?.dispose()
    const canvas = this.renderer.domElement
    canvas.width = canvas.height = 1
    this.renderer.getContext().flush()
  }
  /** Sets it all up again, as after the context is restored; three makes what it misses at the next frame. */
  unpack() {
    this.packed = this.stowed = false
    this.shadowsStale = true
    this.shown = this.base = this.rest = null
    this.lightRoom()
    this.resize()
    this.refresh()
  }

  /** at most this many pixels a point of the screen: see `thrift` */
  private cap = Infinity
  /**
   * Fewer pixels, to leave a phone's memory to the go network on its graphics card: an iPhone's card shares the
   * phone's memory, Safari reloads a page that takes too much, and the pictures the stage keeps (the frame, its
   * averages, the pictures it fades between) grow with the pixels, some 160 MB at an iPhone's 1.75 a point and a third
   * of that at 1 (see `ratio`). The picture is a little softer meanwhile.
   */
  thrift(on: boolean) {
    if (this.simple || !this.yields.thrift) return
    const cap = on ? 1 : Infinity
    if (cap === this.cap) return
    this.cap = cap
    this.resize()
    this.refresh()
  }

  /**
   * Pixels a point of the screen. A phone's screen has 3, and at 1.75 the chess board looked blurred beside the page's
   * own letters. It gets up to 2.5, so long as the picture stays within `PHONE_PIXELS`, which leaves a tablet as it was;
   * the pictures the stage keeps grow with it. Go keeps to 1.75, since its network shares the phone's memory.
   */
  private get ratio() {
    const { clientWidth: w, clientHeight: h } = this.renderer.domElement
    const phone = this.field || this.simple ? 1.75 : Math.min(2.5, Math.max(1.75, Math.sqrt(PHONE_PIXELS / Math.max(1, w * h))))
    return Math.min(this.scale, this.cap, this.modest ? phone : 2)
  }

  resize() {
    if (this.packed) return
    const canvas = this.renderer.domElement
    const { w, h } = this.film ?? { w: canvas.clientWidth, h: canvas.clientHeight }
    if (!w || !h) return
    const before = this.camera.aspect
    this.renderer.setPixelRatio(this.film ? 1 : this.ratio)
    this.renderer.setSize(w, h, false)
    if (!this.simple) this.sizePictures()
    this.camera.aspect = w / h
    this.aim(0, 0)
    this.develop.uniforms.aspect.value = w / h
    if (!this.posing && Math.abs(before - this.camera.aspect) > 0.15) {
      // the board is fitted to the new shape about its middle
      this.controls.target.set(0, 0, 0)
      const polar = this.controls.getPolarAngle()
      const azimuth = this.controls.getAzimuthalAngle()
      const { distance, lean } = this.fit(polar, azimuth)
      this.setLean(lean)
      this.place(new Vector3(distance, polar, azimuth))
    }
    this.refresh()
    this.shown = this.base = this.rest = null // the pictures of the old size are gone
  }

  /** Gives the pictures the stage keeps the size of the one on the page. */
  private sizePictures() {
    const size = this.renderer.getDrawingBufferSize(new Vector2())
    this.frame.setSize(size.x, size.y)
    // three resizes only the colour of a target: a depth texture of the old size left the frame incomplete, and every
    // picture after a resize black (seen on phones, whose scene takes fewer pixels while the go network is on the card)
    const depth = this.frame.depthTexture
    if (depth && (depth.image.width !== size.x || depth.image.height !== size.y)) {
      depth.image.width = size.x
      depth.image.height = size.y
      depth.dispose()
    }
    for (const t of [...this.history, ...this.pictures, this.live, this.reference, this.past]) t.setSize(size.x, size.y)
    this.mirror.setSize(size.x >> 1, size.y >> 1)
  }

  /** Points the film: shifted for the panel, and by a fraction of a pixel (dx, dy). */
  private aim(dx: number, dy: number) {
    const { x: w, y: h } = this.renderer.getDrawingBufferSize(new Vector2())
    const inset = this.posing ? 0 : this.inset()
    const lean = this.posing ? new Vector2() : this.lean
    this.camera.setViewOffset(w, h, (inset / 2) * this.renderer.getPixelRatio() + lean.x * w + dx, lean.y * h + dy, w, h)
  }

  private pass(material: ShaderMaterial, target: WebGLRenderTarget | null) {
    this.quad.material = material
    this.renderer.setRenderTarget(target)
    this.renderer.render(this.quad, this.quadCamera)
  }

  /** Draws the men upside down beneath the board, for the lacquer to show. */
  private reflect() {
    const board = this.board
    // a matt board shows nothing, so the men need not be drawn for it
    if (!board?.mirror.on.value) return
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
    board.mesh.visible = true
    board.table.visible = this.ground
    this.scene.background = background
  }

  /** A picture that none of these is using. */
  private spare = (...busy: (WebGLRenderTarget | null)[]) => this.pictures.find((p) => !busy.includes(p))!

  /** Fades from the last moving picture to the average of the still ones. */
  private settle(n: number) {
    // a photograph is the average alone, however few its samples
    const calm = this.film ? 1 : Math.min(1, Math.max(0, (n - HIDDEN) / FADE_IN))
    const { base, still, calm: share } = this.fade.uniforms
    base.value = this.base!.texture
    still.value = this.history[0].texture
    share.value = calm * calm * (3 - 2 * calm)
    const to = this.spare(this.base, this.rest)
    this.pass(this.fade, to)
    this.shown = to
  }

  /** Makes the picture for a frame in which something moves. */
  private follow() {
    const seen = new Matrix4().multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse)
    const turned = seen.elements.some((v, i) => Math.abs(v - this.seen.elements[i]) > 1e-6)
    const before = this.shown
    if (turned) this.rest = null
    else if (!this.rest && before) {
      this.rest = before
      ;[this.reference, this.live] = [this.live, this.reference]
    }
    this.blend.uniforms.share.value = 1
    this.pass(this.blend, this.live)
    let how: ShaderMaterial
    if (turned) {
      how = this.carry
      const u = how.uniforms
      u.live.value = this.live.texture
      u.depth.value = this.frame.depthTexture
      u.last.value = (before ?? this.live).texture
      u.past.value = this.past.texture
      u.range.value.set(this.camera.near, this.camera.far)
      if (before) u.keep.value.fromArray(KEEP)
      else u.keep.value.set(0, 0)
      u.way.value.copy(seen).invert().premultiply(this.seen)
    } else if (this.rest) {
      how = this.retouch
      const u = how.uniforms
      u.live.value = this.live.texture
      u.reference.value = this.reference.texture
      u.rest.value = this.rest.texture
    } else {
      how = this.fade
      const u = how.uniforms
      u.base.value = u.still.value = this.live.texture
    }
    const to = this.spare(before, this.rest)
    this.pass(how, to)
    this.shown = this.base = to
    this.seen.copy(seen)
  }

  /** Draws a sample, and puts the picture on the screen unless `show` is false, for one of several in a frame. */
  private shoot(now: number, show = true) {
    const r = this.renderer
    const still = this.samples > 0
    const n = this.samples
    const eye = this.camera.position.clone()
    if (still) {
      this.aim(halton(n, 2) - 0.5, halton(n, 3) - 0.5)
      // slide over the lens and shear the view so that the focal plane stays put
      const lens = this.soft ? LENS : 0
      const [dx, dy] = disc(n, 5, 7).map((v) => v * lens * this.controls.getDistance())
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
      const reach = this.sunAt.length()
      this.light.position.copy(this.sunAt).addScaledVector(side, lx * reach * WINDOW[0]).addScaledVector(up, ly * reach * WINDOW[1])
      this.light.shadow.radius = 1.2
      r.shadowMap.needsUpdate = true
    } else {
      this.light.position.copy(this.sunAt)
      this.light.shadow.radius = WHOLE_WINDOW
      r.shadowMap.needsUpdate = this.shadowsStale || this.last === 0
      this.shadowsStale = false
      const { depth, range } = this.measure.uniforms
      depth.value = this.frame.depthTexture
      range.value.set(this.camera.near, this.camera.far)
      this.pass(this.measure, this.past)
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

    const { fresh, old, share } = this.blend.uniforms
    fresh.value = this.frame.texture
    if (still) {
      old.value = this.history[0].texture
      share.value = 1 / n
      this.pass(this.blend, this.history[1])
      this.history.reverse()
      if (show) this.settle(n)
    } else this.follow()
    this.samples++
    this.last = now
    if (!show) return
    this.develop.uniforms.picture.value = this.shown!.texture
    this.pass(this.develop, null)
  }

  setSoft(on: boolean) {
    if (this.soft === on) return
    this.soft = on
    this.refresh()
  }

  /** Shadows from the room's light, or none: three compiles the materials again without them, and the map is let go. */
  setShadows(on: boolean) {
    if (this.light.castShadow === on) return
    this.light.castShadow = on
    if (!on) {
      this.light.shadow.map?.dispose()
      this.light.shadow.map = null
    }
    this.disturb()
  }

  /** Enters or leaves photo mode.  Leaving puts the camera back where it was. */
  pose(on: boolean) {
    if (on === !!this.posing) return
    const { controls, camera } = this
    this.glide = null
    if (on) this.posing = { position: camera.position.clone(), target: controls.target.clone(), aspect: camera.aspect }
    else {
      const { position, target, aspect } = this.posing!
      controls.target.copy(target)
      camera.position.copy(position)
      this.posing = null
      if (Math.abs(aspect - camera.aspect) > 0.15) {
        const { theta, phi } = new Spherical().setFromVector3(position.clone().sub(target))
        const { distance, lean } = this.fit(phi, theta)
        this.lean = lean
        controls.target.set(0, 0, 0)
        camera.position.setFromSphericalCoords(distance, phi, theta)
      }
    }
    // photo mode may also rise above the board
    controls.screenSpacePanning = on
    controls.minDistance = on ? 2.5 : this.nearest
    controls.update()
    this.resize()
  }

  /** Takes a photograph of the given shape (width over height) and about `pixels` pixels. */
  async photograph(shape: number, pixels: number, progress: (share: number) => void): Promise<Blob> {
    if (this.simple) throw new Error('This board takes no photographs')
    const canvas = this.renderer.domElement
    return this.onFilm(shape, pixels, async () => {
      await this.expose(EXPOSURE, progress)
      // read before the browser clears the canvas
      return new Promise<Blob>((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error('The picture could not be read'))), 'image/png'))
    })
  }
  /** Several photographs of the screen's own shape, one after each of `set`, as the numbers of their pixels. */
  async photographs(pixels: number, samples: number, set: (() => void)[], progress: (share: number) => void): Promise<ImageData[]> {
    const canvas = this.renderer.domElement
    return this.onFilm(canvas.clientWidth / canvas.clientHeight, pixels, async () => {
      const copy = document.createElement('canvas')
      copy.width = canvas.width
      copy.height = canvas.height
      const g = copy.getContext('2d', { willReadFrequently: true })!
      const taken: ImageData[] = []
      for (const arrange of set) {
        arrange()
        this.disturb()
        await this.expose(samples, (f) => progress((taken.length + f) / set.length))
        g.drawImage(canvas, 0, 0)
        taken.push(g.getImageData(0, 0, copy.width, copy.height))
      }
      return taken
    })
  }
  private async expose(samples: number, progress: (share: number) => void) {
    this.shadowsStale = true
    while (this.samples <= samples) {
      await new Promise(requestAnimationFrame)
      for (let i = 0; i < 2; i++) this.shoot(performance.now())
      progress(Math.min(1, this.samples / samples))
    }
  }
  /** The stage as a camera with film of the given size in it, for as long as `take` lasts. */
  private async onFilm<T>(shape: number, pixels: number, take: () => Promise<T>): Promise<T> {
    const { camera } = this
    const { aspect, fov } = camera
    const w = 2 * Math.round(Math.sqrt(pixels * shape) / 2)
    const h = 2 * Math.round(w / shape / 2)
    this.glide = null
    this.film = { w, h }
    // the frame on the screen is the largest of this shape that fits, so a wider one sees less height
    if (shape > aspect) camera.fov = (2 * Math.atan((Math.tan((fov * Math.PI) / 360) * aspect) / shape) * 180) / Math.PI
    // averaging smooths the edges; multisampling would only cost memory
    const { samples } = this.frame
    const multisample = (n: number) => {
      this.frame.dispose()
      this.frame.samples = n
    }
    try {
      multisample(0)
      this.resize()
      return await take()
    } finally {
      multisample(samples)
      this.film = null
      camera.fov = fov
      this.resize()
    }
  }
  get exposing(): boolean {
    return this.film !== null
  }

  /** the shaders being compiled, while the last picture stays on show: see `prepare` */
  private awaited: Promise<unknown> | null = null
  /**
   * Has the shaders of things about to be shown compiled beside the page rather than in its next frame, which held
   * the whole page still for six seconds when go was first played. Nothing new is drawn until they are there.
   */
  async prepare(what: Object3D) {
    const r = this.renderer
    const before = r.getRenderTarget()
    // a shader depends on what it draws into
    r.setRenderTarget(this.simple ? null : this.frame)
    const compiled = r.compileAsync(what, this.camera, this.scene)
    r.setRenderTarget(before)
    // a context lost meanwhile never says that it is done
    const mine = (this.awaited = Promise.race([compiled, new Promise((done) => setTimeout(done, 20_000))]))
    await mine
    if (this.awaited === mine) this.awaited = null
  }

  /** One display frame. `busy` says the pieces are moving. */
  tick(now: number, busy: boolean) {
    if (this.film || this.packed) return
    {
      const { target } = this.controls
      const { x, y, z } = target
      // stay near the board and above it; at the table the middle of the view stays on the board
      const [side, top] = this.posing ? [6, 1.6] : [4, 0]
      target.set(Math.max(-side, Math.min(side, x)), Math.max(0, Math.min(top, y)), Math.max(-side, Math.min(side, z)))
      this.camera.position.add(new Vector3().subVectors(target, new Vector3(x, y, z)))
    }
    if (this.glide) {
      const t = Math.min(1, (now - this.glide.start) / this.glide.length)
      const k = t * t * (3 - 2 * t)
      this.controls.target.lerpVectors(this.glide.aimFrom, this.glide.aimTo, k)
      this.setLean(this.glide.leanFrom.clone().lerp(this.glide.leanTo, k))
      this.place(new Vector3().lerpVectors(this.glide.from, this.glide.to, k))
      if (t === 1) this.glide = null
    } else this.controls.update()
    if (busy) this.disturb()
    if (this.awaited) return
    if (this.simple) return this.sketch(now)
    // the moving frame is drawn first, so the picture on show is up to date
    if (this.held && this.samples > 0) {
      if (this.stowing) this.stow()
      return
    }
    // go came to the table or left it; done here, just before a frame is drawn, since resizing clears the page's picture
    if (this.ratio !== this.renderer.getPixelRatio()) this.resize()
    if (this.samples > SAMPLES) return
    // a frame drawn during a hold, as when the board is turned, needs what was let go
    this.unstow()
    const interval = now - this.last
    const moving = this.samples === 0
    if (moving) this.shoot(now)
    else {
      // the last frame was drawn just before this one, so its interval says whether the card had time to spare
      if (interval < 200) {
        if (interval < QUICK) this.burst = Math.min(this.burst + 1, BURST[this.modest ? 0 : 1])
        else if (interval > LATE) this.burst = Math.max(1, this.burst - 1)
      }
      for (let i = this.burst; i > 0 && this.samples <= SAMPLES; i--) this.shoot(now, i === 1 || this.samples === SAMPLES)
    }
    // a machine that cannot keep up while things move gets fewer pixels
    if (moving && interval < 200) {
      this.slow = interval > 30 ? this.slow + 1 : Math.max(0, this.slow - 0.5)
      if (this.slow > 24 && this.ratio > 0.8) {
        this.slow = 0
        this.scale = Math.max(0.8, this.ratio * 0.8)
        this.resize()
      }
    }
  }

  /** A frame of a simple stage: drawn only when something changed. */
  private sketch(now: number) {
    if (this.samples) return
    this.samples = 1
    this.light.position.copy(this.sunAt)
    this.light.shadow.radius = WHOLE_WINDOW
    this.renderer.shadowMap.needsUpdate = this.shadowsStale
    this.shadowsStale = false
    this.camera.updateMatrixWorld()
    this.renderer.setRenderTarget(null)
    this.renderer.render(this.scene, this.camera)
    this.last = now
  }

  get settled(): boolean {
    return this.samples > (this.simple ? 0 : SAMPLES)
  }
}
