import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, relative, resolve, isAbsolute } from 'node:path'
import { parseArgs } from 'node:util'
import { onlyLang } from '../src/lib/language.ts'
import type { Bank } from '../src/types.ts'
import { parseMarkdown } from '../src/lib/parse.ts'
import { readSources, type SourcesConfig } from './sources.ts'

const repo = realpathSync(join(import.meta.dirname, '..'))
/** repo 裡唯一可以放題庫的位置，已列在 .gitignore。 */
const dataDir = join(repo, 'data')

const { values } = parseArgs({
  options: {
    config: { type: 'string', default: join(dataDir, 'sources.json') },
    out: { type: 'string', default: join(dataDir, 'bank.json') },
  },
})

function stop(message: string): never {
  console.error(`\n✗ ${message}\n沒有產生檔案。`)
  process.exit(1)
}

/** 解析 symlink 後的真實位置；檔案還不存在時，往上找到存在的資料夾為止。 */
function realTarget(path: string): string {
  const full = resolve(path)
  if (existsSync(full)) return realpathSync(full)
  const parent = dirname(full)
  return parent === full ? full : join(realTarget(parent), basename(full))
}

function isInside(path: string, folder: string): boolean {
  const rel = relative(folder, path)
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))
}

function loadConfig(): SourcesConfig {
  const path = resolve(values.config)
  // 不自動改用範例，否則範例會蓋掉原本的題庫
  if (!existsSync(path)) {
    stop(`找不到題庫設定：${path}\n把 example/sources.json 複製過去再修改，或先用 npm run convert:example 試試看。`)
  }
  try {
    return readSources(path)
  } catch (e) {
    stop((e as Error).message)
  }
}

const { folder: from, sources } = loadConfig()
if (!existsSync(from)) stop(`找不到題庫資料夾：${from}`)
const out = realTarget(values.out)
if (isInside(out, repo) && !isInside(out, dataDir)) {
  stop(`題庫含個人資訊，在 repo 裡只能放 data/：${out}`)
}
if (isInside(out, realpathSync(from))) stop(`題庫原稿資料夾只能讀，不能寫入：${out}`)

const questions: Bank['questions'] = []
let failed = 0
for (const { code, label, file } of sources) {
  const path = join(from, file)
  if (!existsSync(path)) stop(`找不到檔案：${path}`)
  const result = parseMarkdown(readFileSync(path, 'utf8'), code)
  for (const e of result.errors) console.error(`${file}:${e.line}  ${e.subject ? `${e.subject.zh}：` : ''}${e.message.zh}`)
  if (result.unlabeled) console.log(`  沒有語言標籤，內容全部當成答案：${result.unlabeled} 題`)
  failed += result.errors.length
  questions.push(...result.questions)
  const count = (key: 'pending' | 'priority') => result.questions.filter((q) => q[key]).length
  console.log(`${label}：${result.questions.length} 題，待補 ${count('pending')}，優先 ${count('priority')}`)
  for (const [lang, name] of [['zh', '中文'], ['en', '英文']]) {
    const only = result.questions.filter((q) => onlyLang(q) === lang)
    if (only.length) console.log(`  只有${name}：${only.map((q) => q.id).join('、')}`)
  }
}
if (failed) stop(`有 ${failed} 個地方看不懂，請照上面的檔名和行號修正。`)

const bank: Bank = {
  format: 'interview-drill-bank',
  version: 1,
  generatedAt: new Date().toISOString(),
  sources: sources.map(({ code, label }) => ({ code, label })),
  questions,
}
mkdirSync(dirname(out), { recursive: true })
// 先寫暫存檔再改名，中途失敗也不會弄壞舊的題庫
writeFileSync(`${out}.tmp`, JSON.stringify(bank, null, 2))
renameSync(`${out}.tmp`, out)
console.log(`\n✓ 共 ${questions.length} 題，已寫入 ${out}`)
