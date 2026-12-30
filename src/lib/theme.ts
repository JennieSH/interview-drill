import { useEffect, useState } from 'react'

import type { Theme } from '../types.ts'

/** index.html 裡有一段程式會先讀這個值，避免開啟時閃一下，改名稱時要一起改 */
const KEY = 'interview-drill-theme'
/** 要和 style.css 的 --bg 一致 */
const BAR_COLOR: Record<Theme, string> = { light: '#f7f7f8', dark: '#111214' }

function load(): Theme | null {
  try {
    const saved = localStorage.getItem(KEY)
    return saved === 'light' || saved === 'dark' ? saved : null
  } catch {
    return null
  }
}

/** 沒切換過就跟著系統。切回和系統一樣時清掉選擇，之後繼續跟著系統。 */
export function useTheme() {
  const [chosen, setChosen] = useState(load)
  const [system, setSystem] = useState<Theme>(() => (query().matches ? 'dark' : 'light'))
  const theme = chosen ?? system

  useEffect(() => {
    const media = query()
    const onChange = () => setSystem(media.matches ? 'dark' : 'light')
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    if (chosen) document.documentElement.dataset.theme = chosen
    else delete document.documentElement.dataset.theme
    for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
      meta.content = BAR_COLOR[chosen ?? (meta.media.includes('dark') ? 'dark' : 'light')]
    }
  }, [chosen])

  /** null 代表跟著系統 */
  const choose = (choice: Theme | null) => {
    setChosen(choice)
    try {
      if (choice) localStorage.setItem(KEY, choice)
      else localStorage.removeItem(KEY)
    } catch {
      // 存不了只會讓下次回到系統設定
    }
  }
  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    choose(next === system ? null : next)
  }
  return [theme, toggle, chosen, choose] as const
}

const query = () => matchMedia('(prefers-color-scheme: dark)')
