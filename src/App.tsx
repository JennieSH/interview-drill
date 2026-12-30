import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { DataPage } from './components/DataPage.tsx'
import { HomePage } from './components/HomePage.tsx'
import { ListPage, NO_FILTER } from './components/ListPage.tsx'
import { PracticePage } from './components/PracticePage.tsx'
import {
  clearAll,
  deleteAttempt,
  loadAll,
  saveAttempt,
  saveImport,
  saveLastBackup,
  saveReminderDismissed,
  type Stored,
} from './lib/db.ts'
import { useAutoPersistence } from './lib/persistence.ts'
import { DEFAULTS, useSettings } from './lib/settings.ts'
import { useTheme } from './lib/theme.ts'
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
  const [settings, setSettings, resetSettings] = useSettings()
  const [theme, toggleTheme, chosenTheme, chooseTheme] = useTheme()
  useAutoPersistence()
  const [filter, setFilter] = useState(NO_FILTER)
  /** 練習結束後要回到的捲動位置 */
  const returnTo = useRef(0)

  useEffect(() => {
    loadAll().then(setStored, (e: Error) => setError(`無法讀取這個瀏覽器的資料：${e.message}`))
  }, [])

  useEffect(() => {
    // 捲動位置由下面的 effect 決定，不要讓瀏覽器在返回時自己捲
    history.scrollRestoration = 'manual'
    // 練習是多出來的一步，手機的返回手勢和瀏覽器的上一頁都會回到原本的頁面
    const onBack = () => {
      setError('')
      setRound(null)
    }
    window.addEventListener('popstate', onBack)
    return () => window.removeEventListener('popstate', onBack)
  }, [])

  useLayoutEffect(() => {
    // 要用大括號：新版瀏覽器的 scrollTo 會回傳 Promise，不能當成 effect 的回傳值
    window.scrollTo(0, round ? 0 : returnTo.current)
  }, [tab, round])

  if (!stored) return <main className="page">{error && <p className="alert">{error}</p>}</main>

  const start = (questions: Question[]) => {
    setError('')
    // 從題目列表開始時，回來要停在原本的位置；在結果頁按「再練」時不能蓋掉
    if (!round) {
      returnTo.current = tab === 'list' ? window.scrollY : 0
      // 要在點擊事件裡直接呼叫，否則 Safari 返回時會跳過這一步
      history.pushState({ practice: true }, '')
    }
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
          if (history.state?.practice) history.back()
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
        <button className="theme" role="switch" aria-checked={theme === 'dark'} aria-label="深色模式" title="深色模式" onClick={toggleTheme}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {theme === 'dark' ? (
              <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />
            ) : (
              <path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
            )}
          </svg>
        </button>
      </nav>
      <main className="page">
        {tab === 'home' && (
          <HomePage
            stored={stored}
            settings={settings}
            onSettings={setSettings}
            onStart={start}
            onOpenData={() => openTab('data')}
            onDismissReminder={() => {
              const at = Date.now()
              setStored((s) => s && { ...s, reminderDismissedAt: at })
              // 存不了只會讓提醒提早再出現
              saveReminderDismissed(at).catch(() => {})
            }}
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
            settings={settings}
            theme={chosenTheme}
            onPractice={() => openTab('home')}
            onImport={async (plan) => {
              const from = plan.restoreSettings
              // 這些紀錄已經在備份檔裡，不用再提醒備份
              const lastBackup = from && { at: Date.parse(from.exportedAt), count: from.attempts.length }
              await saveImport(plan.bank, plan.newAttempts, lastBackup)
              if (from) {
                setSettings({ ...DEFAULTS, ...from.settings })
                chooseTheme(from.theme ?? null)
              }
              setStored(await loadAll())
            }}
            onBackedUp={async (state) => {
              await saveLastBackup(state)
              setStored((s) => s && { ...s, lastBackup: state })
            }}
            onClear={async () => {
              await clearAll()
              resetSettings()
              chooseTheme(null)
              setFilter(NO_FILTER)
              setStored(await loadAll())
            }}
          />
        )}
      </main>
    </>
  )
}
