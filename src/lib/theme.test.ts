// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { useTheme } from './theme.ts'

let system: { matches: boolean; listeners: Set<() => void> }

beforeEach(() => {
  localStorage.clear()
  system = { matches: false, listeners: new Set() }
  vi.stubGlobal('matchMedia', () => ({
    get matches() {
      return system.matches
    },
    addEventListener: (_: string, f: () => void) => system.listeners.add(f),
    removeEventListener: (_: string, f: () => void) => system.listeners.delete(f),
  }))
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const setSystem = (dark: boolean) =>
  act(() => {
    system.matches = dark
    system.listeners.forEach((f) => f())
  })

test('切換後會記住，不受系統影響', () => {
  const first = renderHook(useTheme)
  expect(first.result.current[0]).toBe('light')
  act(() => first.result.current[1]())
  expect(document.documentElement.dataset.theme).toBe('dark')
  first.unmount()

  const second = renderHook(useTheme)
  expect(second.result.current[0]).toBe('dark')
  setSystem(true)
  setSystem(false)
  expect(second.result.current[0]).toBe('dark')
})

test('切回和系統一樣時，繼續跟著系統', () => {
  const { result } = renderHook(useTheme)
  act(() => result.current[1]())
  act(() => result.current[1]())
  expect(document.documentElement.dataset.theme).toBeUndefined()
  setSystem(true)
  expect(result.current[0]).toBe('dark')
})
