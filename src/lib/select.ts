import type { Attempt, Question, Rating } from '../types.ts'

export type Level = Rating | 'new'
/** 畫面上一律照這個順序 */
export const LEVELS: Level[] = ['again', 'ok', 'good', 'new']

/** 每題最近一次的自評。 */
export function latestAttempts(attempts: Attempt[]): Map<string, Attempt> {
  const latest = new Map<string, Attempt>()
  for (const a of attempts) {
    const seen = latest.get(a.questionId)
    if (!seen || a.at > seen.at) latest.set(a.questionId, a)
  }
  return latest
}

export function countLevels(
  questions: Question[],
  latest: Map<string, Attempt>,
): Record<Level, number> {
  const counts = { again: 0, new: 0, ok: 0, good: 0 }
  for (const q of questions) counts[latest.get(q.id)?.rating ?? 'new']++
  return counts
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

/**
 * 抽一輪題目。「不會」和其他題目交錯排，所以不管題數多少、中途停在哪裡，
 * 「不會」最多佔一半；其他題目用完後才會連續出現。
 * 其他題目的順序是：沒練過（隨機）→ 普通 → 熟，同級先出最久沒練的。
 */
export function pickRound(
  questions: Question[],
  attempts: Attempt[],
  size: number,
  random: () => number = Math.random,
): Question[] {
  const latest = latestAttempts(attempts)
  const at = (level: Level) =>
    questions
      .filter((q) => (latest.get(q.id)?.rating ?? 'new') === level)
      .sort((a, b) => (latest.get(a.id)?.at ?? 0) - (latest.get(b.id)?.at ?? 0))

  const weak = at('again')
  const others = [...shuffle(at('new'), random), ...at('ok'), ...at('good')]
  const round: Question[] = []
  for (let i = 0; i < Math.max(weak.length, others.length); i++) {
    if (others[i]) round.push(others[i]!)
    if (weak[i]) round.push(weak[i]!)
  }
  return round.slice(0, size)
}
