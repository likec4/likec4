import { styled } from '@likec4/styles/jsx'
import { IconLayoutSidebar, IconLayoutSidebarRight, IconSearch } from '@tabler/icons-react'
import { createLink } from '@tanstack/react-router'
import { ColorSchemeToggle } from '../../components/ColorSchemeToggle'
import { useCurrentProject, useViewContext } from '../../hooks'
import { useDockShell, useDockShellActions } from './store'
import { BarPanel, IconButton, TopBar } from './ui'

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
 * Top bar: project and the views toggle, the current view, tools
 */
export function ShellHeader() {
  const project = useCurrentProject()
  const { view, projectId, viewId } = useViewContext()
  const { leftOpen, leftWidth, rightOpen } = useDockShell(s => ({
    leftOpen: s.left.open,
    leftWidth: s.left.width,
    rightOpen: s.selected !== null,
  }))
  const trigger = useDockShellActions()

  return (
    <TopBar>
      <BarPanel flex="none" style={{ width: leftWidth }}>
        <IconButton
          type="button"
          aria-label={leftOpen ? 'Hide views' : 'Show views'}
          aria-pressed={leftOpen}
          onClick={() => trigger.toggleLeft()}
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

      {view && (
        <BarPanel paddingInline="3" gap="2">
          <styled.span textStyle="control" fontWeight="medium" color="text.heading" truncate>
            {view.title ?? view.id}
          </styled.span>
          <styled.span textStyle="caption" color="text.subtle" flex="none">
            {view._type}
          </styled.span>
        </BarPanel>
      )}

      <BarPanel marginLeft="auto" flex="none">
        <IconButton type="button" aria-label="Search" disabled>
          <IconSearch size={16} stroke={1.5} />
        </IconButton>
        <IconButton
          type="button"
          aria-label="Close inspector"
          aria-pressed={rightOpen}
          disabled={!rightOpen}
          onClick={() => trigger.closeInspector()}
        >
          <IconLayoutSidebarRight size={16} stroke={1.5} />
        </IconButton>
        <ColorSchemeToggle />
      </BarPanel>
    </TopBar>
  )
}
