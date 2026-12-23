import type { Attempt, Backup, Bank } from '../types.ts'

const DAY = 24 * 60 * 60 * 1000
export const REMIND_AFTER_DAYS = 7

export interface BackupState {
  at: number
  /** 備份當下的紀錄筆數。備份過的紀錄不會被刪除，所以筆數變多就代表有新紀錄。 */
  count: number
}

/** 需要提醒時回傳距離上次備份（或第一筆紀錄）的天數，否則回傳 null。 */
export function daysSinceBackup(
  attempts: Attempt[],
  last: BackupState | null,
  now: number,
): number | null {
  if (attempts.length <= (last?.count ?? 0)) return null
  const since = last?.at ?? attempts.reduce((min, a) => Math.min(min, a.at), Infinity)
  const days = Math.floor((now - since) / DAY)
  return days > REMIND_AFTER_DAYS ? days : null
}

export function createBackup(bank: Bank | null, attempts: Attempt[], now: Date): Backup {
  return {
    format: 'interview-drill-backup',
    version: 1,
    exportedAt: now.toISOString(),
    bank,
    attempts,
  }
}

export function backupFileName(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  return `interview-drill-backup-${date}-${pad(now.getHours())}${pad(now.getMinutes())}.json`
}

/** iPhone 開分享選單，其他裝置直接下載。使用者取消分享時回傳 false。 */
export async function saveFile(name: string, text: string): Promise<boolean> {
  const file = new File([text], name, { type: 'application/json' })
  if (navigator.maxTouchPoints > 0 && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return true
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false
      throw e
    }
  }
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return true
}
