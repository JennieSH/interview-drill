import type { Bank, Bilingual, Question, Source } from '../types.ts'

export interface CategoryGroup {
  key: string
  name: Bilingual
  questions: Question[]
}

export const categoryKey = (q: Question) => `${q.source}/${q.category.zh}`

/** 依題庫裡的順序分成「來源 → 分類」，沒有題目的來源不列出。 */
export function groupQuestions(
  bank: Bank,
  questions: Question[],
): { source: Source; categories: CategoryGroup[] }[] {
  return bank.sources
    .map((source) => {
      const own = questions.filter((q) => q.source === source.code)
      const categories = [...Map.groupBy(own, categoryKey)].map(([key, items]) => ({
        key,
        name: items[0]!.category,
        questions: items,
      }))
      return { source, categories }
    })
    .filter((group) => group.categories.length > 0)
}
