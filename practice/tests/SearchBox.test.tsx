// @vitest-environment jsdom
import { SearchBox, type Item } from '@practice/SearchBox'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

interface Call {
  query: string
  signal: AbortSignal
  resolve: (items: Item[]) => void
  reject: (error: Error) => void
}
let calls: Call[]
const search = (query: string, signal: AbortSignal) =>
  new Promise<Item[]>((resolve, reject) => calls.push({ query, signal, resolve, reject }))

const type = (value: string) => fireEvent.change(screen.getByRole('searchbox', { name: 'Search' }), { target: { value } })
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const names = () => screen.queryAllByRole('listitem').map((li) => li.textContent)

beforeEach(() => {
  vi.useFakeTimers()
  calls = []
  render(<SearchBox search={search} />)
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

test('停止輸入 500ms 後才搜尋一次，並顯示結果', async () => {
  type('r')
  await wait(499)
  type('react')
  await wait(499)
  expect(calls).toHaveLength(0)
  await wait(1)
  expect(calls.map((c) => c.query)).toEqual(['react'])
  expect(screen.getByText('Loading…')).toBeTruthy()
  await act(async () => calls[0]!.resolve([{ id: 1, name: 'React' }]))
  expect(names()).toEqual(['React'])
  expect(screen.queryByText('Loading…')).toBeNull()
})

test('舊的搜尋晚回來，不會蓋掉新結果', async () => {
  type('a')
  await wait(500)
  type('ab')
  await wait(500)
  expect(calls[0]!.signal.aborted).toBe(true)
  await act(async () => calls[1]!.resolve([{ id: 2, name: '新的' }]))
  await act(async () => calls[0]!.resolve([{ id: 1, name: '舊的' }]))
  expect(names()).toEqual(['新的'])
})

test('沒有結果和失敗', async () => {
  type('a')
  await wait(500)
  await act(async () => calls[0]!.resolve([]))
  expect(screen.getByText('No results')).toBeTruthy()
  type('b')
  await wait(500)
  await act(async () => calls[1]!.reject(new Error('x')))
  expect(screen.getByRole('alert').textContent).toBe('Something went wrong')
})

test('清空輸入時清掉結果，不搜尋', async () => {
  type('a')
  await wait(500)
  await act(async () => calls[0]!.resolve([{ id: 1, name: 'A' }]))
  type('')
  await wait(500)
  expect(names()).toEqual([])
  expect(calls).toHaveLength(1)
})
