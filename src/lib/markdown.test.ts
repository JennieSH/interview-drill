import { expect, test } from 'vitest'
import type { Bank } from '../types.ts'
import { planImport } from './importing.ts'
import { checkMarkdown, isJson, mergeMarkdown } from './markdown.ts'
import { onlyLang } from './language.ts'
import { convertPrompt, exampleBank, isExample, template } from './starter.ts'

const now = new Date('2027-01-01')
const doc = (...titles: string[]) =>
  '## 分類\n\n' + titles.map((t, i) => `### Q${i + 1}. ${t}\n\n**中文**\n\n> 答案\n`).join('\n')
const merge = (current: Bank | null, files: [string, string][], asNew: string[] = []) =>
  mergeMarkdown(current, files.map(([name, text]) => checkMarkdown(name, text)), new Set(asNew), now)
const ids = (bank: Bank) => bank.questions.map((q) => q.id)

const own: Bank = {
  ...merge(null, [['one.md', doc('甲', '乙')], ['two.md', doc('丙')]]).bank,
}

test('兩種語言的範本都能直接匯入', () => {
  for (const lang of ['zh', 'en'] as const) {
    const { errors, questions } = checkMarkdown('t.md', template(lang))
    expect(errors).toEqual([])
    expect(questions).toHaveLength(2)
    expect(questions.map((q) => q.priority)).toEqual([true, false])
    expect(questions[0]!.blocks.map((b) => b.type)).toEqual([lang, 'note'])
    expect(questions.map(onlyLang)).toEqual(lang === 'zh' ? ['zh', null] : ['en', 'en'])
    expect(convertPrompt(lang)).toContain(template(lang))
  }
})

test('AI 把整份內容包在程式碼區塊裡也讀得懂，行號不變', () => {
  const wrapped = checkMarkdown('a.md', '```markdown\n' + doc('甲') + '\n### 錯\n```\n')
  expect(wrapped.questions).toHaveLength(1)
  expect(wrapped.errors.map((e) => e.line)).toEqual([10])
  // 開頭剛好是題目用的程式碼時不能拆
  expect(checkMarkdown('a.md', '```js\nx\n```\n' + doc('甲')).errors).toEqual([])
})

test('用兩個 # 寫的題目會報錯，不會悄悄消失', () => {
  const { errors } = checkMarkdown('a.md', doc('甲') + '\n## Q2. 乙\n')
  expect(errors.map((e) => e.message.zh).join()).toContain('三個 #')
})

test('從內容分辨備份檔和 Markdown', () => {
  expect(isJson('backup.txt', '{"format":1}')).toBe(true)
  expect(isJson('bank.json', '')).toBe(true)
  expect(isJson('notes.txt', '# 筆記')).toBe(false)
})

test('同名的檔案更新原本的題庫，其他題庫不變，代號也不變', () => {
  const result = merge(own, [['one.md', doc('甲', '乙改', '丁')]])
  expect(result.files[0]).toMatchObject({ updates: { code: 'one' }, canUpdate: true })
  expect(ids(result.bank)).toEqual(['one-Q1', 'one-Q2', 'one-Q3', 'two-Q1'])
  const { diff } = planImport({ bank: own, attempts: [] }, result.bank)
  expect([diff.added, diff.changed, diff.removed].map((d) => d.map((q) => q.id))).toEqual([['one-Q3'], ['one-Q2'], []])
})

test('改過檔名時用題目對應；使用者可以改成新增，代號和名稱不會重複', () => {
  expect(merge(own, [['one (1).md', doc('甲', '乙', '新')]]).files[0]!.updates?.code).toBe('one')
  expect(merge(own, [['three.md', doc('完全不同')]]).files[0]).toMatchObject({ updates: null, canUpdate: false })

  const { bank, files } = merge(own, [['one.md', doc('甲')]], ['one.md'])
  expect(files[0]).toMatchObject({ updates: null, canUpdate: true })
  expect(bank.sources.at(-1)).toEqual({ code: 'one-2', label: 'one 2' })
  expect(new Set(ids(bank)).size).toBe(4)
})

test('匯入自己的題目時移除範例，不會把範例當成要更新的題庫', () => {
  const example = exampleBank(now)
  expect(example.questions).toHaveLength(4)
  expect(example.sources.every((s) => isExample(s.code))).toBe(true)
  const { bank, files } = merge(example, [['experience.md', doc('甲')]])
  expect(files[0]!.updates).toBeNull()
  expect(ids(bank)).toEqual(['experience-Q1'])
})

test('只有部分題目缺一種語言時提醒，全部都只有一種就不提', () => {
  const both = '\n### Q9. 題\n**T**\n\n**中文**：甲\n\n**English**: A\n'
  expect(merge(null, [['a.md', doc('甲') + both]]).files[0]!.oneLanguage).toBe(1)
  expect(merge(null, [['a.md', doc('甲')]]).files[0]!.oneLanguage).toBe(0)
})

test('答案忘了寫 > 時只報一次', () => {
  const { errors } = checkMarkdown('a.md', '## 分類\n\n### Q1. 甲\n\n**中文**\n\n答案\n')
  expect(errors.map((e) => e.line)).toEqual([7])
})
