import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { SettingsPage } from './components/SettingsPage.tsx'
import { HomePage } from './components/HomePage.tsx'
import { ListPage, NO_FILTER } from './components/ListPage.tsx'
import { PracticePage } from './components/PracticePage.tsx'
import {
  clearAll,
  deleteAttempt,
  loadAll,
  saveAttempt,
  saveBank,
  saveImport,
  saveLastBackup,
  saveReminderDismissed,
  type Stored,
} from './lib/db.ts'
import { removeSource } from './lib/importing.ts'
import { I18n, MESSAGES, systemLang } from './lib/i18n.ts'
import { htmlLang } from './lib/language.ts'
import { useAutoPersistence } from './lib/persistence.ts'
import { latestAttempts } from './lib/select.ts'
import { DEFAULTS, useSettings } from './lib/settings.ts'
import { exampleBank } from './lib/starter.ts'
import { useTheme } from './lib/theme.ts'
import type { Attempt, Question, Rating } from './types.ts'

type Tab = 'home' | 'list' | 'settings'
/** 分頁、名稱、圖示（24x24 的線條） */
const TABS: [Tab, 'practice' | 'questions' | 'settings', string][] = [
  ['home', 'practice', 'M6 4h12v4.5L12 20 6 8.5zM6.3 9.2 18 6M8.9 14.1l7.5-2.1'],
  ['list', 'questions', 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01'],
  ['settings', 'settings', 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4'],
]
const TOP: Record<Tab, number> = { home: 0, list: 0, settings: 0 }

export function App() {
  const [stored, setStored] = useState<Stored | null>(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<Tab>('home')
  const [round, setRound] = useState<{ key: number; questions: Question[]; before: Map<string, Attempt> } | null>(null)
  const [settings, setSettings, resetSettings] = useSettings()
  const [theme, toggleTheme, chosenTheme, chooseTheme] = useTheme()
  useAutoPersistence()
  const uiLang = settings.uiLang ?? systemLang()
  const t = MESSAGES[uiLang]
  const [filter, setFilter] = useState(NO_FILTER)
  /** 每個分頁各自記住捲動位置 */
  const scrolls = useRef({ ...TOP })

  useEffect(() => {
    loadAll().then(setStored, (e: Error) => setError(t.loadFailed(e.message)))
  }, [])

  useEffect(() => {
    document.documentElement.lang = htmlLang(uiLang)
  }, [uiLang])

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
    window.scrollTo(0, round ? 0 : scrolls.current[tab])
  }, [tab, round])

  if (!stored) return <main className="page">{error && <p className="error">{error}</p>}</main>

  const start = (questions: Question[]) => {
    setError('')
    // 從題目列表開始時，回來要停在原本的位置；首頁則回到最上面看統計
    if (!round) {
      scrolls.current[tab] = tab === 'list' ? window.scrollY : 0
      // 要在點擊事件裡直接呼叫，否則 Safari 返回時會跳過這一步
      history.pushState({ practice: true }, '')
    }
    setRound({ key: Date.now(), questions, before: latestAttempts(stored.attempts) })
  }

  const rate = async (question: Question, rating: Rating): Promise<Attempt | null> => {
    const attempt = { id: crypto.randomUUID(), questionId: question.id, rating, at: Date.now() }
    try {
      await saveAttempt(attempt)
    } catch (e) {
      setError(t.rateFailed((e as Error).message))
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
      setError(t.undoFailed((e as Error).message))
      return false
    }
    setError('')
    setStored((s) => s && { ...s, attempts: s.attempts.filter((a) => a.id !== attempt.id) })
    return true
  }

  const openTab = (next: Tab) => {
    if (next === tab) {
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches
      window.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' })
      return
    }
    scrolls.current[tab] = window.scrollY
    setTab(next)
  }
  /** 從頁面裡的連結過去時，一律從最上面開始 */
  const openAtTop = (next: Tab) => {
    openTab(next)
    scrolls.current[next] = 0
  }

  if (round) {
    return (
      <I18n value={t}>
        <PracticePage
          key={round.key}
          questions={round.questions}
          before={round.before}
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
      </I18n>
    )
  }

  return (
    <I18n value={t}>
      <nav className="tabs" aria-label={t.nav}>
        {/* 只在寬螢幕顯示 */}
        <span className="brand">
          <img src="./icon.svg" alt="" />
          Interview Drill
        </span>
        {TABS.map(([id, label, icon]) => (
          <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => openTab(id)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={icon} />
            </svg>
            {t[label]}
          </button>
        ))}
        {/* 只在寬螢幕顯示，手機在「設定」裡切換 */}
        <button className="theme" role="switch" aria-checked={theme === 'dark'} aria-label={t.darkMode} title={t.darkMode} onClick={toggleTheme}>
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
            onOpenSettings={() => openAtTop('settings')}
            onTryExample={async () => {
              await saveImport(exampleBank(new Date()), [], null)
              setStored(await loadAll())
              window.scrollTo(0, 0)
            }}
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
        {tab === 'settings' && (
          <SettingsPage
            stored={stored}
            settings={settings}
            theme={chosenTheme}
            onSettings={setSettings}
            onPractice={() => openAtTop('home')}
            onTheme={chooseTheme}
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
            onRemoveBank={async (code) => {
              await saveBank(removeSource(stored.bank!, code, new Date()))
              // 題目列表可能正在篩選這個題庫
              setFilter(NO_FILTER)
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
              scrolls.current = { ...TOP }
              setStored(await loadAll())
            }}
          />
        )}
      </main>
    </I18n>
  )
}
