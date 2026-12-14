// node tools/shoot.mjs out.png [width height] [js to run in the page before the picture]
import { chromium } from 'playwright-core'
const [out, w = '1600', h = '900', js = '', url = 'http://localhost:5199/#debug'] = process.argv.slice(2)
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] })
const p = await b.newPage({ viewport: { width: +w, height: +h } })
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 1500)))
p.on('pageerror', (e) => console.log('PAGEERROR', e.message))
await p.goto(url)
await p.waitForFunction(() => window.staunton, null, { timeout: 60000 })
if (js) console.log('->', await p.evaluate(`(async()=>{const s=window.staunton,wait=(t)=>new Promise(r=>setTimeout(r,t));${js}})()`))
await p.waitForFunction(() => staunton.table.stage.settled, null, { timeout: 60000 }).catch(() => console.log('did not settle'))
await p.screenshot({ path: out })
console.log(await p.evaluate(() => { const g = staunton.table.stage.renderer.getContext(); const i = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(i.UNMASKED_RENDERER_WEBGL) }))
await b.close()
