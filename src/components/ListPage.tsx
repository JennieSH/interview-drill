import type { Stored } from '../lib/db.ts'
import { latestAttempts } from '../lib/select.ts'
import type { Lang, Question } from '../types.ts'
import { Inline, LEVEL_LABEL, Tags } from './ui.tsx'

export function ListPage(props: {
  stored: Stored
  lang: Lang
  query: string
  onQuery: (query: string) => void
  onStart: (questions: Question[]) => void
}) {
  const { query } = props
  const { bank, attempts } = props.stored
  if (!bank) return <p className="empty">匯入題庫後，這裡會列出所有題目。</p>

  const latest = latestAttempts(attempts)
  const text = query.trim().toLowerCase()
  const matches = bank.questions.filter((q) =>
    `${q.title.zh}\n${q.title.en}`.toLowerCase().includes(text),
  )
  const other = props.lang === 'en' ? 'zh' : 'en'

  return (
    <>
      <input
        type="search"
        className="search"
        placeholder="搜尋題目"
        aria-label="搜尋題目"
        value={query}
        onChange={(e) => props.onQuery(e.target.value)}
      />
      {matches.length === 0 && <p className="empty">沒有符合「{query}」的題目。</p>}
      {bank.sources.map((source) => {
        const questions = matches.filter((q) => q.source === source.code)
        if (!questions.length) return null
        return (
          <section key={source.code}>
            <h2>
              {source.label} <small>{questions.length} 題</small>
            </h2>
            <ul className="questions">
              {questions.map((q) => {
                const level = latest.get(q.id)?.rating ?? 'new'
                return (
                  <li key={q.id}>
                    <button onClick={() => props.onStart([q])}>
                      <span className="dot" data-level={level} />
                      <span className="question-text">
                        <span>
                          <Inline text={q.title[props.lang]} />
                        </span>
                        <small>
                          <Inline text={q.title[other]} />
                        </small>
                      </span>
                      <span className="question-meta">
                        <Tags question={q} />
                        {LEVEL_LABEL[level]}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </>
  )
}
