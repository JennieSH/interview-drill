// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { ImportPlan } from '../lib/importing.ts'
import { DEFAULTS } from '../lib/settings.ts'
import { SettingsPage } from './SettingsPage.tsx'

beforeEach(() => {
  vi.stubGlobal('scrollTo', () => {})
  // jsdom 還沒有實作這兩個方法
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function setup() {
  const onClear = vi.fn(async () => {})
  const onImport = vi.fn(async (_: ImportPlan) => {})
  const onTheme = vi.fn()
  const onSettings = vi.fn()
  render(
    <SettingsPage
      stored={{
        bank: null,
        attempts: [{ id: '1', questionId: 'a', rating: 'ok', at: 1 }],
        lastBackup: null,
        reminderDismissedAt: null,
      }}
      settings={DEFAULTS}
      theme={null}
      onSettings={onSettings}
      onTheme={onTheme}
      onPractice={() => {}}
      onImport={onImport}
      onRemoveBank={async () => {}}
      onBackedUp={async () => {}}
      onClear={onClear}
    />,
  )
  return { onClear, onImport, onTheme, onSettings }
}
const button = (name: string) => screen.getByRole('button', { name })

test('清空前要在面板裡再確認一次，取消就不清空', async () => {
  const user = userEvent.setup()
  const { onClear } = setup()
  await user.click(button('清空全部資料'))
  expect(screen.getByRole('dialog', { name: '清空全部資料？' }).textContent).toContain('練習紀錄：1 筆')
  await user.click(button('取消'))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(onClear).not.toHaveBeenCalled()

  await user.click(button('清空全部資料'))
  await user.click(button('清空'))
  expect(onClear).toHaveBeenCalledTimes(1)
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByRole('status').textContent).toBe('已清空全部資料。')
})

test('匯入時先在面板列出變動，套用後才寫入', async () => {
  const user = userEvent.setup()
  const { onImport } = setup()
  const backup = {
    format: 'interview-drill-backup',
    version: 1,
    exportedAt: '2027-01-01T00:00:00.000Z',
    bank: null,
    attempts: [1, 2].map((n) => ({ id: String(n), questionId: 'a', rating: 'ok', at: n })),
  }
  await user.upload(screen.getByLabelText('匯入檔案'), new File([JSON.stringify(backup)], 'b.txt', { type: 'text/plain' }))
  const sheet = await screen.findByRole('dialog', { name: '匯入內容' })
  expect(sheet.textContent).toContain('新增 1 筆練習紀錄')
  expect(sheet.textContent).toContain('1 筆練習紀錄已經有了，會略過。')
  expect(onImport).not.toHaveBeenCalled()
  await user.click(button('套用'))
  expect(onImport).toHaveBeenCalledTimes(1)
})

test('外觀和介面語言都可以選，或跟著系統', async () => {
  const user = userEvent.setup()
  const { onTheme, onSettings } = setup()
  const choose = async (label: string, option: string) => {
    await user.click(screen.getByRole('combobox', { name: label }))
    await user.click(screen.getByRole('option', { name: option }))
  }
  expect(screen.getByRole('combobox', { name: '外觀' }).textContent).toBe('系統')
  await choose('外觀', '深色')
  expect(onTheme.mock.calls).toEqual([['dark']])
  await choose('介面語言', 'English')
  expect(onSettings.mock.calls).toEqual([[{ uiLang: 'en' }]])
})

test('只有在 iPhone 的瀏覽器裡，才提醒從主畫面開啟', () => {
  const title = () => screen.queryByRole('heading', { name: '請從主畫面開啟' })
  let standalone = false
  vi.stubGlobal('matchMedia', () => ({ matches: standalone }))
  setup()
  expect(title()).toBeNull()
  cleanup()

  const userAgent = vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)')
  setup()
  expect(title()).toBeTruthy()
  cleanup()

  standalone = true
  setup()
  expect(title()).toBeNull()
  userAgent.mockRestore()
})

const markdown = (name: string, text: string) => new File([text], name, { type: 'text/markdown' })
const good = '## 分類\n\n### Q1. 題目\n\n**中文**\n\n> 答案\n'

test('Markdown 格式正確時，先列出題數和變動，套用後才寫入', async () => {
  const user = userEvent.setup()
  const { onImport } = setup()
  await user.upload(screen.getByLabelText('匯入檔案'), markdown('面試.md', good))
  const sheet = await screen.findByRole('dialog', { name: '匯入內容' })
  expect(sheet.textContent).toContain('1 題・新增題庫')
  expect(sheet.textContent).toContain('新增 1 題')
  await user.click(button('套用'))
  expect(onImport).toHaveBeenCalledTimes(1)
  expect(onImport.mock.calls[0]).toMatchObject([{ bank: { sources: [{ code: '面試', label: '面試' }] } }])
})

test('其中一個 Markdown 有錯就都不匯入，並列出檔名、行號和修正用的提示詞', async () => {
  const user = userEvent.setup()
  const { onImport } = setup()
  await user.upload(screen.getByLabelText('匯入檔案'), [markdown('a.md', good), markdown('b.md', '## 分類\n\n### 沒有題號\n')])
  const sheet = await screen.findByRole('dialog', { name: '格式需要修改' })
  expect(sheet.textContent).toContain('1 題，格式正確')
  expect(sheet.textContent).toContain('第 3 行')
  expect(screen.queryByRole('button', { name: '套用' })).toBeNull()
  await user.click(button('複製給 AI 修正'))
  expect(await navigator.clipboard.readText()).toContain('b.md 第 3 行： 看不懂的題目標題')
  expect(onImport).not.toHaveBeenCalled()
})

test('讀不懂的檔案、和備份檔一起選的 Markdown，都說明原因', async () => {
  const user = userEvent.setup()
  setup()
  const input = screen.getByLabelText('匯入檔案')
  await user.upload(input, markdown('word.md', 'PK\0\0'))
  expect((await screen.findByRole('status')).textContent).toContain('讀不懂這個檔案')
  await user.upload(input, [markdown('a.md', good), markdown('b.txt', '{}')])
  expect((await screen.findByText(/一次只能選一個/)).textContent).toBeTruthy()
})
