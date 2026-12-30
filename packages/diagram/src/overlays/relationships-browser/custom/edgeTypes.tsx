import type { RelationshipsBrowserTypes } from '../_types'
import {
  EdgeContainer,
  EdgeLabelContainer,
  EdgePath,
  memoEdge,
} from '../../../base-primitives'
import { edgePathThroughLabel } from '../../../utils/edge-path-through-label'
import { useColoredEdge } from './edge-color'
import { RelationshipEdgeLabel } from './RelationshipEdgeLabel'

export const RelationshipEdge = memoEdge<RelationshipsBrowserTypes.EdgeProps>((props) => {
  const { relations, existsInCurrentView, labelBBox } = props.data
  const edgeProps = useColoredEdge(props)
  // the label is placed by the layout, the edge goes through it
  const [svgPath, labelPosition] = edgePathThroughLabel(props, labelBBox)

  const isThick = relations.length > 1 || !existsInCurrentView

  return (
    <EdgeContainer {...edgeProps}>
      <EdgePath
        edgeProps={edgeProps}
        svgPath={svgPath}
        {...isThick && {
          strokeWidth: 5,
        }}
      />
      <EdgeLabelContainer
        edgeProps={edgeProps}
        labelPosition={labelPosition}
        {...!labelBBox && {
          style: {
            maxWidth: Math.min(Math.abs(props.targetX - props.sourceX - 70), 250),
          },
        }}
      >
        <RelationshipEdgeLabel edgeProps={edgeProps} />
      </EdgeLabelContainer>
    </EdgeContainer>
  )
})
