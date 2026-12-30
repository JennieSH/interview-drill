import { useLayoutEffect, useRef, type ReactNode } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { useT } from '../lib/i18n.ts'
import { htmlLang } from '../lib/language.ts'
import type { Block, Lang, Question } from '../types.ts'

const plugins = [remarkGfm]

/** 題目標題只需要行內格式，例如 `useEffect`。 */
export const Inline = ({ text }: { text: string }) => (
  <Markdown allowedElements={['code', 'strong', 'em']} unwrapDisallowed>
    {text}
  </Markdown>
)

export const Prose = ({ md }: { md: string }) => (
  <div className="prose">
    <Markdown
      remarkPlugins={plugins}
      components={{
        table: ({ node: _, ...props }) => (
          <div className="scroll">
            <table {...props} />
          </div>
        ),
        // 原稿裡的相對連結指向其他 Markdown 檔，網站上打不開，只顯示文字
        a: ({ node: _, href, children }) =>
          href?.startsWith('http') ? (
            <a href={href} target="_blank" rel="noreferrer">
              {children}
            </a>
          ) : (
            <>{children}</>
          ),
      }}
    >
      {md}
    </Markdown>
  </div>
)

export function Answer({ blocks, lang }: { blocks: Block[]; lang: Lang }) {
  const t = useT()
  const notes = blocks.filter((b) => b.type === 'note')
  return (
    <>
      <div lang={htmlLang(lang)}>
        {blocks.map((b, i) => (b.type === lang || b.type === 'both') && <Prose key={i} md={b.md} />)}
      </div>
      {notes.length > 0 && (
        <aside className="note">
          <h3>{t.notes}</h3>
          {notes.map((b, i) => (
            <Prose key={i} md={b.md} />
          ))}
        </aside>
      )}
    </>
  )
}

export function Tags({ question }: { question: Question }) {
  const { tags } = useT()
  return (
    <>
      {question.priority && <span className="tag">{tags.priority}</span>}
      {question.pending && <span className="tag tag-pending">{tags.pending}</span>}
    </>
  )
}

/** 手機從底部出現、電腦置中的面板。按 Esc、按外面或取消都會關閉。 */
export function Sheet(props: { title: string; actions: ReactNode; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useRef<HTMLHeadingElement>(null)

  useLayoutEffect(() => {
    const element = dialog.current!
    element.showModal()
    // 焦點先放在標題，不要一打開就停在按鈕上
    title.current?.focus()
    return () => element.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="sheet"
      aria-labelledby="sheet-title"
      onClose={() => {
        // 重新掛載時也會觸發，所以要確認真的關了
        if (dialog.current && !dialog.current.open) props.onClose()
      }}
      onClick={(e) => e.target === e.currentTarget && props.onClose()}
    >
      <div className="sheet-body">
        <h1 id="sheet-title" ref={title} tabIndex={-1}>
          {props.title}
        </h1>
        {props.children}
      </div>
      <div className="sheet-actions">{props.actions}</div>
    </dialog>
  )
}

export function Choice<T extends string | number>(props: {
  label: string
  options: [T, string][]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div className="choice" role="group" aria-label={props.label}>
      {props.options.map(([value, text]) => (
        <button key={value} aria-pressed={value === props.value} onClick={() => props.onChange(value)}>
          {text}
        </button>
      ))}
    </div>
  )
}
