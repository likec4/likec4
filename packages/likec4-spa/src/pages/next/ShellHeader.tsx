import type { OmittedHTMLProps } from '@likec4/styles/types'
import type { ComponentProps } from 'react'
import type { ShellTab } from './shell.machine'
import type { TabActorRef } from './tab.machine'
import { ViewIcon } from '@likec4/diagram'
import { type UnstyledButtonProps, styled, UnstyledButton } from '@likec4/styles/jsx'
import { hstack } from '@likec4/styles/patterns'
import { useStore } from '@nanostores/react'
import { IconLayoutSidebar, IconLayoutSidebarRight, IconPlus, IconSearch, IconX } from '@tabler/icons-react'
import { createLink } from '@tanstack/react-router'
import { useSelector } from '@xstate/react'
import { ColorSchemeToggle } from '../../components/ColorSchemeToggle'
import { useLoadedView } from '../../context/LoadedViewContext'
import { useCurrentProject } from '../../hooks'
import { newTabId, useNavigateToTab } from './shell.context'
import { useShellActor, useShellSelector, useTab } from './shell.ctx'
import { tabAfterClose } from './shell.machine'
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
 * Tabs of the shell. A tab is a URL: a click goes to it (the shell follows the URL, and wakes it up if it is dormant),
 * `+` goes to the index view of this project in a new tab.
 */
function ViewTabs() {
  const shell = useShellActor()
  const { tabs, activeTabId } = useShellSelector(s => s.context)
  const { projectId, $likec4model } = useLoadedView()
  const model = useStore($likec4model)
  const navigateToTab = useNavigateToTab()
  const indexView = model.findView('index')?.$view ?? null

  const goTo = (tab: ShellTab) => {
    if (tab.actor) {
      const { id, projectId, view } = tab.actor.getSnapshot().context
      navigateToTab({ id, projectId, viewId: view.id })
    } else {
      const { id, projectId, viewId } = tab.dormant
      navigateToTab({ id, projectId, viewId })
    }
  }

  const activate = (tab: ShellTab) => {
    if (tab.id !== activeTabId) {
      goTo(tab)
    }
  }

  const close = (tab: ShellTab) => {
    const next = tabAfterClose(tabs, tab.id)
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
      {tabs.map(tab => {
        const props = {
          selected: tab.id === activeTabId,
          closable: tabs.length > 1,
          onActivate: () => activate(tab),
          onClose: () => close(tab),
        }
        return tab.actor
          ? <LiveTabButton key={tab.id} actor={tab.actor} {...props} />
          : (
            <TabButton
              key={tab.id}
              title={tab.dormant.title}
              view={{ id: tab.dormant.viewId, _type: tab.dormant.viewType }}
              {...props}
            />
          )
      })}
      <IconButton aria-label="Open the index view in a new tab" disabled={!indexView} onClick={openIndex}>
        <IconPlus size={16} stroke={1.5} />
      </IconButton>
    </CenterPanel>
  )
}

type TabButtonProps = {
  selected: boolean
  closable: boolean
  onActivate: () => void
  onClose: () => void
}

/**
 * A live tab, titled with the view it shows now
 */
function LiveTabButton({ actor, ...props }: TabButtonProps & { actor: TabActorRef }) {
  const view = useSelector(actor, s => s.context.view)
  return <TabButton title={view.title ?? view.id} view={view} {...props} />
}

/**
 * A tab and its close button, titled with the view of the tab
 * (a dormant tab: the view as it was saved, it may be gone since)
 */
function TabButton({ title, view, selected, closable, onActivate, onClose }: TabButtonProps & {
  title: string
  view: { id: string; _type: 'element' | 'deployment' | 'dynamic' }
}) {
  return (
    <TabGroup>
      <ViewTab
        aria-selected={selected}
        title={title}
        onClick={onActivate}
      >
        <ViewIcon view={view} size={15} />
        <span>{title}</span>
      </ViewTab>
      {closable && (
        <IconButton aria-label={`Close ${title}`} onClick={onClose}>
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
  const { projectId, viewId } = useLoadedView()
  const { leftOpen, rightOpen } = useDockShell(s => ({
    leftOpen: s.left.open,
    rightOpen: s.right.open,
  }))
  const trigger = useDockShellActions()
  const tab = useTab()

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
