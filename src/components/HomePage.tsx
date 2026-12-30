import { daysSinceBackup } from '../lib/backup.ts'
import type { Stored } from '../lib/db.ts'
import { categoryKey, groupQuestions } from '../lib/group.ts'
import { countLevels, latestAttempts, LEVELS, pickRound } from '../lib/select.ts'
import type { Settings } from '../lib/settings.ts'
import type { Question } from '../types.ts'
import { LevelBar, LevelStats } from './Levels.tsx'
import { Choice, LEVEL_LABEL } from './ui.tsx'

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

  if (!bank) {
    return (
      <section className="empty">
        <h1>還沒有題庫</h1>
        <p>題目只存在你的裝置上。先在 Mac 執行轉檔，再把產生的檔案匯入這裡。</p>
        <button className="primary" onClick={props.onOpenSettings}>
          匯入題庫
        </button>
      </section>
    )
  }

  const latest = latestAttempts(attempts)
  const inPlay = bank.questions.filter((q) => !settings.priorityOnly || q.priority)
  // 分類可能在更新題庫後消失，只看還存在的
  const existing = new Set(bank.questions.map(categoryKey))
  const selected = settings.categories.filter((key) => existing.has(key))
  const pool = selected.length ? inPlay.filter((q) => selected.includes(categoryKey(q))) : inPlay
  const collapsed = settings.collapsed ?? []
  const total = countLevels(pool, latest)
  const count = settings.size ? Math.min(settings.size, pool.length) : pool.length
  const overdue = daysSinceBackup(attempts, lastBackup, reminderDismissedAt, Date.now())

  /** 全部已選就取消，否則全部選起來。 */
  const toggle = (keys: string[]) => {
    const rest = selected.filter((key) => !keys.includes(key))
    const allSelected = keys.every((key) => selected.includes(key))
    onSettings({ categories: allSelected ? rest : [...rest, ...keys] })
  }

  return (
    <>
      <h1>練習</h1>
      {overdue !== null && (
        <p className="alert">
          已經 {overdue} 天沒有備份練習紀錄。
          <button className="link" onClick={props.onOpenSettings}>
            去備份
          </button>
          <button className="link" onClick={props.onDismissReminder}>
            先不提醒
          </button>
        </p>
      )}

      <LevelStats counts={total} />

      <details className="settings">
        <summary>
          <span>練習設定</span>
          <span className="settings-now">
            {settings.size ? `${settings.size} 題` : '不限題數'}・
            {settings.seconds ? `${settings.seconds} 秒` : '不計時'}・
            {settings.lang === 'en' ? 'English' : '中文'}
          </span>
        </summary>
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
      </details>

      <div className="section-head">
        <h2>選擇範圍</h2>
        <button
          className="chip"
          aria-pressed={settings.priorityOnly}
          onClick={() => onSettings({ priorityOnly: !settings.priorityOnly })}
        >
          只練優先題
        </button>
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
                  {source.label}
                  <small>{picked ? `已選 ${picked} / ${keys.length} 類` : `${keys.length} 類`}</small>
                </button>
              </h3>
              <button className="link" onClick={() => toggle(keys)}>
                {picked === keys.length ? '取消全選' : '全選'}
              </button>
            </div>
            {isOpen && (
              <div className="tiles">
                {categories.map((category) => {
                  const levels = countLevels(category.questions, latest)
                  const practiced = LEVELS.filter((l) => l !== 'new' && levels[l] > 0)
                  return (
                    <button
                      key={category.key}
                      className="tile"
                      aria-pressed={selected.includes(category.key)}
                      onClick={() => toggle([category.key])}
                    >
                      <span className="tile-name">{category.name}</span>
                      <span className="tile-count">
                        {category.questions.length} 題
                        {practiced.map((l) => (
                          <span key={l} data-level={l}>
                            {LEVEL_LABEL[l]} {levels[l]}
                          </span>
                        ))}
                      </span>
                      <LevelBar counts={levels} />
                    </button>
                  )
                })}
              </div>
            )}
          </section>
        )
      })}

      <div className="start-bar">
        <p>
          {selected.length ? `已選 ${selected.length} 類` : '全部分類'}・{pool.length} 題
          {selected.length > 0 && (
            <button className="link" onClick={() => onSettings({ categories: [] })}>
              清除
            </button>
          )}
        </p>
        <button
          className="primary"
          disabled={count === 0}
          onClick={() => props.onStart(pickRound(pool, attempts, settings.size || Infinity))}
        >
          {count ? `開始練習 ${count} 題` : '沒有題目'}
        </button>
      </div>
    </>
  )
}
