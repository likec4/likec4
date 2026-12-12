import type { OmittedHTMLProps } from '@likec4/styles/types'
import type { ComponentProps } from 'react'
import { ViewIcon } from '@likec4/diagram'
import { type UnstyledButtonProps, styled, UnstyledButton } from '@likec4/styles/jsx'
import { hstack } from '@likec4/styles/patterns'
import { IconLayoutSidebar, IconLayoutSidebarRight, IconSearch } from '@tabler/icons-react'
import { createLink } from '@tanstack/react-router'
import { ColorSchemeToggle } from '../../components/ColorSchemeToggle'
import { useCurrentProject, useViewContext } from '../../hooks'
import { useCanvasToggle } from './ShellDiagram'
import { useDockShell, useDockShellActions } from './store'
import { IconButton } from './ui'

const ProjectAnchor = styled('a', {
  base: {
    textStyle: 'control',
    fontWeight: 'medium',
    color: 'text',
    truncate: true,
    textDecoration: 'none',
    paddingInline: '1',
    _hover: { color: 'text.bright' },
  },
})

/** Plain `<a>` props for `createLink`: Panda style props make its type check take seconds (see `RowLink`) */
function ProjectA(props: Omit<ComponentProps<'a'>, OmittedHTMLProps>) {
  return <ProjectAnchor {...props} />
}

const ProjectLink = createLink(ProjectA)

/** Tab of an open view */
function ViewTab(props: UnstyledButtonProps) {
  return (
    <UnstyledButton
      type="button"
      role="tab"
      layerStyle="button.default"
      textStyle="control"
      fontWeight="medium"
      display="inline-flex"
      alignItems="center"
      gap="1.5"
      minWidth="0"
      maxWidth="[240px]"
      height="[30px]"
      paddingInline="2"
      borderRadius="sm"
      css={{ '& > span': { truncate: true } }}
      {...props}
    />
  )
}

/** Top bar: groups of controls, each on its own panel */
const TopBar = styled('div', {
  base: {
    gridArea: 'top',
    display: 'flex',
    alignItems: 'stretch',
    justifyContent: 'space-between',
    gap: '2',
    minWidth: '0',
  },
})

/** Panel of the top bar */
const TopBarStack = styled('div', {
  base: hstack.raw({
    pointerEvents: 'auto',
  }),
})

/** Panel of the top bar */
const CenterPanel = styled('div', {
  base: {
    layerStyle: 'surface.panel',
    display: 'flex',
    alignItems: 'center',
    gap: '1',
    minWidth: '0',
    height: '[44px]',
    paddingInline: '1.5',
    pointerEvents: 'auto',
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
  const canvasToggle = useCanvasToggle()

  return (
    <TopBar>
      <TopBarStack>
        <IconButton
          aria-label={leftOpen ? 'Hide views' : 'Show views'}
          {...leftOpen && { 'aria-pressed': 'true' }}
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
      </TopBarStack>

      {view && (
        <CenterPanel role="tablist" aria-label="Open views">
          <ViewTab
            aria-selected={!canvasToggle?.hidden}
            title={canvasToggle?.hidden ? 'Show the canvas (debug)' : 'Hide the canvas (debug)'}
            onClick={canvasToggle?.toggle}
          >
            <ViewIcon view={view} size={15} />
            <span>{view.title ?? view.id}</span>
          </ViewTab>
        </CenterPanel>
      )}

      <TopBarStack>
        <IconButton aria-label="Search" disabled>
          <IconSearch size={16} stroke={1.5} />
        </IconButton>
        <ColorSchemeToggle />
        <IconButton
          aria-label={rightOpen ? 'Hide inspector' : 'Show inspector'}
          {...rightOpen && { 'aria-pressed': 'true' }}
          onClick={() => trigger.toggleRight()}
        >
          <IconLayoutSidebarRight size={16} stroke={1.5} />
        </IconButton>
      </TopBarStack>
    </TopBar>
  )
}
