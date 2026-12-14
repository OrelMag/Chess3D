/**
 * Turned hardwood, shaded as a solid: growth rings are cylinders around a pith that
 * lies outside the billet, so the figure flows over every moulding exactly as it
 * does on a real turned piece.  No texture maps, no seams.
 */
import { Color, DoubleSide, MeshPhysicalMaterial } from 'three'
import { MM } from './layout'

export interface Timber {
  name: string
  early: string
  late: string
  streak: string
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
  boxwood: { name: 'Boxwood', early: '#eb9a2c', late: '#ad5c0e', streak: '#d67f18', spacing: 1.3, rings: 0.34, fibre: 0.26, pores: 0.12, streaks: 0.4, figure: 0.12, roughness: 0.4, clearcoat: 0.75 },
  antique: { name: 'Antique boxwood', early: '#c0762a', late: '#6e3508', streak: '#9c5516', spacing: 1.4, rings: 0.42, fibre: 0.28, pores: 0.16, streaks: 0.5, figure: 0.2, roughness: 0.4, clearcoat: 0.7 },
  ebony: { name: 'Ebony', early: '#65402a', late: '#150b07', streak: '#2e1a10', spacing: 3.4, rings: 1, fibre: 0.45, pores: 0.4, streaks: 0.6, figure: 0.5, roughness: 0.42, clearcoat: 0.5 },
  rosewood: { name: 'Rosewood', early: '#8c4a2a', late: '#210e08', streak: '#6e3018', spacing: 2.6, rings: 0.9, fibre: 0.4, pores: 0.4, streaks: 0.5, figure: 0.36, roughness: 0.4, clearcoat: 0.7 },
} satisfies Record<string, Timber>
export type TimberName = keyof typeof TIMBERS

const woodGLSL = /* glsl */ `
uniform vec3 woodEarly, woodLate, woodStreak;
uniform float woodSpacing, woodRings, woodFibre, woodPores, woodStreaks, woodFigure;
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
vec3 timber(vec3 p) {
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
  vec3 col = mix(woodEarly, woodLate, late * woodRings);
  col = mix(col, woodStreak, smoothstep(0.42, 0.75, broad) * woodStreaks);
  // groups of dense rings and long dark streaks, several millimetres wide
  float band = n3(vec3(r * 0.42, vSeed.y * 40.0, p.y * 0.006));
  float vein = n3(q * vec3(0.75, 0.03, 0.75));
  float dark = smoothstep(0.45, 0.8, band) * 0.65 + smoothstep(0.52, 0.8, vein) * 0.55;
  col = mix(col, woodLate, clamp(dark * woodFigure * 1.6, 0.0, 0.9));
  col *= 1.0 + fibre * woodFibre * 2.0;
  col *= 1.0 - pore * woodPores;
  vFigure = fibre * 0.7 + pore * 0.8 + late * 0.2 + dark * 0.25;
  return col * (0.94 + 0.12 * vSeed.y);
}
`

/** Vertex attributes: "bake" holds ambient visibility and edge wear from the sculpt. */
export function woodMaterial(name: TimberName): MeshPhysicalMaterial {
  const m = new MeshPhysicalMaterial({ clearcoatRoughness: 0.16, ior: 1.5, shadowSide: DoubleSide })
  const uniforms = {
    woodEarly: { value: new Color() },
    woodLate: { value: new Color() },
    woodStreak: { value: new Color() },
    woodSpacing: { value: 1 },
    woodRings: { value: 0 },
    woodFibre: { value: 0 },
    woodPores: { value: 0 },
    woodStreaks: { value: 0 },
    woodFigure: { value: 0 },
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
        vec3 grain = timber(vWood);
        float cavity = smoothstep(0.1, 0.75, vBake.r);
        grain *= mix(vec3(0.36, 0.3, 0.26), vec3(1.0), cavity);        // stain settles in the cuts
        grain *= 1.0 + (vBake.g - 0.5) * 0.35 * step(0.5, vBake.g);    // and rubs off the arrises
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
  setTimber(m, name)
  return m
}

export function setTimber(m: MeshPhysicalMaterial, name: TimberName) {
  const t = TIMBERS[name]
  const u = m.userData.uniforms
  u.woodEarly.value.set(t.early)
  u.woodLate.value.set(t.late)
  u.woodStreak.value.set(t.streak)
  u.woodSpacing.value = t.spacing
  u.woodRings.value = t.rings
  u.woodFibre.value = t.fibre
  u.woodPores.value = t.pores
  u.woodStreaks.value = t.streaks
  u.woodFigure.value = t.figure
  m.roughness = t.roughness
  m.clearcoat = t.clearcoat
}
