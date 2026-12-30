export type Lang = 'zh' | 'en'

export interface Bilingual {
  zh: string
  en: string
}

/**
 * zh / en：該語言的答案。both：不分語言的內容（程式碼、表格）。
 * note：給自己看的提醒，不是要說出口的內容。prompt：題目的一部分，看答案前就要顯示。
 */
export interface Block {
  type: Lang | 'both' | 'note' | 'prompt'
  md: string
}

export interface Extra {
  kind: 'followup' | 'variant'
  title: Bilingual
  blocks: Block[]
}

export interface Question {
  /** 來源代號 + 題號，例如 resume-Q4-1。練習紀錄靠它對應，所以題號不要改。 */
  id: string
  source: string
  category: Bilingual
  title: Bilingual
  priority: boolean
  pending: boolean
  blocks: Block[]
  extras: Extra[]
}

export interface Source {
  code: string
  label: string
}

export interface Bank {
  format: 'interview-drill-bank'
  version: 1
  generatedAt: string
  sources: Source[]
  questions: Question[]
}

export type Rating = 'again' | 'ok' | 'good'

export interface Attempt {
  id: string
  questionId: string
  rating: Rating
  /** 毫秒時間戳 */
  at: number
}

export type Theme = 'light' | 'dark'

export interface Settings {
  /** 題目的語言 */
  lang: Lang
  /** 介面的語言，null 代表跟著系統 */
  uiLang: Lang | null
  /** 倒數秒數，0 代表關閉 */
  seconds: 0 | 60 | 120
  /** 一輪的題數，0 代表不限 */
  size: 0 | 5 | 10
  /** 時間到時播放提示音 */
  sound: boolean
  priorityOnly: boolean
  /** 選取的分類；空的代表全部 */
  categories: string[]
  /** 首頁收合的題庫代號 */
  collapsed?: string[]
}

export interface Backup {
  /** 早期的備份檔沒有這個欄位 */
  app?: 'interview-drill'
  format: 'interview-drill-backup'
  /** 新增欄位時不用改；舊版網站讀不懂新格式時才加一 */
  version: 1
  exportedAt: string
  bank: Bank | null
  attempts: Attempt[]
  /** 早期的備份檔沒有設定，還原時用預設值 */
  settings?: Partial<Settings>
  /** null 代表跟著系統 */
  theme?: Theme | null
}
