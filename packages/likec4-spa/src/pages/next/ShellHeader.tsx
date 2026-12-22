import type { ViewId } from '@likec4/core/types'
import type { ShellTab } from './shell.machine'
import type { TabActorRef } from './tab.machine'
import { selectDiagramContext, useDiagram, useDiagramSelector } from '@likec4/diagram'
import { css } from '@likec4/styles/css'
import { type UnstyledButtonProps, styled, UnstyledButton } from '@likec4/styles/jsx'
import { hstack } from '@likec4/styles/patterns'
import { MenuItem, Popover, PopoverDropdown, PopoverTarget } from '@mantine/core'
import {
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconDownload,
  IconLayoutSidebar,
  IconLayoutSidebarRight,
  IconPlus,
  IconSearch,
} from '@tabler/icons-react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useSelector } from '@xstate/react'
import { shallowEqual } from 'fast-equals'
import { isSingleProject } from 'likec4:projects'
import { useRef, useState } from 'react'
import { ColorSchemeToggle } from '../../components/ColorSchemeToggle'
import { ExportMenu } from '../../components/view-page/ExportMenu'
import { menuRowClass } from '../../components/view-page/menu-styles'
import { ProjectsMenu } from '../../components/view-page/SelectProject'
import { useCurrentProject } from '../../hooks'
import { CompareBar } from './CompareBar'
import {
  selectDockShell,
  selectShellSnapshot,
  selectTabSnapshot,
  useShellActor,
  useShellSelector,
  useTab,
  useTabSelector,
} from './ctx'
import { EditToggle } from './EditToggle'
import { useDockShellActions, useNavigateToTab } from './hooks'
import { tabAfterClose } from './shell.machine'
import { StartWalkthrough } from './StartWalkthrough'
import { selectInspector, selectIsComparing, selectIsWalkthrough } from './tab.machine'
import { type TabButtonProps, TabButton, WorkspaceTab } from './TabButton'
import { IconButton, LikeC4Mark, Separator, TextButton } from './ui'
import { type ViewsBrowserMode, ViewsBrowser } from './ViewsBrowser'
import { ViewVariantMenu } from './ViewVariantMenu'
import { WalkthroughBar } from './WalkthroughBar'

/** Project title of the top bar: opens the projects menu */
function ProjectButton(props: UnstyledButtonProps) {
  return (
    <UnstyledButton
      type="button"
      layerStyle="button.default"
      textStyle="control"
      fontWeight="medium"
      display="inline-flex"
      alignItems="center"
      gap="1"
      minWidth="0"
      maxWidth="[240px]"
      height="[28px]"
      paddingInline="2"
      borderRadius="sm"
      // narrow: the mark (and the chevron) only, the title stays for assistive technology
      css={{ '& > span': { truncate: true, smDown: { srOnly: true } } }}
      {...props}
    />
  )
}

/** Project title of the top bar when there is no other project to pick */
const ProjectTitle = styled('span', {
  base: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '1',
    minWidth: '0',
    maxWidth: '[240px]',
    paddingInline: '2',
    textStyle: 'control',
    fontWeight: 'medium',
    '& > span': { truncate: true, smDown: { srOnly: true } },
  },
})

const selectTabId = selectTabSnapshot(s => s.context.id)

/**
 * Title of the project of the active tab. With other projects it opens the projects menu:
 * a project opens on its index view in the active tab.
 */
function ProjectPicker() {
  const project = useCurrentProject()
  const tabId = useTabSelector(selectTabId)
  const title = project.title ?? project.id

  if (isSingleProject) {
    return (
      <ProjectTitle>
        <LikeC4Mark />
        <span>{title}</span>
      </ProjectTitle>
    )
  }

  return (
    <ProjectsMenu
      target={
        <ProjectButton title={title}>
          <LikeC4Mark />
          <span>{title}</span>
          <IconChevronDown size={14} stroke={1.5} />
        </ProjectButton>
      }
      // links, to open a project in another window too; here in the active tab, as `useNavigateToTab`
      projectRow={id => ({
        renderRoot: props => (
          <Link
            {...props as {}}
            to="/project/$projectId/next/$viewId/"
            params={{ projectId: id, viewId: 'index' as ViewId }}
            search={prev => ({ ...prev, tab: tabId, dynamic: undefined })}
            viewTransition={false}
            resetScroll={false}
          />
        ),
      })}
    >
      <MenuItem
        className={menuRowClass}
        renderRoot={(props) => <Link {...props as {}} to={'/next/'} />}
      >
        Overview
      </MenuItem>
      <MenuItem
        className={menuRowClass}
        renderRoot={props => (
          <Link
            {...props as {}}
            from="/project/$projectId/next/$viewId"
            to="/project/$projectId/view/$viewId/"
            search
            reloadDocument
          />
        )}
      >
        Open this view in the classic page
      </MenuItem>
    </ProjectsMenu>
  )
}

