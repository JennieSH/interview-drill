// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Settings } from '../lib/settings.ts'
import type { Question } from '../types.ts'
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

function setup(questions: Question[], onRate = vi.fn(async () => true)) {
  function Host() {
    const [settings, setSettings] = useState<Settings>({
      lang: 'en',
      seconds: 60,
      size: 5,
      priorityOnly: false,
      categories: [],
    })
    return (
      <PracticePage
        questions={questions}
        settings={settings}
        error=""
        onSettings={(change) => setSettings({ ...settings, ...change })}
        onRate={onRate}
        onRestart={() => {}}
        onExit={() => {}}
      />
    )
  }
  render(<Host />)
  return onRate
}

beforeEach(() => void vi.stubGlobal('scrollTo', () => {}))
afterEach(cleanup)

test('答案和追問要按了才出現，自評後換下一題', async () => {
  const user = userEvent.setup()
  const onRate = setup([question('a'), question('b')])

  expect(screen.getByRole('heading', { name: 'Question a' })).toBeTruthy()
  expect(screen.getByText('待補')).toBeTruthy()
  expect(screen.queryByText('English answer')).toBeNull()
  expect(screen.queryByText('Why?')).toBeNull()
  expect(screen.queryByRole('button', { name: /普通/ })).toBeNull()

  await user.click(screen.getByRole('button', { name: '開始倒數' }))
  expect(screen.getByRole('timer').textContent).toBe('1:00')

  await user.click(screen.getByRole('button', { name: '看答案' }))
  expect(screen.getByText('English answer')).toBeTruthy()
  expect(screen.getByText('不要說太多')).toBeTruthy()
  expect(screen.queryByText('中文答案')).toBeNull()
  expect(screen.getByText('Why?')).toBeTruthy()
  expect(screen.queryByText('Because')).toBeNull()

  await user.click(screen.getByRole('button', { name: '看追問的答案' }))
  expect(screen.getByText('Because')).toBeTruthy()

  await user.click(screen.getByRole('button', { name: /普通/ }))
  expect(onRate).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }), 'ok')
  expect(screen.getByRole('heading', { name: 'Question b' })).toBeTruthy()
  expect(screen.queryByText('English answer')).toBeNull()
})

test('只用鍵盤完成一題，最後列出不會的題目', async () => {
  const user = userEvent.setup()
  const onRate = setup([question('a')])

  await user.keyboard('1') // 還沒看答案，不能自評
  expect(onRate).not.toHaveBeenCalled()
  await user.keyboard('l')
  expect(screen.getByRole('heading', { name: '中文題目 a' })).toBeTruthy()
  await user.keyboard('   ') // 開始倒數 → 看答案 → 看追問
  expect(screen.getByText('因為')).toBeTruthy()
  await user.keyboard('1')
  expect(await screen.findByText('不會的題目')).toBeTruthy()
  expect(screen.getByText('中文題目 a')).toBeTruthy()
})

test('自評沒存成功時留在原題', async () => {
  const user = userEvent.setup()
  setup([question('a')], vi.fn(async () => false))
  await user.keyboard('  3')
  expect(screen.getByRole('heading', { name: 'Question a' })).toBeTruthy()
})
