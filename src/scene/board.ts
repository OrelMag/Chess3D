/** The board: veneered squares, stringing and mitred frame, with a lacquer that mirrors the pieces. */
import {
  CanvasTexture,
  Color,
  CylinderGeometry,
  DataTexture,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NearestFilter,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
  Vector2,
  Vector4,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { BOARD, BOARD_H, FRAME, TABLE_R, thickness } from './layout'
import { occluders, occlusionGLSL } from './occlusion'
import { SURFACES, type Surface, type SurfaceMaps } from './surfaces'

export interface Veneers {
  name: string
  /** colour and contrast of the dark leaves, which also make the frame unless it has its own */
  dark: [number[], number]
  light: [number[], number]
  /** the frame, when it is of a darker wood than the dark squares */
  frame?: [number[], number]
  /** lettering and the fine line near the edge, when the frame is too pale for gold */
  letters?: string
  /** a thin vinyl board printed in these two colours, which lies flat on the table */
  printed?: boolean
}
/** The boards to choose from.  Settings are built from this list. */
export const BOARDS = {
  walnut: { name: 'Walnut', dark: [[116, 78, 54], 1.9], light: [[234, 206, 162], 4.2], frame: [[96, 52, 29], 1.9] },
  rosewood: { name: 'Rosewood', dark: [[84, 30, 19], 2.5], light: [[222, 172, 112], 4.2] },
  mahogany: { name: 'Mahogany', dark: [[116, 54, 30], 1.6], light: [[230, 190, 134], 3.8] },
  black: { name: 'Black and maple', dark: [[30, 25, 23], 1.4], light: [[228, 198, 152], 3.4] },
  oak: { name: 'Pale oak', dark: [[164, 116, 66], 1.7], light: [[238, 208, 156], 3.0], letters: '58,32,14' },
  roll: { name: 'Green and cream roll-up', dark: [[82, 128, 78], 1], light: [[240, 234, 212], 1], letters: '56,94,54', printed: true },
} satisfies Record<string, Veneers>
export type BoardName = keyof typeof BOARDS
export const isBoard = (s: string): s is BoardName => Object.hasOwn(BOARDS, s)

/** Everything about the board that can be chosen. */
export interface BoardLook {
  veneers: BoardName
  /** letters and numbers in the frame */
  coordinates: boolean
  /** inlaid has a line of boxwood between two of ebony around the squares */
  border: 'inlaid' | 'plain'
  /** glossy lacquer mirrors the men; a matt one is waxed wood */
  lacquer: 'glossy' | 'matt'
}
/** A roll-up board is about 2 mm of vinyl. */
const ROLL_H = 0.035
const depthOf = (l: BoardLook) => (BOARDS[l.veneers] as Veneers).printed ? ROLL_H : BOARD_H

/** The board's slab, with the sides borrowing the picture of the margin beside them. */
function slab(h: number) {
  const box = new RoundedBoxGeometry(BOARD, h, BOARD, h > 0.2 ? 5 : 2, Math.min(0.07, h * 0.45))
  const p = box.attributes.position
  const n = box.attributes.normal
  const uv = box.attributes.uv
  for (let i = 0; i < p.count; i++) {
    let [x, z] = [p.getX(i), p.getZ(i)]
    const down = h / 2 - p.getY(i)
    if (Math.abs(n.getX(i)) > 0.7) x -= Math.sign(x) * down
    if (Math.abs(n.getZ(i)) > 0.7) z -= Math.sign(z) * down
    uv.setXY(i, x / BOARD + 0.5, 0.5 - z / BOARD)
  }
  return box
}

/** The parts of a look that are painted into the board's picture. */
const painted = (l: BoardLook) => `${l.veneers} ${l.coordinates} ${l.border}`

type Picture = CanvasImageSource & { width: number; height: number }

/** Deterministic noise, so the board is the same piece of furniture on every visit. */
const randoms = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}

/**
 * A canvas painted in the page's own memory. Painted on the card, WebKit sent its graphics process a fresh copy of the
 * whole 16 MB veneer for each of the 68 pieces cut from it: 1.1 GB, held for some 20 s after the page loaded
 * (tools/webkit), when an iPhone has least to spare. The picture is uploaded once either way.
 */
const inPage = (c: HTMLCanvasElement) => c.getContext('2d', { willReadFrequently: true })!

