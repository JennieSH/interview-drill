import type { Bilingual, Block, Extra, Lang, Question } from '../types.ts'

export interface ParseError {
  line: number
  message: Bilingual
  /** 哪一題或哪一段文字。和 message 分開，相同的錯誤才能合併顯示。 */
  subject: Bilingual | null
}

/** 行號從 0 開始，後面是中文和英文的說明。subject 兩種語言一樣時只要一個字串。 */
type Fail = (line: number, zh: string, en: string, subject?: Bilingual | string) => void

export interface ParseResult {
  questions: Question[]
  errors: ParseError[]
  /** 整題都沒有語言標籤，所以把全部內容當成答案的題數 */
  unlabeled: number
}

const CJK = /[\u3400-\u9fff]/
const PENDING = /【確認】|\[Confirm\]|【做完再補】|【fill in/
const LABEL = /^\*\*(中文|English)\*\*(【[^】]+】)?([：:])?\s*(.*)$/
const FOLLOWUP = /^\*\*(?:追問 \/ )?Follow-up(?:[：:]\s*(.+)\*\*|\*\*[：:]\s*(.+))$/
const ANSWER = /^答案 \/ Answer/
const QUESTION = /^### ([A-Z]\d+(?:-\d+)?)\. (.+)$/
const PRIORITY_SECTION = /^(優先準備|Priority questions)/
const PRIORITY_ITEM = /^\d+\. ([A-Z]\d+(?:-\d+)?(?:(?:、|, ?)[A-Z]\d+(?:-\d+)?)*)/

/** 在 " / " 切開，左邊要有中文、右邊不能有中文。切不出來就回傳 null。 */
function splitBilingual(text: string): Bilingual | null {
  const parts = text.split(' / ')
  for (let i = 1; i < parts.length; i++) {
    const zh = parts.slice(0, i).join(' / ').trim()
    const en = parts.slice(i).join(' / ').trim()
    if (CJK.test(zh) && en && !CJK.test(en)) return { zh, en }
  }
  return null
}

function parseCategory(heading: string): Bilingual {
  const text = heading.replace(/^([一二三四五六七八九十]+|[A-Z])、/, '').trim()
  return splitBilingual(text) ?? { zh: text, en: text }
}

/** quote：標籤下一段的引用區塊。inline：標籤同行開始的內容。 */
type Mode = 'quote' | 'inline' | 'note' | 'noteQuote' | 'code' | 'table'

interface OpenBlock extends Block {
  mode: Mode
  line: number
}

interface Part {
  kind: 'main' | Extra['kind']
  title: Bilingual
  line: number
  blocks: OpenBlock[]
}

