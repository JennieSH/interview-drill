// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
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
  const onImport = vi.fn(async () => {})
  const onTheme = vi.fn()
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
      onTheme={onTheme}
      onPractice={() => {}}
      onImport={onImport}
      onBackedUp={async () => {}}
      onClear={onClear}
    />,
  )
  return { onClear, onImport, onTheme }
}
const button = (name: string) => screen.getByRole('button', { name })

test('清空前要在面板裡再確認一次，取消就不清空', async () => {
  const user = userEvent.setup()
  const { onClear } = setup()
  await user.click(button('清空全部資料'))
  expect(screen.getByRole('dialog', { name: '清空全部資料？' }).textContent).toContain('練習紀錄（1 筆）')
  await user.click(button('取消'))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(onClear).not.toHaveBeenCalled()

  await user.click(button('清空全部資料'))
  await user.click(button('確定清空'))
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
  await user.upload(screen.getByLabelText('選擇檔案'), new File([JSON.stringify(backup)], 'b.txt', { type: 'text/plain' }))
  const sheet = await screen.findByRole('dialog', { name: '匯入內容' })
  expect(sheet.textContent).toContain('新增 1 筆練習紀錄')
  expect(sheet.textContent).toContain('1 筆練習紀錄已經有了，會略過。')
  expect(onImport).not.toHaveBeenCalled()
  await user.click(button('套用'))
  expect(onImport).toHaveBeenCalledTimes(1)
})

test('外觀可以選淺色、深色或跟隨系統', async () => {
  const user = userEvent.setup()
  const { onTheme } = setup()
  expect(button('跟隨系統').getAttribute('aria-pressed')).toBe('true')
  await user.click(button('深色'))
  await user.click(button('跟隨系統'))
  expect(onTheme.mock.calls).toEqual([['dark'], [null]])
})