const selectHistory = selectDiagramContext(
  ({ navigationHistory: { currentIndex, history } }) => ({
    canGoBack: currentIndex > 0,
    canGoForward: currentIndex < history.length - 1,
  }),
  shallowEqual,
)

/**
 * Back and forward through the views shown in the active tab (each tab has its own history)
 */
function HistoryButtons() {
  const diagram = useDiagram()
  const { canGoBack, canGoForward } = useDiagramSelector(selectHistory)
  return (
    <>
      <IconButton aria-label="Back" disabled={!canGoBack} onClick={() => diagram.navigate('back')}>
        <IconChevronLeft size={16} stroke={1.5} />
      </IconButton>
      <IconButton aria-label="Forward" disabled={!canGoForward} onClick={() => diagram.navigate('forward')}>
        <IconChevronRight size={16} stroke={1.5} />
      </IconButton>
    </>
  )
}

const selectTabs = selectShellSnapshot(s => {
  return {
    activeTabId: s.context.activeTabId,
    tabs: s.context.tabs,
  }
}, (a, b) => a.activeTabId === b.activeTabId && shallowEqual(a.tabs, b.tabs))

/** Vertical separator between groups of the top bar */

/**
 * Tabs of the shell. A tab is a URL: a click goes to it (the shell follows the URL, and wakes it up if it is dormant).
 * A click on the active tab opens the views browser under the tab bar, to show another view in the tab;
 * `+` opens it to show a view in a new tab.
 * With more than one project, the workspace tab comes first: it goes to the workspace overview (`/next/`).
 */
function ViewTabs() {
  const shell = useShellActor()
  const { tabs, activeTabId } = useShellSelector(selectTabs)
  const navigateToTab = useNavigateToTab()
  const navigate = useNavigate()
  // the workspace overview, with more than one project
  const hasWorkspace = !isSingleProject
  const [browser, setBrowser] = useState<ViewsBrowserMode | null>(null)
  // a query is typed in the browser: Escape clears it, and does not close the browser
  const [searching, setSearching] = useState(false)
  const tabBarRef = useRef<HTMLDivElement>(null)
  // the browser opens in the middle of the window, under the tab bar (which is not centered)
  const [centerShift, setCenterShift] = useState(0)
  const toggleBrowser = (mode: ViewsBrowserMode) => {
    const tabBar = tabBarRef.current?.getBoundingClientRect()
    if (tabBar) {
      setCenterShift(Math.round(window.innerWidth / 2 - (tabBar.left + tabBar.width / 2)))
    }
    setBrowser(current => current === mode ? null : mode)
    setSearching(false)
  }
  const closeBrowser = () => {
    setBrowser(null)
    setSearching(false)
  }

  const goTo = (tab: ShellTab) => {
    if (tab.actor) {
      const { id, projectId, view, diagram } = tab.actor.getSnapshot().context
      // the URL of a dynamic view says how the tab draws it (see `DynamicViewVariantInUrl`)
      const { dynamicViewVariant } = diagram.getSnapshot().context
      navigateToTab({
        id,
        projectId,
        viewId: view.id,
        ...view._type === 'dynamic' && { dynamicViewVariant },
      })
    } else {
      const { id, projectId, viewId } = tab.dormant
      navigateToTab({ id, projectId, viewId })
    }
  }

  const activate = (tab: ShellTab) => {
    if (tab.id !== activeTabId) {
      closeBrowser()
      goTo(tab)
    } else {
      toggleBrowser('tab')
    }
  }

  const close = (tab: ShellTab) => {
    const next = tabAfterClose(tabs, tab.id)
    shell.send({ type: 'tab.close', tabId: tab.id })
    // the URL still asks for the closed tab: move it to the tab the shell shows now
    if (tab.id === activeTabId && next) {
      goTo(next)
    }
  }

  return (
    <TabsRow>
      {hasWorkspace && (
        <WorkspaceTab
          selected={false}
          inTabList={false}
          onActivate={() => {
            closeBrowser()
            void navigate({ to: '/next/' })
          }}
        />
      )}
      <HistoryButtons />
      <Separator aria-hidden marginInlineEnd={'1'} />
      <Popover
        opened={browser !== null}
        onChange={opened => !opened && closeBrowser()}
        position="bottom"
        offset={{ mainAxis: 8, crossAxis: centerShift }}
        trapFocus
        closeOnEscape={!searching}
        keepMounted={false}
        transitionProps={{ duration: 0, exitDuration: 110 }}
      >
        <PopoverTarget>
          <CenterPanel ref={tabBarRef} role="tablist" aria-label="Open views">
            {tabs.map(tab => {
              const props = {
                selected: tab.id === activeTabId,
                browserOpen: browser === 'tab',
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
            <IconButton
              aria-label="Open a view in a new tab"
              aria-haspopup="dialog"
              {...browser === 'newTab' && { 'aria-expanded': 'true' }}
              onClick={() => toggleBrowser('newTab')}
            >
              <IconPlus size={16} stroke={1.5} />
            </IconButton>
          </CenterPanel>
        </PopoverTarget>
        <PopoverDropdown aria-label="Views" className={browserDropdownClass}>
          {browser && (
            <ViewsBrowser key={browser} mode={browser} onPicked={closeBrowser} onSearchingChange={setSearching} />
          )}
        </PopoverDropdown>
      </Popover>
    </TabsRow>
  )
}

/** Back and forward, then the tabs */
const TabsRow = styled('div', {
  base: {
    display: 'flex',
    alignItems: 'center',
    gap: '0',
    minWidth: '0',
    pointerEvents: 'auto',
  },
})

/** As wide as the columns it shows, at least wide enough for the search */
const browserDropdownClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '2.5',
  padding: '2',
  minWidth: '[320px]',
  maxWidth: '[calc(100vw - 32px)]',
})

const [selectView] = selectTabSnapshot(({ context }) => context.view)

/**
 * A live tab, titled with the view it shows now
 */
function LiveTabButton({ actor, ...props }: TabButtonProps & { actor: TabActorRef }) {
  const view = useSelector(actor, selectView)
  return <TabButton title={view.title ?? view.id} view={view} {...props} />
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
    flex: 'none',
    gap: '1',
    pointerEvents: 'auto',
  }),
})

