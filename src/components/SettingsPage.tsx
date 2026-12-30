import { useMemo, useState, type ChangeEvent, type ReactNode } from 'react'
import { backupFileName, createBackup, saveFile, type BackupState } from '../lib/backup.ts'
import type { Stored } from '../lib/db.ts'
import { useT } from '../lib/i18n.ts'
import { ImportError, parseFile, planImport, type ImportPlan } from '../lib/importing.ts'
import { checkMarkdown, isJson, mergeMarkdown, type CheckedFile } from '../lib/markdown.ts'
import { groupErrors, type ErrorGroup } from '../lib/parse.ts'
import { usePersisted } from '../lib/persistence.ts'
import { fixPrompt } from '../lib/starter.ts'
import type { Attempt, Bank, Question, Settings, Source, Theme } from '../types.ts'
import { Select } from './Select.tsx'
import { CopyButton, StarterRows } from './Starter.tsx'
import { Inline, Sheet } from './ui.tsx'

const isIphoneSafari = () =>
  /iPhone|iPad/.test(navigator.userAgent) && !matchMedia('(display-mode: standalone)').matches

export function SettingsPage(props: {
  stored: Stored
  settings: Settings
  theme: Theme | null
  onSettings: (change: Partial<Settings>) => void
  onTheme: (theme: Theme | null) => void
  onPractice: () => void
  onImport: (plan: ImportPlan) => Promise<void>
  onRemoveBank: (code: string) => Promise<void>
  onBackedUp: (state: BackupState) => Promise<void>
  onClear: () => Promise<void>
}) {
  const t = useT()
  const formatDate = (value: string | number) =>
    new Date(value).toLocaleString(t.locale, { dateStyle: t.lang === 'zh' ? 'short' : 'medium', timeStyle: 'short', hour12: false })
  const { bank, attempts, lastBackup } = props.stored
  const [plan, setPlan] = useState<ImportPlan | null>(null)
  const [checked, setChecked] = useState<CheckedFile[] | null>(null)
  const [removing, setRemoving] = useState<Source | null>(null)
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
      const reason = e instanceof ImportError ? t.importErrors[e.reason] : (e as Error).message
      setMessage({ error: true, text: t.failed(reason) })
    }
    // 訊息在最上面，按下方的按鈕時要捲上去才看得到
    window.scrollTo(0, 0)
  }

  const closeAll = () => {
    setPlan(null)
    setChecked(null)
    setRemoving(null)
    setClearing(false)
  }

  const readFile = (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    const chosen = [...(input.files ?? [])]
    if (!chosen.length) return
    closeAll()
    void attemptTo(async () => {
      const files = await Promise.all(chosen.map(async (file) => ({ name: file.name, text: await file.text() })))
      input.value = '' // 讓同一個檔案可以再選一次
      if (files.some((f) => isJson(f.name, f.text))) {
        if (files.length > 1) throw new ImportError('mixed')
        setPlan(planImport({ bank, attempts }, parseFile(files[0]!.text)))
        return null
      }
      // Word、PDF 或不是 UTF-8 的檔案
      if (files.some((f) => /[\0\uFFFD]/.test(f.text))) throw new ImportError('text')
      setChecked(files.map((f) => checkMarkdown(f.name, f.text)))
      return null
    })
  }

  const apply = (ready: ImportPlan) =>
    attemptTo(async () => {
      await props.onImport(ready)
      closeAll()
      setMessage({ error: false, text: t.imported, imported: true })
      window.scrollTo(0, 0)
      return null
    })

  const backUp = () =>
    attemptTo(async () => {
      const now = new Date()
      const saved = await saveFile(backupFileName(now), JSON.stringify(createBackup({ bank, attempts, settings: props.settings, theme: props.theme }, now)))
      if (!saved) return null
      await props.onBackedUp({ at: now.getTime(), count: attempts.length })
      return saved === 'shared' ? t.shared : t.downloaded
    })

  const countOf = (source: Source) => bank?.questions.filter((q) => q.source === source.code).length ?? 0

  const remove = (source: Source) =>
    attemptTo(async () => {
      await props.onRemoveBank(source.code)
      closeAll()
      return t.bankRemoved(source.label)
    })

  const clear = () =>
    attemptTo(async () => {
      await props.onClear()
      closeAll()
      return t.cleared
    })

  const lastBackupText = lastBackup ? formatDate(lastBackup.at) : t.never
  const empty = !bank && !attempts.length

  const status = message && (
    <p className={message.error ? 'error' : 'success'} role="status">
      {message.text}
      {message.imported && bank && (
        <button className="link" onClick={props.onPractice}>
          {t.startPractice}
        </button>
      )}
    </p>
  )

  return (
    <>
      <h1>{t.settings}</h1>
      {isIphoneSafari() && (
        <div className="alert">
          <h2>{t.iphoneTitle}</h2>
          <ol>
            {t.iphoneSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <p className="hint">{t.iphoneNote}</p>
        </div>
      )}
      {/* 面板打開時會蓋住頁面，訊息改顯示在面板裡 */}
      {!plan && !checked && !removing && !clearing && status}

      <section className="group">
        <h2>{t.bank}</h2>
        <div className="rows">
          <div className="row">
            <div>
              <h3>{bank ? t.count(bank.questions.length) : t.notImported}</h3>
              <p>{bank ? t.converted(formatDate(bank.generatedAt)) : t.chooseFile}</p>
            </div>
            <label className="file">
              <input
                type="file"
                multiple
                aria-label={t.importFile}
                accept=".md,.markdown,.txt,.json,text/markdown,text/plain,application/json"
                onChange={readFile}
              />
              <span className="secondary">{t.import}</span>
            </label>
          </div>
          {bank?.sources.map((source) => (
            <div className="row" key={source.code}>
              <div>
                <h3>{source.label}</h3>
                <p>{t.count(countOf(source))}</p>
              </div>
              <button
                className="secondary"
                aria-label={t.removeBank(source.label)}
                onClick={() => {
                  setMessage(null)
                  setRemoving(source)
                }}
              >
                {t.remove}
              </button>
            </div>
          ))}
          <div className="row">
            <h3>{t.history}</h3>
            <p>{t.records(attempts.length)}</p>
          </div>
        </div>
        <p className="hint">{t.importHint}</p>
        {plan && <Preview plan={plan} onApply={apply} status={status} onCancel={closeAll} />}
        {removing && (
          <Sheet
            title={t.removeTitle(removing.label)}
            onClose={closeAll}
            actions={
              <>
                <button className="secondary" onClick={closeAll}>
                  {t.cancel}
                </button>
                <button className="primary danger" onClick={() => void remove(removing)}>
                  {t.remove}
                </button>
              </>
            }
          >
            {status}
            <p>{t.removeLead(countOf(removing))}</p>
            <p className="hint">{t.removeKeeps}</p>
          </Sheet>
        )}
        {checked &&
          (checked.some((f) => f.errors.length) ? (
            <Problems files={checked} onClose={closeAll} />
          ) : (
            <MarkdownPreview files={checked} current={{ bank, attempts }} onApply={apply} status={status} onCancel={closeAll} />
          ))}
      </section>

      <section className="group">
        <h2>{t.prepare}</h2>
        <div className="rows">
          <StarterRows />
        </div>
      </section>

      <section className="group">
        <div className="rows">
          <div className="row">
            <h3>{t.appearance}</h3>
            <Select
              label={t.appearance}
              options={[
                ['system', t.system],
                ['light', t.light],
                ['dark', t.dark],
              ]}
              value={props.theme ?? 'system'}
              onChange={(value) => props.onTheme(value === 'system' ? null : value)}
            />
          </div>
          <div className="row">
            <h3>{t.appLanguage}</h3>
            <Select
              label={t.appLanguage}
              options={[
                ['system', t.system],
                ['zh', '中文'],
                ['en', 'English'],
              ]}
              value={props.settings.uiLang ?? 'system'}
              onChange={(value) => {
                // 訊息是用原本的語言寫的
                setMessage(null)
                props.onSettings({ uiLang: value === 'system' ? null : value })
              }}
            />
          </div>
        </div>
      </section>

      <section className="group">
        <h2>{t.backupAndExport}</h2>
        <p className="group-lead">
          {t.deviceOnly}
          <strong>{t.deviceOnlyStrong}</strong>
          {t.stop}
        </p>
        <div className="rows">
          <div className="row">
            <div>
              <h3>{t.backup}</h3>
              <p>{t.lastBackup(lastBackupText)}</p>
            </div>
            <button className="primary" disabled={empty} onClick={() => void backUp()}>
              {t.backUpNow}
            </button>
          </div>
          {persisted !== undefined && (
            <div className="row">
              <div>
                <h3>{t.persistence}</h3>
                <p>
                  {persisted ? t.persisted : t.notPersisted}
                </p>
              </div>
            </div>
          )}
        </div>
        <p className="hint">{t.backupHint}</p>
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
            {t.clearAll}
          </button>
        </div>
        <p className="hint">{t.clearHint}</p>
        {clearing && (
          <Sheet
            title={t.clearTitle}
            onClose={closeAll}
            actions={
              <>
                <button className="secondary" onClick={closeAll}>
                  {t.cancel}
                </button>
                <button className="primary danger" onClick={() => void clear()}>
                  {t.confirmClear}
                </button>
              </>
            }
          >
            {status}
            <p>
              {t.willDelete}
              <strong>{t.willDeleteStrong}</strong>
              {t.colon}
            </p>
            <ul className="plain">
              <li>{t.clearBank(bank?.questions.length ?? 0)}</li>
              <li>{t.clearHistory(attempts.length)}</li>
              <li>{t.clearSettings}</li>
            </ul>
            <p className="hint">{t.notAffected}</p>
            {/* 備份完還是要決定清不清空，所以不跟取消、清空放在一起 */}
            <div className="rows">
              <div className="row">
                <div>
                  <h3>{t.backup}</h3>
                  <p>{t.lastBackup(lastBackupText)}</p>
                </div>
                {!empty && (
                  <button className="secondary" onClick={() => void backUp()}>
                    {t.backUpFirst}
                  </button>
                )}
              </div>
            </div>
          </Sheet>
        )}
      </section>
    </>
  )
}

