import { useEffect, useRef, useState, type ReactNode } from 'react'
import { hasEnglish, shownLang } from '../lib/language.ts'
import type { Settings } from '../lib/settings.ts'
import { playBeep, prepareSound } from '../lib/sound.ts'
import { useWakeLock } from '../lib/wakeLock.ts'
import type { Attempt, Question, Rating } from '../types.ts'
import { Answer, Choice, Inline, LEVEL_LABEL, Prose, Tags } from './ui.tsx'
import { LevelOverview } from './Levels.tsx'
import { elapsedSeconds, formatTime, Timer } from './Timer.tsx'

const RATINGS: Rating[] = ['again', 'ok', 'good']
/** 避開 Vimium 的預設按鍵（數字是次數、L 是向右捲動），換鍵前先查它有沒有用到。 */
const RATING_KEYS = ['Q', 'W', 'E']
const LANG_KEY = 'C'
/** 畫面剛換的這段時間內不接受點擊，避免連點兩下按到同一個位置的下一顆按鈕。鍵盤不受限制。 */
const TAP_GUARD_MS = 500

interface Props {
  questions: Question[]
  /** 這輪開始前，每題最近一次的自評 */
  before: Map<string, Attempt>
  settings: Settings
  error: string
  onSettings: (change: Partial<Settings>) => void
  /** 沒有存成功時回傳 null */
  onRate: (question: Question, rating: Rating) => Promise<Attempt | null>
  onUndo: (attempt: Attempt) => Promise<boolean>
  onRestart: (questions: Question[]) => void
  onExit: () => void
}

export function PracticePage(props: Props) {
  const [done, setDone] = useState<Attempt[]>([])
  /** 復原後回到的題目，直接顯示答案，讓使用者重新自評。 */
  const [reopened, setReopened] = useState(false)
  const question = props.questions[done.length]
  const last = done.at(-1)

  const undo = async () => {
    if (!last || !(await props.onUndo(last))) return
    setDone(done.slice(0, -1))
    setReopened(true)
    window.scrollTo(0, 0)
  }
  const undoBar = last && (
    <p className="undo">
      上一題自評：{LEVEL_LABEL[last.rating]}
      <button className="link" onClick={() => void undo()}>
        復原
      </button>
    </p>
  )

  if (!question) return <Summary {...props} done={done} undoBar={undoBar} />
  return (
    <Card
      key={question.id}
      {...props}
      question={question}
      number={done.length + 1}
      reopened={reopened}
      undoBar={undoBar}
      onRated={(attempt) => {
        setDone([...done, attempt])
        setReopened(false)
        window.scrollTo(0, 0)
      }}
    />
  )
}

interface CardProps extends Props {
  question: Question
  number: number
  reopened: boolean
  undoBar: ReactNode
  onRated: (attempt: Attempt) => void
}

