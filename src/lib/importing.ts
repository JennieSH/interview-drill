import type { Attempt, Backup, Bank, Question } from '../types.ts'

export interface BankDiff {
  added: Question[]
  changed: Question[]
  removed: Question[]
}

export interface ImportPlan {
  /** 要換上的題庫；null 代表題庫不變。 */
  bank: Bank | null
  diff: BankDiff
  /** 檔案裡的題庫比現在的舊。 */
  olderBank: boolean
  newAttempts: Attempt[]
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

function isBank(v: unknown): v is Bank {
  return (
    isRecord(v) &&
    v.format === 'interview-drill-bank' &&
    v.version === 1 &&
    typeof v.generatedAt === 'string' &&
    Array.isArray(v.sources) &&
    Array.isArray(v.questions) &&
    v.questions.length > 0 &&
    v.questions.every(
      (q) =>
        isRecord(q) &&
        typeof q.id === 'string' &&
        isRecord(q.title) &&
        isRecord(q.category) &&
        Array.isArray(q.blocks) &&
        Array.isArray(q.extras),
    )
  )
}

function isAttempt(v: unknown): v is Attempt {
  return (
    isRecord(v) &&
    typeof v.id === 'string' &&
    typeof v.questionId === 'string' &&
    typeof v.at === 'number' &&
    (v.rating === 'again' || v.rating === 'ok' || v.rating === 'good')
  )
}

function isBackup(v: unknown): v is Backup {
  return (
    isRecord(v) &&
    v.format === 'interview-drill-backup' &&
    v.version === 1 &&
    (v.bank === null || isBank(v.bank)) &&
    Array.isArray(v.attempts) &&
    v.attempts.every(isAttempt)
  )
}

export function parseFile(text: string): Bank | Backup {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('這不是有效的 JSON 檔案，可能沒有傳完整。')
  }
  if (isBank(data) || isBackup(data)) return data
  throw new Error('這不是 interview-drill 的題庫或備份檔，或檔案內容已損壞。')
}

export function diffBanks(current: Bank | null, next: Bank): BankDiff {
  const before = new Map(current?.questions.map((q) => [q.id, q]))
  const after = new Set(next.questions.map((q) => q.id))
  return {
    added: next.questions.filter((q) => !before.has(q.id)),
    changed: next.questions.filter((q) => {
      const old = before.get(q.id)
      return old && JSON.stringify(old) !== JSON.stringify(q)
    }),
    removed: (current?.questions ?? []).filter((q) => !after.has(q.id)),
  }
}

/**
 * 決定匯入後會變成什麼樣子，但不寫入，讓使用者先看過。
 * 題庫檔一律套用；備份檔裡的題庫比較舊時不套用，避免合併紀錄時把題庫倒退。
 */
export function planImport(
  current: { bank: Bank | null; attempts: Attempt[] },
  file: Bank | Backup,
): ImportPlan {
  const isBankFile = file.format === 'interview-drill-bank'
  const incoming = isBankFile ? file : file.bank
  const olderBank = Boolean(
    current.bank && incoming && Date.parse(incoming.generatedAt) < Date.parse(current.bank.generatedAt),
  )
  const bank = olderBank && !isBankFile ? null : incoming
  const known = new Set(current.attempts.map((a) => a.id))
  return {
    bank,
    diff: bank ? diffBanks(current.bank, bank) : { added: [], changed: [], removed: [] },
    olderBank,
    newAttempts: isBankFile ? [] : file.attempts.filter((a) => !known.has(a.id)),
  }
}
