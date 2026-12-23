import { useState, type ChangeEvent } from 'react'
import { backupFileName, createBackup, saveFile, type BackupState } from '../lib/backup.ts'
import type { Stored } from '../lib/db.ts'
import { parseFile, planImport, type ImportPlan } from '../lib/importing.ts'
import type { Question } from '../types.ts'
import { Inline } from './ui.tsx'

const formatDate = (value: string | number) =>
  new Date(value).toLocaleString('zh-TW', { dateStyle: 'medium', timeStyle: 'short' })

const isIphoneSafari = () =>
  /iPhone|iPad/.test(navigator.userAgent) && !matchMedia('(display-mode: standalone)').matches

export function DataPage(props: {
  stored: Stored
  onPractice: () => void
  onImport: (plan: ImportPlan) => Promise<void>
  onBackedUp: (state: BackupState) => Promise<void>
}) {
  const { bank, attempts, lastBackup } = props.stored
  const [plan, setPlan] = useState<ImportPlan | null>(null)
  const [message, setMessage] = useState<{ error: boolean; text: string; imported?: boolean } | null>(null)

  const attemptTo = async (action: () => Promise<string | null>) => {
    setMessage(null)
    try {
      const text = await action()
      if (text) setMessage({ error: false, text })
    } catch (e) {
      setMessage({ error: true, text: (e as Error).message })
    }
  }

  const readFile = (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    const file = input.files?.[0]
    if (!file) return
    setPlan(null)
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
      // 請瀏覽器不要在空間不足時自動清掉資料；被拒絕也不影響使用
      void navigator.storage?.persist?.()
      setMessage({ error: false, text: '匯入完成。', imported: true })
      return null
    })

  const backUp = () =>
    attemptTo(async () => {
      const now = new Date()
      const saved = await saveFile(backupFileName(now), JSON.stringify(createBackup(bank, attempts, now)))
      if (!saved) return null
      await props.onBackedUp({ at: now.getTime(), count: attempts.length })
      return '備份檔已匯出，請確認檔案已經存好。'
    })

  return (
    <>
      {isIphoneSafari() && (
        <p className="alert">
          請先用 Safari 的「分享 → 加入主畫面」，再從主畫面開啟並匯入。Safari 和主畫面的資料可能不互通。
        </p>
      )}
      {message && (
        <p className={message.error ? 'alert' : 'success'} role="status">
          {message.text}
          {message.imported && bank && (
            <button className="link" onClick={props.onPractice}>
              開始練習
            </button>
          )}
        </p>
      )}

      <section>
        <h1>匯入</h1>
        <p>選擇題庫檔或備份檔。套用前會先列出變動，練習紀錄只會合併，不會被覆蓋。</p>
        <label className="file">
          <input type="file" accept=".json,application/json" onChange={readFile} />
          <span className="secondary">選擇檔案</span>
        </label>
        {plan && <Preview plan={plan} onApply={() => void apply(plan)} onCancel={() => setPlan(null)} />}
      </section>

      <section>
        <h1>備份</h1>
        <p>備份檔包含題庫和全部練習紀錄。含個人資訊，不要放到公開或共用的地方。</p>
        <button className="secondary" disabled={!bank && !attempts.length} onClick={() => void backUp()}>
          匯出備份
        </button>
      </section>

      <section>
        <h1>這台裝置</h1>
        <dl className="facts">
          <dt>題庫</dt>
          <dd>{bank ? `${bank.questions.length} 題，${formatDate(bank.generatedAt)} 轉檔` : '還沒匯入'}</dd>
          <dt>練習紀錄</dt>
          <dd>{attempts.length} 筆</dd>
          <dt>上次備份</dt>
          <dd>{lastBackup ? formatDate(lastBackup.at) : '還沒備份'}</dd>
        </dl>
      </section>
    </>
  )
}

function Preview(props: { plan: ImportPlan; onApply: () => void; onCancel: () => void }) {
  const { bank, diff, olderBank, newAttempts } = props.plan
  const changes = diff.added.length + diff.changed.length + diff.removed.length
  const nothing = changes === 0 && newAttempts.length === 0
  return (
    <div className="preview">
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
      <div className="row">
        {!nothing && (
          <button className="primary" onClick={props.onApply}>
            套用
          </button>
        )}
        <button className="secondary" onClick={props.onCancel}>
          {nothing ? '關閉' : '取消'}
        </button>
      </div>
    </div>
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
