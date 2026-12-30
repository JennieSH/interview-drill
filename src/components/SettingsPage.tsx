import { useState, type ChangeEvent, type ReactNode } from 'react'
import { backupFileName, createBackup, saveFile, type BackupState } from '../lib/backup.ts'
import type { Stored } from '../lib/db.ts'
import { parseFile, planImport, type ImportPlan } from '../lib/importing.ts'
import { usePersisted } from '../lib/persistence.ts'
import type { Question, Settings, Theme } from '../types.ts'
import { Choice, Inline, Sheet } from './ui.tsx'

const formatDate = (value: string | number) =>
  new Date(value).toLocaleString('zh-TW', { dateStyle: 'short', timeStyle: 'short', hour12: false })

const isIphoneSafari = () =>
  /iPhone|iPad/.test(navigator.userAgent) && !matchMedia('(display-mode: standalone)').matches

export function SettingsPage(props: {
  stored: Stored
  settings: Settings
  theme: Theme | null
  onTheme: (theme: Theme | null) => void
  onPractice: () => void
  onImport: (plan: ImportPlan) => Promise<void>
  onBackedUp: (state: BackupState) => Promise<void>
  onClear: () => Promise<void>
}) {
  const { bank, attempts, lastBackup } = props.stored
  const [plan, setPlan] = useState<ImportPlan | null>(null)
  const [clearing, setClearing] = useState(false)
  const persisted = usePersisted()
  const [message, setMessage] = useState<{ error: boolean; text: string; imported?: boolean } | null>(null)

  const attemptTo = async (action: () => Promise<string | null>) => {
    setMessage(null)
    try {
      const text = await action()
      if (!text) return
      setMessage({ error: false, text })
    } catch (e) {
      setMessage({ error: true, text: `沒有成功：${(e as Error).message}` })
    }
    // 訊息在最上面，按下方的按鈕時要捲上去才看得到
    window.scrollTo(0, 0)
  }

  const closeAll = () => {
    setPlan(null)
    setClearing(false)
  }

  const readFile = (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    const file = input.files?.[0]
    if (!file) return
    closeAll()
    void attemptTo(async () => {
      const text = await file.text()
      input.value = '' // 讓同一個檔案可以再選一次
      setPlan(planImport({ bank, attempts }, parseFile(text)))
      return null
    })
  }

  const apply = (ready: ImportPlan) =>
    attemptTo(async () => {
      await props.onImport(ready)
      setPlan(null)
      setMessage({ error: false, text: '匯入完成。', imported: true })
      window.scrollTo(0, 0)
      return null
    })

  const backUp = () =>
    attemptTo(async () => {
      const now = new Date()
      const saved = await saveFile(backupFileName(now), JSON.stringify(createBackup({ bank, attempts, settings: props.settings, theme: props.theme }, now)))
      if (!saved) return null
      await props.onBackedUp({ at: now.getTime(), count: attempts.length })
      return saved === 'shared' ? '請到「檔案」確認有存到。' : '備份檔已下載，請確認檔案已經存好。'
    })

  const clear = () =>
    attemptTo(async () => {
      await props.onClear()
      closeAll()
      return '已清空全部資料。'
    })

  const lastBackupText = lastBackup ? formatDate(lastBackup.at) : '從來沒有'
  const empty = !bank && !attempts.length

  const status = message && (
    <p className={message.error ? 'error' : 'success'} role="status">
      {message.text}
      {message.imported && bank && (
        <button className="link" onClick={props.onPractice}>
          開始練習
        </button>
      )}
    </p>
  )

  return (
    <>
      <h1>設定</h1>
      {isIphoneSafari() && (
        <p className="alert">
          請先用 Safari 的「分享 → 加入主畫面」，再從主畫面開啟並匯入。Safari 和主畫面的資料可能不互通。
        </p>
      )}
      {/* 面板打開時會蓋住頁面，訊息改顯示在面板裡 */}
      {!plan && !clearing && status}

      <section className="group">
        <h2>題庫</h2>
        <div className="rows">
          <div className="row">
            <div>
              <h3>{bank ? `${bank.questions.length} 題` : '還沒匯入'}</h3>
              <p>{bank ? `${formatDate(bank.generatedAt)} 轉檔` : '選擇題庫檔或備份檔'}</p>
            </div>
            <label className="file">
              <input type="file" aria-label="匯入檔案" accept=".json,.txt,application/json,text/plain" onChange={readFile} />
              <span className="secondary">匯入</span>
            </label>
          </div>
          <div className="row">
            <h3>練習紀錄</h3>
            <p>{attempts.length} 筆</p>
          </div>
        </div>
        <p className="hint">可以選題庫檔或備份檔，套用前會先列出變動。已經有的練習紀錄會略過，只加入沒有的。</p>
        {plan && <Preview plan={plan} onApply={() => void apply(plan)} status={status} onCancel={closeAll} />}
      </section>

      <section className="group">
        <div className="rows">
          <div className="row">
            <h3>外觀</h3>
            <Choice
              label="外觀"
              options={[
                ['system', '系統'],
                ['light', '淺色'],
                ['dark', '深色'],
              ]}
              value={props.theme ?? 'system'}
              onChange={(value) => props.onTheme(value === 'system' ? null : value)}
            />
          </div>
        </div>
      </section>

      <section className="group">
        <h2>備份與匯出</h2>
        <p className="group-lead">
          資料只存在這個裝置，<strong>從主畫面移除 APP 或換裝置就會消失</strong>。
        </p>
        <div className="rows">
          <div className="row">
            <div>
              <h3>備份</h3>
              <p>上次備份：{lastBackupText}</p>
            </div>
            <button className="primary" disabled={empty} onClick={() => void backUp()}>
              立即備份
            </button>
          </div>
          {persisted !== undefined && (
            <div className="row">
              <div>
                <h3>持久儲存</h3>
                <p>
                  {persisted
                    ? '已允許，系統不會自動清掉資料。'
                    : '未允許，空間不足或太久沒開時可能清掉資料，請記得備份。'}
                </p>
              </div>
            </div>
          )}
        </div>
        <p className="hint">備份檔包含題庫、練習紀錄和設定。含個人資訊，不要放到公開或共用的地方。要還原時，用上面的「匯入」。</p>
      </section>

      <section className="group">
        <div className="rows">
          <button
            className="row danger"
            onClick={() => {
              setMessage(null)
              setClearing(true)
            }}
          >
            清空全部資料
          </button>
        </div>
        <p className="hint">刪除題庫、練習紀錄和設定，無法復原。</p>
        {clearing && (
          <Sheet
            title="清空全部資料？"
            onClose={closeAll}
            actions={
              <>
                {!empty && (
                  <button className="primary" onClick={() => void backUp()}>
                    先備份
                  </button>
                )}
                <button className="secondary" onClick={closeAll}>
                  取消
                </button>
                <button className="secondary danger" onClick={() => void clear()}>
                  確定清空
                </button>
              </>
            }
          >
            {status}
            <p>
              會刪掉這個瀏覽器裡的資料，<strong>無法復原</strong>：
            </p>
            <ul className="plain">
              <li>題庫：{bank?.questions.length ?? 0} 題</li>
              <li>練習紀錄：{attempts.length} 筆</li>
              <li>練習設定和外觀</li>
            </ul>
            <p className="hint">
              電腦上的筆記和備份檔不受影響。
              <br />
              上次備份：{lastBackupText}
            </p>
          </Sheet>
        )}
      </section>
    </>
  )
}

