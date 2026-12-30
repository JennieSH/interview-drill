import { onlyLang } from './language.ts'
import { expect, test } from 'vitest'
import { groupErrors, parseMarkdown } from './parse.ts'

const answer = (zh = '答案', en = 'Answer') => `**中文**\n\n> ${zh}\n\n**English**\n\n> ${en}\n`
const doc = (body: string, title = '### Q1. 題目') =>
  `# 測試\n\n## 一、分類 / Category\n\n${title}\n**Title**\n\n${body}`

function parseOne(body: string) {
  const { questions, errors } = parseMarkdown(doc(body), 't')
  expect(errors).toEqual([])
  return questions[0]!
}

test('引用區塊格式：去掉 > 並保留清單和空行', () => {
  const q = parseOne('**中文**\n\n> 第一段\n>\n> 1. 清單\n\n**English**\n\n> One\n')
  expect(q).toMatchObject({
    id: 't-Q1',
    category: { zh: '分類', en: 'Category' },
    title: { zh: '題目', en: 'Title' },
    priority: false,
    pending: false,
  })
  expect(q.blocks).toEqual([
    { type: 'zh', md: '第一段\n\n1. 清單' },
    { type: 'en', md: 'One' },
  ])
})

test('同行格式：後面的條列也算答案', () => {
  const q = parseOne('**中文**：\n- 甲\n- 乙\n\n**English**: Text\n1. a\n\nMore text.\n')
  expect(q.blocks).toEqual([
    { type: 'zh', md: '- 甲\n- 乙' },
    { type: 'en', md: 'Text\n1. a\n\nMore text.' },
  ])
})

test('提醒不會混進答案', () => {
  const q = parseOne(
    `先看這裡。\n\n${answer()}\n> 備註：不要說太多。\n\n後面的提醒。\n\n💡 連結經驗\n`,
  )
  expect(q.blocks.map((b) => b.type)).toEqual(['note', 'zh', 'en', 'note', 'note', 'note'])
})

test('同行格式的英文答案後面另起一段中文，是提醒', () => {
  const q = parseOne('**中文**：甲\n\n**English**: A\n\n這段是提醒。\n')
  expect(q.blocks.map((b) => b.type)).toEqual(['zh', 'en', 'note'])
})

test('追問的兩種寫法', () => {
  const q = parseOne(
    `${answer()}\n**追問 / Follow-up：為什麼？ / Why?**\n\n${answer('因為')}\n` +
      '**追問 / Follow-up**：`a/b` 呢？ / What about `a/b`?\n\n**中文**：可以\n\n**English**: Yes\n',
  )
  expect(q.extras.map((e) => [e.kind, e.title])).toEqual([
    ['followup', { zh: '為什麼？', en: 'Why?' }],
    ['followup', { zh: '`a/b` 呢？', en: 'What about `a/b`?' }],
  ])
  expect(q.extras[0]!.blocks[0]).toEqual({ type: 'zh', md: '因為' })
})

test('另一個版本的答案', () => {
  const q = parseOne(`${answer()}\n**另一個版本：乙 / Alternative: B**\n\n${answer('乙')}`)
  expect(q.extras[0]).toMatchObject({ kind: 'variant', title: { en: 'Alternative: B' } })
})

test('程式碼和表格兩種語言都顯示，程式碼裡的符號不會被當成標記', () => {
  const q = parseOne('```js\n### Q9. 不是題目\n> 不是引用\n```\n\n| a |\n|---|\n\n' + answer())
  expect(q.blocks[0]).toEqual({ type: 'both', md: '```js\n### Q9. 不是題目\n> 不是引用\n```' })
  expect(q.blocks[1]).toEqual({ type: 'both', md: '| a |\n|---|' })
})

test('程式碼後面接「答案」時，程式碼是題目', () => {
  const q = parseOne('```js\nrun()\n```\n\n答案 / Answer：`1`\n\n' + answer())
  expect(q.blocks.map((b) => b.type)).toEqual(['prompt', 'both', 'zh', 'en'])
})

