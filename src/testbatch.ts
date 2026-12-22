/**
 * `#site-test&batch`: a series of short runs of the site's test (`sitetest.ts`) from one press of Start, each in a page
 * of its own and each with one suspect taken away. A page Safari ends is loaded again at the same address, which counts
 * that run as a crash and goes on with the next; should Safari give up and show an error instead, opening the link
 * again goes on too. Read by `main.ts` before the scene is made, as some runs do without it. No DOM but the storage.
 */
const KEY = 'staunton.siteTestSeries'
/** the first series, of 22 December, whose result is shown with this one's */
const EARLIER = 'staunton.siteTestBatch'
/** what every run shares: the kind that died most regularly, some 16 s after loading, with little else going on */
const BASE = '&capture&nonudge&slow'
const KINDS: [string, string][] = [
  ['', 'as it crashed before'],
  ['&noscene', 'without the 3D scene'],
  ['&nohold&nothrift', 'the scene never put away'],
  ['&late=20', 'started 20 s late'],
]
/** last, as the worker comes back with a download that would disturb the run after it */
const ALONE: [string, string] = ['&nosw', 'without the service worker']
const ORDER = [...KINDS, ...KINDS, ALONE, ALONE]

export interface Batch {
  at: number
  running: boolean
  /** Start was pressed, so a page loaded again goes on by itself */
  begun?: boolean
  results: string[]
}
const read = (key: string) => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}
export const keepBatch = (b: Batch) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(b))
  } catch {
    // the series cannot go on without it
  }
}
export const endBatch = () => localStorage.removeItem(KEY)
/** how long each run goes on after its page loads (`&batch=20` for less) */
export const BATCH_SECONDS = Number(/&batch=(\d+)/.exec(location.hash)?.[1] ?? 42)
export const batch: Batch | null = /^#site-test.*&batch\b/.test(location.hash) ? ((read(KEY) as Batch | null) ?? { at: 0, running: false, results: [] }) : null
export const batchLength = ORDER.length

/** what a run that never said it had finished had come to, from the count it kept at every look */
if (batch?.running) {
  const died = read('staunton.siteTest') as { looks?: number; sinceLoad?: number; gpu?: boolean; events?: string[]; at?: number; beat?: number } | null
  const beat = died?.beat && died.at ? `, the page alive ${((died.beat - died.at) / 1000).toFixed(1)} s after the last` : ''
  batch.results.push(
    `CRASHED after ${died?.looks ?? '?'} positions, ${((died?.sinceLoad ?? 0) / 1000).toFixed(1)} s after loading${beat}${died?.gpu ? '' : ', NOT on the card'}${died?.events?.length ? ` [${died.events.join('; ')}]` : ''}`,
  )
  batch.at++
  batch.running = false
  keepBatch(batch)
}
export const batchOver = !!batch && batch.at >= ORDER.length
/** the flags of the test this page runs: those of the address, or of the series' next run */
export const testFlags = batch ? `#site-test${batchOver ? '' : BASE + ORDER[batch.at][0]}` : location.hash
export const summary = () => {
  const earlier = (read(EARLIER) as Batch | null)?.results
  return [...(batch?.results ?? []).map((l, i) => `${i + 1}. ${ORDER[i][1]}: ${l}`), ...(earlier?.length ? ['The series before:', ...earlier.map((l, i) => `${i + 1}. ${l}`)] : [])].join('\n')
}
