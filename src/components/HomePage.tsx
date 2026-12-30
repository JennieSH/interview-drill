import { useRef, useState } from 'react'
import { daysSinceBackup } from '../lib/backup.ts'
import type { Stored } from '../lib/db.ts'
import { categoryKey, groupQuestions } from '../lib/group.ts'
import { hasEnglish } from '../lib/language.ts'
import { countLevels, latestAttempts, LEVELS, pickRound } from '../lib/select.ts'
import type { Settings } from '../lib/settings.ts'
import type { Question } from '../types.ts'
import { LevelOverview } from './Levels.tsx'
import { Choice, LEVEL_LABEL, Sheet } from './ui.tsx'

/** 題庫超過這個數量時預設收合，一打開才不會太長 */
const OPEN_BANKS = 2

export function HomePage(props: {
  stored: Stored
  settings: Settings
  onSettings: (change: Partial<Settings>) => void
  onStart: (questions: Question[]) => void
  onOpenSettings: () => void
  onDismissReminder: () => void
}) {
  const { stored, settings, onSettings } = props
  const { bank, attempts, lastBackup, reminderDismissedAt } = stored
  const [choosing, setChoosing] = useState(false)
  const scope = useRef<HTMLHeadingElement>(null)

  if (!bank) {
    return (
      <>
        <h1>練習</h1>
        <section className="empty">
          <h2>還沒有題庫</h2>
          <p>題目只存在你的裝置上。先在 Mac 執行轉檔，再把產生的檔案匯入這裡。</p>
          <button className="primary" onClick={props.onOpenSettings}>
            匯入題庫
          </button>
        </section>
      </>
    )
  }

  const latest = latestAttempts(attempts)
  const bilingual = bank.questions.some(hasEnglish)
  const hasPriority = bank.questions.some((q) => q.priority)
  // 換成沒有優先題的題庫後，之前開著的「只練優先題」不能讓題目全部消失
  const priorityOnly = hasPriority && settings.priorityOnly
  const inPlay = bank.questions.filter((q) => !priorityOnly || q.priority)
  // 分類可能在更新題庫後消失，只看還存在的
  const existing = new Set(bank.questions.map(categoryKey))
  const selected = settings.categories.filter((key) => existing.has(key))
  const pool = selected.length ? inPlay.filter((q) => selected.includes(categoryKey(q))) : inPlay
  const collapsed = settings.collapsed ?? (bank.sources.length > OPEN_BANKS ? bank.sources.map((s) => s.code) : [])
  const total = countLevels(pool, latest)
  const pick = () => pickRound(pool, attempts, settings.size || Infinity)
  // 抽題只有「沒練過」的順序是隨機的，所以每種熟練度的題數和真正開始時一樣
  const next = pick()
  const count = next.length
  const nextLevels = countLevels(next, latest)
  const overdue = daysSinceBackup(attempts, lastBackup, reminderDismissedAt, Date.now())

  /** 全部已選就取消，否則全部選起來。 */
  const toggle = (keys: string[]) => {
    const rest = selected.filter((key) => !keys.includes(key))
    const allSelected = keys.every((key) => selected.includes(key))
    onSettings({ categories: allSelected ? rest : [...rest, ...keys] })
  }

  return (
    <div className="home">
      <h1>練習</h1>

      <section>
        <h2 className="hint">下一輪</h2>
        <p className="round-size">{count} 題</p>
        <p className="round-levels">
          {count
            ? `這輪會練：${LEVELS.filter((l) => nextLevels[l] > 0)
                .map((l) => `${LEVEL_LABEL[l]}\u00a0${nextLevels[l]}\u00a0題`)
                .join('、')}`
            : '這個範圍沒有題目'}
        </p>
        <button className="round-settings" aria-haspopup="dialog" onClick={() => setChoosing(true)}>
          <span className="sr-only">練習設定：</span>
          {[
            !settings.size && '不限題數',
            settings.seconds ? `${settings.seconds} 秒` : '不計時',
            bilingual && (settings.lang === 'en' ? 'English' : '中文'),
            priorityOnly && '只練優先題',
          ]
            .filter(Boolean)
            .join('・')}
        </button>
      </section>

      {overdue !== null && (
        <aside className="reminder" aria-label="備份提醒">
          <p>已經 {overdue} 天沒有備份</p>
          <button
            className="reminder-close"
            aria-label="14 天內不再提醒"
            onClick={() => {
              props.onDismissReminder()
              scope.current?.focus({ preventScroll: true })
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
          <button className="reminder-action" onClick={props.onOpenSettings}>
            去備份
          </button>
        </aside>
      )}

      <section aria-label="熟練度">
        <LevelOverview counts={total} />
      </section>

      <section className="scopes">
        <div className="scope-title">
          <h2 ref={scope} tabIndex={-1}>
            範圍
          </h2>
          <p className="hint">
            {selected.length ? `已選 ${selected.length} 類` : '全部分類'}・{pool.length} 題
            {selected.length > 0 && (
              <button className="link" onClick={() => onSettings({ categories: [] })}>
                清除
              </button>
            )}
          </p>
        </div>
        {groupQuestions(bank, inPlay).map(({ source, categories }) => {
          const keys = categories.map((c) => c.key)
          const picked = keys.filter((key) => selected.includes(key)).length
          const isOpen = !collapsed.includes(source.code)
          return (
            <section key={source.code} className="scope" aria-label={source.label}>
              <div className="scope-head">
                <h3>
                  <button
                    className="fold"
                    aria-expanded={isOpen}
                    onClick={() =>
                      onSettings({
                        collapsed: isOpen ? [...collapsed, source.code] : collapsed.filter((c) => c !== source.code),
                      })
                    }
                  >
                    <span>{source.label}</span>
                    {!isOpen && <small>{picked ? `已選 ${picked} / ${keys.length} 類` : `${keys.length} 類`}</small>}
                  </button>
                </h3>
                {isOpen && (
                  <button className="link" onClick={() => toggle(keys)}>
                    {picked === keys.length ? '取消全選' : '全選'}
                  </button>
                )}
              </div>
              {isOpen && (
                <div className="tiles">
                  {categories.map((category) => {
                    const { again } = countLevels(category.questions, latest)
                    return (
                      <button
                        key={category.key}
                        className="tile"
                        aria-pressed={selected.includes(category.key)}
                        onClick={() => toggle([category.key])}
                      >
                        <span className="tile-name">{category.name}</span>
                        <small>
                          {category.questions.length} 題
                          {again > 0 && (
                            <>
                              ・<span data-level="again">{LEVEL_LABEL.again} {again}</span>
                            </>
                          )}
                        </small>
                      </button>
                    )
                  })}
                </div>
              )}
            </section>
          )
        })}
      </section>

      <div className="start-bar">
        <button className="primary" disabled={count === 0} onClick={() => props.onStart(pick())}>
          {count ? `開始練習 ${count} 題` : '沒有題目'}
        </button>
      </div>

      {choosing && (
        <RoundSettings
          settings={settings}
          bilingual={bilingual}
          hasPriority={hasPriority}
          onSettings={onSettings}
          onClose={() => setChoosing(false)}
        />
      )}
    </div>
  )
}

function RoundSettings(props: {
  settings: Settings
  /** 題庫有沒有英文版，沒有就不用選語言 */
  bilingual: boolean
  /** 題庫有沒有標優先的題目，沒有就不用選 */
  hasPriority: boolean
  onSettings: (change: Partial<Settings>) => void
  onClose: () => void
}) {
  const { settings, onSettings } = props
  return (
    <Sheet
      title="練習設定"
      onClose={props.onClose}
      actions={
        <button className="primary" onClick={props.onClose}>
          完成
        </button>
      }
    >
      <div className="settings-rows">
        <span>題數</span>
        <Choice
          label="題數"
          options={[
            [5, '5'],
            [10, '10'],
            [0, '不限'],
          ]}
          value={settings.size}
          onChange={(size) => onSettings({ size })}
        />
        {props.hasPriority && (
          <>
            <span>題目</span>
            <Choice
              label="題目"
              options={[
                ['all', '全部'],
                ['priority', '只練優先題'],
              ]}
              value={settings.priorityOnly ? 'priority' : 'all'}
              onChange={(value) => onSettings({ priorityOnly: value === 'priority' })}
            />
          </>
        )}
        <span>倒數</span>
        <Choice
          label="倒數"
          options={[
            [60, '60 秒'],
            [120, '120 秒'],
            [0, '不計時'],
          ]}
          value={settings.seconds}
          onChange={(seconds) => onSettings({ seconds })}
        />
        {props.bilingual && (
          <>
            <span>語言</span>
            <Choice
              label="語言"
              options={[
                ['en', 'English'],
                ['zh', '中文'],
              ]}
              value={settings.lang}
              onChange={(lang) => onSettings({ lang })}
            />
          </>
        )}
        {settings.seconds > 0 && (
          <>
            <span>提示音</span>
            <Choice
              label="時間到的提示音"
              options={[
                ['off', '關閉'],
                ['on', '開啟'],
              ]}
              value={settings.sound ? 'on' : 'off'}
              onChange={(value) => onSettings({ sound: value === 'on' })}
            />
          </>
        )}
      </div>
    </Sheet>
  )
}
