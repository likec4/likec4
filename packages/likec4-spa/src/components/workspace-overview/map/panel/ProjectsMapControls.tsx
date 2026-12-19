import type { ProjectsOverviewLegend } from '@likec4/core'
import type { ProjectsOverviewExports } from 'likec4:projects-overview'
import type { OverviewBundle, OverviewFilter } from '../derive'
import type { ProjectsMapExportFormat } from '../exports'
import type { ProjectsMapTypes } from '../types'
import { useReactFlowStoreApi } from '@likec4/diagram/custom'
import { css } from '@likec4/styles/css'
import { Alert, Button, Group, Paper, Stack, Text } from '@mantine/core'
import { IconArrowLeft } from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import { BadgeLayerSelector } from '../BundleBadges'
import { visibleContentBounds } from '../derive'
import { useMapDispatch } from '../MapContext'
import { BundleList } from './BundleList'
import { ColorLegend } from './ColorLegend'
import { downloadText, exportOverviewAsImage } from './exportImage'
import { ExportMenu } from './ExportMenu'
import { FrameFilter } from './FrameFilter'
import { ProjectSearch } from './ProjectSearch'

const FILENAME = 'projects-overview'

const panel = css({
  position: 'absolute',
  top: '4',
  right: '4',
  zIndex: 'panel',
  width: '[300px]',
  maxHeight: '[calc(100% - 32px)]',
  overflowY: 'auto',
})

const section = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '2',
})

/**
 * Side panel with the reader's controls: frames, search, edge bundles, legend, reset and export.
 */
export function ProjectsMapControls({ exports, legend, filter, bundles, nodes, edges }: {
  exports: ProjectsOverviewExports
  legend: ProjectsOverviewLegend | undefined
  filter: OverviewFilter
  bundles: ReadonlyArray<OverviewBundle>
  nodes: ReadonlyArray<ProjectsMapTypes.Node>
  edges: ReadonlyArray<ProjectsMapTypes.Edge>
}) {
  const dispatch = useMapDispatch()
  const xystore = useReactFlowStoreApi<ProjectsMapTypes.Node, ProjectsMapTypes.Edge>()

  const focusedFrame = filter.focusFrame === null
    ? null
    : nodes.find(node => node.id === filter.focusFrame)
  const hasHighlight = filter.highlight !== null

  const [failedImageFormat, setFailedImageFormat] = useState<ProjectsMapExportFormat | null>(null)

  const onExport = (format: ProjectsMapExportFormat) => {
    setFailedImageFormat(null)
    switch (format) {
      case 'png':
      case 'jpg': {
        const domNode = xystore.getState().domNode
        const viewport = domNode?.querySelector<HTMLElement>('.react-flow__viewport')
        const badgeLayer = domNode?.querySelector<HTMLElement>(BadgeLayerSelector)
        const bounds = visibleContentBounds(nodes, edges)
        if (viewport && badgeLayer && bounds) {
          exportOverviewAsImage({
            viewport,
            badgeLayer,
            bounds,
            format: format === 'jpg' ? 'jpeg' : 'png',
            filename: FILENAME,
          }).catch(error => {
            console.error(`Failed to export the projects overview as ${format}`, { error })
            setFailedImageFormat(format)
          })
        }
        return
      }
      case 'drawio': {
        if (exports.drawioEditUrl) {
          window.open(exports.drawioEditUrl, '_blank', 'noopener,noreferrer')
        }
        return
      }
      case 'dot':
      case 'd2':
      case 'mmd':
      case 'puml': {
        const source = exports[format]
        if (source) {
          downloadText(source, `${FILENAME}.${format}`)
        }
        return
      }
    }
  }

  useEffect(() => {
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return
      }
      if (hasHighlight) {
        dispatch({ type: 'highlight.clear' })
      } else if (filter.focusFrame !== null) {
        dispatch({ type: 'frame.back' })
      }
    }
    window.addEventListener('keydown', onEscape)
    return () => window.removeEventListener('keydown', onEscape)
  }, [dispatch, hasHighlight, filter.focusFrame])

  return (
    <Paper shadow="md" withBorder p="sm" radius="md" className={panel}>
      <Stack gap="md">
        {focusedFrame && (
          <Group justify="space-between" wrap="nowrap">
            <Button
              size="xs"
              variant="subtle"
              leftSection={<IconArrowLeft size={14} />}
              onClick={() => dispatch({ type: 'frame.back' })}
            >
              All projects
            </Button>
            <Text size="xs" fw={600} truncate>{focusedFrame.data.title}</Text>
          </Group>
        )}
        <ProjectSearch nodes={nodes} />
        <div className={section}>
          <Text size="xs" fw={700} c="dimmed" tt="uppercase">Frames</Text>
          <FrameFilter nodes={nodes} hiddenGroups={filter.hiddenGroups} />
        </div>
        <div className={section}>
          <Text size="xs" fw={700} c="dimmed" tt="uppercase">Edge bundles</Text>
          <BundleList bundles={bundles} highlight={filter.highlight} />
        </div>
        {legend && (
          <div className={section}>
            <Text size="xs" fw={700} c="dimmed" tt="uppercase">Legend</Text>
            <ColorLegend legend={legend} />
          </div>
        )}
        {failedImageFormat && (
          <Alert
            color="red"
            variant="light"
            p="xs"
            withCloseButton
            onClose={() => setFailedImageFormat(null)}>
            <Group justify="space-between" wrap="nowrap" gap="xs">
              <Text size="xs">Could not export the image.</Text>
              <Button size="compact-xs" variant="default" onClick={() => onExport(failedImageFormat)}>
                Retry
              </Button>
            </Group>
          </Alert>
        )}
        <Group gap="xs">
          <Button size="xs" variant="default" onClick={() => dispatch({ type: 'group.showAll' })}>
            Reset
          </Button>
          <ExportMenu exports={exports} onExport={onExport} />
        </Group>
      </Stack>
    </Paper>
  )
}
