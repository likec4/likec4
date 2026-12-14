import type { MouseEvent } from 'react'
import type { ProjectsMapTypes } from './types'
import {
  CompoundActionButton,
  CompoundNodeContainer,
  CompoundTitle,
  DefaultHandles,
  ElementActionButtons,
  ElementData,
  ElementNodeContainer,
  ElementShape,
} from '@likec4/diagram/custom'
import { useCallbackRef } from '@mantine/hooks'
import { IconFocusCentered, IconZoomScan } from '@tabler/icons-react'
import { HubCounts } from './HubCounts'
import { useMapDispatch } from './MapContext'

export function ProjectNode(props: ProjectsMapTypes.NodeProps<'project'>) {
  const dispatch = useMapDispatch()

  const navigateTo = useCallbackRef((e: MouseEvent) => {
    e.stopPropagation()
    dispatch({ type: 'node.navigate', nodeId: props.id })
  })

  const focus = useCallbackRef((e: MouseEvent) => {
    e.stopPropagation()
    dispatch({ type: 'project.focus', nodeId: props.id })
  })

  return (
    <ElementNodeContainer
      key={props.id}
      layout
      nodeProps={props}
    >
      <ElementShape {...props} />
      <ElementData {...props} />
      <HubCounts color={props.data.color} fanIn={props.data.fanIn} fanOut={props.data.fanOut} />
      <ElementActionButtons
        {...props}
        buttons={[
          {
            key: 'focus',
            ariaLabel: 'Highlight connected projects',
            icon: <IconFocusCentered />,
            onClick: focus,
          },
          {
            key: 'navigate',
            icon: <IconZoomScan />,
            onClick: navigateTo,
          },
        ]} />
      <DefaultHandles />
    </ElementNodeContainer>
  )
}

export function GroupNode(props: ProjectsMapTypes.NodeProps<'project-group'>) {
  const dispatch = useMapDispatch()

  const showOnlyThis = useCallbackRef((e: MouseEvent) => {
    e.stopPropagation()
    dispatch({ type: 'frame.focus', frameId: props.id })
  })

  return (
    <CompoundNodeContainer nodeProps={props}>
      <CompoundTitle {...props} aria-hidden />
      <CompoundActionButton
        {...props}
        icon={<IconFocusCentered />}
        ariaLabel="Show only this frame"
        onClick={showOnlyThis}
      />
    </CompoundNodeContainer>
  )
}
