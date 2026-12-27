/**
 * What the board stands on: a round table top, of wood, laid with a surface, or a plain colour that runs into the
 * background. It darkens around what stands on it. Shared by the chess board's scene (`board.ts`) and by the live go
 * board that stands alone (`live.ts`), which fetches the wood's pictures only when they are seen.
 */
import { Color, CylinderGeometry, Mesh, MeshStandardMaterial, RepeatWrapping, Vector2, type Texture } from 'three'
import { sharpen } from './fine'
import { BOARD, TABLE_R, thickness } from './layout'
import { occluders, occlusionGLSL } from './occlusion'
import { SURFACES, type Surface, type SurfaceMaps } from './surfaces'

export const PLACE_VERTEX = (shader: string) =>
  shader
    .replace('#include <common>', '#include <common>\nvarying vec3 vPlace;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlace = (modelMatrix * vec4(position, 1.0)).xyz;')

/** the pictures of the wood that comes with the background */
export interface Planks {
  table: Texture
  tableNormal: Texture
  tableRough: Texture
}

export class Ground {
  readonly mesh: Mesh
  /** a seamless plain surface in place of the wooden table; what else stands on it reflects it too */
  readonly plain = { colour: { value: new Color() }, on: { value: 0 } }
  /** 1 while the table is laid with a chosen surface, which a plain colour then only fades into */
  private laid = { value: 0 }
  private surface: Surface = SURFACES.background
  private maps: SurfaceMaps | null = null
  /** half the width and depth of what stands on the table, for the shade it casts around itself */
  private footprint = { value: new Vector2(BOARD / 2, BOARD / 2) }
  private planks: Planks | null = null

  constructor(private anisotropy: number, planks: Planks | null) {
    const wood = new MeshStandardMaterial()
    wood.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { occluderList: occluders.list, occluderCount: occluders.count, plainColour: this.plain.colour, plainOn: this.plain.on, laid: this.laid, boardDepth: thickness, footprint: this.footprint })
      s.vertexShader = PLACE_VERTEX(s.vertexShader)
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPlace;\nuniform vec3 plainColour;\nuniform float plainOn, laid, boardDepth;\nuniform vec2 footprint;\n' + occlusionGLSL)
        .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, plainColour, plainOn * (1.0 - laid));')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 1.0, plainOn * (1.0 - laid));')
        // a plain surface runs into the background without an edge
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, plainColour, plainOn * smoothstep(4.5, 13.0, length(vPlace.xz)));')
        .replace(
          '#include <aomap_fragment>',
          /* glsl */ `
          vec2 q = abs(vPlace.xz) - footprint;
          float away = length(max(q, 0.0)) + 0.02;
          float sky = skyVisible(vPlace.xz, -1.0) * (0.5 + 0.5 * away / sqrt(away * away + boardDepth * boardDepth));
          reflectedLight.indirectDiffuse *= sky;
          reflectedLight.indirectSpecular *= sky;`,
        )
      sharpen(s)
    }
    this.mesh = new Mesh(new CylinderGeometry(TABLE_R, TABLE_R - 0.3, 0.7, 160), wood)
    this.mesh.receiveShadow = true
    this.lower(thickness.value)
    if (planks) this.setPlanks(planks)
    else this.setSurface(this.surface, null)
  }

  /** The table comes up to meet a board this thick. */
  lower(depth: number) {
    this.mesh.position.y = -depth - 0.35
  }
  /** What stands on the table is this wide and deep, by half. */
  bear(x: number, z: number) {
    this.footprint.value.set(x, z)
  }
  get wooden() {
    return !!this.planks
  }
  setPlanks(planks: Planks) {
    this.planks = planks
    for (const t of [planks.table, planks.tableNormal, planks.tableRough]) {
      t.wrapS = t.wrapT = RepeatWrapping
      t.repeat.set(4, 4)
      t.anisotropy = this.anisotropy
    }
    this.setSurface(this.surface, this.maps)
  }

  /** Puts the board on wood (`null`) or on a plain surface. */
  setGround(colour: Color | null) {
    this.plain.on.value = colour ? 1 : 0
    if (colour) this.plain.colour.value.copy(colour)
    this.relief()
  }
  /** A plain colour is smooth, unless a surface is laid on it. */
  private relief() {
    const flat = this.plain.on.value && !this.laid.value
    ;(this.mesh.material as MeshStandardMaterial).normalScale.setScalar(flat ? 0 : this.surface.relief)
  }

  /** Lays the table with a surface, or with the wood that comes with the background (`maps` null). */
  setSurface(surface: Surface, maps: SurfaceMaps | null) {
    const wood = this.mesh.material as MeshStandardMaterial
    this.surface = surface
    this.maps = maps
    this.laid.value = maps ? 1 : 0
    wood.map = maps?.map ?? this.planks?.table ?? null
    wood.normalMap = maps?.normal ?? this.planks?.tableNormal ?? null
    // the room's table has a picture of its roughness; a chosen surface is even
    wood.roughnessMap = maps ? null : (this.planks?.tableRough ?? null)
    wood.roughness = maps ? surface.roughness : 1.25
    wood.color.set(maps ? surface.tint : 0xd0bfb2)
    wood.needsUpdate = true
    this.relief()
  }
}
