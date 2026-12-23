import { useState } from 'react'
import type { Lang } from '../types.ts'

export interface Settings {
  lang: Lang
  /** 倒數秒數，0 代表關閉 */
  seconds: 0 | 60 | 120
  /** 一輪的題數，0 代表不限 */
  size: 0 | 5 | 10
  /** 時間到時播放提示音 */
  sound: boolean
  priorityOnly: boolean
  /** 選取的分類；空的代表全部 */
  categories: string[]
}

// 改預設值時把版本加一，已存過設定的瀏覽器才會套用新的預設
const KEY = 'interview-drill-settings-2'
const DEFAULTS: Settings = { lang: 'zh', seconds: 0, size: 5, sound: false, priorityOnly: false, categories: [] }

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
  return [settings, update] as const
}
