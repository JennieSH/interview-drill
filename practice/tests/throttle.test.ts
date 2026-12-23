import { throttle } from '@practice/throttle'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

test('第一次馬上執行，間隔內的呼叫只補最後一次', () => {
  const fn = vi.fn()
  const run = throttle(fn, 100)
  run('a')
  expect(fn.mock.calls).toEqual([['a']])
  run('b')
  run('c')
  vi.advanceTimersByTime(99)
  expect(fn).toHaveBeenCalledTimes(1)
  vi.advanceTimersByTime(1)
  expect(fn.mock.calls).toEqual([['a'], ['c']])
})

test('間隔內沒有其他呼叫時，不會多執行一次', () => {
  const fn = vi.fn()
  const run = throttle(fn, 100)
  run()
  vi.advanceTimersByTime(500)
  expect(fn).toHaveBeenCalledTimes(1)
  run()
  expect(fn).toHaveBeenCalledTimes(2)
})

test('補執行之後也要等滿一個間隔', () => {
  const fn = vi.fn()
  const run = throttle(fn, 100)
  run('a')
  run('b')
  vi.advanceTimersByTime(100)
  run('c')
  expect(fn).toHaveBeenCalledTimes(2)
  vi.advanceTimersByTime(100)
  expect(fn.mock.calls).toEqual([['a'], ['b'], ['c']])
})

test('保留 this', () => {
  const obj = { name: 'x', seen: '', save: throttle(function (this: any) { this.seen = this.name }, 100) }
  obj.save()
  expect(obj.seen).toBe('x')
})
