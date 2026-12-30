import { describe, expect, test } from 'vitest'
import type { Attempt, Bank, Question, Rating, Settings } from '../types.ts'
import { backupFileName, createBackup, daysSinceBackup } from './backup.ts'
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
const settings: Settings = { lang: 'en', uiLang: 'en', seconds: 60, size: 10, sound: true, priorityOnly: true, categories: ['x'] }
const backup = (b: Bank | null, attempts: Attempt[]) =>
  createBackup({ bank: b, attempts, settings, theme: 'dark' }, new Date('2027-03-04T05:06:00Z'))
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
    const plan = planImport({ bank: null, attempts: mac }, backup(null, phone))
    expect(plan.newAttempts).toEqual([attempt('a', 'good', 3)])
    const again = planImport(
      { bank: null, attempts: [...mac, ...plan.newAttempts] },
      backup(null, phone),
    )
    expect(again.newAttempts).toEqual([])
    expect(again.knownAttempts).toBe(2)
  })

  test('備份裡的舊題庫不會蓋掉新的，直接匯入題庫檔則會套用', () => {
    const now = { bank: bank([question('a')], '2027-02-01T00:00:00.000Z'), attempts: [] }
    const old = bank([question('b')], '2027-01-01T00:00:00.000Z')
    expect(planImport(now, backup(old, []))).toMatchObject({ bank: null, olderBank: true })
    expect(planImport(now, old)).toMatchObject({ bank: old, olderBank: true })
  })

  test('備份檔可以完整還原', () => {
    const b = bank([question('a')])
    const attempts = [attempt('a', 'again', 1)]
    const file = parseFile(JSON.stringify(backup(b, attempts)))
    expect(planImport({ bank: null, attempts: [] }, file)).toMatchObject({ bank: b, newAttempts: attempts })
  })

  test('同一筆紀錄在檔案裡出現兩次，只會加入一筆', () => {
    const same = attempt('a', 'ok', 1)
    const file = parseFile(JSON.stringify(backup(null, [same, same])))
    expect(planImport({ bank: null, attempts: [] }, file).newAttempts).toEqual([same])
  })

  test('這台沒有資料時連設定一起還原，有資料時保留這台的設定', () => {
    const file = parseFile(JSON.stringify(backup(null, [attempt('a', 'ok', 1)])))
    expect(planImport({ bank: null, attempts: [] }, file).restoreSettings).toMatchObject({ settings, theme: 'dark' })
    expect(planImport({ bank: null, attempts: [attempt('b', 'ok', 1)] }, file).restoreSettings).toBeNull()
  })

  test('早期的備份檔沒有 app 和設定，還是能匯入', () => {
    const { app: _, settings: __, theme: ___, ...old } = backup(bank([question('a')]), [attempt('a', 'ok', 1)])
    expect(parseFile(JSON.stringify(old))).toEqual(old)
  })

  test.each([
    ['其他專案', { app: 'other' }],
    ['新版格式', { version: 2 }],
    ['日期錯誤', { exportedAt: 'x' }],
    ['設定錯誤', { settings: { ...settings, size: 7 } }],
    ['主題錯誤', { theme: 'blue' }],
    ['紀錄錯誤', { attempts: [{ id: 'a' }] }],
    ['題目錯誤', { bank: bank([{ ...question('a'), blocks: [{}] } as unknown as Question]) }],
  ])('拒絕內容不對的備份檔：%s', (_, change) => {
    expect(() => parseFile(JSON.stringify({ ...backup(null, []), ...change }))).toThrow()
  })

  test.each(['{', '{}', '[]', 'null', '{"format":"interview-drill-bank","version":1,"questions":[]}'])(
    '拒絕無效檔案：%s',
    (text) => expect(() => parseFile(text)).toThrow(),
  )
})

describe('備份提醒', () => {
  const DAY = 86_400_000
  const attempts = [attempt('a', 'ok', 0)]
  test('超過 30 天而且有新紀錄才提醒', () => {
    expect(daysSinceBackup([], null, null, 100 * DAY)).toBeNull()
    expect(daysSinceBackup(attempts, null, null, 30 * DAY)).toBeNull()
    expect(daysSinceBackup(attempts, null, null, 31 * DAY)).toBe(31)
    expect(daysSinceBackup(attempts, { at: 0, count: 1 }, null, 100 * DAY)).toBeNull()
    expect(daysSinceBackup(attempts, { at: 75 * DAY, count: 0 }, null, 100 * DAY)).toBeNull()
  })

  test('關掉後 14 天內不提醒，之後還沒備份就再出現', () => {
    expect(daysSinceBackup(attempts, null, 40 * DAY, 53 * DAY)).toBeNull()
    expect(daysSinceBackup(attempts, null, 40 * DAY, 54 * DAY)).toBe(54)
  })

  test('備份檔名', () => {
    expect(backupFileName(new Date(2027, 2, 4, 5, 6))).toBe('interview-drill-backup-20270304-0506.txt')
  })
})
