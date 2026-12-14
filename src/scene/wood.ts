/**
 * Turned hardwood, shaded as a solid: growth rings are cylinders around a pith that
 * lies outside the billet, so the figure flows over every moulding exactly as it
 * does on a real turned piece.  No texture maps, no seams.
 */
import { Color, DoubleSide, MeshPhysicalMaterial } from 'three'
import { MM } from './layout'

export interface Timber {
  name: string
  /** the side it is offered for */
  side: 'w' | 'b'
  early: string
  late: string
  streak: string
  /** where years of handling have rubbed off stain and polish */
  bare: string
  /** mm between growth rings */
  spacing: number
  rings: number
  fibre: number
  pores: number
  streaks: number
  /** broad bands that still read from the player's chair */
  figure: number
  roughness: number
  clearcoat: number
}

export const TIMBERS = {
  boxwood: { name: 'Boxwood', side: 'w', early: '#eb9a2c', late: '#ad5c0e', streak: '#d67f18', bare: '#f3c98a', spacing: 1.3, rings: 0.34, fibre: 0.26, pores: 0.12, streaks: 0.4, figure: 0.12, roughness: 0.4, clearcoat: 0.75 },
  antique: { name: 'Antique boxwood', side: 'w', early: '#c0762a', late: '#6e3508', streak: '#9c5516', bare: '#dba766', spacing: 1.4, rings: 0.42, fibre: 0.28, pores: 0.16, streaks: 0.5, figure: 0.2, roughness: 0.4, clearcoat: 0.7 },
  maple: { name: 'Maple', side: 'w', early: '#f2c887', late: '#bd8443', streak: '#e0ad66', bare: '#f7dfb8', spacing: 1.8, rings: 0.3, fibre: 0.2, pores: 0.06, streaks: 0.35, figure: 0.12, roughness: 0.42, clearcoat: 0.7 },
  ebony: { name: 'Ebony', side: 'b', early: '#65402a', late: '#150b07', streak: '#2e1a10', bare: '#8a6244', spacing: 3.4, rings: 1, fibre: 0.45, pores: 0.4, streaks: 0.6, figure: 0.5, roughness: 0.42, clearcoat: 0.5 },
  rosewood: { name: 'Rosewood', side: 'b', early: '#8c4a2a', late: '#210e08', streak: '#6e3018', bare: '#b87a50', spacing: 2.6, rings: 0.9, fibre: 0.4, pores: 0.4, streaks: 0.5, figure: 0.36, roughness: 0.4, clearcoat: 0.7 },
  walnut: { name: 'Walnut', side: 'b', early: '#7a4e2e', late: '#38200f', streak: '#5a371e', bare: '#b58a60', spacing: 2.4, rings: 0.7, fibre: 0.4, pores: 0.4, streaks: 0.5, figure: 0.34, roughness: 0.42, clearcoat: 0.6 },
  padauk: { name: 'Padauk', side: 'b', early: '#c65f1e', late: '#6b2a0a', streak: '#9c4212', bare: '#e0a06a', spacing: 2.2, rings: 0.6, fibre: 0.42, pores: 0.4, streaks: 0.5, figure: 0.28, roughness: 0.4, clearcoat: 0.7 },
  red: { name: 'Stained red', side: 'b', early: '#8f130b', late: '#4f0704', streak: '#740d07', bare: '#dba766', spacing: 1.3, rings: 0.34, fibre: 0.26, pores: 0.12, streaks: 0.4, figure: 0.12, roughness: 0.38, clearcoat: 0.8 },
} satisfies Record<string, Timber>
export type TimberName = keyof typeof TIMBERS
/** A remembered or chosen wood, if that side can have it. */
export const timberFor = (side: 'w' | 'b', name: string | undefined): TimberName =>
  name && Object.hasOwn(TIMBERS, name) && TIMBERS[name as TimberName].side === side ? (name as TimberName) : side === 'w' ? 'boxwood' : 'ebony'

