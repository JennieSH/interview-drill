import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'

/** 下拉選單。焦點一直留在按鈕上，用方向鍵移動、Enter 或空白鍵選取、Esc 關閉。 */
export function Select<T extends string>(props: {
  label: string
  options: [value: T, text: string][]
  value: T
  onChange: (value: T) => void
}) {
  const { options, value } = props
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const chosen = Math.max(0, options.findIndex(([v]) => v === value))

  useEffect(() => {
    if (!open) return
    // iPhone 點按鈕時不會取得焦點，所以不能只靠 blur 關閉
    const onDown = (e: Event) => !root.current?.contains(e.target as Node) && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  useEffect(() => {
    if (open) document.getElementById(`${id}-${active}`)?.scrollIntoView?.({ block: 'nearest' })
  }, [open, active, id])

  const show = () => {
    setActive(chosen)
    setOpen(true)
  }
  const choose = (index: number) => {
    setOpen(false)
    if (options[index]![0] !== value) props.onChange(options[index]![0])
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Tab') return setOpen(false)
    const last = options.length - 1
    const target = {
      ArrowDown: Math.min(active + 1, last),
      ArrowUp: Math.max(active - 1, 0),
      Home: 0,
      End: last,
    }[e.key]
    if (target !== undefined) open ? setActive(target) : show()
    else if (e.key === 'Enter' || e.key === ' ') open ? choose(active) : show()
    else if (e.key === 'Escape' && open) setOpen(false)
    else return
    e.preventDefault()
  }

  return (
    <div className="select" ref={root}>
      <button
        type="button"
        role="combobox"
        aria-label={props.label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
      >
        <span>{options[chosen]?.[1]}</span>
      </button>
      {open && (
        <ul id={`${id}-list`} role="listbox" aria-label={props.label}>
          {options.map(([v, text], i) => (
            <li
              key={v}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === chosen}
              data-active={i === active}
              // 不要讓按鈕失去焦點，否則選單會在點到之前就關閉
              onMouseDown={(e) => e.preventDefault()}
              onMouseMove={() => setActive(i)}
              onClick={() => choose(i)}
            >
              {text}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
