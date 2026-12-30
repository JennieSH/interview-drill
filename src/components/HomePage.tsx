import { useRef, useState } from 'react'
import { daysSinceBackup, SNOOZE_DAYS } from '../lib/backup.ts'
import type { Stored } from '../lib/db.ts'
import { categoryKey, groupQuestions } from '../lib/group.ts'
import { useT } from '../lib/i18n.ts'
import { isBilingual } from '../lib/language.ts'
import { countLevels, latestAttempts, LEVELS, pickRound } from '../lib/select.ts'
import type { Settings } from '../lib/settings.ts'
import type { Question } from '../types.ts'
import { LevelOverview } from './Levels.tsx'
import { StarterRows } from './Starter.tsx'
import { Choice, Sheet } from './ui.tsx'

/** 題庫超過這個數量時預設收合，一打開才不會太長 */
const OPEN_BANKS = 2

export function HomePage(props: {
  stored: Stored
  settings: Settings
  onSettings: (change: Partial<Settings>) => void
  onStart: (questions: Question[]) => void
  onOpenSettings: () => void
  onTryExample: () => Promise<void>
  onDismissReminder: () => void
}) {
  const t = useT()
  const { stored, settings, onSettings } = props
  const { bank, attempts, lastBackup, reminderDismissedAt } = stored
  const [choosing, setChoosing] = useState(false)
  const [error, setError] = useState('')
  const scope = useRef<HTMLHeadingElement>(null)

  if (!bank) {
    return (
      <>
        <h1>{t.practice}</h1>
        <section className="empty">
          <h2>{t.noBank}</h2>
          <p>{t.noBankHelp}</p>
          <button className="primary" onClick={props.onOpenSettings}>
            {t.importBank}
          </button>
        </section>
        <section className="group">
          <h2>{t.starter}</h2>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="rows">
            <div className="row">
              <div>
                <h3>{t.tryExample}</h3>
                <p>{t.tryExampleHelp}</p>
              </div>
              <button className="secondary" onClick={() => props.onTryExample().catch((e: Error) => setError(t.failed(e.message)))}>
                {t.load}
              </button>
            </div>
            <StarterRows />
          </div>
        </section>
      </>
    )
  }

  const latest = latestAttempts(attempts)
  const bilingual = bank.questions.some(isBilingual)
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
      <h1>{t.practice}</h1>

      <section>
        <h2 className="hint">{t.nextRound}</h2>
        <p className="round-size">{t.count(count)}</p>
        <p className="round-levels">
          {count
            ? t.roundContains(
                LEVELS.filter((l) => nextLevels[l] > 0)
                  .map((l) => t.roundLevel(t.levels[l], nextLevels[l]))
                  .join(t.list),
              )
            : t.emptyScope}
        </p>
        <button className="round-settings" aria-haspopup="dialog" onClick={() => setChoosing(true)}>
          <span className="sr-only">{t.roundSettingsLabel}</span>
          {[
            !settings.size && t.noLimitLong,
            settings.seconds ? t.seconds(settings.seconds) : t.noTimer,
            bilingual && (settings.lang === 'en' ? 'English' : t.zhName),
            priorityOnly && t.priorityOnly,
          ]
            .filter(Boolean)
            .join(t.dot)}
        </button>
      </section>

      {overdue !== null && (
        <aside className="reminder" aria-label={t.reminder}>
          <p>{t.overdue(overdue)}</p>
          <button
            className="reminder-close"
            aria-label={t.snooze(SNOOZE_DAYS)}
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
            {t.goBackUp}
          </button>
        </aside>
      )}

      <section aria-label={t.level}>
        <LevelOverview counts={total} />
      </section>

      <section className="scopes">
        <div className="scope-title">
          <h2 ref={scope} tabIndex={-1}>
            {t.scope}
          </h2>
          <p className="hint">
            {selected.length ? t.pickedCategories(selected.length) : t.allCategories}
            {t.dot}
            {t.count(pool.length)}
            {selected.length > 0 && (
              <button className="link" onClick={() => onSettings({ categories: [] })}>
                {t.clear}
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
                    {!isOpen && <small>{picked ? t.pickedOf(picked, keys.length) : t.categories(keys.length)}</small>}
                  </button>
                </h3>
                {isOpen && (
                  <button className="link" onClick={() => toggle(keys)}>
                    {picked === keys.length ? t.selectNone : t.selectAll}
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
                        <span className="tile-name">{category.name[t.lang]}</span>
                        <small>
                          {t.count(category.questions.length)}
                          {again > 0 && (
                            <>
                              {t.dot}
                              <span data-level="again">
                                {t.levels.again} {again}
                              </span>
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
          {count ? t.startRound(count) : t.noQuestions}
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
  /** 題庫有沒有中英都有的題目，沒有就不用選語言 */
  bilingual: boolean
  /** 題庫有沒有標優先的題目，沒有就不用選 */
  hasPriority: boolean
  onSettings: (change: Partial<Settings>) => void
  onClose: () => void
}) {
  const t = useT()
  const { settings, onSettings } = props
  return (
    <Sheet
      title={t.roundSettings}
      onClose={props.onClose}
      actions={
        <button className="primary" onClick={props.onClose}>
          {t.done}
        </button>
      }
    >
      <div className="settings-rows">
        <span>{t.size}</span>
        <Choice
          label={t.size}
          options={[
            [5, '5'],
            [10, '10'],
            [0, t.noLimit],
          ]}
          value={settings.size}
          onChange={(size) => onSettings({ size })}
        />
        {props.hasPriority && (
          <>
            <span>{t.questions}</span>
            <Choice
              label={t.questions}
              options={[
                ['all', t.all],
                ['priority', t.priorityOnly],
              ]}
              value={settings.priorityOnly ? 'priority' : 'all'}
              onChange={(value) => onSettings({ priorityOnly: value === 'priority' })}
            />
          </>
        )}
        <span>{t.countdown}</span>
        <Choice
          label={t.countdown}
          options={[
            [60, t.seconds(60)],
            [120, t.seconds(120)],
            [0, t.noTimer],
          ]}
          value={settings.seconds}
          onChange={(seconds) => onSettings({ seconds })}
        />
        {props.bilingual && (
          <>
            <span>{t.language}</span>
            <Choice
              label={t.language}
              options={[
                ['en', 'English'],
                ['zh', t.zhName],
              ]}
              value={settings.lang}
              onChange={(lang) => onSettings({ lang })}
            />
          </>
        )}
        {settings.seconds > 0 && (
          <>
            <span>{t.sound}</span>
            <Choice
              label={t.soundLabel}
              options={[
                ['off', t.off],
                ['on', t.on],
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
