// node tools/icons.mjs
// Draws the app icons in public/icons from the pawn of the favicon in index.html.
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

const PAWN = 'M16 5a5 5 0 0 1 2.9 9.1h1.6v2h-2c.3 4 1.6 5.9 3.5 7.4V27h-12v-3.5c1.9-1.5 3.2-3.4 3.5-7.4h-2v-2h1.6A5 5 0 0 1 16 5z'
// rounded for the browser's own lists; full bleed, the pawn inside the middle 80%, for icons that the phone cuts to a shape
const svg = (round, scale) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="${round ? 6 : 0}" fill="#23160e"/>
  <path d="${PAWN}" fill="#e3b566" transform="translate(16 16) scale(${scale}) translate(-16 -16)"/>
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
