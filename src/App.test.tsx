// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from './App.tsx'
import type { Attempt, Bank } from './types.ts'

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
const loaded: { bank: Bank | null; attempts: Attempt[] } = { bank, attempts: [] }
vi.mock('./lib/db.ts', () => ({
  loadAll: async () => ({ bank: loaded.bank, attempts: loaded.attempts, lastBackup: null, reminderDismissedAt: null }),
  saveReminderDismissed: async () => {},
  saveBank: async (bank: Bank | null) => {
    loaded.bank = bank
  },
  saveImport: async (bank: Bank) => {
    loaded.bank = bank
  },
}))

let scrolled: number[]
beforeEach(() => {
  localStorage.clear()
  Object.assign(loaded, { bank, attempts: [] })
  // jsdom 還沒有實作這兩個方法
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('zh-TW')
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
  vi.restoreAllMocks()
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

test('題庫超過兩個時預設收合，按下才展開', async () => {
  const user = userEvent.setup()
  const codes = ['s', 't', 'u']
  loaded.bank = {
    ...bank,
    sources: codes.map((code) => ({ code, label: `題庫 ${code}` })),
    questions: codes.map((code) => ({ ...bank.questions[0]!, id: code, source: code })),
  }
  render(<App />)
  await user.click(await screen.findByRole('button', { name: /題庫 t/ }))
  expect(screen.getAllByRole('button', { name: /題庫/ }).map((b) => b.getAttribute('aria-expanded'))).toEqual(['false', 'true', 'false'])
})

test('「下一輪」寫出這輪的熟練度，和開始後的題數一致', async () => {
  loaded.attempts = [{ id: '1', questionId: 'a', rating: 'again', at: Date.now() }]
  render(<App />)
  expect(await screen.findByText('這輪會練：不會 1 題、沒練過 1 題')).toBeTruthy()
  expect(button('開始練習 2 題')).toBeTruthy()
})

test('練習設定在面板裡改，只練優先題會顯示在首頁', async () => {
  const user = userEvent.setup()
  loaded.bank = { ...bank, questions: bank.questions.map((q, i) => ({ ...q, priority: i === 0 })) }
  render(<App />)
  await user.click(await screen.findByRole('button', { name: /練習設定/ }))
  await user.click(button('只練優先題'))
  await user.click(button('完成'))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(button(/練習設定/).textContent).toContain('只練優先題')
  expect(button('開始練習 1 題')).toBeTruthy()
})

test('題庫沒有優先題時不顯示優先按鈕，之前開著的設定也不會讓題目消失', async () => {
  const user = userEvent.setup()
  localStorage.setItem('interview-drill-settings-2', JSON.stringify({ priorityOnly: true }))
  render(<App />)
  expect(await screen.findByRole('button', { name: '開始練習 2 題' })).toBeTruthy()
  await user.click(button(/練習設定/))
  expect(screen.queryByRole('button', { name: '只練優先題' })).toBeNull()
  await user.click(button('完成'))
  await user.click(button('題目'))
  expect(screen.queryByRole('button', { name: '只看優先' })).toBeNull()
})

test('備份提醒可以關掉，焦點移到範圍', async () => {
  const user = userEvent.setup()
  loaded.attempts = [{ id: '1', questionId: 'a', rating: 'good', at: Date.now() - 40 * 24 * 60 * 60 * 1000 }]
  render(<App />)
  expect(await screen.findByText('已經 40 天沒有備份')).toBeTruthy()
  await user.click(button('14 天內不再提醒'))
  expect(screen.queryByText('已經 40 天沒有備份')).toBeNull()
  expect(document.activeElement?.textContent).toBe('範圍')
})

test('整份題庫都只有中文時，首頁和題目頁都不顯示語言', async () => {
  const user = userEvent.setup()
  loaded.bank = { ...bank, questions: bank.questions.map((q) => ({ ...q, title: { zh: q.title.zh, en: q.title.zh } })) }
  render(<App />)
  const settings = await screen.findByRole('button', { name: /練習設定/ })
  expect(settings.textContent).not.toContain('中文')
  await user.click(settings)
  expect(screen.queryByRole('group', { name: '語言' })).toBeNull()
  await user.click(button('完成'))
  await user.click(button('題目'))
  expect(screen.queryByRole('group', { name: '題目語言' })).toBeNull()
})

test('整份題庫都只有英文時，也不顯示語言，題目用英文顯示', async () => {
  const user = userEvent.setup()
  loaded.bank = {
    ...bank,
    questions: bank.questions.map((q) => ({ ...q, title: { zh: q.title.en, en: q.title.en }, blocks: [{ type: 'en', md: 'Answer' }] })),
  }
  render(<App />)
  await user.click(await screen.findByRole('button', { name: '開始練習 2 題' }))
  expect(screen.queryByRole('group', { name: '語言' })).toBeNull()
  await user.keyboard(' ')
  expect(screen.getByText('Answer').closest('[lang]')?.getAttribute('lang')).toBe('en')
  await user.keyboard('c')
  expect(screen.getByText('Answer')).toBeTruthy()
})

test('介面語言預設跟著系統，可以在設定裡改，和題目語言分開', async () => {
  const user = userEvent.setup()
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-US')
  render(<App />)
  expect(await screen.findByRole('button', { name: 'Practice 2 questions' })).toBeTruthy()
  expect(document.documentElement.lang).toBe('en')
  await user.click(button('Settings'))
  await user.click(screen.getByRole('combobox', { name: 'Language' }))
  await user.click(screen.getByRole('option', { name: '中文' }))
  expect(screen.getByRole('heading', { name: '設定' })).toBeTruthy()
  await user.click(screen.getByRole('combobox', { name: '介面語言' }))
  await user.click(screen.getByRole('option', { name: '系統' }))
  expect(document.documentElement.lang).toBe('en')
  await user.click(screen.getByRole('combobox', { name: 'Language' }))
  await user.click(screen.getByRole('option', { name: '中文' }))
  expect(document.documentElement.lang).toBe('zh-Hant')
  expect(JSON.parse(localStorage.getItem('interview-drill-settings-2')!)).toMatchObject({ uiLang: 'zh', lang: 'zh' })
  await user.click(button('題目'))
  await user.click(button('EN'))
  expect(screen.getByText('Question a')).toBeTruthy()
  expect(screen.getByRole('heading', { name: '題目' })).toBeTruthy()
})

test('加入介面語言之前存過設定的人，維持中文介面', async () => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-US')
  localStorage.setItem('interview-drill-settings-2', JSON.stringify({ lang: 'en' }))
  render(<App />)
  expect(await screen.findByRole('button', { name: '開始練習 2 題' })).toBeTruthy()
})

test('還沒有題庫時，可以一鍵載入範例開始練習', async () => {
  loaded.bank = null
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: '載入' }))
  expect(await screen.findByRole('button', { name: '開始練習 4 題' })).toBeTruthy()
})

test('可以移除單一題庫，練習紀錄會保留；全部移除後回到還沒有題庫', async () => {
  const other = { ...bank.questions[0]!, id: 'c', source: 'other' }
  loaded.bank = { ...bank, sources: [...bank.sources, { code: 'other', label: '題庫二' }], questions: [...bank.questions, other] }
  loaded.attempts = [{ id: '1', questionId: 'a', rating: 'ok', at: 1 }]
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: '設定' }))

  await user.click(button('移除「題庫一」'))
  expect(screen.getByRole('dialog', { name: '移除「題庫一」？' }).textContent).toContain('2 題')
  await user.click(button('取消'))
  expect(loaded.bank?.questions).toHaveLength(3)

  await user.click(button('移除「題庫一」'))
  await user.click(button('移除'))
  expect((await screen.findByRole('status')).textContent).toBe('已移除「題庫一」。')
  expect(loaded.bank?.questions.map((q) => q.id)).toEqual(['c'])
  expect(loaded.attempts).toHaveLength(1)

  await user.click(button('移除「題庫二」'))
  await user.click(button('移除'))
  await user.click(button('練習'))
  expect(await screen.findByRole('heading', { name: '還沒有題庫' })).toBeTruthy()
})
