// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Settings } from '../lib/settings.ts'
import type { Attempt, Question, Rating } from '../types.ts'
import { PracticePage } from './PracticePage.tsx'

const question = (id: string): Question => ({
  id,
  source: 't',
  category: { zh: '分類', en: 'Category' },
  title: { zh: `中文題目 ${id}`, en: `Question ${id}` },
  priority: false,
  pending: true,
  blocks: [
    { type: 'zh', md: '中文答案' },
    { type: 'en', md: 'English answer' },
    { type: 'note', md: '不要說太多' },
  ],
  extras: [
    {
      kind: 'followup',
      title: { zh: '為什麼？', en: 'Why?' },
      blocks: [
        { type: 'zh', md: '因為' },
        { type: 'en', md: 'Because' },
      ],
    },
  ],
})

const save = async (q: Question, rating: Rating): Promise<Attempt | null> => ({
  id: `${q.id}-${rating}`,
  questionId: q.id,
  rating,
  at: 1,
})

function setup(questions: Question[], rateWith = save, before = new Map<string, Attempt>()) {
  const onRate = vi.fn(rateWith)
  const onUndo = vi.fn(async (_: Attempt) => true)
  function Host() {
    const [settings, setSettings] = useState<Settings>({
      lang: 'en', uiLang: null,
      seconds: 60,
      size: 5,
      sound: false,
      priorityOnly: false,
      categories: [],
    })
    return (
      <PracticePage
        questions={questions}
        before={before}
        settings={settings}
        error=""
        onSettings={(change) => setSettings({ ...settings, ...change })}
        onRate={onRate}
        onUndo={onUndo}
        onRestart={() => {}}
        onExit={() => {}}
      />
    )
  }
  render(<Host />)
  return { onRate, onUndo }
}

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const pause = () => new Promise((resolve) => setTimeout(resolve, 550))
const scrollIntoView = vi.fn()

beforeEach(() => {
  vi.stubGlobal('scrollTo', () => {})
  Element.prototype.scrollIntoView = scrollIntoView
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  scrollIntoView.mockClear()
})

test('答案、追問、追問的答案要一步一步出現，自評後換下一題', async () => {
  const user = userEvent.setup()
  const { onRate } = setup([question('a'), question('b')])

  expect(screen.getByRole('heading', { name: 'Question a' })).toBeTruthy()
  expect(screen.getByText('待補')).toBeTruthy()
  expect(screen.queryByText('English answer')).toBeNull()
  expect(screen.queryByRole('button', { name: /普通/ })).toBeNull()

  await user.click(button('開始倒數'))
  expect(screen.getByRole('timer').textContent).toBe('1:00')

  await user.click(button('看答案'))
  expect(screen.getByText('English answer')).toBeTruthy()
  expect(screen.getByText('不要說太多')).toBeTruthy()
  expect(screen.queryByText('中文答案')).toBeNull()
  expect(screen.queryByText('Why?')).toBeNull()

  await user.click(button('看追問（1 / 1）'))
  expect(screen.getByText('Why?')).toBeTruthy()
  expect(screen.queryByText('Because')).toBeNull()
  expect(scrollIntoView).toHaveBeenCalledTimes(1)

  await user.click(button('看追問的答案'))
  expect(screen.getByText('Because')).toBeTruthy()
  expect(screen.queryByRole('button', { name: /看追問/ })).toBeNull()

  await pause()
  await user.click(button(/普通/))
  expect(onRate).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }), 'ok')
  expect(screen.getByRole('heading', { name: 'Question b' })).toBe(document.activeElement)
  expect(screen.queryByText('English answer')).toBeNull()
})

test('翻開答案後馬上點到自評不算數', async () => {
  const user = userEvent.setup()
  const { onRate } = setup([question('a')])
  await user.click(button('看答案'))
  await user.click(button(/不會/))
  expect(onRate).not.toHaveBeenCalled()
  await pause()
  await user.click(button(/不會/))
  expect(onRate).toHaveBeenCalledTimes(1)
})

