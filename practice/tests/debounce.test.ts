import { debounce } from '@practice/debounce'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

test('停止呼叫後才執行一次，用最後的參數', () => {
  const fn = vi.fn()
  const run = debounce(fn, 100)
  run('a')
  vi.advanceTimersByTime(99)
  run('b')
  vi.advanceTimersByTime(99)
  expect(fn).not.toHaveBeenCalled()
  vi.advanceTimersByTime(1)
  expect(fn.mock.calls).toEqual([['b']])
})

test('執行過後可以再次使用', () => {
  const fn = vi.fn()
  const run = debounce(fn, 100)
  run()
  vi.advanceTimersByTime(100)
  run()
  vi.advanceTimersByTime(100)
  expect(fn).toHaveBeenCalledTimes(2)
})

test('保留 this', () => {
  const obj = { name: 'x', seen: '', save: debounce(function (this: any) { this.seen = this.name }, 100) }
  obj.save()
  vi.advanceTimersByTime(100)
  expect(obj.seen).toBe('x')
})

test('cancel 之後不執行，但還能再用', () => {
  const fn = vi.fn()
  const run = debounce(fn, 100)
  run('a')
  run.cancel()
  vi.advanceTimersByTime(200)
  expect(fn).not.toHaveBeenCalled()
  run('b')
  vi.advanceTimersByTime(100)
  expect(fn.mock.calls).toEqual([['b']])
})