const woodGLSL = /* glsl */ `
uniform vec3 woodEarly, woodLate, woodStreak, otherEarly, otherLate, otherStreak;
uniform float woodSpacing, woodRings, woodFibre, woodPores, woodStreaks, woodFigure, woodWear;
uniform vec3 woodBare;
varying vec3 vWood;
varying vec3 vSeed;
varying vec4 vBake;
float h31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float vFigure;
vec3 timber(vec3 p, vec3 earlyWood, vec3 lateWood, vec3 streakWood) {
  float px = length(fwidth(p));                       // mm per pixel, to fade detail before it aliases
  vec3 q = p + vSeed * 91.7;
  vec2 pith = (vSeed.xy - 0.5) * 12.0 + vec2(cos(vSeed.z * 6.283), sin(vSeed.z * 6.283)) * 24.0;
  vec2 c = p.xz - pith + p.y * 0.045 * (vSeed.yz - 0.5);
  float r = length(c) + (n3(q * vec3(0.07, 0.018, 0.07)) - 0.5) * 5.0 + (n3(q * vec3(0.4, 0.05, 0.4)) - 0.5) * 0.7;
  float s = r / woodSpacing + 1.3 * n3(vec3(r * 0.16, vSeed.x * 50.0, 0.0));
  float f = fract(s);
  float late = smoothstep(0.25, 0.9, f) * (1.0 - smoothstep(0.93, 1.0, f));
  late = mix(late, 0.35, clamp(px / woodSpacing * 1.6, 0.0, 1.0));
  float broad = n3(q * vec3(0.16, 0.022, 0.16)) * 0.65 + n3(q * vec3(0.5, 0.06, 0.5)) * 0.35;
  float fade = 1.0 - clamp(px * 3.0, 0.0, 1.0);
  float fibre = (n3(q * vec3(5.0, 0.22, 5.0)) - 0.5) * fade + (n3(q * vec3(1.6, 0.09, 1.6)) - 0.5) * 0.7;
  float pore = smoothstep(0.7, 0.86, n3(q * vec3(4.2, 0.3, 4.2))) * fade;
  vec3 col = mix(earlyWood, lateWood, late * woodRings);
  col = mix(col, streakWood, smoothstep(0.42, 0.75, broad) * woodStreaks);
  // groups of dense rings and long dark streaks, several millimetres wide
  float band = n3(vec3(r * 0.42, vSeed.y * 40.0, p.y * 0.006));
  float vein = n3(q * vec3(0.75, 0.03, 0.75));
  float dark = smoothstep(0.45, 0.8, band) * 0.65 + smoothstep(0.52, 0.8, vein) * 0.55;
  col = mix(col, lateWood, clamp(dark * woodFigure * 1.6, 0.0, 0.9));
  col *= 1.0 + fibre * woodFibre * 2.0;
  col *= 1.0 - pore * woodPores;
  vFigure = fibre * 0.7 + pore * 0.8 + late * 0.2 + dark * 0.25;
  return col * (0.94 + 0.12 * vSeed.y);
}
/** A century of play, in colour only: rubbed edges, grime in the cuts, bruises and scratches. */
vec3 worn(vec3 col, vec3 p, float edge, float open) {
  vec3 q = p + vSeed * 57.3;
  float px = length(fwidth(p));
  float own = 0.75 + 0.5 * vSeed.x;                    // some men have seen more play than others
  float cloud = n3(q * 0.11) * 0.6 + n3(q * 0.31) * 0.4;
  float crumb = n3(q * vec3(1.9, 0.5, 1.9)) * 0.6 + n3(q * vec3(4.1, 1.3, 4.1)) * 0.4;
  // the stain goes first where fingers and the board touch
  float rub = smoothstep(0.535, 0.66, edge + (crumb - 0.5) * 0.12 + (cloud - 0.5) * 0.06); // 0.5 is a flat surface
  float foot = (1.0 - smoothstep(0.6, 4.5, p.y + crumb * 2.4)) * 0.6;
  float grip = smoothstep(0.5, 0.78, cloud) * 0.34;
  col = mix(col, woodBare * (0.8 + 0.4 * crumb), clamp(max(rub, foot) * 0.95 + grip, 0.0, 0.92) * own * smoothstep(0.25, 0.7, open));
  // the finish has darkened unevenly with age
  col *= mix(vec3(1.0), vec3(0.74, 0.64, 0.5), smoothstep(0.35, 0.8, n3(q * vec3(0.17, 0.09, 0.17) + 9.0)) * 0.85);
  // grime settles in the cuts
  col = mix(col, vec3(0.035, 0.022, 0.013), (1.0 - smoothstep(0.4, 1.0, open + (crumb - 0.5) * 0.14)) * 0.82);
  // bruises
  float bruise = smoothstep(0.74, 0.93, n3(q * vec3(0.45, 0.3, 0.45) + 31.0) + (crumb - 0.5) * 0.12);
  col = mix(col, col * 0.45, bruise * 0.6);
  // scratches: thin level sets of two slanted noises
  float fine = 1.0 - clamp(px * 1.8, 0.0, 1.0);
  for (int i = 0; i < 2; i++) {
    float s = i == 0 ? 1.0 : -1.0;
    vec3 u = vec3(q.x + s * q.y * 0.6, q.y * 0.25, q.z - s * q.y * 0.4);
    float line = abs(n3(u * vec3(0.55, 0.12, 0.55) + float(i) * 17.0) - 0.5);
    float here = smoothstep(0.6, 0.75, n3(q * 0.23 + float(i) * 5.0));
    col = mix(col, woodBare, (1.0 - smoothstep(0.0, 0.006 + px * 0.02, line)) * here * 0.5 * fine);
  }
  return col;
}
`

