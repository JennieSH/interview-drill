import { flatten } from '@practice/flatten'
import { expect, test } from 'vitest'

test('預設全部攤平，而且不改到原本的陣列', () => {
  const source = [1, [2, [3, [4]]], [], 5]
  expect(flatten(source)).toEqual([1, 2, 3, 4, 5])
  expect(source).toEqual([1, [2, [3, [4]]], [], 5])
})

test('可以指定層數', () => {
  expect(flatten([1, [2, [3, [4]]]], 1)).toEqual([1, 2, [3, [4]]])
  expect(flatten([1, [2]], 0)).toEqual([1, [2]])
})

test('保留 null、undefined 和字串', () => {
  expect(flatten<unknown>([null, [undefined, 'ab']])).toEqual([null, undefined, 'ab'])
})