function parseBody(
  title: Bilingual,
  lines: string[],
  start: number,
  end: number,
  only: Lang | null,
  fail: Fail,
): Part[] {
  let part: Part = { kind: 'main', title, line: start, blocks: [] }
  const parts = [part]
  let cur: OpenBlock | null = null
  let inFence = false
  let prevBlank = true

  const open = (type: Block['type'], mode: Mode, line: number, md: string) => {
    cur = { type, mode, line, md }
    part.blocks.push(cur)
  }
  const append = (block: OpenBlock, text: string) => {
    block.md += block.md ? `\n${text}` : text
  }
  const startPart = (kind: Extra['kind'], text: string, line: number) => {
    const split = splitBilingual(text)
    if (!split && !only) fail(line, '標題要寫成「中文 / English」', 'Write titles as “中文 / English”', text)
    part = { kind, title: split ?? { zh: text, en: text }, line, blocks: [] }
    parts.push(part)
    cur = null
  }

  for (let i = start; i < end; i++) {
    const line = lines[i]!
    const c = cur as OpenBlock | null
    const wasBlank = prevBlank
    prevBlank = line.trim() === ''

    if (inFence) {
      append(c!, line)
      if (/^\s*```\s*$/.test(line)) {
        inFence = false
        if (c!.mode === 'code') cur = null
      }
      continue
    }
    if (line.trim() === '') {
      if (!c) continue
      if (c.mode === 'inline' || c.mode === 'note') append(c, '')
      else if (c.md) cur = null
      continue
    }
    if (/^---+$/.test(line)) {
      cur = null
      continue
    }

    const followup = FOLLOWUP.exec(line)
    if (followup) {
      startPart('followup', (followup[1] ?? followup[2])!, i)
      continue
    }
    if (line.startsWith('**追問')) {
      fail(i, '追問的格式要是「**追問 / Follow-up：中文 / English**」', 'Write follow-ups as “**追問 / Follow-up：中文 / English**”')
      continue
    }
    const label = LABEL.exec(line)
    if (label) {
      const inline = Boolean(label[3] || label[4])
      const text = [label[2], label[4]].filter(Boolean).join(' ')
      open(label[1] === '中文' ? 'zh' : 'en', inline ? 'inline' : 'quote', i, text)
      continue
    }
    if (/^\*\*[^*]+\*\*$/.test(line) && (CJK.test(line) || only === 'en') && !line.includes('【')) {
      startPart('variant', line.slice(2, -2), i)
      continue
    }
    if (/^\s*```/.test(line)) {
      inFence = true
      if (c?.mode === 'inline') append(c, line)
      else open('both', 'code', i, line)
      continue
    }
    if (line.startsWith('|')) {
      if (c && (c.mode === 'inline' || c.mode === 'table')) append(c, line)
      else open('both', 'table', i, line)
      continue
    }
    if (line.startsWith('>')) {
      const text = line.replace(/^> ?/, '')
      if (c && (c.mode === 'quote' || c.mode === 'noteQuote')) append(c, text)
      else open('note', 'noteQuote', i, text)
      continue
    }
    if (ANSWER.test(line)) {
      // 「程式碼 + 答案」代表程式碼是題目，不能等到看答案才出現
      for (const b of part.blocks) if (b.mode === 'code') b.type = 'prompt'
      open('both', 'inline', i, line)
      continue
    }
    if (/^(💡|【|\*\*【)/u.test(line)) {
      open('note', 'note', i, line)
      continue
    }
    if (c?.mode === 'quote') {
      fail(
        i,
        '「**中文**」或「**English**」的下一段，每一行都要以 > 開頭',
        'Start every line of the paragraph after “**中文**” or “**English**” with >',
      )
      // 算有內容，不要再報一次「下面沒有內容」
      append(c, line)
      cur = null
      continue
    }
    // 英文答案後面另起一段中文，是給自己看的提醒
    const noteAfterEnglish = c?.type === 'en' && wasBlank && CJK.test(line[0]!)
    if (c && (c.mode === 'inline' || c.mode === 'note') && !noteAfterEnglish) append(c, line)
    else open('note', 'note', i, line)
  }
  if (inFence) fail(start, '程式碼區塊沒有結尾的 ```', 'A code block is missing its closing ```')
  return parts
}

/** 沒有標籤時的追問：「**追問：為什麼？** 答案」 */
const PLAIN_FOLLOWUP = /^\*\*(?:追問|Follow-up)[：:]\s*(.+?)\*\*[：:]?\s*(.*)$/
/** 答案開頭的「**答：**」只是標記，不用顯示 */
const ANSWER_MARK = /^\*\*(?:答案?|A|Answer)[：:]?\*\*[：:]?\s*/

/** 整題都沒有語言標籤：全部內容都是答案，只把追問分開。 */
function parseUnlabeled(title: Bilingual, lines: string[], start: number, end: number, lang: Lang): Part[] {
  const open = (kind: Part['kind'], title: Bilingual, line: number, md: string): Part => ({
    kind,
    title,
    line,
    blocks: [{ type: lang, mode: 'inline', line, md }],
  })
  let part = open('main', title, start - 1, '')
  const parts = [part]
  let inFence = false
  for (let i = start; i < end; i++) {
    const line = lines[i]!
    if (/^\s*```/.test(line)) inFence = !inFence
    const official = inFence ? null : FOLLOWUP.exec(line)
    const plain = inFence || official ? null : PLAIN_FOLLOWUP.exec(line)
    if (official || plain) {
      const text = plain ? plain[1]! : (official![1] ?? official![2])!
      part = open('followup', splitBilingual(text) ?? { zh: text, en: text }, i, plain?.[2] ?? '')
      parts.push(part)
      continue
    }
    const block = part.blocks[0]!
    // 題目之間的分隔線不是答案
    if (!inFence && /^---+$/.test(line)) continue
    block.md += `\n${block.md.trim() ? line : line.replace(ANSWER_MARK, '')}`
  }
  return parts
}

function checkPart(part: Part, id: string, only: Lang | null, fail: Fail) {
  const count = (type: Block['type']) => part.blocks.filter((b) => b.type === type).length
  const main = part.kind === 'main'
  const name = main ? id : { zh: `${id} 的「${part.title.zh}」`, en: `“${part.title.en}” in ${id}` }
  for (const b of part.blocks) {
    if (!b.md.trim()) fail(b.line, '有語言標籤，但下面沒有內容', 'There is nothing under the language label', name)
  }
  if (!only && count('zh') !== count('en')) {
    // 只想寫中文卻留著英文題目，是最常見的原因
    if (!count('en')) {
      fail(
        part.line,
        `有中文答案，但缺英文答案${main ? '。只寫中文時，英文題目也要刪掉' : ''}`,
        `Has a Chinese answer but no English one${main ? '. For Chinese only, remove the English question too' : ''}`,
        name,
      )
    }
    else if (!count('zh')) fail(part.line, '有英文答案，但缺中文答案', 'Has an English answer but no Chinese one', name)
    else {
      fail(
        part.line,
        `中文和英文答案的數量不同（${count('zh')} / ${count('en')}）`,
        `Has a different number of Chinese and English answers (${count('zh')} / ${count('en')})`,
        name,
      )
    }
  } else if (count(only ?? 'zh') === 0 && count('both') === 0) {
    const waiting = part.kind === 'followup' && part.blocks.some((b) => PENDING.test(b.md))
    if (!waiting) {
      fail(
        part.line,
        '找不到答案，答案前面要有「**中文**」或「**English**」',
        'No answer found. Put “**中文**” or “**English**” before the answer',
        name,
      )
    }
  }
}

const clean = (blocks: OpenBlock[]): Block[] =>
  blocks.map(({ type, md }) => ({ type, md: md.trim() }))

export function parseMarkdown(text: string, source: string): ParseResult {
  const lines = text.split(/\r?\n/)
  const errors: ParseError[] = []
  let unlabeled = 0
  const fail: Fail = (line, zh, en, subject) => {
    const both = typeof subject === 'string' ? { zh: subject, en: subject } : (subject ?? null)
    errors.push({ line: line + 1, message: { zh, en }, subject: both })
  }

  const headings: { line: number; level: number; text: string }[] = []
  let inFence = false
  lines.forEach((line, i) => {
    if (/^\s*```/.test(line)) inFence = !inFence
    const m = inFence ? null : /^(#{1,6})\s+(.+)$/.exec(line)
    if (m) headings.push({ line: i, level: m[1]!.length, text: m[2]!.trim() })
  })

  const questions: Question[] = []
  const lineOf = new Map<string, number>()
  const priority: { number: string; line: number }[] = []
  let category: Bilingual | null = null

  headings.forEach((h, n) => {
    const end = headings[n + 1]?.line ?? lines.length
    if (h.level <= 2) {
      // 不擋下來的話，這題會被當成分類而悄悄消失
      if (/^[A-Z]\d+(-\d+)?\. /.test(h.text)) {
        fail(h.line, '題目前面要用三個 #，例如「### Q1. 題目」', 'Use three # for questions, such as “### Q1. Question”', h.text)
      }
      category = h.level === 2 ? parseCategory(h.text) : null
      if (h.level === 2 && PRIORITY_SECTION.test(h.text)) {
        for (let i = h.line + 1; i < end; i++) {
          if (!/^\d+\. /.test(lines[i]!)) continue
          const m = PRIORITY_ITEM.exec(lines[i]!)
          if (!m) fail(i, '優先清單的每一行要以題號開頭', 'Start every line of the priority list with a question number')
          else for (const q of m[1]!.split(/、|, ?/)) priority.push({ number: q, line: i })
        }
      }
      return
    }
    const m = QUESTION.exec(lines[h.line]!)
    if (!m) return fail(
        h.line,
        '這個標題不是題目格式。是題目就寫成「### Q1. 題目」，不是就刪掉或移到別的檔案',
        'This heading isn’t a question. Write questions as “### Q1. Question”, or move other content out of the file',
        h.text,
      )
    if (!category) return fail(h.line, '題目要放在「## 分類」底下', 'Put questions under a “## Category” heading')

    const id = `${source}-${m[1]}`
    if (lineOf.has(id)) {
      const first = lineOf.get(id)! + 1
      fail(h.line, `題號重複，第一次出現在第 ${first} 行`, `This number is used twice. It first appears on line ${first}`, m[1])
    }
    lineOf.set(id, h.line)

    let bodyStart = h.line + 1
    while (bodyStart < end && !lines[bodyStart]!.trim()) bodyStart++
    const en = /^\*\*(.+)\*\*$/.exec(lines[bodyStart] ?? '')
    const titled = en !== null && !LABEL.test(lines[bodyStart]!)
    const zh = m[2]!.trim()
    // 整題都沒有另一種語言才算只有一種；只缺一部分通常是漏寫，要報錯
    const body = lines.slice(h.line + 1, end)
    const labels = new Set(body.map((line) => LABEL.exec(line)?.[1]))
    // 有英文題目代表打算寫兩種語言，沒有標籤就是漏寫。中文題目下一行的中文粗體只是小標題。
    const translated = titled && CJK.test(zh) && !CJK.test(en[1]!)
    if (labels.size === 1 && labels.has(undefined) && !translated && !body.some((line) => ANSWER.test(line))) {
      unlabeled++
      const lang: Lang = CJK.test(zh) || CJK.test(body.join()) ? 'zh' : 'en'
      const parts = parseUnlabeled({ zh, en: zh }, lines, h.line + 1, end, lang)
      for (const p of parts) {
        if (p.blocks[0]!.md.trim()) continue
        const name = p.kind === 'main' ? m[1] : { zh: `${m[1]} 的「${p.title.zh}」`, en: `“${p.title.en}” in ${m[1]}` }
        fail(p.line, '下面沒有答案', 'There is no answer under this', name)
      }
      addQuestion({ zh, en: zh }, parts)
      return
    }
    let only: Lang | null = null
    if (!titled && !labels.has('English')) only = CJK.test(zh) || labels.has('中文') ? 'zh' : 'en'
    else if (!titled && !labels.has('中文') && !CJK.test(zh)) only = 'en'
    if (!titled && !only) {
      return fail(
        h.line,
        '有英文答案時，題目下一行要有粗體的英文題目，例如「**Question**」',
        'With both languages, the line after the question must be the English question in bold, such as “**Question**”',
        m[1],
      )
    }

    const title = { zh, en: titled ? en[1]! : zh }
    const parts = parseBody(title, lines, titled ? bodyStart + 1 : bodyStart, end, only, fail)
    for (const p of parts) checkPart(p, m[1]!, only, fail)
    addQuestion(title, parts)

    function addQuestion(title: Bilingual, parts: Part[]) {
      questions.push({
        id,
        source,
        category: category!,
        title,
        priority: false,
        pending: PENDING.test(lines.slice(h.line, end).join('\n')),
        blocks: clean(parts[0]!.blocks),
        extras: parts.slice(1).map((p) => ({
          kind: p.kind as Extra['kind'],
          title: p.title,
          blocks: clean(p.blocks),
        })),
      })
    }
  })

  for (const p of priority) {
    const q = questions.find((x) => x.id === `${source}-${p.number}`)
    if (q) q.priority = true
    else fail(p.line, '優先清單裡的題號找不到對應的題目', 'The priority list has a number with no matching question', p.number)
  }
  if (questions.length === 0 && errors.length === 0) fail(0, '找不到任何題目。題目要寫成「### Q1. 題目」', 'No questions found. Write each one as “### Q1. Question”')
  errors.sort((a, b) => a.line - b.line)
  return { questions, errors, unlabeled }
}

export interface ErrorGroup {
  message: Bilingual
  places: { line: number; subject: Bilingual | null }[]
}

/** 相同的錯誤合成一組，依第一次出現的位置排列。 */
export const groupErrors = (errors: ParseError[]): ErrorGroup[] =>
  [...Map.groupBy(errors, (e) => e.message.zh).values()].map((same) => ({
    message: same[0]!.message,
    places: same.map(({ line, subject }) => ({ line, subject })),
  }))
