import type { ViewId } from '@likec4/core/types'
import type { OmittedHTMLProps } from '@likec4/styles/types'
import type { ComponentProps } from 'react'
import { ViewIcon } from '@likec4/diagram'
import { type UnstyledButtonProps, styled, UnstyledButton } from '@likec4/styles/jsx'
import { hstack } from '@likec4/styles/patterns'
import { useStore } from '@nanostores/react'
import { IconLayoutSidebar, IconLayoutSidebarRight, IconPlus, IconSearch, IconX } from '@tabler/icons-react'
import { createLink } from '@tanstack/react-router'
import { ColorSchemeToggle } from '../../components/ColorSchemeToggle'
import { useCurrentProject, useViewContext } from '../../hooks'
import { useNavigateToView } from './shell.context'
import { useShellActor, useShellSelector } from './shell.ctx'
import { selectLeftColumn } from './shell.machine'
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

/**
 * Tabs of the shell: a click switches to a tab (the URL follows), `+` opens the index view in a new one.
 * TEMP (debug): a click on the active tab hides or shows its canvas.
 */
function ViewTabs() {
  const shell = useShellActor()
  const { tabs, activeTabId } = useShellSelector(s => s.context)
  const model = useStore(useViewContext().$likec4model)
  const navigateToView = useNavigateToView()
  const canvasToggle = useCanvasToggle()
  const indexView = model.findView('index')?.$view ?? null

  const activate = (tabId: string, viewId: ViewId) => {
    if (tabId === activeTabId) {
      canvasToggle?.toggle()
      return
    }
    shell.send({ type: 'tab.activate', tabId })
    navigateToView(viewId)
  }

  const close = (tabId: string) => {
    const rest = tabs.filter(t => t.id !== tabId)
    shell.send({ type: 'tab.close', tabId })
    const next = rest.at(-1)
    if (tabId === activeTabId && next) {
      navigateToView(next.viewId)
    }
  }

  const openIndex = () => {
    if (!indexView) {
      return
    }
    shell.send({ type: 'tab.open', view: indexView })
    navigateToView(indexView.id)
  }

  return (
    <CenterPanel role="tablist" aria-label="Open views">
      {tabs.map(tab => {
        const view = model.findView(tab.viewId)?.$view
        const title = view?.title ?? tab.viewId
        const selected = tab.id === activeTabId
        return (
          <TabGroup key={tab.id}>
            <ViewTab
              aria-selected={selected}
              title={selected
                ? (canvasToggle?.hidden ? 'Show the canvas (debug)' : 'Hide the canvas (debug)')
                : title}
              onClick={() => activate(tab.id, tab.viewId)}
            >
              {view && <ViewIcon view={view} size={15} />}
              <span>{title}</span>
            </ViewTab>
            {tabs.length > 1 && (
              <IconButton aria-label={`Close ${title}`} onClick={() => close(tab.id)}>
                <IconX size={14} stroke={1.5} />
              </IconButton>
            )}
          </TabGroup>
        )
      })}
      <IconButton aria-label="Open the index view in a new tab" disabled={!indexView} onClick={openIndex}>
        <IconPlus size={16} stroke={1.5} />
      </IconButton>
    </CenterPanel>
  )
}

/** A tab and its close button */
const TabGroup = styled('div', {
  base: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5',
    minWidth: '0',
  },
})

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
  const { projectId, viewId } = useViewContext()
  const { leftOpen, rightOpen } = useDockShell(s => ({
    leftOpen: s.left.open,
    rightOpen: s.right.open,
  }))
  const trigger = useDockShellActions()
  const leftColumn = useShellSelector(selectLeftColumn)

  return (
    <TopBar>
      <TopBarStack>
        <IconButton
          aria-label={leftOpen ? 'Hide views' : 'Show views'}
          {...leftOpen && { 'aria-pressed': 'true' }}
          onClick={() => leftColumn?.send({ type: 'toggle' })}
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

      <ViewTabs />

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
