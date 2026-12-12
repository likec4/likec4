import type { OmittedHTMLProps } from '@likec4/styles/types'
import type { ComponentProps } from 'react'
import type { TabActorRef } from './tab.machine'
import { ViewIcon } from '@likec4/diagram'
import { type UnstyledButtonProps, styled, UnstyledButton } from '@likec4/styles/jsx'
import { hstack } from '@likec4/styles/patterns'
import { useStore } from '@nanostores/react'
import { IconLayoutSidebar, IconLayoutSidebarRight, IconPlus, IconSearch, IconX } from '@tabler/icons-react'
import { createLink } from '@tanstack/react-router'
import { useSelector } from '@xstate/react'
import { ColorSchemeToggle } from '../../components/ColorSchemeToggle'
import { useCurrentProject, useViewContext } from '../../hooks'
import { useNavigateToView } from './shell.context'
import { useShellActor, useShellSelector, useTabActor } from './shell.ctx'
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

  const activate = (tab: TabActorRef) => {
    if (tab.id === activeTabId) {
      canvasToggle?.toggle()
      return
    }
    shell.send({ type: 'tab.activate', tabId: tab.id })
    navigateToView(tab.getSnapshot().context.viewId)
  }

  const close = (tab: TabActorRef) => {
    const next = tabs.filter(t => t !== tab).at(-1)
    shell.send({ type: 'tab.close', tabId: tab.id })
    if (tab.id === activeTabId && next) {
      navigateToView(next.getSnapshot().context.viewId)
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
      {tabs.map(tab => (
        <TabButton
          key={tab.id}
          tab={tab}
          selected={tab.id === activeTabId}
          closable={tabs.length > 1}
          canvasHidden={canvasToggle?.hidden ?? false}
          onActivate={activate}
          onClose={close}
        />
      ))}
      <IconButton aria-label="Open the index view in a new tab" disabled={!indexView} onClick={openIndex}>
        <IconPlus size={16} stroke={1.5} />
      </IconButton>
    </CenterPanel>
  )
}

/**
 * A tab and its close button, titled with the view of the tab
 */
function TabButton({ tab, selected, closable, canvasHidden, onActivate, onClose }: {
  tab: TabActorRef
  selected: boolean
  closable: boolean
  canvasHidden: boolean
  onActivate: (tab: TabActorRef) => void
  onClose: (tab: TabActorRef) => void
}) {
  const viewId = useSelector(tab, s => s.context.viewId)
  const model = useStore(useViewContext().$likec4model)
  const view = model.findView(viewId)?.$view
  const title = view?.title ?? viewId
  return (
    <TabGroup>
      <ViewTab
        aria-selected={selected}
        title={selected ? (canvasHidden ? 'Show the canvas (debug)' : 'Hide the canvas (debug)') : title}
        onClick={() => onActivate(tab)}
      >
        {view && <ViewIcon view={view} size={15} />}
        <span>{title}</span>
      </ViewTab>
      {closable && (
        <IconButton aria-label={`Close ${title}`} onClick={() => onClose(tab)}>
          <IconX size={14} stroke={1.5} />
        </IconButton>
      )}
    </TabGroup>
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
  const tab = useTabActor()

  return (
    <TopBar>
      <TopBarStack>
        <IconButton
          aria-label={leftOpen ? 'Hide views' : 'Show views'}
          {...leftOpen && { 'aria-pressed': 'true' }}
          onClick={() => tab.send({ type: 'leftDock.toggle' })}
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
