import { useEffect, useRef, useState } from 'react'
import { useT } from '../lib/i18n.ts'

export const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

export const elapsedSeconds = (startedAt: number, now: number) =>
  Math.floor(Math.max(0, now - startedAt) / 1000)

/** 用開始時間計算，手機鎖定或切到別的 App 再回來，時間還是對的。 */
export function Timer(props: { startedAt: number; seconds: number; onOver: () => void }) {
  const { startedAt, seconds } = props
  const t = useT()
  const [now, setNow] = useState(startedAt)
  const onOver = useRef(props.onOver)

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [])

  const elapsed = elapsedSeconds(startedAt, now)
  const over = elapsed >= seconds
  useEffect(() => {
    if (over) onOver.current()
  }, [over])

  return (
    <div className="timer" data-over={over}>
      <span role="timer">
        {over ? `+${formatTime(elapsed - seconds)}` : formatTime(seconds - elapsed)}
      </span>
      <progress max={seconds} value={Math.min(elapsed, seconds)} aria-hidden="true" />
      <p role="status">{over ? t.timeUp : ''}</p>
    </div>
  )
}
