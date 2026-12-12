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
import { newTabId, useNavigateToTab, useUrlTabId } from './shell.context'
import { useShellActor, useShellSelector, useTabActor } from './shell.ctx'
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
 * Tabs of the shell. A tab is a URL: a click goes to it (the shell follows the URL),
 * `+` goes to the index view of this project in a new tab.
 */
function ViewTabs() {
  const shell = useShellActor()
  const tabs = useShellSelector(s => s.context.tabs)
  const activeTabId = useUrlTabId()
  const { projectId, $likec4model } = useViewContext()
  const model = useStore($likec4model)
  const navigateToTab = useNavigateToTab()
  const indexView = model.findView('index')?.$view ?? null

  const goTo = (tab: TabActorRef) => {
    const { id, projectId, viewId } = tab.getSnapshot().context
    navigateToTab({ id, projectId, viewId })
  }

  const activate = (tab: TabActorRef) => {
    if (tab.id !== activeTabId) {
      goTo(tab)
    }
  }

  const close = (tab: TabActorRef) => {
    const next = tabs.filter(t => t !== tab).at(-1)
    // leave the tab first: the URL would bring it back
    if (tab.id === activeTabId && next) {
      goTo(next)
    }
    shell.send({ type: 'tab.close', tabId: tab.id })
  }

  const openIndex = () => {
    if (indexView) {
      navigateToTab({ id: newTabId(), projectId, viewId: indexView.id })
    }
  }

  return (
    <CenterPanel role="tablist" aria-label="Open views">
      {tabs.map(tab => (
        <TabButton
          key={tab.id}
          tab={tab}
          selected={tab.id === activeTabId}
          closable={tabs.length > 1}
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
function TabButton({ tab, selected, closable, onActivate, onClose }: {
  tab: TabActorRef
  selected: boolean
  closable: boolean
  onActivate: (tab: TabActorRef) => void
  onClose: (tab: TabActorRef) => void
}) {
  const { viewId, projectId } = useSelector(tab, s => s.context)
  const page = useViewContext()
  const model = useStore(page.$likec4model)
  // the model of the page is of its project: a tab of another project shows its ids
  const view = projectId === page.projectId ? model.findView(viewId)?.$view : null
  const title = view?.title ?? `${projectId} / ${viewId}`
  return (
    <TabGroup>
      <ViewTab
        aria-selected={selected}
        title={title}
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
