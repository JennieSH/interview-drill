// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { useWakeLock } from './wakeLock.ts'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

test('回答時取得，回到前景時重新取得，結束時釋放', async () => {
  const release = vi.fn(async () => {})
  const request = vi.fn(async () => ({ release }))
  vi.stubGlobal('navigator', { wakeLock: { request } })
  const { rerender } = renderHook(({ on }) => useWakeLock(on), { initialProps: { on: false } })
  expect(request).not.toHaveBeenCalled()

  rerender({ on: true })
  await act(async () => {})
  expect(request).toHaveBeenCalledTimes(1)
  document.dispatchEvent(new Event('visibilitychange'))
  await act(async () => {})
  expect(request).toHaveBeenCalledTimes(2)

  rerender({ on: false })
  expect(release).toHaveBeenCalledTimes(1)
  document.dispatchEvent(new Event('visibilitychange'))
  expect(request).toHaveBeenCalledTimes(2)
})

test('超過 5 分鐘就放開，回到前景也不再取得', async () => {
  vi.useFakeTimers()
  const release = vi.fn(async () => {})
  const request = vi.fn(async () => ({ release }))
  vi.stubGlobal('navigator', { wakeLock: { request } })
  renderHook(() => useWakeLock(true))
  await act(() => vi.advanceTimersByTimeAsync(5 * 60 * 1000))
  expect(release).toHaveBeenCalledTimes(1)
  document.dispatchEvent(new Event('visibilitychange'))
  expect(request).toHaveBeenCalledTimes(1)
  vi.useRealTimers()
})
