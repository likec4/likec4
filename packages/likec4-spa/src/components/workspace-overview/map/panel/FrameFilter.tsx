import type { ProjectsMapTypes } from '../types'
import { ActionIcon, Checkbox, Group } from '@mantine/core'
import { IconFocusCentered } from '@tabler/icons-react'
import { useMapDispatch } from '../MapContext'

/**
 * Frames as a tree. A checked frame is shown. Its projects and edges hide with it.
 */
export function FrameFilter({ nodes, hiddenGroups }: {
  nodes: ReadonlyArray<ProjectsMapTypes.Node>
  hiddenGroups: ReadonlyArray<string>
}) {
  const dispatch = useMapDispatch()
  const frames = nodes.filter((node): node is ProjectsMapTypes.GroupNode => node.type === 'project-group')

  return (
    <>
      {frames.map(frame => (
        <Group key={frame.id} gap={4} wrap="nowrap" pl={frame.data.depth * 12}>
          <Checkbox
            size="xs"
            label={frame.data.title}
            checked={!hiddenGroups.includes(frame.id)}
            onChange={() => dispatch({ type: 'group.toggle', frameId: frame.id })}
          />
          <ActionIcon
            size="xs"
            variant="subtle"
            aria-label={`Show only ${frame.data.title}`}
            onClick={() => dispatch({ type: 'frame.focus', frameId: frame.id })}
          >
            <IconFocusCentered size={12} />
          </ActionIcon>
        </Group>
      ))}
    </>
  )
}