/** Tab bar: no panel of its own, like the rest of the top bar; only the active tab is drawn as a tab */
const CenterPanel = styled('div', {
  base: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5',
    minWidth: '0',
    height: '[44px]',
    paddingInline: '1',
    pointerEvents: 'auto',
    // when even icons do not fit, the tabs scroll (no scrollbar) rather than run under the tools
    overflowX: 'auto',
    scrollbarWidth: 'none',
    '&::-webkit-scrollbar': { display: 'none' },
  },
})

const selectTabState = selectTabSnapshot(s => ({
  isWalkthrough: selectIsWalkthrough(s),
  isComparing: selectIsComparing(s),
  isInspectingView: selectInspector(s).subject.type === 'view',
}))

const selectDockPanelState = selectDockShell(d => ({
  leftOpened: d.left.open,
  rightOpened: d.right.mode !== 'closed',
}))

/**
 * Top bar: one row over the whole width, laid out on its own (not by the dock columns).
 * Left: views toggle and project; middle: tabs of open views; right: tools and the inspector toggle.
 */
export function ShellHeader() {
  const { leftOpened, rightOpened } = useShellSelector(selectDockPanelState)
  const trigger = useDockShellActions()
  const tab = useTab()
  // a walkthrough (a comparison of layouts) turns the tab bar into its controls
  const { isWalkthrough, isComparing, isInspectingView } = useTabSelector(selectTabState)
  // the inspector of the view has the tools of the view: the top bar leaves them out meanwhile
  const inspectingView = isInspectingView && rightOpened

  return (
    <TopBar>
      <TopBarStack gap="1.5">
        <IconButton
          aria-label={leftOpened ? 'Hide views' : 'Show views'}
          {...leftOpened && { 'aria-pressed': 'true' }}
          onClick={() => tab.send({ type: 'leftDock.toggle' })}
        >
          <IconLayoutSidebar size={16} stroke={1.5} />
        </IconButton>
        <ProjectPicker />
      </TopBarStack>

      {isWalkthrough
        ? <WalkthroughBar />
        : isComparing
        ? <CompareBar />
        : <ViewTabs />}

      <TopBarStack>
        {!inspectingView && (
          <>
            <StartWalkthrough placement="toolbar" />
            <ViewVariantMenu />
          </>
        )}
        <EditToggle />
        <IconButton
          aria-label="Search"
          aria-keyshortcuts="Meta+K"
          title="Search (⌘K)"
          onClick={() => trigger.openSearch()}
        >
          <IconSearch size={16} stroke={1.5} />
        </IconButton>
        {/* narrow: no room for it, the system color scheme applies */}
        <styled.div display="contents" smDown={{ display: 'none' }}>
          <ColorSchemeToggle />
        </styled.div>
        <ExportMenu
          position="bottom-end"
          target={
            // narrow: the icon only, the label stays for assistive technology
            <TextButton css={{ smDown: { paddingInline: '0', aspectRatio: '1', justifyContent: 'center' } }}>
              <IconDownload size={16} stroke={1.5} />
              <styled.span smDown={{ srOnly: true }}>Export</styled.span>
            </TextButton>
          }
        />
        <IconButton
          aria-label={rightOpened ? 'Hide inspector' : 'Show inspector'}
          {...rightOpened && { 'aria-pressed': 'true' }}
          onClick={() => trigger.toggleRight()}
        >
          <IconLayoutSidebarRight size={16} stroke={1.5} />
        </IconButton>
      </TopBarStack>
    </TopBar>
  )
}
