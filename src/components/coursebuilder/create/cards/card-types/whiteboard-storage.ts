/** Saves whiteboard drawings on this device, in IndexedDB because pasted images can be large. */
const DB_NAME = "neptino-whiteboards"
const STORE = "boards"

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb()
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode)
      const request = action(transaction.objectStore(STORE))
      transaction.oncomplete = () => resolve(request.result)
      transaction.onerror = () => reject(transaction.error)
      transaction.onabort = () => reject(transaction.error)
    })
  } finally {
    db.close()
  }
}

/** Returns the saved scene as JSON, or null when there is none or storage is unavailable. */
export async function loadWhiteboard(key: string): Promise<string | null> {
  try {
    const value = await run<unknown>("readonly", (store) => store.get(key))
    return typeof value === "string" ? value : null
  } catch {
    return null
  }
}

/** Returns false when the drawing could not be saved, for example in some private windows. */
export async function saveWhiteboard(key: string, scene: string): Promise<boolean> {
  try {
    await run("readwrite", (store) => store.put(scene, key))
    return true
  } catch {
    return false
  }
}
