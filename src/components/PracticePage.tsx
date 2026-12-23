import { useEffect, useRef, useState } from 'react'
import type { Settings } from '../lib/settings.ts'
import type { Question, Rating } from '../types.ts'
import { Answer, Choice, Inline, LEVEL_LABEL, Prose, Tags } from './ui.tsx'
import { Timer } from './Timer.tsx'

const RATINGS: Rating[] = ['again', 'ok', 'good']

interface Props {
  questions: Question[]
  settings: Settings
  error: string
  onSettings: (change: Partial<Settings>) => void
  onRate: (question: Question, rating: Rating) => Promise<boolean>
  onRestart: (questions: Question[]) => void
  onExit: () => void
}

export function PracticePage(props: Props) {
  const [ratings, setRatings] = useState<Rating[]>([])
  const question = props.questions[ratings.length]

  if (!question) return <Summary {...props} ratings={ratings} />
  return (
    <Card
      key={question.id}
      {...props}
      question={question}
      number={ratings.length + 1}
      onRated={(rating) => {
        setRatings([...ratings, rating])
        window.scrollTo(0, 0)
      }}
    />
  )
}

function Card(
  props: Props & { question: Question; number: number; onRated: (rating: Rating) => void },
) {
  const { question, settings, onSettings } = props
  const { lang } = settings
  const [startedAt, setStartedAt] = useState<number | null>(null)
  /** 0：還沒看答案。1：看了主答案。之後每看一個追問的答案加一。 */
  const [shown, setShown] = useState(0)
  const saving = useRef(false)

  const variants = question.extras.filter((e) => e.kind === 'variant')
  const followups = question.extras.filter((e) => e.kind === 'followup')
  const timing = settings.seconds > 0
  const canStart = timing && startedAt === null && shown === 0
  const canReveal = shown <= followups.length

  const advance = () => {
    if (canStart) setStartedAt(Date.now())
    else if (canReveal) setShown(shown + 1)
  }
  const rate = async (rating: Rating) => {
    if (shown === 0 || saving.current) return
    saving.current = true
    if (await props.onRate(question, rating)) props.onRated(rating)
    saving.current = false
  }

  useKeys((key) => {
    if (key === ' ') advance()
    else if (key === 'l') onSettings({ lang: lang === 'en' ? 'zh' : 'en' })
    else if (key === '1' || key === '2' || key === '3') void rate(RATINGS[Number(key) - 1]!)
    else return false
    return true
  })

  return (
    <main className="page practice">
      <header className="practice-bar">
        <button className="link" onClick={props.onExit}>
          結束
        </button>
        <span>
          {props.number} / {props.questions.length}
        </span>
        <Choice
          label="語言"
          options={[
            ['en', 'EN'],
            ['zh', '中'],
          ]}
          value={lang}
          onChange={(value) => onSettings({ lang: value })}
        />
      </header>

      <article>
        <p className="meta">
          {question.category[lang]} <Tags question={question} />
        </p>
        <h1 className="prompt" lang={lang === 'zh' ? 'zh-Hant' : 'en'}>
          <Inline text={question.title[lang]} />
        </h1>
        {question.blocks.map((b, i) => b.type === 'prompt' && <Prose key={i} md={b.md} />)}

        {startedAt !== null && shown === 0 && <Timer startedAt={startedAt} seconds={settings.seconds} />}

        {shown > 0 && (
          <section className="answer">
            <Answer blocks={question.blocks} lang={lang} />
            {variants.map((v, i) => (
              <section key={i}>
                <h2>
                  <Inline text={v.title[lang]} />
                </h2>
                <Answer blocks={v.blocks} lang={lang} />
              </section>
            ))}
          </section>
        )}

        {followups.slice(0, shown).map((f, i) => (
          <section key={i} className="followup">
            <p className="meta">
              追問 {i + 1} / {followups.length}
            </p>
            <h2>
              <Inline text={f.title[lang]} />
            </h2>
            {shown > i + 1 && <Answer blocks={f.blocks} lang={lang} />}
          </section>
        ))}
      </article>

      <footer className="actions">
        {props.error && <p className="alert">{props.error}</p>}
        {canStart && (
          <button className="primary" onClick={advance}>
            開始倒數
          </button>
        )}
        {canReveal && (
          <button className={canStart || shown > 0 ? 'secondary' : 'primary'} onClick={() => setShown(shown + 1)}>
            {shown === 0 ? '看答案' : '看追問的答案'}
          </button>
        )}
        {shown > 0 && (
          <div className="ratings" role="group" aria-label="自評">
            {RATINGS.map((rating, i) => (
              <button key={rating} data-level={rating} onClick={() => void rate(rating)}>
                {LEVEL_LABEL[rating]} <kbd>{i + 1}</kbd>
              </button>
            ))}
          </div>
        )}
        <p className="keys">
          <kbd>空白鍵</kbd> 下一步　<kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> 自評　<kbd>L</kbd> 切換語言
        </p>
      </footer>
    </main>
  )
}

function Summary(props: Props & { ratings: Rating[] }) {
  const weak = props.questions.filter((_, i) => props.ratings[i] === 'again')
  return (
    <main className="page">
      <h1>這輪練了 {props.questions.length} 題</h1>
      <dl className="levels">
        {RATINGS.map((rating) => (
          <div key={rating} data-level={rating}>
            <dt>{LEVEL_LABEL[rating]}</dt>
            <dd>{props.ratings.filter((r) => r === rating).length}</dd>
          </div>
        ))}
      </dl>
      {weak.length > 0 && (
        <section>
          <h2>不會的題目</h2>
          <ul className="plain">
            {weak.map((q) => (
              <li key={q.id}>
                <Inline text={q.title[props.settings.lang]} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="actions">
        {weak.length > 0 && (
          <button className="secondary" onClick={() => props.onRestart(weak)}>
            再練這 {weak.length} 題
          </button>
        )}
        <button className="primary" onClick={props.onExit}>
          完成
        </button>
      </div>
    </main>
  )
}

function useKeys(handle: (key: string) => boolean) {
  const latest = useRef(handle)
  useEffect(() => {
    latest.current = handle
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return
      // 用 Tab 移到按鈕上時，空白鍵要按那顆按鈕
      if (e.key === ' ' && (e.target as Element).matches('button, a')) return
      if (latest.current(e.key.toLowerCase())) e.preventDefault()
    }
    // 用滑鼠按過的按鈕會留著焦點，讓它放開，空白鍵才會是「下一步」
    const onClick = (e: MouseEvent) => {
      if (e.detail > 0) (document.activeElement as HTMLElement | null)?.blur()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('click', onClick)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('click', onClick)
    }
  }, [])
}
