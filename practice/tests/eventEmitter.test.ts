import { EventEmitter } from '@practice/eventEmitter'
import { expect, test, vi } from 'vitest'

test('on 和 emit：依註冊順序執行並傳入參數', () => {
  const bus = new EventEmitter()
  const calls: unknown[] = []
  bus.on('a', (x, y) => calls.push(['first', x, y]))
  bus.on('a', () => calls.push(['second']))
  expect(bus.emit('a', 1, 2)).toBe(true)
  expect(calls).toEqual([['first', 1, 2], ['second']])
  expect(bus.emit('沒人聽')).toBe(false)
})

test('off 和 on 回傳的函式都能取消', () => {
  const bus = new EventEmitter()
  const a = vi.fn()
  const b = vi.fn()
  bus.on('x', a)
  const stop = bus.on('x', b)
  bus.off('x', a)
  stop()
  expect(bus.emit('x')).toBe(false)
  expect(a).not.toHaveBeenCalled()
  expect(b).not.toHaveBeenCalled()
})

test('once 只執行一次，也可以先取消', () => {
  const bus = new EventEmitter()
  const once = vi.fn()
  const cancelled = vi.fn()
  bus.once('x', once)
  bus.once('x', cancelled)
  bus.off('x', cancelled)
  bus.emit('x')
  bus.emit('x')
  expect(once).toHaveBeenCalledTimes(1)
  expect(cancelled).not.toHaveBeenCalled()
})

test('emit 途中取消註冊，不會跳過其他監聽器', () => {
  const bus = new EventEmitter()
  const last = vi.fn()
  const first = () => bus.off('x', first)
  bus.on('x', first)
  bus.on('x', last)
  bus.emit('x')
  expect(last).toHaveBeenCalledTimes(1)
})