test.each(['**【確認】** 補充', '**中文**\n\n> **[Confirm]** x\n\n**English**\n\n> y', '【做完再補】：x'])(
  '標示待補：%s',
  (text) => {
    const body = text.includes('English') ? text : `${answer()}\n${text}\n`
    expect(parseOne(body).pending).toBe(true)
  },
)

test('追問還沒有答案、只有【確認】時可以通過', () => {
  const q = parseOne(`${answer()}\n**追問 / Follow-up：誰？ / Who?**\n**【確認】** 照實回答。\n`)
  expect(q.extras[0]!.blocks.map((b) => b.type)).toEqual(['note'])
})

test('優先清單，一行可以有兩題；沒有題目的段落會略過', () => {
  const text =
    '# x\n\n## 優先準備這 2 題\n\n1. Q1、Q1-1 說明\n\n## 一、分類\n\n' +
    `### Q1. 甲\n**A**\n\n${answer()}\n### Q1-1. 乙\n**B**\n\n${answer()}\n### Q2. 丙\n**C**\n\n${answer()}\n` +
    '## 二、檢查\n\n- [ ] 隨便寫\n'
  const { questions, errors } = parseMarkdown(text, 't')
  expect(errors).toEqual([])
  expect(questions.map((q) => [q.id, q.priority])).toEqual([
    ['t-Q1', true],
    ['t-Q1-1', true],
    ['t-Q2', false],
  ])
})

test.each([
  ['缺英文答案', '**中文**\n\n> 甲\n', 5, '缺英文答案'],
  ['沒有答案', '只有提醒\n', 5, '找不到答案'],
  ['標籤後面不是引用', '**中文**\n\n甲\n\n**English**\n\n> A\n', 10, '以 > 開頭'],
  ['追問缺英文', `${answer()}\n**追問 / Follow-up：為什麼？**\n\n${answer()}`, 17, '中文 / English'],
  ['追問格式錯誤', `${answer()}\n**追問：為什麼？**\n`, 17, '追問的格式'],
  ['空的答案', '**中文**\n\n**English**\n\n> A\n', 8, '沒有內容'],
])('錯誤會附上行號：%s', (_, body, line, message) => {
  const { errors } = parseMarkdown(doc(body), 't')
  expect(errors.some((e) => e.message.zh.includes(message))).toBe(true)
  expect(errors.map((e) => e.line)).toSatisfy((lines: number[]) =>
    lines.some((l) => Math.abs(l - line) <= 2),
  )
})

test('標題格式錯誤、題號重複、缺英文題目、優先清單對不到', () => {
  const messages = (text: string) => parseMarkdown(text, 't').errors.map((e) => e.message.zh).join()
  expect(messages(doc(answer(), '### 沒有題號'))).toContain('不是題目格式')
  expect(messages(`${doc(answer())}\n### Q1. 又一題\n**T**\n\n${answer()}`)).toContain('重複')
  expect(messages(`## 一、分類\n\n### Q1. 題目\n\n${answer()}`)).toContain('粗體的英文題目')
  expect(messages(`## 優先準備\n\n1. Q9 沒有\n\n${doc(answer())}`)).toContain('找不到對應')
})

test('整題都沒有英文時，當作只有中文', () => {
  const { questions, errors } = parseMarkdown(
    '## 一、分類\n\n### Q1. 題目\n\n**中文**\n\n> 答案\n\n**追問 / Follow-up：為什麼？**\n\n**中文**：因為\n',
    't',
  )
  expect(errors).toEqual([])
  expect(questions[0]).toMatchObject({
    title: { zh: '題目', en: '題目' },
    blocks: [{ type: 'zh', md: '答案' }],
    extras: [{ title: { zh: '為什麼？', en: '為什麼？' }, blocks: [{ type: 'zh', md: '因為' }] }],
  })
  expect(onlyLang(questions[0]!)).toBe('zh')
  expect(onlyLang(parseOne(answer()))).toBeNull()
})