function Preview(props: { plan: ImportPlan; status: ReactNode; onApply: () => void; onCancel: () => void }) {
  const { bank, diff, olderBank, newAttempts, knownAttempts, restoreSettings } = props.plan
  const changes = diff.added.length + diff.changed.length + diff.removed.length
  const nothing = changes === 0 && newAttempts.length === 0
  return (
    <Sheet
      title="匯入內容"
      onClose={props.onCancel}
      actions={
        <>
          {!nothing && (
            <button className="primary" onClick={props.onApply}>
              套用
            </button>
          )}
          <button className="secondary" onClick={props.onCancel}>
            {nothing ? '關閉' : '取消'}
          </button>
        </>
      }
    >
      {props.status}
      {olderBank && (
        <p className="alert">
          {bank ? '這份題庫比現在的舊，套用後會換回舊內容。' : '備份裡的題庫比現在的舊，所以只合併練習紀錄。'}
        </p>
      )}
      {nothing ? (
        <p>內容和現在一樣，不需要匯入。</p>
      ) : (
        <>
          <Changes label="新增" questions={diff.added} />
          <Changes label="修改" questions={diff.changed} />
          <Changes label="移除" questions={diff.removed} hint="不會再抽到，但會保留練習紀錄。" />
          {newAttempts.length > 0 && <p>新增 {newAttempts.length} 筆練習紀錄</p>}
        </>
      )}
      {knownAttempts > 0 && <p className="hint">{knownAttempts} 筆練習紀錄已經有了，會略過。</p>}
      {restoreSettings?.settings && <p>練習設定和深淺色也會一起還原。</p>}
    </Sheet>
  )
}

function Changes(props: { label: string; questions: Question[]; hint?: string }) {
  if (!props.questions.length) return null
  return (
    <details>
      <summary>
        {props.label} {props.questions.length} 題
      </summary>
      {props.hint && <p className="hint">{props.hint}</p>}
      <ul className="plain">
        {props.questions.map((q) => (
          <li key={q.id}>
            <Inline text={q.title.zh} /> <small>{q.id}</small>
          </li>
        ))}
      </ul>
    </details>
  )
}
