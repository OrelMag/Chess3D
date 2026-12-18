// node tools/icons.mjs
// Draws the app icons in public/icons: the pawn of the favicon in index.html over a 9×9 Go board with its handicap points, with a black and a white stone.
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

const ART = `<path d='M5 5.0H27M5.0 5V27M5 7.75H27M7.75 5V27M5 10.5H27M10.5 5V27M5 13.25H27M13.25 5V27M5 16.0H27M16.0 5V27M5 18.75H27M18.75 5V27M5 21.5H27M21.5 5V27M5 24.25H27M24.25 5V27M5 27.0H27M27.0 5V27' fill='none' stroke='#e3b566' stroke-opacity='.4' stroke-width='.45' stroke-linecap='square'/><g fill='#e3b566' fill-opacity='1'><circle cx='10.5' cy='10.5' r='.75'/><circle cx='21.5' cy='10.5' r='.75'/><circle cx='10.5' cy='21.5' r='.75'/><circle cx='21.5' cy='21.5' r='.75'/><circle cx='16' cy='16' r='.75'/></g><path d='M16 4a4.4 4.4 0 0 1 2.600 8h1.400v1.800h-1.800c.3 3.500 1.400 5.200 3.100 6.500V24h-10.600v-3.100c1.700-1.300 2.800-3 3.100-6.500h-1.800V12h1.400A4.400 4.400 0 0 1 16 4z' fill='#e3b566'/><circle cx='5' cy='27' r='3.600' fill='#0d0805' stroke='#e3b566' stroke-width='.8'/><circle cx='27' cy='27' r='3.600' fill='#f4ecd8'/>`
// rounded for the browser's own lists; full bleed, the drawing inside the middle 80%, for icons that the phone cuts to a shape
const svg = (round, scale) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="${round ? 6 : 0}" fill="#23160e"/>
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
