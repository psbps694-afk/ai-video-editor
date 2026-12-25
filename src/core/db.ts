import type { Project } from './types'
let dbp: Promise<IDBDatabase> | null = null
const open = () => dbp ??= new Promise((ok, no) => {
  const r = indexedDB.open('taiyar', 1)
  r.onupgradeneeded = () => { for (const s of ['projects', 'media', 'kv']) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s) }
  r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); dbp = null }; ok(r.result) }; r.onerror = () => { dbp = null; no(r.error) }; r.onblocked = () => no(new Error('Storage is busy in another tab'))
})
async function run<T>(store: string, mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open(); return new Promise((ok, no) => { const tx = db.transaction(store, mode); const r = f(tx.objectStore(store)); if (mode === 'readonly') r.onsuccess = () => ok(r.result); else tx.oncomplete = () => ok(r.result); tx.onabort = tx.onerror = () => no(tx.error ?? r.error) })
}
export const db = {
  get: <T,>(s: string, k: string) => run<T>(s, 'readonly', o => o.get(k)), put: (s: string, k: string, v: unknown) => run(s, 'readwrite', o => o.put(v, k)), del: (s: string, k: string) => run(s, 'readwrite', o => o.delete(k)),
  all: <T,>(s: string) => run<T[]>(s, 'readonly', o => o.getAll()), keys: (s: string) => run<IDBValidKey[]>(s, 'readonly', o => o.getAllKeys()),
}
export async function deleteProject(id: string) {
  await db.del('projects', id); const left = await db.all<Project>('projects'); const used = new Set(left.flatMap(p => [...Object.keys(p.media), ...Object.keys(p.customLuts).map(k => 'lut:' + k)]))
  for (const k of await db.keys('media')) if (!used.has(String(k))) await db.del('media', String(k))
}
