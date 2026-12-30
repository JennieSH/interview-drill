import type { Lang, Question } from '../types.ts'

/** 只有中文的題目，轉檔時英文標題會填成和中文一樣，也沒有英文答案。 */
export const hasEnglish = (q: Question): boolean =>
  q.title.en !== q.title.zh || [q, ...q.extras].some((part) => part.blocks.some((b) => b.type === 'en'))

/** 選了英文但這題沒有英文版時，顯示中文。 */
export const shownLang = (q: Question, lang: Lang): Lang => (hasEnglish(q) ? lang : 'zh')