test('復原上一題的自評，回到那一題的答案重新評分', async () => {
  const user = userEvent.setup()
  const { onUndo } = setup([question('a'), question('b')])
  await user.keyboard('  e')
  expect(screen.getByText(/上一題自評：熟/)).toBeTruthy()
  await user.click(button('復原'))
  expect(onUndo).toHaveBeenCalledWith(expect.objectContaining({ id: 'a-good' }))
  expect(screen.getByRole('heading', { name: 'Question a' })).toBeTruthy()
  expect(screen.getByText('English answer')).toBeTruthy()

  await user.keyboard('q')
  await user.keyboard('  w')
  expect(screen.getByRole('heading', { name: '這輪練了 2 題' })).toBeTruthy()
  expect(screen.getByText('這輪的題目')).toBeTruthy()
})

test('看答案後留下用時，超時會標示', async () => {
  const user = userEvent.setup()
  setup([question('a')])
  await user.click(button('開始倒數'))
  const now = Date.now()
  vi.spyOn(Date, 'now').mockReturnValue(now + 94_000)
  await user.click(button('看答案'))
  expect(screen.getByText('用時 1:34 / 1:00，超時 0:34')).toBeTruthy()
})

test('只用鍵盤完成一題', async () => {
  const user = userEvent.setup()
  const { onRate } = setup([question('a')])

  await user.keyboard('q') // 還沒看答案，不能自評
  expect(onRate).not.toHaveBeenCalled()
  await user.keyboard('c')
  expect(screen.getByRole('heading', { name: '中文題目 a' })).toBeTruthy()
  await user.keyboard('    ') // 開始倒數 → 看答案 → 看追問 → 看追問的答案
  expect(screen.getByText('因為')).toBeTruthy()
  await user.keyboard('q')
  expect(await screen.findByText('這輪的題目')).toBeTruthy()
  expect(screen.getByText('中文題目 a')).toBeTruthy()
})

test('開著注音輸入法，快捷鍵也有用', async () => {
  const { onRate } = setup([question('a')])
  fireEvent.keyDown(document.body, { key: 'ㄏ', code: 'KeyC' })
  expect(screen.getByRole('heading', { name: '中文題目 a' })).toBeTruthy()
  fireEvent.keyDown(document.body, { key: ' ', code: 'Space' })
  fireEvent.keyDown(document.body, { key: ' ', code: 'Space' })
  fireEvent.keyDown(document.body, { key: 'ㄊ', code: 'KeyW' })
  expect(onRate).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }), 'ok')
  expect(await screen.findByText('這輪練了 1 題')).toBeTruthy()
})

test('自評沒存成功時留在原題', async () => {
  const user = userEvent.setup()
  setup([question('a')], async () => null)
  await user.keyboard('  e')
  expect(screen.getByRole('heading', { name: 'Question a' })).toBeTruthy()
})

test('連點自評不會直接翻開下一題的答案', async () => {
  const user = userEvent.setup()
  setup([question('a'), question('b')])
  await user.keyboard('  ')
  await pause()
  await user.click(button(/普通/))
  await user.click(button('看答案'))
  expect(screen.queryByText('English answer')).toBeNull()
  await pause()
  await user.click(button('看答案'))
  expect(screen.getByText('English answer')).toBeTruthy()
})

test('只有中文的題目不顯示語言按鈕，選了英文也顯示中文答案', async () => {
  const user = userEvent.setup()
  const zhOnly: Question = { ...question('a'), title: { zh: '中文題目', en: '中文題目' }, blocks: [{ type: 'zh', md: '中文答案' }], extras: [] }
  setup([zhOnly])
  expect(screen.queryByRole('group', { name: '語言' })).toBeNull()
  await user.click(button('看答案'))
  expect(screen.getByText('中文答案')).toBeTruthy()
})

test('結果頁列出每一題，不會的在前面，並寫出和上次的差別', async () => {
  const user = userEvent.setup()
  const last = (id: string, rating: Rating): [string, Attempt] => [id, { id, questionId: id, rating, at: 1 }]
  setup([question('a'), question('b'), question('c')], save, new Map([last('a', 'again'), last('b', 'again')]))
  // 依序自評：熟、不會、普通
  for (const key of ['e', 'q', 'w']) await user.keyboard(`  ${key}`)
  expect(await screen.findByText('有 1 題比上次熟')).toBeTruthy()
  const rows = [...document.querySelectorAll('.results li')].map((li) => li.textContent)
  expect(rows).toEqual(['Question b不會', 'Question c沒練過 →變成 普通', 'Question a不會 →變成 熟'])
})
