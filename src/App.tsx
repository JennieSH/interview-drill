import { useEffect, useState } from 'react'
import { DataPage } from './components/DataPage.tsx'
import { HomePage } from './components/HomePage.tsx'
import { ListPage } from './components/ListPage.tsx'
import { PracticePage } from './components/PracticePage.tsx'
import { loadAll, saveAttempt, saveImport, saveLastBackup, type Stored } from './lib/db.ts'
import { useSettings } from './lib/settings.ts'
import type { Question, Rating } from './types.ts'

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

  useEffect(() => {
    loadAll().then(setStored, (e: Error) => setError(`無法讀取這個瀏覽器的資料：${e.message}`))
  }, [])

  useEffect(() => {
    // 要用大括號：新版瀏覽器的 scrollTo 會回傳 Promise，不能當成 effect 的回傳值
    window.scrollTo(0, 0)
  }, [tab, round])

  if (!stored) return <main className="page">{error && <p className="alert">{error}</p>}</main>

  const start = (questions: Question[]) => {
    setError('')
    setRound({ key: Date.now(), questions })
  }

  const rate = async (question: Question, rating: Rating) => {
    const attempt = { id: crypto.randomUUID(), questionId: question.id, rating, at: Date.now() }
    try {
      await saveAttempt(attempt)
    } catch (e) {
      setError(`這題的自評沒有存成功，請再按一次：${(e as Error).message}`)
      return false
    }
    setError('')
    setStored((s) => s && { ...s, attempts: [...s.attempts, attempt] })
    return true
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
          <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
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
            onOpenData={() => setTab('data')}
          />
        )}
        {tab === 'list' && <ListPage stored={stored} lang={settings.lang} onStart={start} />}
        {tab === 'data' && (
          <DataPage
            stored={stored}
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
