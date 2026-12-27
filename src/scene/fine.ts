/**
 * Pictures on the board as sharp as the screen can show them. A card reads a picture at about one of its pixels to one
 * of the screen's and blends between them, which alone looks soft: the lines of a go board went pale, and letters blurred.
 * A still picture is the average of many samples, each shifted a little, so it can read up to three times as fine without the
 * grain dancing. A frame drawn while something moves stands alone, and reads as the card would.
 */
import { ShaderChunk, type IUniform, type WebGLProgramParametersWithUniforms } from 'three'

/** how much finer a picture is read, in halvings of its size (negative is finer): 0 for a moving frame. Set by the stage */
export const finer: IUniform<number> = { value: 0 }
export const AT_REST = -1.5

const plain = ShaderChunk.map_fragment
const sharp = plain.replace('texture2D( map, vMapUv )', 'texture2D( map, vMapUv, finer )')

/** For a material's `onBeforeCompile`: its colour picture is read as finely as `finer` says. */
export function sharpen(s: WebGLProgramParametersWithUniforms) {
  if (sharp === plain) throw new Error('three has changed how it reads a colour picture')
  s.uniforms.finer = finer
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float finer;').replace('#include <map_fragment>', sharp)
}
