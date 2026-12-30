import type { Stored } from '../lib/db.ts'
import { groupQuestions } from '../lib/group.ts'
import { useT } from '../lib/i18n.ts'
import { htmlLang, isBilingual, shownLang } from '../lib/language.ts'
import { countLevels, latestAttempts, pickRound, type Level } from '../lib/select.ts'
import type { Settings } from '../lib/settings.ts'
import type { Question } from '../types.ts'
import { LevelStats } from './Levels.tsx'
import { Select } from './Select.tsx'
import { Choice, Inline, Tags } from './ui.tsx'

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
  const t = useT()
  const { filter, settings } = props
  const { bank, attempts } = props.stored
  if (!bank) {
    return (
      <>
        <h1>{t.questions}</h1>
        <p className="empty">{t.listEmpty}</p>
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
      <h1>{t.questions}</h1>
      <div className="search-bar">
        <input
          type="search"
          className="search"
          placeholder={t.search}
          aria-label={t.search}
          value={filter.query}
          onChange={(e) => set({ query: e.target.value })}
        />
        {bank.questions.some(isBilingual) && (
          <Choice
            label={t.questionLanguage}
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
          label={t.bank}
          options={[['', t.allBanks], ...bank.sources.map((s): [string, string] => [s.code, s.label])]}
          value={filter.source}
          onChange={(source) => set({ source })}
        />
        {hasPriority && (
          <button
            className="chip"
            aria-pressed={filter.priority}
            onClick={() => set({ priority: !filter.priority })}
          >
            {t.showPriority}
          </button>
        )}
      </div>
      <LevelStats
        counts={countLevels(inScope, latest)}
        selected={filter.level}
        onSelect={(level) => set({ level })}
      />

      {matches.length === 0 && <p className="empty">{t.noMatch}</p>}
      {groupQuestions(bank, matches).map(({ source, categories }) => (
        <section key={source.code} className="list-source">
          <h2>{source.label}</h2>
          {categories.map((category) => (
            <section key={category.key}>
              <h3>
                {category.name[t.lang]} <small>{category.questions.length}</small>
              </h3>
              <ul className="questions">
                {category.questions.map((q) => {
                  const level = levelOf(q)
                  return (
                    <li key={q.id}>
                      <button data-level={level} onClick={() => props.onStart([q])}>
                        <span className="question-text" lang={htmlLang(shownLang(q, settings.lang))}>
                          <Inline text={q.title[settings.lang]} /> <Tags question={q} />
                        </span>
                        <span className={level === 'new' ? 'sr-only' : 'level'}>{t.levels[level]}</span>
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
          {filtered ? t.matchCount(matches.length) : t.allCount(matches.length)}
          {filtered && (
            <button className="link" onClick={() => props.onFilter(NO_FILTER)}>
              {t.clearFilters}
            </button>
          )}
        </p>
        <button
          className="primary"
          disabled={count === 0}
          onClick={() => props.onStart(pickRound(matches, attempts, settings.size || Infinity))}
        >
          {count ? t.practiceCount(count) : t.noQuestions}
        </button>
      </div>
    </>
  )
}
