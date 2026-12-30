import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, expect, test } from 'vitest'
import { parseMarkdown } from '../src/lib/parse.ts'
import { readSources } from './sources.ts'

const dir = mkdtempSync(join(tmpdir(), 'drill-'))
afterAll(() => rmSync(dir, { recursive: true }))

const read = (config: unknown) => {
  const path = join(dir, 'sources.json')
  writeFileSync(path, typeof config === 'string' ? config : JSON.stringify(config))
  return readSources(path)
}
const source = { code: 'a', label: '甲', file: 'a.md' }

test('folder 以設定檔的位置為準', () => {
  expect(read({ folder: './notes', sources: [source] })).toEqual({
    folder: join(dir, 'notes'),
    sources: [source],
  })
})

test.each([
  ['{', '不是正確的 JSON'],
  ['null', 'folder'],
  [{ sources: [source] }, 'folder'],
  [{ folder: '.', sources: [] }, '至少要有一個'],
  [{ folder: '.', sources: [{ code: 'a', label: '甲' }] }, '第 1 個缺少 file'],
  [{ folder: '.', sources: [{ ...source, code: '工作' }] }, 'code 只能用'],
  [{ folder: '.', sources: [source, source] }, 'code 重複'],
])('設定有問題時說明原因：%j', (config, message) => {
  expect(() => read(config)).toThrow(message)
})

test('範例題庫可以轉檔，而且用到每一種格式', () => {
  const { folder, sources } = readSources(join(import.meta.dirname, '../example/sources.json'))
  const results = sources.map((s) => parseMarkdown(readFileSync(join(folder, s.file), 'utf8'), s.code))
  expect(results.flatMap((r) => r.errors)).toEqual([])
  const questions = results.flatMap((r) => r.questions)
  expect(questions.some((q) => q.priority)).toBe(true)
  expect(questions.some((q) => q.pending)).toBe(true)
  const blocks = questions.flatMap((q) => q.blocks.map((b) => b.type))
  expect(new Set(blocks)).toEqual(new Set(['zh', 'en', 'both', 'note', 'prompt']))
  const extras = questions.flatMap((q) => q.extras.map((e) => e.kind))
  expect(new Set(extras)).toEqual(new Set(['followup', 'variant']))
})
