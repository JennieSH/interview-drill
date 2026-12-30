import { useEffect, useState } from 'react'

const GRANTED = 'interview-drill:persistence-granted'

async function requestPersistence() {
  const granted = (await navigator.storage?.persist?.()) ?? false
  if (granted) dispatchEvent(new Event(GRANTED))
}

/**
 * 請瀏覽器不要自動清掉資料。放在最外層元件，只呼叫一次。
 * 剛安裝時第一次常被拒絕，所以沒通過就在使用者點擊時再試，通過後停止。
 */
export function useAutoPersistence() {
  useEffect(() => {
    const request = () => void requestPersistence().catch(() => {})
    const stop = () => removeEventListener('click', request)
    addEventListener('click', request)
    addEventListener(GRANTED, stop)
    request()
    return () => {
      stop()
      removeEventListener(GRANTED, stop)
    }
  }, [])
}

/** 設定頁顯示用。undefined 代表還在查詢。 */
export function usePersisted() {
  const [persisted, setPersisted] = useState<boolean>()
  useEffect(() => {
    const onGranted = () => setPersisted(true)
    addEventListener(GRANTED, onGranted)
    // 查詢期間可能剛好通過，不能用較舊的結果蓋掉
    const show = (value: boolean) => setPersisted((now) => now || value)
    Promise.resolve(navigator.storage?.persisted?.() ?? false).then(show, () => show(false))
    return () => removeEventListener(GRANTED, onGranted)
  }, [])
  return persisted
}
