import type { Types } from '../../types'
import { Box } from '@likec4/styles/jsx'
import { useIsComparingLayouts } from '../../../context/ComparingLayoutsContext'
import { driftKind } from '../../../utils/drift-kind'

export type NodeDriftsProps = {
  nodeProps: Types.NodeProps
}

/**
 * Marks a node that drifted, while the layouts are compared: a dashed frame around its shape,
 * in the color of what the drift is (added, removed, or changed: see `driftKind`), as a list of drifts shows it.
 * A compound node frames itself by this mark (see `compoundHasDrifts`)
 */
export function NodeDrifts({ nodeProps: { data } }: NodeDriftsProps) {
  const isComparing = useIsComparingLayouts()
  const drifts = data.drifts
  if (!isComparing || !drifts || drifts.length === 0) {
    return null
  }
  return (
    <Box
      className="likec4-node-drifts"
      data-drift-kind={driftKind(drifts)}
      css={{
        display: 'contents',

        '& + .likec4-element-shape': {
          outlineColor: 'likec4.diff.modified',
          outlineWidth: '[4px]',
          outlineStyle: 'dashed',
          outlineOffset: '1.5',
        },
        '&[data-drift-kind=added] + .likec4-element-shape': {
          outlineColor: 'likec4.diff.added',
        },
        '&[data-drift-kind=removed] + .likec4-element-shape': {
          outlineColor: 'likec4.diff.removed',
        },
      }}
    ></Box>
  )
}
