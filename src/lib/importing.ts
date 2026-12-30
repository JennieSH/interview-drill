import type { Attempt, Backup, Bank, Question, Settings } from '../types.ts'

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
  /** 這台已經有、所以略過的紀錄筆數 */
  knownAttempts: number
  /** 這台還沒有任何資料時，連備份檔的設定一起還原；已經有資料就保留這台的設定。 */
  restoreSettings: Backup | null
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const isText = (v: unknown): v is string => typeof v === 'string'
const isDate = (v: unknown) => isText(v) && !Number.isNaN(Date.parse(v))
const isBilingual = (v: unknown) => isRecord(v) && isText(v.zh) && isText(v.en)
const isBlocks = (v: unknown) =>
  Array.isArray(v) &&
  v.every((b) => isRecord(b) && ['zh', 'en', 'both', 'note', 'prompt'].includes(b.type as string) && isText(b.md))

function isBank(v: unknown): v is Bank {
  return (
    isRecord(v) &&
    v.format === 'interview-drill-bank' &&
    v.version === 1 &&
    isDate(v.generatedAt) &&
    Array.isArray(v.sources) &&
    v.sources.every((s) => isRecord(s) && isText(s.code) && isText(s.label)) &&
    Array.isArray(v.questions) &&
    v.questions.length > 0 &&
    v.questions.every(
      (q) =>
        isRecord(q) &&
        isText(q.id) &&
        isText(q.source) &&
        isBilingual(q.title) &&
        isBilingual(q.category) &&
        isBlocks(q.blocks) &&
        Array.isArray(q.extras) &&
        q.extras.every(
          (e) =>
            isRecord(e) &&
            (e.kind === 'followup' || e.kind === 'variant') &&
            isBilingual(e.title) &&
            isBlocks(e.blocks),
        ),
    )
  )
}

function isAttempt(v: unknown): v is Attempt {
  return (
    isRecord(v) &&
    typeof v.id === 'string' &&
    typeof v.questionId === 'string' &&
    Number.isFinite(v.at) &&
    (v.rating === 'again' || v.rating === 'ok' || v.rating === 'good')
  )
}

const SETTING_CHECKS: Record<keyof Settings, (v: unknown) => boolean> = {
  lang: (v) => v === 'zh' || v === 'en',
  uiLang: (v) => v === null || v === 'zh' || v === 'en',
  seconds: (v) => v === 0 || v === 60 || v === 120,
  size: (v) => v === 0 || v === 5 || v === 10,
  sound: (v) => typeof v === 'boolean',
  priorityOnly: (v) => typeof v === 'boolean',
  categories: (v) => Array.isArray(v) && v.every(isText),
  collapsed: (v) => Array.isArray(v) && v.every(isText),
}

/** 缺少的欄位匯入時會用預設值，有的欄位就要正確。 */
const isSettings = (v: unknown) =>
  isRecord(v) &&
  Object.entries(SETTING_CHECKS).every(([key, check]) => v[key] === undefined || check(v[key]))

function isBackup(v: unknown): v is Backup {
  return (
    isRecord(v) &&
    v.format === 'interview-drill-backup' &&
    v.version === 1 &&
    (v.app === undefined || v.app === 'interview-drill') &&
    isDate(v.exportedAt) &&
    (v.bank === null || isBank(v.bank)) &&
    Array.isArray(v.attempts) &&
    v.attempts.every(isAttempt) &&
    (v.settings === undefined || isSettings(v.settings)) &&
    (v.theme === undefined || v.theme === null || v.theme === 'light' || v.theme === 'dark')
  )
}

/** 要顯示的文字在 i18n.ts 的 importErrors */
export class ImportError extends Error {
  reason: 'json' | 'newer' | 'unknown' | 'text' | 'mixed'
  constructor(reason: ImportError['reason']) {
    super(reason)
    this.reason = reason
  }
}

export function parseFile(text: string): Bank | Backup {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new ImportError('json')
  }
  if (isBank(data)) return data
  // 同一筆紀錄在檔案裡重複出現時只留一筆
  if (isBackup(data)) return { ...data, attempts: [...new Map(data.attempts.map((a) => [a.id, a])).values()] }
  if (isRecord(data) && data.format === 'interview-drill-backup' && Number(data.version) > 1) {
    throw new ImportError('newer')
  }
  throw new ImportError('unknown')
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
  const fileAttempts = isBankFile ? [] : file.attempts
  const newAttempts = fileAttempts.filter((a) => !known.has(a.id))
  return {
    bank,
    diff: bank ? diffBanks(current.bank, bank) : { added: [], changed: [], removed: [] },
    olderBank,
    newAttempts,
    knownAttempts: fileAttempts.length - newAttempts.length,
    restoreSettings: !isBankFile && !current.bank && !current.attempts.length ? file : null,
  }
}

/** 移除一個題庫，全部移除時回傳 null。更新時間要改成現在，合併舊備份時才不會把它加回來。 */
export function removeSource(bank: Bank, code: string, now: Date): Bank | null {
  const sources = bank.sources.filter((s) => s.code !== code)
  const questions = bank.questions.filter((q) => q.source !== code)
  return questions.length ? { ...bank, generatedAt: now.toISOString(), sources, questions } : null
}
