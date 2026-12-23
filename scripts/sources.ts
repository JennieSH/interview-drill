import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

export interface SourcesConfig {
  /** 題庫原稿的資料夾，已轉成絕對路徑 */
  folder: string
  sources: { code: string; label: string; file: string }[]
}

/** 讀取題庫來源設定。內容有問題時丟出可以直接顯示的錯誤。 */
export function readSources(path: string): SourcesConfig {
  if (!existsSync(path)) throw new Error(`找不到設定檔：${path}`)
  let raw: { folder?: unknown; sources?: unknown } | null
  try {
    raw = JSON.parse(readFileSync(path, 'utf8'))
  } catch (e) {
    throw new Error(`設定檔不是正確的 JSON：${path}\n${(e as Error).message}`)
  }
  if (typeof raw?.folder !== 'string') throw new Error('設定檔要有 folder（題庫資料夾）')
  if (!Array.isArray(raw.sources) || !raw.sources.length) throw new Error('設定檔的 sources 至少要有一個題庫檔案')

  const codes = new Set<string>()
  const sources = raw.sources.map((s, i) => {
    for (const key of ['code', 'label', 'file']) {
      if (typeof s?.[key] !== 'string' || !s[key]) throw new Error(`sources 第 ${i + 1} 個缺少 ${key}`)
    }
    if (!/^[a-z0-9-]+$/i.test(s.code)) throw new Error(`code 只能用英文、數字和 -：${s.code}`)
    if (codes.has(s.code)) throw new Error(`code 重複：${s.code}`)
    codes.add(s.code)
    return { code: s.code, label: s.label, file: s.file }
  })
  return { folder: resolve(dirname(path), raw.folder), sources }
}
