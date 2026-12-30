import type { DriftKind } from '../../../utils/drift-kind'
import type { Types } from '../../types'
import { css, cx } from '@likec4/styles/css'
import { useIsComparingLayouts } from '../../../context/ComparingLayoutsContext'
import { driftKind } from '../../../utils/drift-kind'

export type EdgeDriftsProps = {
  edgeProps: Types.EdgeProps
  svgPath: string
}

const driftPath = css({
  pointerEvents: 'none',
  fill: 'none',
  strokeWidth: {
    base: '[8px]',
    _whenHovered: '[12px]',
  },
  strokeOpacity: '0.5',
})

// the color of what the drift is, as a list of drifts shows it
const driftStroke: Record<DriftKind, string> = {
  added: css({ stroke: 'likec4.diff.added' }),
  removed: css({ stroke: 'likec4.diff.removed' }),
  changed: css({ stroke: 'likec4.diff.modified' }),
}

/**
 * Marks an edge that drifted, while the layouts are compared: a wide line under its path,
 * in the color of what the drift is (see `driftKind`)
 */
export function EdgeDrifts({
  edgeProps: { data },
  svgPath,
}: EdgeDriftsProps) {
  const isComparing = useIsComparingLayouts()
  const drifts = data.drifts
  if (!isComparing || !drifts || drifts.length === 0) {
    return null
  }

  return (
    <path
      className={cx('react-flow__edge-path', driftPath, driftStroke[driftKind(drifts)])}
      d={svgPath}
      strokeLinecap="round"
    />
  )
}
