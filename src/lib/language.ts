import type { Lang, Question } from '../types.ts'

const CJK = /[\u3400-\u9fff]/

/** 題目只有一種語言時回傳那個語言，中英都有則回傳 null。只有一種語言時，轉檔會把兩個標題填成一樣。 */
export function onlyLang(q: Question): Lang | null {
  if (q.title.zh !== q.title.en) return null
  const has = (lang: Lang) => [q, ...q.extras].some((part) => part.blocks.some((b) => b.type === lang))
  if (has('zh') && has('en')) return null
  if (has('zh')) return 'zh'
  if (has('en')) return 'en'
  // 答案只有程式碼或表格時，看標題
  return CJK.test(q.title.zh) ? 'zh' : 'en'
}

export const isBilingual = (q: Question): boolean => onlyLang(q) === null

/** 題目沒有選到的語言時，顯示它有的那一種。 */
export const shownLang = (q: Question, lang: Lang): Lang => onlyLang(q) ?? lang

/** HTML 的 lang 屬性，影響字型和螢幕閱讀器的發音。 */
export const htmlLang = (lang: Lang) => (lang === 'zh' ? 'zh-Hant' : 'en')