/** 同一種錯誤先列出這麼多處，其他的收起來 */
const SHOWN_PLACES = 3

function Problems({ files, onClose }: { files: CheckedFile[]; onClose: () => void }) {
  const t = useT()
  const place = ({ line, subject }: ErrorGroup['places'][number]) =>
    subject ? `${t.line(line)}${t.colon}${t.lang === 'en' ? ' ' : ''}${subject[t.lang]}` : t.line(line)
  const errors = files.flatMap((f) =>
    groupErrors(f.errors).map((g) => `- ${g.message[t.lang]}\n${g.places.map((p) => `  - ${f.name} ${place(p)}`).join('\n')}`),
  )
  return (
    <Sheet
      title={t.checkTitle}
      onClose={onClose}
      actions={
        <>
          <button className="secondary" onClick={onClose}>
            {t.close}
          </button>
          <CopyButton className="primary" label={t.copyFix} text={fixPrompt(t.lang, errors.join('\n'))} />
        </>
      }
    >
      <p>{t.checkLead}</p>
      {files.map((file, i) => (
        <section key={i} className="checked">
          <h2>{file.name}</h2>
          <p className="hint">{file.errors.length ? t.fileProblems(file.errors.length) : t.fileOk(file.questions.length)}</p>
          {file.errors.length > 0 && (
            <ul>
              {groupErrors(file.errors).map(({ message, places }) => {
                const list = (some: typeof places) => some.map((p, i) => <small key={i}>{place(p)}</small>)
                return (
                  <li key={message.zh}>
                    {message[t.lang]}
                    {list(places.slice(0, SHOWN_PLACES))}
                    {places.length > SHOWN_PLACES && (
                      <details>
                        <summary>{t.morePlaces(places.length - SHOWN_PLACES)}</summary>
                        {list(places.slice(SHOWN_PLACES))}
                      </details>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      ))}
    </Sheet>
  )
}

function MarkdownPreview(props: {
  files: CheckedFile[]
  current: { bank: Bank | null; attempts: Attempt[] }
  status: ReactNode
  onApply: (plan: ImportPlan) => void
  onCancel: () => void
}) {
  const t = useT()
  const { files, current } = props
  const [asNew, setAsNew] = useState<ReadonlySet<string>>(new Set())
  const { plan, merged } = useMemo(() => {
    const result = mergeMarkdown(current.bank, files, asNew, new Date())
    return { plan: planImport(current, result.bank), merged: result.files }
  }, [current.bank, current.attempts, files, asNew])
  const toggle = (name: string) => {
    const next = new Set(asNew)
    if (!next.delete(name)) next.add(name)
    setAsNew(next)
  }
  return (
    <Preview plan={plan} onApply={props.onApply} status={props.status} onCancel={props.onCancel}>
      <div className="rows">
        {merged.map((file, i) => (
          <div className="row" key={i}>
            <div>
              <h3>{file.name}</h3>
              <p>{[t.count(file.count), file.updates ? t.updatesBank(file.updates.label) : t.newBank].join(t.dot)}</p>
              {file.unlabeled > 0 && <p>{t.unlabeled(file.unlabeled)}</p>}
              {file.oneLanguage > 0 && <p>{t.oneLanguage(file.oneLanguage)}</p>}
            </div>
            {file.canUpdate && (
              <button className="secondary" onClick={() => toggle(file.name)}>
                {file.updates ? t.makeNew : t.makeUpdate}
              </button>
            )}
          </div>
        ))}
      </div>
    </Preview>
  )
}

function Preview(props: {
  plan: ImportPlan
  status: ReactNode
  onApply: (plan: ImportPlan) => void
  onCancel: () => void
  children?: ReactNode
}) {
  const t = useT()
  const { bank, diff, olderBank, newAttempts, knownAttempts, restoreSettings } = props.plan
  const changes = diff.added.length + diff.changed.length + diff.removed.length
  const nothing = changes === 0 && newAttempts.length === 0
  return (
    <Sheet
      title={t.previewTitle}
      onClose={props.onCancel}
      actions={
        <>
          <button className="secondary" onClick={props.onCancel}>
            {nothing ? t.close : t.cancel}
          </button>
          {!nothing && (
            <button className="primary" onClick={() => props.onApply(props.plan)}>
              {t.apply}
            </button>
          )}
        </>
      }
    >
      {props.status}
      {props.children}
      {olderBank && (
        <p className="alert">
          {bank ? t.olderBank : t.olderBackup}
        </p>
      )}
      {nothing ? (
        <p>{t.nothingNew}</p>
      ) : (
        <>
          <Changes label={t.added} questions={diff.added} />
          <Changes label={t.changed} questions={diff.changed} />
          <Changes label={t.removed} questions={diff.removed} hint={t.removedHint} />
          {newAttempts.length > 0 && <p>{t.newRecords(newAttempts.length)}</p>}
        </>
      )}
      {knownAttempts > 0 && <p className="hint">{t.knownRecords(knownAttempts)}</p>}
      {restoreSettings?.settings && <p>{t.restoresSettings}</p>}
    </Sheet>
  )
}

function Changes(props: { label: (n: number) => string; questions: Question[]; hint?: string }) {
  const { lang } = useT()
  if (!props.questions.length) return null
  return (
    <details>
      <summary>
        {props.label(props.questions.length)}
      </summary>
      {props.hint && <p className="hint">{props.hint}</p>}
      <ul className="plain">
        {props.questions.map((q) => (
          <li key={q.id}>
            <Inline text={q.title[lang]} /> <small>{q.id}</small>
          </li>
        ))}
      </ul>
    </details>
  )
}
