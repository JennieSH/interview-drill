import type { Attempt, Bank } from '../types.ts'
import type { BackupState } from './backup.ts'

const NAME = 'interview-drill'

let opening: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(NAME, 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore('attempts', { keyPath: 'id' })
      request.result.createObjectStore('kv')
    }
    request.onsuccess = () => {
      // 系統關掉連線後，下次使用時重新開啟
      request.result.onclose = () => (opening = null)
      resolve(request.result)
    }
    request.onerror = () => {
      opening = null
      reject(request.error)
    }
  })
  return opening
}

const result = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

async function write(change: (attempts: IDBObjectStore, kv: IDBObjectStore) => void) {
  const tx = (await openDb()).transaction(['attempts', 'kv'], 'readwrite')
  change(tx.objectStore('attempts'), tx.objectStore('kv'))
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error)
  })
}

export interface Stored {
  bank: Bank | null
  attempts: Attempt[]
  lastBackup: BackupState | null
}

export async function loadAll(): Promise<Stored> {
  const tx = (await openDb()).transaction(['attempts', 'kv'])
  const kv = tx.objectStore('kv')
  const [bank, attempts, lastBackup] = await Promise.all([
    result<Bank | undefined>(kv.get('bank')),
    result<Attempt[]>(tx.objectStore('attempts').getAll()),
    result<BackupState | undefined>(kv.get('lastBackup')),
  ])
  return { bank: bank ?? null, attempts, lastBackup: lastBackup ?? null }
}

export const saveAttempt = (attempt: Attempt) => write((attempts) => void attempts.put(attempt))

/** 只用來復原剛按下的自評。 */
export const deleteAttempt = (id: string) => write((attempts) => void attempts.delete(id))

export const saveLastBackup = (state: BackupState) =>
  write((_, kv) => void kv.put(state, 'lastBackup'))

/** 題庫和紀錄在同一個 transaction 寫入，不會只成功一半。 */
export const saveImport = (bank: Bank | null, newAttempts: Attempt[]) =>
  write((attempts, kv) => {
    if (bank) kv.put(bank, 'bank')
    for (const a of newAttempts) attempts.put(a)
  })
