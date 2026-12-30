import type { BaseNodePropsWithData } from '../../../base'
import type { RelationshipsBrowserTypes } from '../_types'
import { Handle, Position } from '@xyflow/react'
import {
  type ElementTagsProps,
  CompoundDetailsButton,
  CompoundNodeContainer,
  CompoundTitle,
  ElementData,
  ElementDetailsButton,
  ElementNodeContainer,
  ElementShape,
  ElementTags as ElementTagsPrimitive,
} from '../../../base-primitives'
import { useEnabledFeatures } from '../../../context/DiagramFeatures'
import { useCallbackRef } from '../../../hooks'
import { useDiagram } from '../../../hooks/useDiagram'
import { useNodeDetail } from '../NodeDetailContext'
import { portTop } from '../ports'
import { ElementActions } from './ElementActions'

function ElementTags(props: ElementTagsProps) {
  const diagram = useDiagram()

  return (
    <ElementTagsPrimitive
      onTagClick={useCallbackRef((tag) => {
        diagram.openSearch(tag)
      })}
      {...props}
    />
  )
}

const ElementDetailsButtonWithHandler = (
  props: RelationshipsBrowserTypes.NodeProps<'element' | 'compound'>,
) => {
  const diagram = useDiagram()

  return (
    <ElementDetailsButton
      {...props}
      onClick={e => {
        e.stopPropagation()
        diagram.openNodeDetails({ type: 'element', element: props.data.fqn })
      }}
    />
  )
}

export function ElementNode(props: RelationshipsBrowserTypes.NodeProps<'element'>) {
  const { enableElementTags } = useEnabledFeatures()
  const detail = useNodeDetail()
  if (detail === 'title') {
    return (
      <ElementNodeContainer key={props.id} nodeProps={props}>
        <ElementShape {...props} />
        <ElementData data={{ ...props.data, technology: null, description: null }} />
        <ElementPorts {...props} />
      </ElementNodeContainer>
    )
  }
  const isStatic = detail === 'static'
  return (
    <ElementNodeContainer key={props.id} {...!isStatic && { layoutId: props.id }} nodeProps={props}>
      <ElementShape {...props} />
      <ElementData {...props} />
      {enableElementTags && <ElementTags {...props} />}
      <ElementDetailsButtonWithHandler {...props} />
      <ElementActions {...props} />
      <ElementPorts {...props} />
    </ElementNodeContainer>
  )
}

export function CompoundNode(props: RelationshipsBrowserTypes.NodeProps<'compound'>) {
  const diagram = useDiagram()
  const isStatic = useNodeDetail() !== 'full'
  return (
    <CompoundNodeContainer key={props.id} {...!isStatic && { layoutId: props.id }} nodeProps={props}>
      <CompoundTitle {...props} />
      <CompoundDetailsButton
        {...props}
        onClick={e => {
          e.stopPropagation()
          diagram.openNodeDetails({ type: 'element', element: props.data.fqn })
        }} />
      <CompoundPorts {...props} />
    </CompoundNodeContainer>
  )
}

type ElementPortsProps = BaseNodePropsWithData<
  Pick<
    RelationshipsBrowserTypes.ElementNodeData,
    | 'ports'
    | 'height'
  >
>

export const ElementPorts = ({ data: { ports, height: layoutHeight }, height = layoutHeight }: ElementPortsProps) => {
  return (
    <>
      {ports.in.map((id, i) => (
        <Handle
          key={id}
          id={id}
          type="target"
          position={Position.Left}
          style={{
            visibility: 'hidden',
            top: `${portTop('element', height, i, ports.in.length)}px`,
          }} />
      ))}
      {ports.out.map((id, i) => (
        <Handle
          key={id}
          id={id}
          type="source"
          position={Position.Right}
          style={{
            visibility: 'hidden',
            top: `${portTop('element', height, i, ports.out.length)}px`,
          }} />
      ))}
    </>
  )
}
type CompoundPortsProps = BaseNodePropsWithData<
  Pick<
    RelationshipsBrowserTypes.CompoundNodeData,
    'ports'
  >
>

export const CompoundPorts = ({ data: { ports }, height = 0 }: CompoundPortsProps) => (
  <>
    {ports.in.map((id, i) => (
      <Handle
        key={id}
        id={id}
        type="target"
        position={Position.Left}
        style={{
          visibility: 'hidden',
          top: `${portTop('compound', height, i, ports.in.length)}px`,
        }} />
    ))}
    {ports.out.map((id, i) => (
      <Handle
        key={id}
        id={id}
        type="source"
        position={Position.Right}
        style={{
          visibility: 'hidden',
          top: `${portTop('compound', height, i, ports.out.length)}px`,
        }} />
    ))}
  </>
)