function Card(props: CardProps) {
  const { question, settings, onSettings } = props
  const bilingual = hasEnglish(question)
  const lang = shownLang(question, settings.lang)
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [used, setUsed] = useState<number | null>(null)
  /** 0：只有題目。1：主答案。之後每個追問佔兩步：先看題目，再看答案。 */
  const [step, setStep] = useState(props.reopened ? 1 : 0)
  const steppedAt = useRef(0)
  /** 剛自評完換到這一題的時間 */
  const arrivedAt = useRef(props.number > 1 && !props.reopened ? performance.now() : -Infinity)
  const saving = useRef(false)
  const newestFollowup = useRef<HTMLElement>(null)

  const variants = question.extras.filter((e) => e.kind === 'variant')
  const followups = question.extras.filter((e) => e.kind === 'followup')
  const visibleFollowups = Math.floor(step / 2)
  const canStart = settings.seconds > 0 && startedAt === null && step === 0
  const nextLabel =
    step === 0
      ? '看答案'
      : step % 2 === 0
        ? '看追問的答案'
        : visibleFollowups < followups.length
          ? `看追問（${visibleFollowups + 1} / ${followups.length}）`
          : null

  const heading = useRef<HTMLHeadingElement>(null)
  // 換題後把焦點移到題目，螢幕閱讀器才會唸出新的題目
  useEffect(() => heading.current?.focus({ preventScroll: true }), [])

  useWakeLock(step === 0)

  useEffect(() => {
    // 答案可能很長，新出現的追問和它的答案都要捲到看得見的地方
    if (step >= 2) newestFollowup.current?.scrollIntoView({ block: 'start' })
  }, [step])

  const start = () => {
    if (settings.sound) prepareSound()
    setStartedAt(Date.now())
  }
  const next = () => {
    if (!nextLabel) return
    if (step === 0 && startedAt !== null) setUsed(elapsedSeconds(startedAt, Date.now()))
    steppedAt.current = performance.now()
    setStep(step + 1)
  }
  const rate = async (rating: Rating) => {
    if (step === 0 || saving.current) return
    saving.current = true
    const attempt = await props.onRate(question, rating)
    saving.current = false
    if (attempt) props.onRated(attempt)
  }

  useKeys((key) => {
    const rating = RATINGS[RATING_KEYS.findIndex((k) => key === `Key${k}`)]
    if (key === 'Space') canStart ? start() : next()
    else if (bilingual && key === `Key${LANG_KEY}`) onSettings({ lang: lang === 'en' ? 'zh' : 'en' })
    else if (rating) void rate(rating)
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
        {bilingual && (
          <Choice
            label="語言"
            options={[
              ['en', 'EN'],
              ['zh', '中'],
            ]}
            value={lang}
            onChange={(value) => onSettings({ lang: value })}
          />
        )}
        <progress max={props.questions.length} value={props.number - 1} aria-hidden="true" />
      </header>

      <article>
        <p className="meta">
          {question.category[lang]} <Tags question={question} />
        </p>
        <h1 ref={heading} tabIndex={-1} className="prompt" lang={lang === 'zh' ? 'zh-Hant' : 'en'}>
          <Inline text={question.title[lang]} />
        </h1>
        {question.blocks.map((b, i) => b.type === 'prompt' && <Prose key={i} md={b.md} />)}

        {startedAt !== null && step === 0 && (
          <Timer
            startedAt={startedAt}
            seconds={settings.seconds}
            onOver={() => settings.sound && playBeep()}
          />
        )}

        {step > 0 && (
          <section className="answer">
            {used !== null && (
              <p className="used" data-over={used > settings.seconds}>
                用時 {formatTime(used)} / {formatTime(settings.seconds)}
                {used > settings.seconds && `，超時 ${formatTime(used - settings.seconds)}`}
              </p>
            )}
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

        {followups.slice(0, visibleFollowups).map((f, i) => (
          <section
            key={i}
            className="followup"
            ref={i === visibleFollowups - 1 ? newestFollowup : undefined}
          >
            <p className="meta">
              追問 {i + 1} / {followups.length}
            </p>
            <h2>
              <Inline text={f.title[lang]} />
            </h2>
            {step >= 2 * i + 3 && <Answer blocks={f.blocks} lang={lang} />}
          </section>
        ))}
      </article>

      <footer className="actions">
        {step === 0 && props.undoBar}
        {props.error && <p className="error" role="alert">{props.error}</p>}
        {canStart && (
          <button className="primary" onClick={start}>
            開始倒數
          </button>
        )}
        {step > 0 && nextLabel && (
          <button className="secondary" onClick={next}>
            {nextLabel}
          </button>
        )}
        {/* 「看答案」和自評都固定在最下排，位置不會因為有沒有追問而改變 */}
        {step > 0 && (
          <div className="ratings" role="group" aria-label="自評">
            {RATINGS.map((rating, i) => (
              <button
                key={rating}
                data-level={rating}
                onClick={() => {
                  if (performance.now() - steppedAt.current > TAP_GUARD_MS) void rate(rating)
                }}
              >
                {LEVEL_LABEL[rating]} <kbd>{RATING_KEYS[i]}</kbd>
              </button>
            ))}
          </div>
        )}
        {step === 0 && (
          <button
            className={canStart ? 'secondary' : 'primary'}
            onClick={() => {
              if (performance.now() - arrivedAt.current > TAP_GUARD_MS) next()
            }}
          >
            {nextLabel}
          </button>
        )}
        <p className="keys">
          <kbd>空白鍵</kbd> 下一步　<kbd>Q</kbd> <kbd>W</kbd> <kbd>E</kbd> 自評
          {bilingual && (
            <>
              　<kbd>C</kbd> 切換語言
            </>
          )}
        </p>
      </footer>
    </main>
  )
}

function Summary(props: Props & { done: Attempt[]; undoBar: ReactNode }) {
  const arrivedAt = useRef(performance.now())
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus({ preventScroll: true }), [])
  /** 「完成」和自評在同一個位置，避免連點時直接離開 */
  const tapped = () => performance.now() - arrivedAt.current > TAP_GUARD_MS
  const weak = props.questions.filter((_, i) => props.done[i]?.rating === 'again')
  const counts = { again: 0, ok: 0, good: 0, new: 0 }
  const results = props.questions.map((question, i) => {
    const { rating } = props.done[i]!
    counts[rating]++
    return { question, rating, last: props.before.get(question.id)?.rating }
  })
  const rank = (rating: Rating) => RATINGS.indexOf(rating)
  const better = results.filter((r) => r.last && rank(r.rating) > rank(r.last)).length
  // 不會的排前面，最需要再看一次
  results.sort((a, b) => rank(a.rating) - rank(b.rating))
  return (
    <main className="page summary">
      <h1 ref={heading} tabIndex={-1}>
        這輪練了 {props.questions.length} 題
      </h1>
      {better > 0 && <p className="hint">有 {better} 題比上次熟</p>}
      <section aria-label="自評結果">
        <LevelOverview counts={counts} levels={RATINGS} />
      </section>
      <section>
        <h2>這輪的題目</h2>
        <ul className="results">
          {results.map(({ question, rating, last }) => (
            <li key={question.id}>
              <span className="question-text" lang={shownLang(question, props.settings.lang) === 'zh' ? 'zh-Hant' : 'en'}>
                <Inline text={question.title[props.settings.lang]} />
              </span>
              <span className="change">
                {last !== rating && (
                  <>
                    {LEVEL_LABEL[last ?? 'new']} <span aria-hidden="true">→</span>
                    <span className="sr-only">變成</span>{' '}
                  </>
                )}
                <span className="level" data-level={rating}>
                  {LEVEL_LABEL[rating]}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>
      <div className="actions">
        {props.undoBar}
        {props.error && <p className="error" role="alert">{props.error}</p>}
        {weak.length > 0 && (
          <button className="primary" onClick={() => tapped() && props.onRestart(weak)}>
            再練這 {weak.length} 題
          </button>
        )}
        <button className={weak.length > 0 ? 'secondary' : 'primary'} onClick={() => tapped() && props.onExit()}>
          完成
        </button>
      </div>
    </main>
  )
}

/** 用 code（鍵盤位置）而不是 key（輸入的字）：開著注音時，按 Q 的 key 會是「ㄆ」。 */
function useKeys(handle: (key: string) => boolean) {
  const latest = useRef(handle)
  useEffect(() => {
    latest.current = handle
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.isComposing) return
      // 用 Tab 移到按鈕上時，空白鍵要按那顆按鈕
      if (e.code === 'Space' && (e.target as Element).matches('button, a')) return
      if (latest.current(e.code)) e.preventDefault()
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
