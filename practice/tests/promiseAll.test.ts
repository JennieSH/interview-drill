import { promiseAll } from '@practice/promiseAll'
import { expect, test } from 'vitest'

const later = <T>(value: T, ms: number) => new Promise<T>((r) => setTimeout(() => r(value), ms))

test('照輸入的順序，不是完成的順序', async () => {
  expect(await promiseAll([later('a', 20), later('b', 1), later('c', 10)])).toEqual(['a', 'b', 'c'])
})

test('可以混用一般的值，包括 undefined', async () => {
  expect(await promiseAll([1, Promise.resolve(2), undefined])).toEqual([1, 2, undefined])
})

test('空陣列', async () => {
  expect(await promiseAll([])).toEqual([])
})

test('一個失敗就馬上 reject，不等其他的', async () => {
  const never = new Promise(() => {})
  await expect(promiseAll([never, Promise.reject(new Error('壞了'))])).rejects.toThrow('壞了')
})
