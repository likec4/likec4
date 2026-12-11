import { ViewIcon } from '@likec4/diagram'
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

/** Tab of an open view */
const ViewTab = styled('button', {
  base: {
    layerStyle: 'button.default',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '1.5',
    minWidth: '0',
    maxWidth: '[240px]',
    height: '[30px]',
    paddingInline: '2',
    borderRadius: 'sm',
    textStyle: 'control',
    fontWeight: 'medium',
    '& > span': { truncate: true },
  },
})

/**
 * Top bar: one row over the whole width, laid out on its own (not by the dock columns).
 * Left: views toggle and project; middle: tabs of open views; right: tools and the inspector toggle.
 */
export function ShellHeader() {
  const project = useCurrentProject()
  const { view, projectId, viewId } = useViewContext()
  const { leftOpen, rightOpen } = useDockShell(s => ({
    leftOpen: s.left.open,
    rightOpen: s.right.open,
  }))
  const trigger = useDockShellActions()

  return (
    <TopBar>
      <BarPanel flex="none" maxWidth="[280px]">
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
        <BarPanel role="tablist" aria-label="Open views">
          <ViewTab type="button" role="tab" aria-selected title={view.title ?? view.id}>
            <ViewIcon view={view} size={15} />
            <span>{view.title ?? view.id}</span>
          </ViewTab>
        </BarPanel>
      )}

      <BarPanel marginLeft="auto" flex="none">
        <IconButton type="button" aria-label="Search" disabled>
          <IconSearch size={16} stroke={1.5} />
        </IconButton>
        <ColorSchemeToggle />
        <IconButton
          type="button"
          aria-label={rightOpen ? 'Hide inspector' : 'Show inspector'}
          aria-pressed={rightOpen}
          onClick={() => trigger.toggleRight()}
        >
          <IconLayoutSidebarRight size={16} stroke={1.5} />
        </IconButton>
      </BarPanel>
    </TopBar>
  )
}
