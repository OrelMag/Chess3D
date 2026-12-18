// node tools/icons.mjs
// Draws the app icons in public/icons: a square split by a diagonal, chess on one side and Go on the other; the bishop of the favicon in index.html across it.
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

const ART = `<clipPath id='t'><path d='M32 0V32H0z'/></clipPath><path d='M11.13 24.43L11.92 24.15L11.93 24.04L11.37 23.68L11.03 23.35L10.84 22.99L10.85 22.72L10.97 22.48L11.21 22.23L12.14 21.70L12.41 21.50L12.74 21.07L12.91 20.61L13.49 20.13L13.75 19.41L13.96 18.67L14.21 17.01L14.31 14.51L14.01 14.39L13.05 14.21L12.73 14.00L12.60 13.78L12.64 13.64L12.79 13.49L13.41 13.22L13.34 12.97L13.38 12.75L13.57 12.46L13.88 12.19L13.93 11.88L13.79 11.76L13.75 11.66L13.94 11.42L13.37 9.83L13.21 9.21L13.16 8.67L13.21 8.14L13.48 7.43L13.92 6.69L14.54 5.95L15.73 4.69L15.58 4.40L15.52 4.17L15.54 3.91L15.62 3.69L15.81 3.52L16.13 3.51L16.35 3.65L16.47 3.97L16.45 4.32L16.27 4.69L17.53 6.03L18.14 6.78L18.61 7.63L18.82 8.35L18.84 8.78L18.77 9.31L18.06 11.42L18.25 11.66L18.21 11.76L18.07 11.88L18.12 12.19L18.43 12.46L18.62 12.75L18.66 12.97L18.59 13.22L19.21 13.49L19.36 13.64L19.40 13.78L19.27 14.00L18.95 14.21L17.95 14.40L17.68 14.52L17.80 17.08L17.92 18.05L18.09 18.87L18.51 20.13L19.09 20.61L19.23 21.01L19.45 21.35L19.80 21.67L20.79 22.23L20.99 22.43L21.13 22.66L21.16 22.99L21.01 23.30L20.63 23.68L20.08 24.03L20.07 24.14L20.74 24.37L21.12 24.57L21.52 24.90L21.57 25.12L21.42 25.35L21.12 25.50L10.88 25.50L10.53 25.31L10.44 25.17L10.42 25.02L10.59 24.79L11.13 24.43z' fill='#e3b566'/><path d='M11.13 24.43L11.92 24.15L11.93 24.04L11.37 23.68L11.03 23.35L10.84 22.99L10.85 22.72L10.97 22.48L11.21 22.23L12.14 21.70L12.41 21.50L12.74 21.07L12.91 20.61L13.49 20.13L13.75 19.41L13.96 18.67L14.21 17.01L14.31 14.51L14.01 14.39L13.05 14.21L12.73 14.00L12.60 13.78L12.64 13.64L12.79 13.49L13.41 13.22L13.34 12.97L13.38 12.75L13.57 12.46L13.88 12.19L13.93 11.88L13.79 11.76L13.75 11.66L13.94 11.42L13.37 9.83L13.21 9.21L13.16 8.67L13.21 8.14L13.48 7.43L13.92 6.69L14.54 5.95L15.73 4.69L15.58 4.40L15.52 4.17L15.54 3.91L15.62 3.69L15.81 3.52L16.13 3.51L16.35 3.65L16.47 3.97L16.45 4.32L16.27 4.69L17.53 6.03L18.14 6.78L18.61 7.63L18.82 8.35L18.84 8.78L18.77 9.31L18.06 11.42L18.25 11.66L18.21 11.76L18.07 11.88L18.12 12.19L18.43 12.46L18.62 12.75L18.66 12.97L18.59 13.22L19.21 13.49L19.36 13.64L19.40 13.78L19.27 14.00L18.95 14.21L17.95 14.40L17.68 14.52L17.80 17.08L17.92 18.05L18.09 18.87L18.51 20.13L19.09 20.61L19.23 21.01L19.45 21.35L19.80 21.67L20.79 22.23L20.99 22.43L21.13 22.66L21.16 22.99L21.01 23.30L20.63 23.68L20.08 24.03L20.07 24.14L20.74 24.37L21.12 24.57L21.52 24.90L21.57 25.12L21.42 25.35L21.12 25.50L10.88 25.50L10.53 25.31L10.44 25.17L10.42 25.02L10.59 24.79L11.13 24.43z' fill='#23160e' clip-path='url(#t)'/><circle cx='6' cy='6' r='4' fill='#f4ecd8'/><circle cx='26' cy='26' r='4' fill='#0d0805'/>`
// rounded for the browser's own lists; full bleed, the drawing inside the middle 80%, for icons that the phone cuts to a shape
const svg = (round, scale) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <clipPath id="r"><rect width="32" height="32" rx="${round ? 6 : 0}"/></clipPath>
  <rect width="32" height="32" fill="#23160e" clip-path="url(#r)"/>
  <path d="M32 0V32H0z" fill="#e3b566" clip-path="url(#r)"/>
  <g transform="translate(16 16) scale(${scale}) translate(-16 -16)">${ART}</g>
</svg>`
const ICONS = [
  ['icon-192.png', 192, true, 1],
  ['icon-512.png', 512, true, 1],
  ['maskable-512.png', 512, false, 0.72],
  // iOS rounds the corners itself
  ['apple-touch-icon.png', 180, false, 0.85],
]
mkdirSync('public/icons', { recursive: true })
const b = await chromium.launch({ channel: 'chrome' })
for (const [name, size, round, scale] of ICONS) {
  const p = await b.newPage({ viewport: { width: size, height: size } })
  await p.setContent(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg(round, scale)}`)
  await p.screenshot({ path: `public/icons/${name}`, omitBackground: true })
  await p.close()
}
await b.close()
console.log('icons written')
