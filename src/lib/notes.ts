/**
 * Lokale Notizen der Spieler: IndexedDB mit localStorage-Fallback.
 * Keinerlei Netzwerkübertragung. Key = token + Rundennummer.
 */

const DB_NAME = 'pnp-rotation-notes'
const STORE = 'notes'
const LS_PREFIX = 'pnp-note:'

let dbPromise: Promise<IDBDatabase | null> | null = null

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null)
      return
    }
    try {
      const req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => {
        req.result.createObjectStore(STORE)
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
  return dbPromise
}

function lsKey(token: string, round: number): string {
  return `${LS_PREFIX}${token}:${round}`
}

export async function loadNote(token: string, round: number): Promise<string> {
  const db = await openDb()
  if (!db) {
    return localStorage.getItem(lsKey(token, round)) ?? ''
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readonly')
      const req = tx.objectStore(STORE).get(`${token}:${round}`)
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : '')
      req.onerror = () => resolve(localStorage.getItem(lsKey(token, round)) ?? '')
    } catch {
      resolve(localStorage.getItem(lsKey(token, round)) ?? '')
    }
  })
}

export async function saveNote(token: string, round: number, text: string): Promise<void> {
  const db = await openDb()
  if (!db) {
    if (text) localStorage.setItem(lsKey(token, round), text)
    else localStorage.removeItem(lsKey(token, round))
    return
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite')
      const store = tx.objectStore(STORE)
      if (text) store.put(text, `${token}:${round}`)
      else store.delete(`${token}:${round}`)
      tx.oncomplete = () => resolve()
      tx.onerror = () => {
        if (text) localStorage.setItem(lsKey(token, round), text)
        resolve()
      }
    } catch {
      if (text) localStorage.setItem(lsKey(token, round), text)
      resolve()
    }
  })
}

/** Lädt alle Notizen eines Tokens (für TXT-Export). */
export async function loadAllNotes(token: string): Promise<Map<number, string>> {
  const out = new Map<number, string>()
  const db = await openDb()
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE, 'readonly')
        const req = tx.objectStore(STORE).openCursor()
        req.onsuccess = () => {
          const cursor = req.result
          if (!cursor) {
            resolve()
            return
          }
          const key = String(cursor.key)
          if (key.startsWith(`${token}:`) && typeof cursor.value === 'string') {
            out.set(Number(key.slice(token.length + 1)), cursor.value)
          }
          cursor.continue()
        }
        req.onerror = () => resolve()
      } catch {
        resolve()
      }
    })
  }
  // Fallback/Ergänzung aus localStorage
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    if (k?.startsWith(`${LS_PREFIX}${token}:`)) {
      const round = Number(k.slice(LS_PREFIX.length + token.length + 1))
      if (!out.has(round)) out.set(round, localStorage.getItem(k) ?? '')
    }
  }
  return out
}
