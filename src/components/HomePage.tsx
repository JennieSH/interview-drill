import { daysSinceBackup } from '../lib/backup.ts'
import type { Stored } from '../lib/db.ts'
import { countLevels, latestAttempts, LEVELS, pickRound } from '../lib/select.ts'
import type { Settings } from '../lib/settings.ts'
import type { Question } from '../types.ts'
import { Choice, LEVEL_LABEL } from './ui.tsx'

const categoryKey = (q: Question) => `${q.source}/${q.category.zh}`

export function HomePage(props: {
  stored: Stored
  settings: Settings
  onSettings: (change: Partial<Settings>) => void
  onStart: (questions: Question[]) => void
  onOpenData: () => void
}) {
  const { stored, settings, onSettings } = props
  const { bank, attempts, lastBackup } = stored

  if (!bank) {
    return (
      <section className="empty">
        <h1>還沒有題庫</h1>
        <p>題目只存在你的裝置上。先在 Mac 執行轉檔，再把產生的檔案匯入這裡。</p>
        <button className="primary" onClick={props.onOpenData}>
          匯入題庫
        </button>
      </section>
    )
  }

  const latest = latestAttempts(attempts)
  const inPlay = bank.questions.filter((q) => !settings.priorityOnly || q.priority)
  const groups = bank.sources.map((source) => ({
    ...source,
    categories: [...Map.groupBy(inPlay.filter((q) => q.source === source.code), categoryKey)],
  }))
  // 分類可能在更新題庫後消失，只看還存在的
  const existing = new Set(bank.questions.map(categoryKey))
  const selected = settings.categories.filter((key) => existing.has(key))
  const pool = selected.length ? inPlay.filter((q) => selected.includes(categoryKey(q))) : inPlay
  const total = countLevels(pool, latest)
  const count = settings.size ? Math.min(settings.size, pool.length) : pool.length
  const overdue = daysSinceBackup(attempts, lastBackup, Date.now())

  const toggle = (key: string) =>
    onSettings({
      categories: selected.includes(key) ? selected.filter((k) => k !== key) : [...selected, key],
    })

  return (
    <>
      {overdue !== null && (
        <p className="alert">
          已經 {overdue} 天沒有備份練習紀錄。
          <button className="link" onClick={props.onOpenData}>
            去備份
          </button>
        </p>
      )}

      <section className="setup">
        <dl className="levels">
          {LEVELS.map((level) => (
            <div key={level} data-level={level}>
              <dt>{LEVEL_LABEL[level]}</dt>
              <dd>{total[level]}</dd>
            </div>
          ))}
        </dl>
        <div className="options">
          <Choice
            label="題數"
            options={[
              [5, '5 題'],
              [10, '10 題'],
              [0, '不限'],
            ]}
            value={settings.size}
            onChange={(size) => onSettings({ size })}
          />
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
          <Choice
            label="語言"
            options={[
              ['en', 'English'],
              ['zh', '中文'],
            ]}
            value={settings.lang}
            onChange={(lang) => onSettings({ lang })}
          />
        </div>
        {settings.seconds > 0 && (
          <label className="check">
            <input
              type="checkbox"
              checked={settings.sound}
              onChange={(e) => onSettings({ sound: e.target.checked })}
            />
            時間到播放提示音
          </label>
        )}
      </section>

      <section>
        <div className="section-head">
          <h1>範圍</h1>
          <label className="check">
            <input
              type="checkbox"
              checked={settings.priorityOnly}
              onChange={(e) => onSettings({ priorityOnly: e.target.checked })}
            />
            只練優先題
          </label>
          {selected.length > 0 && (
            <button className="link" onClick={() => onSettings({ categories: [] })}>
              清除選取
            </button>
          )}
        </div>
        <p className="hint">沒有選取時，會從全部分類抽題。</p>
        {groups.map(
          (group) =>
            group.categories.length > 0 && (
              <fieldset key={group.code} className="group">
                <legend>{group.label}</legend>
                {group.categories.map(([key, questions]) => {
                  const levels = countLevels(questions, latest)
                  const summary = LEVELS.filter((l) => levels[l]).map((l) => `${LEVEL_LABEL[l]} ${levels[l]}`)
                  return (
                    <label key={key} className="category">
                      <input type="checkbox" checked={selected.includes(key)} onChange={() => toggle(key)} />
                      <span className="category-name">{questions[0]!.category.zh}</span>
                      <span className="category-levels">{summary.join('・')}</span>
                      <span className="bar" aria-hidden="true">
                        {LEVELS.map(
                          (l) => levels[l] > 0 && <i key={l} data-level={l} style={{ flexGrow: levels[l] }} />,
                        )}
                      </span>
                    </label>
                  )
                })}
              </fieldset>
            ),
        )}
      </section>

      <div className="start-bar">
        <p>
          {selected.length ? `已選 ${selected.length} 個分類` : '全部分類'}，共 {pool.length} 題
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
