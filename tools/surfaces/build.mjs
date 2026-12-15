// Makes the table surfaces in public/textures from CC0 photographs, which stay out of the repository.
//   node tools/surfaces/build.mjs <folder with the downloads>
// Poly Haven (2K JPG): black_oak_veneer and rough_linen, diffuse and nor_gl.
// ambientCG (2K-JPG zip, unpacked into folders of their names): Fabric034 and Marble016.
// Cloth is kept grey and dyed by the page, so one photograph serves any colour.
import sharp from 'sharp'
import { statSync } from 'fs'

const from = process.argv[2]
if (!from) throw new Error('usage: node tools/surfaces/build.mjs <folder>')
const to = new URL('../../public/textures/', import.meta.url)

const SURFACES = {
  oak: { colour: 'black_oak_veneer_diff_2k.jpg', normal: 'black_oak_veneer_nor_gl_2k.jpg', size: 2048 },
  baize: { colour: 'Fabric034/Fabric034_2K-JPG_Color.jpg', normal: 'Fabric034/Fabric034_2K-JPG_NormalGL.jpg', size: 1024, grey: true },
  linen: { colour: 'rough_linen_diff_2k.jpg', normal: 'rough_linen_nor_gl_2k.jpg', size: 1024, grey: true },
  stone: { colour: 'Marble016/Marble016_2K-JPG_Color.jpg', normal: 'Marble016/Marble016_2K-JPG_NormalGL.jpg', size: 2048 },
}

for (const [name, s] of Object.entries(SURFACES)) {
  let colour = sharp(`${from}/${s.colour}`).resize(s.size, s.size, { fit: 'fill' })
  // grey, evened to the light end of the range: the dye sets the colour, the weave only shades it
  if (s.grey) colour = colour.greyscale().normalise({ lower: 1, upper: 99 }).linear(0.4, 150)
  const outputs = [
    [colour.webp({ quality: 82 }), `surface_${name}_color.webp`],
    [sharp(`${from}/${s.normal}`).resize(1024, 1024, { fit: 'fill' }).webp({ quality: 86 }), `surface_${name}_normal.webp`],
  ]
  for (const [image, file] of outputs) {
    await image.toFile(new URL(file, to).pathname.replace(/^\/(\w:)/, '$1'))
    console.log(file, Math.round(statSync(new URL(file, to)).size / 1024), 'KB')
  }
}
