import { LEVELS, type Level } from '../lib/select.ts'
import { LEVEL_LABEL } from './ui.tsx'

type Counts = Record<Level, number>

/** 熟練度比例。沒練過的部分留空，所以條越滿代表練過越多。 */
export const LevelBar = ({ counts }: { counts: Counts }) => (
  <span className="bar" aria-hidden="true">
    {(['good', 'ok', 'again', 'new'] as const).map(
      (l) => counts[l] > 0 && <i key={l} data-level={l} style={{ flexGrow: counts[l] }} />,
    )}
  </span>
)

/** 四種熟練度的題數。有傳 onSelect 時可以點選來篩選，再點一次取消。 */
export function LevelStats(props: {
  counts: Counts
  selected?: Level | null
  onSelect?: (level: Level | null) => void
}) {
  const { counts, selected, onSelect } = props
  return (
    <div className="stats" role="group" aria-label="熟練度">
      {LEVELS.map((level) => {
        const content = (
          <>
            <b>{counts[level]}</b>
            <span>{LEVEL_LABEL[level]}</span>
          </>
        )
        return onSelect ? (
          <button
            key={level}
            data-level={level}
            aria-pressed={selected === level}
            onClick={() => onSelect(selected === level ? null : level)}
          >
            {content}
          </button>
        ) : (
          <div key={level} data-level={level}>
            {content}
          </div>
        )
      })}
    </div>
  )
}
