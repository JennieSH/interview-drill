// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { useAutoPersistence, usePersisted } from './persistence.ts'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const settle = () => act(async () => {})

test('第一次被拒絕時，點擊再試，通過後停止並更新狀態', async () => {
  const persist = vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true)
  vi.stubGlobal('navigator', { storage: { persist, persisted: async () => false } })
  const { result } = renderHook(() => {
    useAutoPersistence()
    return usePersisted()
  })
  await settle()
  expect(result.current).toBe(false)

  window.dispatchEvent(new Event('click'))
  await settle()
  expect(result.current).toBe(true)
  window.dispatchEvent(new Event('click'))
  expect(persist).toHaveBeenCalledTimes(2)
})

test('瀏覽器不支援時顯示未允許', async () => {
  vi.stubGlobal('navigator', {})
  const { result } = renderHook(() => {
    useAutoPersistence()
    return usePersisted()
  })
  await settle()
  expect(result.current).toBe(false)
})
