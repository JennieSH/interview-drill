import { deepEqual } from '@practice/deepEqual'
import { expect, test } from 'vitest'

test.each([
  [1, 1],
  [NaN, NaN],
  [null, null],
  [{ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] }],
  [{ a: 1, b: 2 }, { b: 2, a: 1 }],
  [new Date(5), new Date(5)],
])('相等：%j 和 %j', (a, b) => expect(deepEqual(a, b)).toBe(true))

test.each([
  [1, '1'],
  [null, undefined],
  [null, {}],
  [[], {}],
  [[1, 2], [1]],
  [{ a: 1 }, { a: 1, b: 2 }],
  [{ a: undefined }, {}],
  [{ a: undefined }, { b: undefined }],
  [new Date(5), new Date(6)],
  [new Date(5), {}],
])('不相等：%j 和 %j', (a, b) => expect(deepEqual(a, b)).toBe(false))
