import { useState } from 'react'
import { saveFile } from '../lib/backup.ts'
import { useT } from '../lib/i18n.ts'
import { convertPrompt, template } from '../lib/starter.ts'

export function CopyButton({ label, text, className = 'secondary' }: { label: string; text: string; className?: string }) {
  const t = useT()
  const [result, setResult] = useState<'copied' | 'copyFailed' | null>(null)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setResult('copied')
    } catch {
      setResult('copyFailed')
    }
    setTimeout(() => setResult(null), 3000)
  }
  return (
    <button className={className} aria-live="polite" onClick={() => void copy()}>
      {result ? t[result] : label}
    </button>
  )
}

/** 準備題庫檔的兩個起點：自己填範本，或請 AI 整理 */
export function StarterRows() {
  const t = useT()
  return (
    <>
      <div className="row">
        <div>
          <h3>{t.template}</h3>
          <p>{t.templateHelp}</p>
        </div>
        <button
          className="secondary"
          onClick={() => {
            // 分享失敗時沒有東西會遺失，再按一次就好
            saveFile('interview-questions.md', template(t.lang)).catch(() => {})
          }}
        >
          {t.download}
        </button>
      </div>
      <div className="row">
        <div>
          <h3>{t.prompt}</h3>
          <p>{t.promptHelp}</p>
        </div>
        <CopyButton label={t.copy} text={convertPrompt(t.lang)} />
      </div>
    </>
  )
}
