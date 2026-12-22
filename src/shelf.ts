/**
 * Where the library's entries are stored: the browser's database, as localStorage holds only some five megabytes. In a
 * window that keeps nothing (private browsing in some browsers) every call fails, and the page says so.
 */
import type { Entry } from './library'

let opened: Promise<IDBDatabase> | null = null
function open(): Promise<IDBDatabase> {
  opened ??= new Promise<IDBDatabase>((done, fail) => {
    const r = indexedDB.open('staunton', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('games', { keyPath: 'id' })
    r.onsuccess = () => {
      // another tab with a newer version of the site may want to change the database
      r.result.onversionchange = () => (r.result.close(), (opened = null))
      done(r.result)
    }
    r.onerror = () => fail(r.error ?? new Error('no database'))
  })
  // the next call tries again
  opened.catch(() => (opened = null))
  return opened
}
async function ask<T>(mode: IDBTransactionMode, what: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  return new Promise<T>((done, fail) => {
    const t = db.transaction('games', mode)
    const r = what(t.objectStore('games'))
    // a change counts once it is written down, not once it is accepted
    t.oncomplete = () => done(r.result)
    t.onerror = t.onabort = () => fail(t.error ?? r.error ?? new Error('not kept'))
  })
}
export const shelf = {
  all: () => ask<Entry[]>('readonly', (s) => s.getAll()),
  get: (id: string) => ask<Entry | undefined>('readonly', (s) => s.get(id)),
  put: (e: Entry) => ask('readwrite', (s) => s.put(e)),
  /** all of them, or none */
  putAll: (all: Entry[]) => (all.length ? ask('readwrite', (s) => all.map((e) => s.put(e)).at(-1)!) : Promise.resolve()),
  remove: (id: string) => ask('readwrite', (s) => s.delete(id)),
}