test('整題都沒有中文時，當作只有英文', () => {
  const { questions, errors } = parseMarkdown(
    '## Priority questions\n\n1. Q1, Q2 first\n\n## Behavioral\n\n### Q1. Tell me about yourself\n\n**English**\n\n> Answer\n\n' +
      '**Shorter version**\n\n**English**: Short\n\n**Follow-up: Why?**\n\n**English**: Because\n\n### Q2. What is `this`?\n\n**English**: It depends\n',
    't',
  )
  expect(errors).toEqual([])
  expect(questions[0]).toMatchObject({
    category: { zh: 'Behavioral', en: 'Behavioral' },
    title: { zh: 'Tell me about yourself', en: 'Tell me about yourself' },
    priority: true,
    blocks: [{ type: 'en', md: 'Answer' }],
    extras: [
      { kind: 'variant', title: { en: 'Shorter version' }, blocks: [{ type: 'en', md: 'Short' }] },
      { kind: 'followup', title: { en: 'Why?' }, blocks: [{ type: 'en', md: 'Because' }] },
    ],
  })
  expect(questions.map(onlyLang)).toEqual(['en', 'en'])
  expect(questions[1]!.priority).toBe(true)
})

test('有英文答案、但中文題目缺英文標題時，仍然當作漏寫', () => {
  const { errors } = parseMarkdown('## 一、分類\n\n### Q1. 題目\n\n**English**\n\n> A\n', 't')
  expect(errors.map((e) => e.message.zh).join()).toContain('粗體的英文題目')
})

test('整題沒有語言標籤時，全部內容都是答案，追問分開', () => {
  const { questions, errors, unlabeled } = parseMarkdown(
    '## 網路\n\n### Q1. HTTPS 是什麼？\n\n**答：** 加密的 HTTP。\n\n- **加密**：看不到\n\n**重點**\n\n| a |\n|---|\n\n> 備註\n\n' +
      '**追問：怎麼加密？** 用金鑰。\n\n再說明。\n\n---\n\n## English\n\n### Q2. What is REST?\n\n**Short version**\n\nAn API style.\n',
    't',
  )
  expect(errors).toEqual([])
  expect(unlabeled).toBe(2)
  expect(questions[0]!.blocks).toEqual([
    { type: 'zh', md: '加密的 HTTP。\n\n- **加密**：看不到\n\n**重點**\n\n| a |\n|---|\n\n> 備註' },
  ])
  expect(questions[0]!.extras).toEqual([
    { kind: 'followup', title: { zh: '怎麼加密？', en: '怎麼加密？' }, blocks: [{ type: 'zh', md: '用金鑰。\n\n再說明。' }] },
  ])
  expect(questions[1]!.blocks).toEqual([{ type: 'en', md: '**Short version**\n\nAn API style.' }])
  expect(questions.map(onlyLang)).toEqual(['zh', 'en'])
})

test('沒有標籤也沒有內容時報錯；有英文題目卻沒有標籤仍然算漏寫', () => {
  const messages = (text: string) => parseMarkdown(text, 't').errors.map((e) => e.message.zh).join()
  expect(messages('## 甲\n\n### Q1. 題目\n\n---\n')).toContain('下面沒有答案')
  expect(messages('## 甲\n\n### Q1. 題目\n\n答案\n\n**追問：為什麼？**\n')).toContain('下面沒有答案')
  expect(messages(doc('只有一段文字\n'))).toContain('找不到答案')
})

test('相同的錯誤合成一組，保留每一處的行號', () => {
  const { errors } = parseMarkdown('## 甲\n\n### 一\n\n### 二\n\n### Q1. 題目\n', 't')
  const groups = groupErrors(errors)
  expect(groups.map((g) => g.places.map((p) => [p.line, p.subject?.zh]))).toEqual([
    [[3, '一'], [5, '二']],
    [[7, 'Q1']],
  ])
})
