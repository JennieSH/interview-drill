import { useState } from 'react'
import type { Settings } from '../types.ts'

export type { Settings }

// 改預設值時把版本加一，已存過設定的瀏覽器才會套用新的預設
const KEY = 'interview-drill-settings-2'
const OLD_KEY = 'interview-drill-settings'
export const DEFAULTS: Settings = { lang: 'zh', seconds: 0, size: 5, sound: false, priorityOnly: false, categories: [] }

function load(): Settings {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return DEFAULTS
  }
}

export function useSettings() {
  const [settings, setSettings] = useState(load)
  const update = (change: Partial<Settings>) => {
    const next = { ...settings, ...change }
    setSettings(next)
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      // 存不了只會讓下次回到預設值，不影響練習
    }
  }
  /** 回到第一次使用的狀態。只刪自己的 key，同網域的其他專案也在用 localStorage。 */
  const reset = () => {
    setSettings(DEFAULTS)
    try {
      for (const key of [KEY, OLD_KEY]) localStorage.removeItem(key)
    } catch {
      // 讀不到 localStorage 時，本來就沒有存過設定
    }
  }
  return [settings, update, reset] as const
}
