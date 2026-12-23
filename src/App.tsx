import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { DataPage } from './components/DataPage.tsx'
import { HomePage } from './components/HomePage.tsx'
import { ListPage, NO_FILTER } from './components/ListPage.tsx'
import { PracticePage } from './components/PracticePage.tsx'
import { deleteAttempt, loadAll, saveAttempt, saveImport, saveLastBackup, type Stored } from './lib/db.ts'
import { useSettings } from './lib/settings.ts'
import type { Attempt, Question, Rating } from './types.ts'

type Tab = 'home' | 'list' | 'data'
const TABS: [Tab, string][] = [
  ['home', '練習'],
  ['list', '題目'],
  ['data', '資料'],
]

export function App() {
  const [stored, setStored] = useState<Stored | null>(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<Tab>('home')
  const [round, setRound] = useState<{ key: number; questions: Question[] } | null>(null)
  const [settings, setSettings] = useSettings()
  const [filter, setFilter] = useState(NO_FILTER)
  /** 練習結束後要回到的捲動位置 */
  const returnTo = useRef(0)

  useEffect(() => {
    loadAll().then(setStored, (e: Error) => setError(`無法讀取這個瀏覽器的資料：${e.message}`))
  }, [])

  useLayoutEffect(() => {
    // 要用大括號：新版瀏覽器的 scrollTo 會回傳 Promise，不能當成 effect 的回傳值
    window.scrollTo(0, round ? 0 : returnTo.current)
  }, [tab, round])

  if (!stored) return <main className="page">{error && <p className="alert">{error}</p>}</main>

  const start = (questions: Question[]) => {
    setError('')
    // 從題目列表開始時，回來要停在原本的位置；在結果頁按「再練」時不能蓋掉
    if (!round) returnTo.current = tab === 'list' ? window.scrollY : 0
    setRound({ key: Date.now(), questions })
  }

  const rate = async (question: Question, rating: Rating): Promise<Attempt | null> => {
    const attempt = { id: crypto.randomUUID(), questionId: question.id, rating, at: Date.now() }
    try {
      await saveAttempt(attempt)
    } catch (e) {
      setError(`這題的自評沒有存成功，請再按一次：${(e as Error).message}`)
      return null
    }
    setError('')
    setStored((s) => s && { ...s, attempts: [...s.attempts, attempt] })
    return attempt
  }

  const undo = async (attempt: Attempt) => {
    try {
      await deleteAttempt(attempt.id)
    } catch (e) {
      setError(`沒有復原成功，請再按一次：${(e as Error).message}`)
      return false
    }
    setError('')
    setStored((s) => s && { ...s, attempts: s.attempts.filter((a) => a.id !== attempt.id) })
    return true
  }

  const openTab = (next: Tab) => {
    returnTo.current = 0
    setTab(next)
  }

  if (round) {
    return (
      <PracticePage
        key={round.key}
        questions={round.questions}
        settings={settings}
        onSettings={setSettings}
        error={error}
        onRate={rate}
        onUndo={undo}
        onRestart={start}
        onExit={() => {
          setError('')
          setRound(null)
        }}
      />
    )
  }

  return (
    <>
      <nav className="tabs" aria-label="主選單">
        {TABS.map(([id, label]) => (
          <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => openTab(id)}>
            {label}
          </button>
        ))}
      </nav>
      <main className="page">
        {tab === 'home' && (
          <HomePage
            stored={stored}
            settings={settings}
            onSettings={setSettings}
            onStart={start}
            onOpenData={() => openTab('data')}
          />
        )}
        {tab === 'list' && (
          <ListPage
            stored={stored}
            settings={settings}
            onSettings={setSettings}
            filter={filter}
            onFilter={setFilter}
            onStart={start}
          />
        )}
        {tab === 'data' && (
          <DataPage
            stored={stored}
            onPractice={() => openTab('home')}
            onImport={async (plan) => {
              await saveImport(plan.bank, plan.newAttempts)
              setStored(await loadAll())
            }}
            onBackedUp={async (state) => {
              await saveLastBackup(state)
              setStored((s) => s && { ...s, lastBackup: state })
            }}
          />
        )}
      </main>
    </>
  )
}
