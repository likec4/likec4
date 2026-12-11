import type { Fqn } from '@likec4/core/types'
import { LikeC4Diagram } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { useCallbackRef } from '@mantine/hooks'
import { IconLayoutSidebar, IconLayoutSidebarRight, IconSearch, IconX } from '@tabler/icons-react'
import { createLink, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { ColorSchemeToggle } from '../../components/ColorSchemeToggle'
import { useLikeC4ProjectContext } from '../../context/safeCtx'
import { useCurrentProject, useViewContext } from '../../hooks'
import { Inspector } from './Inspector'
import { DockPanel, IconButton, SideDock } from './ui'
import { ViewsNav } from './ViewsNav'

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

/** Gap between docked panels and the window edges */
const GAP = 8
const TOP_BAR = 44
const LEFT_WIDTH = 300
const RIGHT_WIDTH = 340

/**
 * Prototype: the diagram fills the window, panels are docked over it
 * (top bar, views on the left, inspector on the right).
 */
export function DockShell() {
  const navigate = useNavigate()
  const project = useCurrentProject()
  const { $model } = useLikeC4ProjectContext()
  const { view, projectId, viewId, setLayoutType } = useViewContext()
  const [leftOpen, setLeftOpen] = useState(true)
  const [selected, setSelected] = useState<Fqn | null>(null)

  const rightOpen = selected !== null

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
          top: `${TOP_BAR + GAP * 3}px`,
          bottom: '24px',
          left: `${(leftOpen ? LEFT_WIDTH + GAP : 0) + 24}px`,
          right: `${(rightOpen ? RIGHT_WIDTH + GAP : 0) + 24}px`,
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

      {/* Top bar, left: project and the views panel toggle */}
      <DockPanel
        css={{ display: 'flex', alignItems: 'center', gap: '1', paddingInline: '1.5' }}
        style={{ left: GAP, top: GAP, height: TOP_BAR, width: LEFT_WIDTH }}
      >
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
      </DockPanel>

      {/* Top bar, center: current view */}
      <DockPanel
        css={{
          display: 'flex',
          alignItems: 'center',
          gap: '2',
          paddingInline: '3',
          maxWidth: '[calc(100% - 700px)]',
        }}
        style={{ left: LEFT_WIDTH + GAP * 2, top: GAP, height: TOP_BAR }}
      >
        <styled.span textStyle="control" fontWeight="medium" color="text.heading" truncate>
          {view.title ?? view.id}
        </styled.span>
        <styled.span textStyle="caption" color="text.subtle" flex="none">
          {view._type}
        </styled.span>
      </DockPanel>

      {/* Top bar, right: tools */}
      <DockPanel
        css={{ display: 'flex', alignItems: 'center', gap: '1', paddingInline: '1.5' }}
        style={{ right: GAP, top: GAP, height: TOP_BAR }}
      >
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
      </DockPanel>

      {/* Left dock: views */}
      <SideDock
        aria-label="Views"
        data-open={leftOpen}
        style={{ left: GAP, top: TOP_BAR + GAP * 2, bottom: GAP, width: LEFT_WIDTH }}
      >
        <ViewsNav currentViewId={viewId} projectId={projectId} onPick={() => setSelected(null)} />
      </SideDock>

      {/* Right dock: inspector of the selected element */}
      <SideDock
        aria-label="Inspector"
        data-open={rightOpen}
        style={{ right: GAP, top: TOP_BAR + GAP * 2, bottom: GAP, width: RIGHT_WIDTH }}
      >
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
    </styled.div>
  )
}
