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

export interface Backup {
  format: 'interview-drill-backup'
  version: 1
  exportedAt: string
  bank: Bank | null
  attempts: Attempt[]
}
