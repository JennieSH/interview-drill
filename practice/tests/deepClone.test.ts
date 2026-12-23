import { deepClone } from '@practice/deepClone'
import { expect, test } from 'vitest'

test('巢狀物件和陣列都是新的', () => {
  const source = { a: [1, { b: 2 }], c: null, d: undefined }
  const copy = deepClone(source)
  expect(copy).toStrictEqual(source)
  expect(copy).not.toBe(source)
  expect(copy.a).not.toBe(source.a)
  expect(copy.a[1]).not.toBe(source.a[1])
})

test('Date、Map、Set', () => {
  const source = { date: new Date(0), map: new Map([['k', { v: 1 }]]), set: new Set([1, 2]) }
  const copy = deepClone(source)
  expect(copy).toStrictEqual(source)
  expect(copy.date).not.toBe(source.date)
  expect(copy.map.get('k')).not.toBe(source.map.get('k'))
  expect(copy.set).not.toBe(source.set)
})

test('循環引用', () => {
  const source: any = { name: 'x', list: [] }
  source.self = source
  source.list.push(source)
  const copy = deepClone(source)
  expect(copy).not.toBe(source)
  expect(copy.self).toBe(copy)
  expect(copy.list[0]).toBe(copy)
})

test('函式和基本型別直接沿用', () => {
  const fn = () => {}
  expect(deepClone({ fn }).fn).toBe(fn)
  expect(deepClone('a')).toBe('a')
  expect(deepClone(null)).toBeNull()
})
