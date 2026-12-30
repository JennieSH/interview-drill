import type { Bank, Question, Source } from '../types.ts'
import { onlyLang } from './language.ts'
import { parseMarkdown, type ParseError } from './parse.ts'
import { isExample } from './starter.ts'

export interface CheckedFile {
  name: string
  text: string
  /** 有錯時是讀得懂的部分，只用來顯示題數 */
  questions: Question[]
  errors: ParseError[]
  unlabeled: number
}

export interface MergedFile {
  name: string
  count: number
  /** 只寫了一種語言的題數。全部都只有一種時是 0，因為那是刻意的。 */
  oneLanguage: number
  /** 整題沒有語言標籤、內容全部當成答案的題數 */
  unlabeled: number
  /** 會更新的題庫；null 代表新增一個 */
  updates: Source | null
  /** 有對應的題庫，但使用者選擇新增 */
  canUpdate: boolean
}

/** 備份檔和題庫檔是 JSON，其他都當成 Markdown。備份檔的副檔名是 .txt，所以要看內容。 */
export const isJson = (name: string, text: string) => /\.json$/i.test(name) || /^\uFEFF?\s*\{/.test(text)

/** AI 常把整份內容包在一個程式碼區塊裡。清空頭尾兩行而不是刪掉，行號才會和原檔一樣。 */
function unwrap(text: string): string {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/)
  const first = lines.findIndex((l) => l.trim())
  const last = lines.findLastIndex((l) => l.trim())
  const fence = /^(`{3,}|~{3,})\s*(?:markdown|md)?\s*$/i.exec(lines[first] ?? '')
  if (!fence || last <= first || lines[last]!.trim() !== fence[1]) return text.replace(/^\uFEFF/, '')
  lines[first] = ''
  lines[last] = ''
  return lines.join('\n')
}

export function checkMarkdown(name: string, raw: string): CheckedFile {
  const text = unwrap(raw)
  return { name, text, ...parseMarkdown(text, '') }
}

const baseName = (name: string) => name.normalize('NFC').replace(/\.[^.]+$/, '').trim()
const toCode = (name: string) =>
  baseName(name)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '') || 'bank'

/** 加上數字，直到沒有重複 */
function unique(text: string, used: Set<string>, join: string): string {
  let result = text
  for (let n = 2; used.has(result); n++) result = `${text}${join}${n}`
  used.add(result)
  return result
}

/**
 * 找出檔案對應的題庫：先看檔名，再看題目。
 * 改過檔名或重複下載（檔名多了 (1)）時，題號和題目有一半以上相同就算同一個。
 */
function findSource(file: CheckedFile, bank: Bank, candidates: Source[]): Source | null {
  const named = candidates.find((s) => s.code === toCode(file.name) || s.label === baseName(file.name))
  if (named) return named
  const same = (s: Source) => {
    const titles = new Map(bank.questions.filter((q) => q.source === s.code).map((q) => [q.id, q.title.zh]))
    return file.questions.filter((q) => titles.get(s.code + q.id) === q.title.zh).length
  }
  const best = candidates.map((s) => ({ s, n: same(s) })).sort((a, b) => b.n - a.n)[0]
  return best && best.n > 0 && best.n * 2 >= file.questions.length ? best.s : null
}

/**
 * 把檔案合併進現在的題庫。更新時沿用原本的代號，練習紀錄才對得上；沒選到的題庫不變。
 * 內建的範例會移除，不和自己的題目混在一起。asNew 是使用者選擇「改成新增」的檔名。
 */
export function mergeMarkdown(
  current: Bank | null,
  files: CheckedFile[],
  asNew: ReadonlySet<string>,
  now: Date,
): { bank: Bank; files: MergedFile[] } {
  const kept = (current?.sources ?? []).filter((s) => !isExample(s.code))
  const bySource = new Map(kept.map((s) => [s.code, current!.questions.filter((q) => q.source === s.code)]))
  const sources = [...kept]
  const codes = new Set(sources.map((s) => s.code))
  const labels = new Set(sources.map((s) => s.label))
  let candidates = [...kept]

  const merged = files.map((file): MergedFile => {
    const match = current && findSource(file, current, candidates)
    const updates = match && !asNew.has(file.name) ? match : null
    const source = updates ?? {
      code: unique(toCode(file.name), codes, '-'),
      label: unique(baseName(file.name), labels, ' '),
    }
    if (updates) candidates = candidates.filter((s) => s !== updates)
    else sources.push(source)
    const { questions } = parseMarkdown(file.text, source.code)
    bySource.set(source.code, questions)
    const single = questions.filter((q) => onlyLang(q) !== null).length
    return {
      name: file.name,
      count: questions.length,
      oneLanguage: single === questions.length ? 0 : single,
      unlabeled: file.unlabeled,
      updates,
      canUpdate: Boolean(match),
    }
  })
  return {
    bank: {
      format: 'interview-drill-bank',
      version: 1,
      generatedAt: now.toISOString(),
      sources,
      questions: sources.flatMap((s) => bySource.get(s.code)!),
    },
    files: merged,
  }
}
