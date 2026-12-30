// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from './App.tsx'
import type { Bank } from './types.ts'

const bank: Bank = {
  format: 'interview-drill-bank',
  version: 1,
  generatedAt: '2027-01-01T00:00:00.000Z',
  sources: [{ code: 's', label: '題庫一' }],
  questions: ['a', 'b'].map((id) => ({
    id,
    source: 's',
    category: { zh: '分類', en: 'Category' },
    title: { zh: `題目 ${id}`, en: `Question ${id}` },
    priority: false,
    pending: false,
    blocks: [],
    extras: [],
  })),
}
vi.mock('./lib/db.ts', () => ({
  loadAll: async () => ({ bank, attempts: [], lastBackup: null, reminderDismissedAt: null }),
}))

let scrolled: number[]
beforeEach(() => {
  localStorage.clear()
  history.replaceState(null, '')
  scrolled = []
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  vi.stubGlobal('scrollTo', (x: number | ScrollToOptions, top?: number) => {
    const y = typeof x === 'number' ? top! : x.top!
    scrolled.push(y)
    window.scrollY = y
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})
const button = (name: string | RegExp) => screen.getByRole('button', { name })

test('練習中按返回會回到首頁，不會離開網站', async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: '開始練習 2 題' }))
  expect(screen.getByText('1 / 2')).toBeTruthy()
  await act(async () => {
    history.back()
    await new Promise((resolve) => window.addEventListener('popstate', resolve, { once: true }))
  })
  expect(button('開始練習 2 題')).toBeTruthy()
})

test('按「結束」也會收回那一步，下次返回不會停在空的紀錄', async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: '開始練習 2 題' }))
  expect(history.state).toEqual({ practice: true })
  const popped = new Promise((resolve) => window.addEventListener('popstate', resolve, { once: true }))
  await user.click(button('結束'))
  expect(button('開始練習 2 題')).toBeTruthy()
  await act(() => popped)
  expect(history.state).toBeNull()
})

test('每個分頁記住自己的捲動位置，再按一次目前的分頁回到頂端', async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: '題目' }))
  window.scrollY = 300
  await user.click(button('設定'))
  expect(scrolled.at(-1)).toBe(0)
  await user.click(button('題目'))
  expect(scrolled.at(-1)).toBe(300)
  await user.click(button('題目'))
  expect(scrolled.at(-1)).toBe(0)
})

test('首頁的題庫可以收合，收合後仍看得到選了幾類', async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: '全選' }))
  await user.click(button(/題庫一/))
  expect(button(/題庫一/).getAttribute('aria-expanded')).toBe('false')
  expect(button(/題庫一/).textContent).toContain('已選 1 / 1 類')
  expect(screen.queryByRole('button', { name: /^分類/ })).toBeNull()
})
