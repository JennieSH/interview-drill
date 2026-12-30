import type { Stored } from '../lib/db.ts'
import { groupQuestions } from '../lib/group.ts'
import { hasEnglish, shownLang } from '../lib/language.ts'
import { countLevels, latestAttempts, pickRound, type Level } from '../lib/select.ts'
import type { Settings } from '../lib/settings.ts'
import type { Question } from '../types.ts'
import { LevelStats } from './Levels.tsx'
import { Select } from './Select.tsx'
import { Choice, Inline, LEVEL_LABEL, Tags } from './ui.tsx'

export interface ListFilter {
  query: string
  /** 來源代號，空字串代表全部 */
  source: string
  level: Level | null
  priority: boolean
}

export const NO_FILTER: ListFilter = {
  query: '',
  source: '',
  level: null,
  priority: false,
}

export function ListPage(props: {
  stored: Stored
  settings: Settings
  onSettings: (change: Partial<Settings>) => void
  filter: ListFilter
  onFilter: (filter: ListFilter) => void
  onStart: (questions: Question[]) => void
}) {
  const { filter, settings } = props
  const { bank, attempts } = props.stored
  if (!bank) {
    return (
      <>
        <h1>題目</h1>
        <p className="empty">匯入題庫後，這裡會列出所有題目。</p>
      </>
    )
  }

  const set = (change: Partial<ListFilter>) => props.onFilter({ ...filter, ...change })
  const hasPriority = bank.questions.some((q) => q.priority)
  const latest = latestAttempts(attempts)
  const levelOf = (q: Question): Level => latest.get(q.id)?.rating ?? 'new'
  const text = filter.query.trim().toLowerCase()
  const inScope = bank.questions.filter(
    (q) =>
      `${q.title.zh}\n${q.title.en}`.toLowerCase().includes(text) &&
      (!filter.source || q.source === filter.source) &&
      (!hasPriority || !filter.priority || q.priority),
  )
  const matches = filter.level ? inScope.filter((q) => levelOf(q) === filter.level) : inScope
  const count = settings.size ? Math.min(settings.size, matches.length) : matches.length
  const filtered = matches.length < bank.questions.length

  return (
    <>
      <h1>題目</h1>
      <div className="search-bar">
        <input
          type="search"
          className="search"
          placeholder="搜尋題目"
          aria-label="搜尋題目"
          value={filter.query}
          onChange={(e) => set({ query: e.target.value })}
        />
        {bank.questions.some(hasEnglish) && (
          <Choice
            label="題目語言"
            options={[
              ['en', 'EN'],
              ['zh', '中'],
            ]}
            value={settings.lang}
            onChange={(lang) => props.onSettings({ lang })}
          />
        )}
      </div>
      <div className="filters">
        <Select
          label="題庫"
          options={[['', '全部題庫'], ...bank.sources.map((s): [string, string] => [s.code, s.label])]}
          value={filter.source}
          onChange={(source) => set({ source })}
        />
        {hasPriority && (
          <button
            className="chip"
            aria-pressed={filter.priority}
            onClick={() => set({ priority: !filter.priority })}
          >
            只看優先
          </button>
        )}
      </div>
      <LevelStats
        counts={countLevels(inScope, latest)}
        selected={filter.level}
        onSelect={(level) => set({ level })}
      />

      {matches.length === 0 && <p className="empty">沒有符合條件的題目。</p>}
      {groupQuestions(bank, matches).map(({ source, categories }) => (
        <section key={source.code} className="list-source">
          <h2>{source.label}</h2>
          {categories.map((category) => (
            <section key={category.key}>
              <h3>
                {category.name} <small>{category.questions.length}</small>
              </h3>
              <ul className="questions">
                {category.questions.map((q) => {
                  const level = levelOf(q)
                  return (
                    <li key={q.id}>
                      <button data-level={level} onClick={() => props.onStart([q])}>
                        <span className="question-text" lang={shownLang(q, settings.lang) === 'zh' ? 'zh-Hant' : 'en'}>
                          <Inline text={q.title[settings.lang]} /> <Tags question={q} />
                        </span>
                        <span className={level === 'new' ? 'sr-only' : 'level'}>{LEVEL_LABEL[level]}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </section>
      ))}

      <div className="start-bar">
        <p>
          {filtered ? '符合' : '全部'} {matches.length} 題
          {filtered && (
            <button className="link" onClick={() => props.onFilter(NO_FILTER)}>
              清除篩選
            </button>
          )}
        </p>
        <button
          className="primary"
          disabled={count === 0}
          onClick={() => props.onStart(pickRound(matches, attempts, settings.size || Infinity))}
        >
          {count ? `練習 ${count} 題` : '沒有題目'}
        </button>
      </div>
    </>
  )
}