/** Vertex attributes: "bake" holds ambient visibility, edge wear and finials of the `other` side's wood from the sculpt. */
export function woodMaterial(name: TimberName, other: TimberName): MeshPhysicalMaterial {
  const m = new MeshPhysicalMaterial({ clearcoatRoughness: 0.16, ior: 1.5, shadowSide: DoubleSide })
  const uniforms = {
    woodEarly: { value: new Color() },
    woodLate: { value: new Color() },
    woodStreak: { value: new Color() },
    otherEarly: { value: new Color() },
    otherLate: { value: new Color() },
    otherStreak: { value: new Color() },
    woodSpacing: { value: 1 },
    woodRings: { value: 0 },
    woodFibre: { value: 0 },
    woodPores: { value: 0 },
    woodStreaks: { value: 0 },
    woodFigure: { value: 0 },
    woodWear: { value: 0 },
    woodBare: { value: new Color() },
  }
  m.userData.uniforms = uniforms
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 bake;\nattribute vec3 seed;\nvarying vec3 vWood;\nvarying vec3 vSeed;\nvarying vec4 vBake;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvWood = position * ${(1 / MM).toFixed(1)};\nvSeed = seed;\nvBake = bake;`)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\n' + woodGLSL)
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
        float finial = step(0.5, vBake.b);
        vec3 grain = timber(vWood, mix(woodEarly, otherEarly, finial), mix(woodLate, otherLate, finial), mix(woodStreak, otherStreak, finial));
        float cavity = smoothstep(0.1, 0.75, vBake.r);
        grain *= mix(vec3(0.36, 0.3, 0.26), vec3(1.0), cavity);        // stain settles in the cuts
        grain *= 1.0 + (vBake.g - 0.5) * 0.35 * step(0.5, vBake.g);    // and rubs off the arrises
        if (woodWear > 0.0) grain = mix(grain, worn(grain, vWood, vBake.g, vBake.r), woodWear);
        float baize = 1.0 - step(0.02, vWood.y);                       // seen when a king lies down
        diffuseColor.rgb = mix(grain, vec3(0.012, 0.06, 0.03), baize);`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness + vFigure * 0.16 + (1.0 - cavity) * 0.25 + baize, 0.08, 1.0);')
      // open grain drinks the polish: the sheen breaks up along it
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= clamp(1.0 - vFigure * 0.7, 0.25, 1.0) * (1.0 - baize);\nmaterial.clearcoatRoughness = clamp(material.clearcoatRoughness + vFigure * 0.12, 0.08, 1.0);')
      .replace(
        '#include <aomap_fragment>',
        /* glsl */ `
        float seat = 0.62 + 0.38 * smoothstep(0.0, 24.0, vWood.y);     // the board hides the lower sky
        float sky = vBake.r * seat;
        reflectedLight.indirectDiffuse *= sky;
        float nv = saturate(dot(geometryNormal, geometryViewDir));
        reflectedLight.indirectSpecular *= computeSpecularOcclusion(nv, sky, material.roughness);
        clearcoatSpecularIndirect *= computeSpecularOcclusion(nv, sky, material.clearcoatRoughness);`,
      )
  }
  setTimber(m, name, other)
  return m
}

export function setTimber(m: MeshPhysicalMaterial, name: TimberName, other: TimberName) {
  const t = TIMBERS[name]
  const u = m.userData.uniforms
  u.otherEarly.value.set(TIMBERS[other].early)
  u.otherLate.value.set(TIMBERS[other].late)
  u.otherStreak.value.set(TIMBERS[other].streak)
  u.woodEarly.value.set(t.early)
  u.woodLate.value.set(t.late)
  u.woodStreak.value.set(t.streak)
  u.woodBare.value.set(t.bare)
  u.woodSpacing.value = t.spacing
  u.woodRings.value = t.rings
  u.woodFibre.value = t.fibre
  u.woodPores.value = t.pores
  u.woodStreaks.value = t.streaks
  u.woodFigure.value = t.figure
  m.roughness = t.roughness
  m.clearcoat = t.clearcoat
}
