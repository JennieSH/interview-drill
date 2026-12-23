import { describe, expect, test } from 'vitest'
import type { Attempt, Bank, Question, Rating } from '../types.ts'
import { createBackup, daysSinceBackup } from './backup.ts'
import { parseFile, planImport } from './importing.ts'
import { countLevels, latestAttempts, pickRound } from './select.ts'

const question = (id: string, zh = id): Question => ({
  id,
  source: 't',
  category: { zh: '分類', en: 'Category' },
  title: { zh, en: id },
  priority: false,
  pending: false,
  blocks: [],
  extras: [],
})
const attempt = (questionId: string, rating: Rating, at: number): Attempt => ({
  id: `${questionId}-${at}`,
  questionId,
  rating,
  at,
})
const bank = (questions: Question[], generatedAt = '2027-01-01T00:00:00.000Z'): Bank => ({
  format: 'interview-drill-bank',
  version: 1,
  generatedAt,
  sources: [{ code: 't', label: '測試' }],
  questions,
})
const ids = (qs: Question[]) => qs.map((q) => q.id)

describe('抽題', () => {
  const qs = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => question(id))

  test('以最近一次的自評為準，和紀錄的順序無關', () => {
    const attempts = [attempt('a', 'good', 20), attempt('a', 'again', 10)]
    expect(latestAttempts(attempts).get('a')?.rating).toBe('good')
    expect(countLevels(qs, latestAttempts(attempts))).toEqual({ again: 0, new: 6, ok: 0, good: 1 })
  })

  test('「不會」最多一半，同級先出最久沒練的', () => {
    const attempts = [
      attempt('a', 'again', 3),
      attempt('b', 'again', 1),
      attempt('c', 'again', 2),
      attempt('d', 'good', 1),
      attempt('e', 'ok', 5),
      attempt('f', 'ok', 4),
    ]
    expect(ids(pickRound(qs, attempts, 5))).toEqual(['g', 'b', 'f', 'c', 'e'])
    expect(ids(pickRound(qs, attempts, Infinity))).toHaveLength(7)
  })

  test('只剩「不會」時照樣補滿', () => {
    const attempts = qs.map((q, i) => attempt(q.id, 'again', i))
    expect(ids(pickRound(qs, attempts, 5))).toEqual(['a', 'b', 'c', 'd', 'e'])
  })
})

describe('匯入', () => {
  test('列出新增、修改、移除，不受題目順序影響', () => {
    const current = bank([question('a'), question('b'), question('c')])
    const next = bank([question('d'), question('c'), question('a', '改過')])
    const { diff } = planImport({ bank: current, attempts: [] }, next)
    expect([ids(diff.added), ids(diff.changed), ids(diff.removed)]).toEqual([['d'], ['a'], ['b']])
  })

  test('合併兩台的紀錄，重複匯入不會增加', () => {
    const mac = [attempt('a', 'ok', 1), attempt('b', 'ok', 2)]
    const phone = [attempt('a', 'ok', 1), attempt('a', 'good', 3)]
    const plan = planImport({ bank: null, attempts: mac }, createBackup(null, phone, new Date()))
    expect(plan.newAttempts).toEqual([attempt('a', 'good', 3)])
    const again = planImport(
      { bank: null, attempts: [...mac, ...plan.newAttempts] },
      createBackup(null, phone, new Date()),
    )
    expect(again.newAttempts).toEqual([])
  })

  test('備份裡的舊題庫不會蓋掉新的，直接匯入題庫檔則會套用', () => {
    const now = { bank: bank([question('a')], '2027-02-01T00:00:00.000Z'), attempts: [] }
    const old = bank([question('b')], '2027-01-01T00:00:00.000Z')
    expect(planImport(now, createBackup(old, [], new Date()))).toMatchObject({ bank: null, olderBank: true })
    expect(planImport(now, old)).toMatchObject({ bank: old, olderBank: true })
  })

  test('備份檔可以完整還原', () => {
    const b = bank([question('a')])
    const attempts = [attempt('a', 'again', 1)]
    const file = parseFile(JSON.stringify(createBackup(b, attempts, new Date())))
    expect(planImport({ bank: null, attempts: [] }, file)).toMatchObject({ bank: b, newAttempts: attempts })
  })

  test.each(['{', '{}', '[]', 'null', '{"format":"interview-drill-bank","version":1,"questions":[]}'])(
    '拒絕無效檔案：%s',
    (text) => expect(() => parseFile(text)).toThrow(),
  )
})

describe('備份提醒', () => {
  const DAY = 86_400_000
  const attempts = [attempt('a', 'ok', 0)]
  test('超過 7 天而且有新紀錄才提醒', () => {
    expect(daysSinceBackup([], null, 100 * DAY)).toBeNull()
    expect(daysSinceBackup(attempts, null, 7 * DAY)).toBeNull()
    expect(daysSinceBackup(attempts, null, 8 * DAY)).toBe(8)
    expect(daysSinceBackup(attempts, { at: 0, count: 1 }, 100 * DAY)).toBeNull()
    expect(daysSinceBackup(attempts, { at: 95 * DAY, count: 0 }, 100 * DAY)).toBeNull()
  })
})
