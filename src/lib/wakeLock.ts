import { useEffect } from 'react'

/** 最多維持這麼久，忘記關掉時才不會一直耗電 */
const MAX_MS = 5 * 60 * 1000

/** 開口回答時不會碰螢幕，這段期間不要讓手機自動鎖定。不支援或被拒絕時略過。 */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let ended = false
    const request = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const next = await navigator.wakeLock.request('screen')
        if (ended) void next.release()
        else lock = next
      } catch {
        // 例如低耗電模式，不影響練習
      }
    }
    void request()
    // 切到背景時系統會自動釋放，回來要重新取得
    document.addEventListener('visibilitychange', request)
    const stop = () => {
      ended = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', request)
      void lock?.release()
      lock = null
    }
    const timer = setTimeout(stop, MAX_MS)
    return stop
  }, [active])
}
