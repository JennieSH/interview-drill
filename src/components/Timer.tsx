import { useEffect, useState } from 'react'

const format = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

/** 用開始時間計算，手機鎖定或切到別的 App 再回來，時間還是對的。 */
export function Timer({ startedAt, seconds }: { startedAt: number; seconds: number }) {
  const [now, setNow] = useState(startedAt)
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [])

  const elapsed = Math.floor(Math.max(0, now - startedAt) / 1000)
  const over = elapsed >= seconds
  return (
    <div className="timer" data-over={over}>
      <span role="timer">{over ? `+${format(elapsed - seconds)}` : format(seconds - elapsed)}</span>
      <progress max={seconds} value={Math.min(elapsed, seconds)} aria-hidden="true" />
      <p role="status">{over ? '時間到，把這句話講完。' : ''}</p>
    </div>
  )
}
