import { LEVELS, type Level } from '../lib/select.ts'
import { LEVEL_LABEL } from './ui.tsx'

type Counts = Record<Level, number>

/** 熟練度比例。沒練過的部分留空，所以條越滿代表練過越多。 */
const LevelBar = ({ counts }: { counts: Counts }) => (
  <span className="bar" aria-hidden="true">
    {LEVELS.map(
      (l) => counts[l] > 0 && <i key={l} data-level={l} style={{ flexGrow: counts[l] }} />,
    )}
  </span>
)

/** 色條加上文字說明。顏色對比不夠，不能只放色條。 */
export const LevelOverview = ({ counts, levels = LEVELS }: { counts: Counts; levels?: Level[] }) => (
  <>
    <LevelBar counts={counts} />
    <ul className="legend">
      {levels.map((level) => (
        <li key={level} data-level={level}>
          {LEVEL_LABEL[level]} <b>{counts[level]}</b>
        </li>
      ))}
    </ul>
  </>
)

/** 四種熟練度的題數，點選來篩選，再點一次取消。 */
export function LevelStats(props: {
  counts: Counts
  selected: Level | null
  onSelect: (level: Level | null) => void
}) {
  const { counts, selected, onSelect } = props
  return (
    <div className="stats" role="group" aria-label="熟練度">
      {LEVELS.map((level) => (
        <button
          key={level}
          data-level={level}
          aria-pressed={selected === level}
          onClick={() => onSelect(selected === level ? null : level)}
        >
          <b>{counts[level]}</b>
          <span>{LEVEL_LABEL[level]}</span>
        </button>
      ))}
    </div>
  )
}
