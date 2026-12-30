// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import type { Settings } from '../lib/settings.ts'
import type { Question } from '../types.ts'
import { ListPage, NO_FILTER } from './ListPage.tsx'

const question = (id: string, change: Partial<Question> = {}): Question => ({
  id,
  source: 's',
  category: { zh: '分類', en: 'Category' },
  title: { zh: `中文 ${id}`, en: `English ${id}` },
  priority: false,
  pending: false,
  blocks: [],
  extras: [],
  ...change,
})

function setup() {
  const onStart = vi.fn()
  const settings: Settings = {
    lang: 'en', uiLang: null,
    seconds: 60,
    size: 5,
    sound: false,
    priorityOnly: false,
    categories: [],
  }
  function Host() {
    const [filter, setFilter] = useState(NO_FILTER)
    return (
      <ListPage
        stored={{
          bank: {
            format: 'interview-drill-bank',
            version: 1,
            generatedAt: '2027-01-01T00:00:00.000Z',
            sources: [
              { code: 's', label: '甲庫' },
              { code: 't', label: '乙庫' },
            ],
            questions: [question('a'), question('b', { priority: true }), question('c', { source: 't' })],
          },
          attempts: [{ id: '1', questionId: 'a', rating: 'again', at: 1 }],
          lastBackup: null, reminderDismissedAt: null,
        }}
        settings={settings}
        onSettings={() => {}}
        filter={filter}
        onFilter={setFilter}
        onStart={onStart}
      />
    )
  }
  render(<Host />)
  return onStart
}

const rows = () => screen.queryAllByRole('listitem').map((li) => li.textContent!.match(/English \w/)![0])
const click = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))

afterEach(cleanup)

test('依熟練度篩選，只練篩選後的題目，再點一次取消', async () => {
  const onStart = setup()
  expect(rows()).toEqual(['English a', 'English b', 'English c'])
  await click(/^1\s*不會$/)
  expect(rows()).toEqual(['English a'])
  await click('練習 1 題')
  expect(onStart.mock.calls[0]![0].map((q: Question) => q.id)).toEqual(['a'])
  await click(/^1\s*不會$/)
  expect(rows()).toHaveLength(3)
})

test('題庫、優先和搜尋可以一起用，清除篩選後全部恢復', async () => {
  setup()
  await userEvent.click(screen.getByRole('combobox', { name: '題庫' }))
  await userEvent.click(screen.getByRole('option', { name: '甲庫' }))
  expect(screen.queryByRole('listbox')).toBeNull()
  expect(rows()).toEqual(['English a', 'English b'])
  await click('只看優先')
  expect(rows()).toEqual(['English b'])
  await userEvent.type(screen.getByRole('searchbox'), '中文 a')
  expect(screen.getByText('沒有符合條件的題目。')).toBeTruthy()
  await click('清除篩選')
  expect(rows()).toHaveLength(3)
})

test('題庫選單可以用鍵盤選，Esc 和點外面都會關閉', async () => {
  setup()
  const select = screen.getByRole('combobox', { name: '題庫' })
  select.focus()
  await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{Enter}')
  expect(select.textContent).toBe('乙庫')
  expect(rows()).toEqual(['English c'])
  await userEvent.keyboard(' {Home}{Escape}')
  expect(screen.queryByRole('listbox')).toBeNull()
  expect(select.textContent).toBe('乙庫')
  await userEvent.click(select)
  await userEvent.click(document.body)
  expect(screen.queryByRole('listbox')).toBeNull()
})