/** Re-dyes a veneer to a target colour and deepens its figure by `contrast`. */
function dye(leaf: Picture, [R, G, B]: number[], contrast: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = leaf.width
  c.height = leaf.height
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.drawImage(leaf, 0, 0)
  const picture = g.getImageData(0, 0, c.width, c.height)
  const d = picture.data
  let mean = 0
  for (let i = 0; i < d.length; i += 4) mean += d[i] + d[i + 1] + d[i + 2]
  mean /= (d.length / 4) * 3
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.max(0.12, 1 + contrast * ((d[i] + d[i + 1] + d[i + 2]) / 3 / mean - 1))
    // the dark of the grain is also the redder part
    d[i] = R * v ** 0.85
    d[i + 1] = G * v
    d[i + 2] = B * v ** 1.15
  }
  g.putImageData(picture, 0, 0)
  return c
}

/** Draws the veneers as a marquetry picture seen from above, White at the bottom. */
function marquetry(walnut: Picture, maple: Picture, size: number, look: BoardLook): HTMLCanvasElement {
  const veneers: Veneers = BOARDS[look.veneers]
  if (veneers.printed) return print(size, look, veneers)
  const gold = veneers.letters ?? '205,160,95'
  const dark = dye(walnut, ...veneers.dark)
  const light = dye(maple, ...veneers.light)
  const rail = veneers.frame ? dye(walnut, ...veneers.frame) : dark
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = inPage(c)
  const u = size / BOARD
  const rnd = randoms(1849)
  const tint = (x: number, y: number, w: number, h: number, color: string) => {
    g.globalCompositeOperation = 'multiply'
    g.fillStyle = color
    g.fillRect(x, y, w, h)
    g.globalCompositeOperation = 'source-over'
  }

  // frame: four lengths of walnut mitred at the corners, grain running along each
  const f = FRAME * u
  for (let side = 0; side < 4; side++) {
    g.save()
    g.translate(size / 2, size / 2)
    g.rotate((side * Math.PI) / 2)
    g.translate(-size / 2, -size / 2)
    g.beginPath()
    g.moveTo(0, 0)
    g.lineTo(size, 0)
    g.lineTo(size - f, f)
    g.lineTo(f, f)
    g.clip()
    const h = (rail.width / size) * f * 0.9
    g.drawImage(rail, 0, side * h * 1.3 + 40, rail.width, h, 0, 0, size, f)
    tint(0, 0, size, f, ['#dcd2cc', '#cfc4be', '#e4dad4', '#d2c8c2'][side])
    g.restore()
  }
  g.strokeStyle = 'rgba(20,8,2,.55)'
  g.lineWidth = u * 0.008
  for (const [x, y, a, b] of [[0, 0, f, f], [size, 0, size - f, f], [0, size, f, size - f], [size, size, size - f, size - f]]) {
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(a, b)
    g.stroke()
  }

  // squares, each cut from its own part of the leaf
  for (let r = 0; r < 8; r++)
    for (let k = 0; k < 8; k++) {
      const isDark = (r + k) % 2 === 1
      const leaf = isDark ? dark : light
      const cut = leaf.width * 0.17
      const x = f + k * u
      const y = f + r * u
      g.save()
      g.translate(x + u / 2, y + u / 2)
      g.rotate(Math.PI / 2 + (rnd() < 0.5 ? Math.PI : 0)) // grain runs from player to player
      g.drawImage(leaf, rnd() * (leaf.width - cut), rnd() * (leaf.height - cut), cut, cut, -u / 2, -u / 2, u, u)
      g.restore()
      const v = 215 + rnd() * 40 // no two leaves are quite the same shade
      tint(x, y, u, u, `rgb(${v},${v},${v})`)
    }
  // hairline glue joints
  g.strokeStyle = 'rgba(30,14,6,.5)'
  g.lineWidth = u * 0.007
  for (let i = 0; i <= 8; i++) {
    g.beginPath()
    g.moveTo(f + i * u, f)
    g.lineTo(f + i * u, size - f)
    g.moveTo(f, f + i * u)
    g.lineTo(size - f, f + i * u)
    g.stroke()
  }
  // stringing: boxwood between two lines of ebony, and a fine line near the edge
  const stringing = look.border === 'inlaid' ? ([[0.045, 0.09, '#1d100a'], [0.045, 0.045, '#d2a561'], [0.62, 0.012, `rgba(${gold},.55)`]] as const) : []
  for (const [offset, width, color] of stringing) {
    g.strokeStyle = color
    g.lineWidth = width * u
    const o = f - offset * u
    g.strokeRect(o, o, size - 2 * o, size - 2 * o)
  }
  if (!look.coordinates) return c
  g.fillStyle = veneers.letters ? `rgba(${veneers.letters},.95)` : 'rgba(222,180,116,.72)'
  g.font = `${0.2 * u}px "Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  for (const flip of [false, true]) {
    g.save()
    if (flip) {
      g.translate(size, size)
      g.rotate(Math.PI)
    }
    for (let i = 0; i < 8; i++) {
      g.fillText('abcdefgh'[flip ? 7 - i : i], f + (i + 0.5) * u, size - f + 0.34 * u)
      g.fillText(String(flip ? i + 1 : 8 - i), f - 0.34 * u, f + (i + 0.5) * u)
    }
    g.restore()
  }
  return c
}

/** A tournament roll-up: squares printed on off-white vinyl, with the coordinates in the green of the dark squares. */
function print(size: number, look: BoardLook, { dark, light, letters }: Veneers): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = inPage(c)
  const u = size / BOARD
  const f = FRAME * u
  g.fillStyle = '#efece3'
  g.fillRect(0, 0, size, size)
  for (let r = 0; r < 8; r++)
    for (let k = 0; k < 8; k++) {
      g.fillStyle = `rgb(${((r + k) % 2 ? dark : light)[0]})`
      g.fillRect(f + k * u, f + r * u, u, u)
    }
  g.strokeStyle = `rgb(${letters})`
  g.lineWidth = 0.03 * u
  const o = f - 0.09 * u
  g.strokeRect(o, o, size - 2 * o, size - 2 * o)
  // the grain of the vinyl, and the faint bands it keeps from being rolled up
  const grain = document.createElement('canvas')
  grain.width = grain.height = 256
  const gg = grain.getContext('2d')!
  const noise = gg.createImageData(256, 256)
  const rnd = randoms(1924)
  for (let i = 0; i < noise.data.length; i += 4) {
    const v = 110 + rnd() * 36
    noise.data.set([v, v, v, 255], i)
  }
  gg.putImageData(noise, 0, 0)
  g.globalCompositeOperation = 'overlay'
  g.globalAlpha = 0.5
  g.fillStyle = g.createPattern(grain, 'repeat')!
  g.fillRect(0, 0, size, size)
  g.globalAlpha = 1
  g.globalCompositeOperation = 'multiply'
  for (let i = 1; i < 6; i++) {
    const y = (i / 6) * size + (rnd() - 0.5) * u
    const band = g.createLinearGradient(0, y - 0.5 * u, 0, y + 0.5 * u)
    band.addColorStop(0, 'rgb(255,255,255)')
    band.addColorStop(0.5, 'rgb(236,236,236)')
    band.addColorStop(1, 'rgb(255,255,255)')
    g.fillStyle = band
    g.fillRect(0, y - 0.5 * u, size, u)
  }
  g.globalCompositeOperation = 'source-over'
  if (!look.coordinates) return c
  g.fillStyle = `rgb(${letters})`
  g.font = `bold ${0.24 * u}px "Helvetica Neue",Arial,sans-serif`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  for (const flip of [false, true]) {
    g.save()
    if (flip) {
      g.translate(size, size)
      g.rotate(Math.PI)
    }
    for (let i = 0; i < 8; i++) {
      g.fillText('abcdefgh'[flip ? 7 - i : i], f + (i + 0.5) * u, size - f + 0.4 * u)
      g.fillText(String(flip ? i + 1 : 8 - i), f - 0.4 * u, f + (i + 0.5) * u)
    }
    g.restore()
  }
  return c
}

export interface Marks {
  last?: string[]
  selected?: string | null
  targets?: { square: string; capture: boolean }[]
  check?: string | null
  /** moves to point out, from their squares to where they go; no more than `ARROWS` are drawn */
  arrows?: { from: string; to: string }[]
  /** squares to point out, in the arrows' blue */
  shown?: string[]
}
const ARROWS = 4

const PLACE_VERTEX = (shader: string) =>
  shader
    .replace('#include <common>', '#include <common>\nvarying vec3 vPlace;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlace = (modelMatrix * vec4(position, 1.0)).xyz;')

export class Board {
  readonly mesh: Mesh
  readonly table: Mesh
  /** picture of the men seen in the lacquer, supplied by the renderer */
  readonly mirror = { map: { value: null as Texture | null }, matrix: { value: new Matrix4() }, on: { value: 0 } }
  /** a seamless plain surface in place of the wooden table; what else stands on it reflects it too */
  readonly plain = { colour: { value: new Color() }, on: { value: 0 } }
  /** 1 while the table is laid with a chosen surface, which a plain colour then only fades into */
  private laid = { value: 0 }
  private surface: Surface = SURFACES.background
  /** colour and strength of the dots for legal moves: on printed green squares the usual green would not show */
  private ink = { value: new Vector4(0.2, 0.33, 0.12, 0.8) }
  private marks = new Uint8Array(8 * 8 * 4)
  private marksTexture = new DataTexture(this.marks, 8, 8)
  /** where each arrow begins and ends, in squares from a1's corner; none is drawn while both are the same */
  private arrows = { value: Array.from({ length: ARROWS }, () => new Vector4()) }
  /** half the width and depth of what stands on the table, for the shade it casts around itself */
  private footprint = { value: new Vector2(BOARD / 2, BOARD / 2) }
  /** another board, the go board, stands on the table in place of this one */
  private away = false
  /** how thick this board is */
  private depth = BOARD_H

  constructor(
    private textures: { dark: Texture; light: Texture; table: Texture; tableNormal: Texture; tableRough: Texture },
    private size: number,
    private anisotropy: number,
    private look: BoardLook,
  ) {
    const picture = this.lay(look)
    this.marksTexture.magFilter = this.marksTexture.minFilter = NearestFilter
    this.marksTexture.needsUpdate = true

    thickness.value = this.depth = depthOf(look)
    const box = slab(thickness.value)
    const material = new MeshPhysicalMaterial({ map: picture, clearcoatRoughness: 0.2 })
    this.varnish(material, look)
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, {
        marks: { value: this.marksTexture },
        occluderList: occluders.list,
        occluderCount: occluders.count,
        mirrorMap: this.mirror.map,
        mirrorMatrix: this.mirror.matrix,
        mirrorOn: this.mirror.on,
        plainColour: this.plain.colour,
        plainOn: this.plain.on,
        boardDepth: thickness,
        markInk: this.ink,
        arrows: this.arrows,
      })
      s.vertexShader = PLACE_VERTEX(s.vertexShader)
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\nvarying vec3 vPlace;\nuniform sampler2D marks, mirrorMap;\nuniform mat4 mirrorMatrix;\nuniform float mirrorOn, plainOn, boardDepth;\nuniform vec3 plainColour;\nuniform vec4 markInk, arrows[${ARROWS}];\n` + occlusionGLSL,
        )
        .replace(
          '#include <map_fragment>',
          /* glsl */ `#include <map_fragment>
          vec2 at = vec2(vPlace.x + 4.0, 4.0 - vPlace.z);
          vec3 glow = vec3(0.0);
          if (vPlace.y > -0.02 && all(greaterThan(at, vec2(0.0))) && all(lessThan(at, vec2(8.0)))) {
            vec4 m = textureLod(marks, (floor(at) + 0.5) / 8.0, 0.0);
            vec2 c = fract(at) - 0.5;
            float edge = max(abs(c.x), abs(c.y)), d = length(c), w = length(fwidth(at)) * 0.7 + 0.003;
            // the last move is a thin line just inside the square's edge, so the veneer still shows
            // and it is darker on a pale square, lighter on a dark one, so it reads on both
            float frame = smoothstep(0.415 - w, 0.415 + w, edge) * (1.0 - smoothstep(0.475 - w, 0.475 + w, edge));
            float pale = smoothstep(0.15, 0.45, dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)));
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.95, 0.74, 0.26), vec3(0.2, 0.075, 0.008), pale), m.r * frame * mix(0.7, 0.85, pale));
            // half of this mark's strength is a square pointed out, all of it the man that is picked up
            float told = m.g > 0.25 && m.g < 0.75 ? smoothstep(0.39 - w, 0.39 + w, edge) * (1.0 - smoothstep(0.475 - w, 0.475 + w, edge)) : 0.0;
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.2, 0.5, 0.85), vec3(0.03, 0.2, 0.42), pale), told * 0.9);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.62, 0.12), step(0.75, m.g) * 0.6);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.05, 0.02), m.a * 0.9 * (1.0 - smoothstep(0.34, 0.74, d)));
            float spot = m.b > 0.75 ? 1.0 - smoothstep(0.13 - w, 0.13 + w, d) : 0.0;
            float ring = m.b > 0.25 && m.b < 0.75 ? smoothstep(0.43 - w, 0.43 + w, d) * step(edge, 0.485) : 0.0;
            float t = max(spot, ring);
            diffuseColor.rgb = mix(diffuseColor.rgb, markInk.rgb, t * markInk.a);
            glow = markInk.rgb * 0.26 * t;
            // an arrow lies on the board, so the men stand on it and their shadows cross it
            for (int i = 0; i < ${ARROWS}; i++) {
              vec2 run = arrows[i].zw - arrows[i].xy;
              float len = length(run);
              if (len < 0.5) continue;
              vec2 dir = run / len, rel = at - arrows[i].xy;
              float along = dot(rel, dir), off = abs(dot(rel, vec2(-dir.y, dir.x)));
              // the head is a triangle whose point ends in the middle of the square
              float tip = len + 0.12, neck = tip - 0.5;
              float shaft = max(off - 0.09, max(0.3 - along, along - neck - 0.01));
              float head = max((off - (tip - along) * 0.56) * 0.87, neck - along);
              float d2 = min(shaft, head), w2 = length(fwidth(at)) * 0.6 + 0.003;
              // a dark edge, so that it reads on pale squares as well as on dark ones
              float body = 1.0 - smoothstep(-w2, w2, d2), rimmed = 1.0 - smoothstep(-w2, w2, d2 - 0.03);
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.01, 0.03, 0.06), rimmed * 0.75);
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.2, 0.42), body * 0.95);
              glow += vec3(0.005, 0.03, 0.07) * body;
            }
          }`,
        )
        .replace(
          '#include <aomap_fragment>',
          /* glsl */ `
          float sky = vPlace.y > -0.1 ? skyVisible(vPlace.xz, 1.0) : 0.55 + 0.45 * smoothstep(-boardDepth, 0.0, vPlace.y);
          reflectedLight.indirectDiffuse *= sky;
          reflectedLight.indirectSpecular *= mix(1.0, sky, 0.6);
          // a matt board has no lacquer, and three then leaves the clearcoat out altogether
          #ifdef USE_CLEARCOAT
          if (mirrorOn > 0.5 && vPlace.y > -0.02) {
            vec4 mp = mirrorMatrix * vec4(vPlace, 1.0);
            vec4 sharp = textureLod(mirrorMap, mp.xy / mp.w, 1.0), soft = textureLod(mirrorMap, mp.xy / mp.w, 3.0);
            float nv = saturate(dot(geometryNormal, geometryViewDir));
            vec3 F = F_Schlick(material.clearcoatF0, material.clearcoatF90, nv);
            // a low view meets the background in the lacquer, not the window of a room that is not there
            clearcoatSpecularIndirect = mix(clearcoatSpecularIndirect, clearcoatSpecularIndirect * 0.12 + plainColour * F, plainOn);
            reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, reflectedLight.indirectSpecular * 0.12 + plainColour * F * 0.35, plainOn);
            clearcoatSpecularIndirect = clearcoatSpecularIndirect * (1.0 - sharp.a) + sharp.rgb * F;
            reflectedLight.indirectSpecular = reflectedLight.indirectSpecular * (1.0 - soft.a) + soft.rgb * F * 0.35;
          }
          #endif
          totalEmissiveRadiance += glow;`,
        )
    }
    this.mesh = new Mesh(box, material)
    this.mesh.position.y = -thickness.value / 2
    this.mesh.receiveShadow = this.mesh.castShadow = true

    for (const t of [textures.table, textures.tableNormal, textures.tableRough]) {
      t.wrapS = t.wrapT = RepeatWrapping
      t.repeat.set(4, 4)
      t.anisotropy = anisotropy
    }
    const top = new CylinderGeometry(TABLE_R, TABLE_R - 0.3, 0.7, 160)
    const wood = new MeshStandardMaterial({ map: textures.table, normalMap: textures.tableNormal, roughnessMap: textures.tableRough, roughness: 1.25, color: 0xd0bfb2 })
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
    }
    this.table = new Mesh(top, wood)
    this.table.position.y = -thickness.value - 0.35
    this.table.receiveShadow = true
  }

  private lay(look: BoardLook): CanvasTexture {
    const { dark, light } = this.textures
    const picture = new CanvasTexture(marquetry(dark.image as Picture, light.image as Picture, this.size, look))
    picture.colorSpace = SRGBColorSpace
    picture.anisotropy = this.anisotropy
    return picture
  }
  /** A matt board is waxed wood with nothing to mirror; the stage then skips drawing the men upside down. */
  private varnish(material: MeshPhysicalMaterial, look: BoardLook) {
    const printed = !!(BOARDS[look.veneers] as Veneers).printed
    const glossy = look.lacquer === 'glossy' && !printed
    // vinyl has a soft sheen of its own, and no lacquer
    material.roughness = glossy ? 0.48 : printed ? 0.52 : 0.66
    if (printed) this.ink.value.set(0.02, 0.05, 0.02, 0.97)
    else this.ink.value.set(0.2, 0.33, 0.12, 0.8)
    material.clearcoat = glossy ? 0.5 : 0
    this.mirror.on.value = glossy && this.mirror.map.value && !this.away ? 1 : 0
  }
  /**
   * Lifts this board off the table for another (half its width and depth, and its height), or puts it back with null.
   * The table moves to meet whichever stands on it.
   */
  makeWay(other: { x: number; z: number; h: number } | null) {
    this.away = !!other
    this.mesh.visible = !other
    const depth = other ? other.h : depthOf(this.look)
    thickness.value = depth
    this.table.position.y = -depth - 0.35
    this.footprint.value.set(other ? other.x : BOARD / 2, other ? other.z : BOARD / 2)
    this.varnish(this.mesh.material as MeshPhysicalMaterial, this.look)
  }
  get glossy() {
    return this.look.lacquer === 'glossy' && !(BOARDS[this.look.veneers] as Veneers).printed
  }
  /** Lays the board again, only if its picture changes; says whether anything did. */
  setLook(look: BoardLook): boolean {
    const before = this.look
    if (painted(look) === painted(before) && look.lacquer === before.lacquer) return false
    this.look = { ...look }
    const material = this.mesh.material as MeshPhysicalMaterial
    if (painted(look) !== painted(before)) {
      material.map?.dispose()
      material.map = this.lay(look)
    }
    const depth = depthOf(look)
    if (depth !== this.depth) {
      // a thin board lies flat on the table, so the table comes up to meet it
      this.depth = depth
      this.mesh.geometry.dispose()
      this.mesh.geometry = slab(depth)
      this.mesh.position.y = -depth / 2
      if (!this.away) {
        thickness.value = depth
        this.table.position.y = -depth - 0.35
      }
    }
    this.varnish(material, look)
    return true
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
    ;(this.table.material as MeshStandardMaterial).normalScale.setScalar(flat ? 0 : this.surface.relief)
  }

  /** Lays the table with a surface, or with the wood that comes with the background (`maps` null). */
  setSurface(surface: Surface, maps: SurfaceMaps | null) {
    const wood = this.table.material as MeshStandardMaterial
    this.surface = surface
    this.laid.value = maps ? 1 : 0
    wood.map = maps?.map ?? this.textures.table
    wood.normalMap = maps?.normal ?? this.textures.tableNormal
    // the room's table has a picture of its roughness; a chosen surface is even
    wood.roughnessMap = maps ? null : this.textures.tableRough
    wood.roughness = maps ? surface.roughness : 1.25
    wood.color.set(maps ? surface.tint : 0xd0bfb2)
    wood.needsUpdate = true
    this.relief()
  }

  /** Colours the squares; says whether anything changed. */
  mark(m: Marks): boolean {
    const before = this.marks.slice()
    const a = this.marks.fill(0)
    const at = (s: string) => ((Number(s[1]) - 1) * 8 + s.charCodeAt(0) - 97) * 4
    for (const s of m.last ?? []) a[at(s)] = 255
    for (const s of m.shown ?? []) a[at(s) + 1] = 128
    if (m.selected) a[at(m.selected) + 1] = 255
    for (const t of m.targets ?? []) a[at(t.square) + 2] = t.capture ? 128 : 255
    if (m.check) a[at(m.check) + 3] = 255
    const middle = (s: string) => [s.charCodeAt(0) - 96.5, Number(s[1]) - 0.5]
    let turned = false
    for (const [i, v] of this.arrows.value.entries()) {
      const arrow = m.arrows?.[i]
      const now = new Vector4().fromArray(arrow ? [...middle(arrow.from), ...middle(arrow.to)] : [0, 0, 0, 0])
      turned ||= !now.equals(v)
      v.copy(now)
    }
    if (a.every((v, i) => v === before[i])) return turned
    return (this.marksTexture.needsUpdate = true)
  }
}
