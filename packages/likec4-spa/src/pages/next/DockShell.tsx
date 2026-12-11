import type { Fqn } from '@likec4/core/types'
import { LikeC4Diagram } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { useCallbackRef } from '@mantine/hooks'
import { useDebouncedCallback, useResizeObserver } from '@react-hookz/web'
import { IconLayoutSidebar, IconLayoutSidebarRight, IconSearch, IconX } from '@tabler/icons-react'
import { createLink, useNavigate } from '@tanstack/react-router'
import { useRef, useState } from 'react'
import { ColorSchemeToggle } from '../../components/ColorSchemeToggle'
import { useLikeC4ProjectContext } from '../../context/safeCtx'
import { useCurrentProject, useViewContext } from '../../hooks'
import { Inspector } from './Inspector'
import { BarPanel, Center, IconButton, ShellGrid, SideDock, TopBar } from './ui'
import { ViewsNav } from './ViewsNav'

/** Gap between panels, same as the grid gap (`2` = 8px) */
const GAP = 8
const LEFT_WIDTH = 300
const RIGHT_WIDTH = 340
/** Room between the diagram and the free area edges */
const FIT_MARGIN = 16

type Padding = { top: number; right: number; bottom: number; left: number }

const ProjectLink = createLink(styled('a', {
  base: {
    textStyle: 'control',
    fontWeight: 'medium',
    color: 'text',
    truncate: true,
    textDecoration: 'none',
    paddingInline: '1',
    _hover: { color: 'text.bright' },
  },
}))

/**
 * Prototype: the diagram fills the window; a transparent grid over it holds the top bar,
 * the views on the left and the inspector on the right.
 */
export function DockShell() {
  const navigate = useNavigate()
  const project = useCurrentProject()
  const { $model } = useLikeC4ProjectContext()
  const { view, projectId, viewId, setLayoutType } = useViewContext()
  const [leftOpen, setLeftOpen] = useState(true)
  const [selected, setSelected] = useState<Fqn | null>(null)
  const rightOpen = selected !== null

  // The diagram fits into the free center of the grid. Measured once the docks settle,
  // so the diagram does not re-render on every frame of the column transition.
  const gridRef = useRef<HTMLDivElement>(null)
  const centerRef = useRef<HTMLDivElement>(null)
  const [padding, setPadding] = useState<Padding>({ top: 76, right: 24, bottom: 24, left: 340 })
  const measure = useDebouncedCallback(
    () => {
      const grid = gridRef.current
      const center = centerRef.current
      if (!grid || !center) {
        return
      }
      setPadding({
        top: center.offsetTop + FIT_MARGIN,
        left: center.offsetLeft + FIT_MARGIN,
        right: grid.clientWidth - center.offsetLeft - center.offsetWidth + FIT_MARGIN,
        bottom: grid.clientHeight - center.offsetTop - center.offsetHeight + FIT_MARGIN,
      })
    },
    [],
    150,
  )
  useResizeObserver(centerRef, measure)

  const onNavigateTo = useCallbackRef((target: string) => {
    const next = $model.get().findView(target)
    if (!next) {
      return
    }
    setSelected(null)
    void navigate({
      to: '/project/$projectId/next/$viewId/',
      params: { projectId, viewId: next.id },
      search: true,
      viewTransition: false,
    })
  })

  if (!view) {
    return null
  }

  return (
    <styled.div position="relative" width="full" height="full" overflow="hidden">
      <LikeC4Diagram
        view={view}
        projectId={projectId}
        zoomable
        pannable
        controls={false}
        fitViewPadding={{
          top: `${padding.top}px`,
          right: `${padding.right}px`,
          bottom: `${padding.bottom}px`,
          left: `${padding.left}px`,
        }}
        enableSearch
        enableFocusMode
        enableDynamicViewWalkthrough
        enableRelationshipDetails
        enableRelationshipBrowser
        enableElementTags
        nodesSelectable
        onNavigateTo={onNavigateTo}
        onLayoutTypeChange={setLayoutType}
        onNodeClick={(node) => setSelected(node.modelRef ?? null)}
        onCanvasClick={() => setSelected(null)}
      />

      <ShellGrid
        ref={gridRef}
        style={{
          gridTemplateColumns: `${leftOpen ? LEFT_WIDTH + GAP : 0}px minmax(0, 1fr) ${
            rightOpen ? RIGHT_WIDTH + GAP : 0
          }px`,
        }}
      >
        <TopBar>
          {/* Project and the views panel toggle */}
          <BarPanel style={{ width: LEFT_WIDTH, flex: 'none' }}>
            <IconButton
              type="button"
              aria-label={leftOpen ? 'Hide views' : 'Show views'}
              aria-pressed={leftOpen}
              onClick={() => setLeftOpen(v => !v)}
            >
              <IconLayoutSidebar size={16} stroke={1.5} />
            </IconButton>
            <ProjectLink
              to="/project/$projectId/view/$viewId/"
              params={{ projectId, viewId }}
              search
              title="Open the classic view page"
            >
              {project.title ?? project.id}
            </ProjectLink>
          </BarPanel>

          {/* Current view */}
          <BarPanel paddingInline="3" gap="2">
            <styled.span textStyle="control" fontWeight="medium" color="text.heading" truncate>
              {view.title ?? view.id}
            </styled.span>
            <styled.span textStyle="caption" color="text.subtle" flex="none">
              {view._type}
            </styled.span>
          </BarPanel>

          {/* Tools */}
          <BarPanel marginLeft="auto" flex="none">
            <IconButton type="button" aria-label="Search" disabled>
              <IconSearch size={16} stroke={1.5} />
            </IconButton>
            <IconButton
              type="button"
              aria-label="Close inspector"
              aria-pressed={rightOpen}
              disabled={!rightOpen}
              onClick={() => setSelected(null)}
            >
              <IconLayoutSidebarRight size={16} stroke={1.5} />
            </IconButton>
            <ColorSchemeToggle />
          </BarPanel>
        </TopBar>

        {/* Views */}
        <SideDock side="left" aria-label="Views" data-open={leftOpen} style={{ width: LEFT_WIDTH }}>
          <ViewsNav currentViewId={viewId} projectId={projectId} onPick={() => setSelected(null)} />
        </SideDock>

        {/* The free area: the diagram fits into it */}
        <Center ref={centerRef} />

        {/* Inspector of the selected element */}
        <SideDock side="right" aria-label="Inspector" data-open={rightOpen} style={{ width: RIGHT_WIDTH }}>
          {selected && (
            <>
              <IconButton
                type="button"
                aria-label="Close"
                css={{ position: 'absolute', top: '2', right: '2' }}
                onClick={() => setSelected(null)}
              >
                <IconX size={16} stroke={1.5} />
              </IconButton>
              <Inspector fqn={selected} projectId={projectId} />
            </>
          )}
        </SideDock>
      </ShellGrid>
    </styled.div>
  )
}
