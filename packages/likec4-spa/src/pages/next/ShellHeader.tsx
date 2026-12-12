import type { ViewId } from '@likec4/core/types'
import type { ShellTab } from './shell.machine'
import type { TabActorRef } from './tab.machine'
import { selectDiagramContext, useDiagram, useDiagramSelector, ViewIcon } from '@likec4/diagram'
import { css } from '@likec4/styles/css'
import { type UnstyledButtonProps, styled, UnstyledButton } from '@likec4/styles/jsx'
import { hstack, unstyledButton } from '@likec4/styles/patterns'
import { token } from '@likec4/styles/tokens'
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
  IconX,
} from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { useSelector } from '@xstate/react'
import { shallowEqual } from 'fast-equals'
import { useLikeC4Projects } from 'likec4:projects'
import { useRef, useState } from 'react'
import { ColorSchemeToggle } from '../../components/ColorSchemeToggle'
import { ExportMenu } from '../../components/view-page/ExportMenu'
import { menuRowClass } from '../../components/view-page/menu-styles'
import { ProjectsMenu, ProjectsOverviewItem } from '../../components/view-page/SelectProject'
import { useCurrentProject, useViewContext } from '../../hooks'
import { useNavigateToTab } from './shell.context'
import { selectTabSnapshot, useShellActor, useShellSelector, useTab, useTabSelector } from './shell.ctx'
import { tabAfterClose } from './shell.machine'
import { StartWalkthrough } from './StartWalkthrough'
import { useDockShell, useDockShellActions } from './store'
import { selectInspector, selectIsWalkthrough } from './tab.machine'
import { IconButton, Separator, TextButton } from './ui'
import { type ViewsBrowserMode, ViewsBrowser, viewTitle } from './ViewsBrowser'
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

/**
 * The LikeC4 mark: four squares of the accent ramp. The light one is step 3, not 2 as on the site:
 * step 2 glares on the dark bar (11.4:1, the others 5.2 and 3.2) and fades on a white one (1.5:1)
 */
function LikeC4Mark() {
  return (
    // a step further from the title than the title from its chevron
    <svg width="16" height="16" viewBox="0 0 22 22" aria-hidden="true" style={{ flex: 'none', marginInlineEnd: 4 }}>
      <rect x="1" y="1" width="9" height="9" rx="2" fill={token.var('colors.likec4.accent.4')} />
      <rect x="12" y="1" width="9" height="9" rx="2" fill={token.var('colors.likec4.accent.6')} />
      <rect x="1" y="12" width="9" height="9" rx="2" fill={token.var('colors.likec4.accent.6')} />
      <rect x="12" y="12" width="9" height="9" rx="2" fill={token.var('colors.likec4.accent.3')} />
    </svg>
  )
}

/**
 * Title of the project of the active tab. With other projects it opens the projects menu:
 * a project opens on its index view in the active tab.
 */
function ProjectPicker() {
  const project = useCurrentProject()
  const projects = useLikeC4Projects()
  const { projectId, viewId } = useViewContext()
  const tab = useTab()
  const navigateToTab = useNavigateToTab()
  const title = project.title ?? project.id

  if (projects.length < 2) {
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
      projectRow={id => ({
        onClick: () => {
          navigateToTab({ id: tab.getSnapshot().context.id, projectId: id, viewId: 'index' as ViewId })
        },
      })}
    >
      <ProjectsOverviewItem />
      <MenuItem
        className={menuRowClass}
        renderRoot={props => (
          <Link
            {...props}
            to="/project/$projectId/view/$viewId/"
            params={{ projectId, viewId }}
            search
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

/** Vertical separator between groups of the top bar */

/**
 * Tabs of the shell. A tab is a URL: a click goes to it (the shell follows the URL, and wakes it up if it is dormant).
 * A click on the active tab opens the views browser under the tab bar, to show another view in the tab;
 * `+` opens it to show a view in a new tab.
 */
function ViewTabs() {
  const shell = useShellActor()
  const { tabs, activeTabId } = useShellSelector(s => s.context)
  const navigateToTab = useNavigateToTab()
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
      const { id, projectId, view } = tab.actor.getSnapshot().context
      navigateToTab({ id, projectId, viewId: view.id })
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
    // leave the tab first: the URL would bring it back
    if (tab.id === activeTabId && next) {
      goTo(next)
    }
    shell.send({ type: 'tab.close', tabId: tab.id })
  }

  return (
    <TabsRow>
      <HistoryButtons />
      <Separator aria-hidden />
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
    gap: '1',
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

type TabButtonProps = {
  selected: boolean
  /** The views browser of the active tab is open */
  browserOpen: boolean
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
 * A tab and its close button, titled with the view of the tab without its folders
 * (a dormant tab: the view as it was saved, it may be gone since).
 * The close button takes the place of the view icon while the tab is hovered (or the button is focused).
 */
function TabButton({ title, view, selected, browserOpen, closable, onActivate, onClose }: TabButtonProps & {
  title: string
  view: { id: string; _type: 'element' | 'deployment' | 'dynamic' }
}) {
  const label = viewTitle(title)
  return (
    <TabGroup {...selected && { 'data-selected': '' }} {...closable && { 'data-closable': '' }}>
      <UnstyledButton
        type="button"
        role="tab"
        aria-selected={selected}
        {...selected && { 'aria-haspopup': 'dialog', 'aria-expanded': browserOpen }}
        title={selected ? `${title}: other views` : title}
        onClick={onActivate}
        textStyle="control"
        fontWeight={selected ? 'medium' : 'normal'}
        color="inherit"
        display="flex"
        alignItems="center"
        gap="1.5"
        flex="1"
        minWidth="0"
        height="full"
        paddingInlineStart="2"
        paddingInlineEnd="2"
        css={{ '& > span': { truncate: true } }}
      >
        <ViewIcon view={view} colored size={15} className={tabIconClass} />
        <span>{label}</span>
        {selected && <IconChevronDown size={13} stroke={1.5} className={noShrinkClass} />}
      </UnstyledButton>
      {closable && (
        <TabClose type="button" data-tab-close aria-label={`Close ${label}`} onClick={onClose}>
          <IconX size={12} stroke={1.5} />
        </TabClose>
      )}
    </TabGroup>
  )
}

const noShrinkClass = css({ flex: 'none' })

/** The icon of an inactive tab is dimmed; hidden under the close button */
const tabIconClass = css({
  flex: 'none',
  // a lighter dim in light: at 0.55 the purple washes out to lavender on the light canvas
  opacity: { base: '0.75', _dark: '0.55' },
  '[data-selected] &': { opacity: '1' },
  '[data-closable]:is(:hover, :has(:focus-visible)) &': { opacity: '0' },
})

/** A tab: the tab button and its close button on one fill */
const TabGroup = styled('div', {
  base: {
    layerStyle: 'button.default',
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    flex: '[0 1 auto]',
    // a crowded bar shrinks the inactive tabs down to their icon
    minWidth: '[40px]',
    maxWidth: '[180px]',
    height: '[28px]',
    borderRadius: 'sm',
    // the active tab: the fill of the layer style and a hairline
    '&[data-selected]': { flex: 'none', boxShadow: '[inset 0 0 0 1px var(--colors-border-subtle)]' },
    // the close button shows over the view icon
    '&:hover > [data-tab-close], & > [data-tab-close]:focus-visible': { opacity: '1', pointerEvents: 'auto' },
  },
})

/** Close button of a tab, over the view icon: shown while the tab is hovered or the button is focused */
const TabClose = styled('button', {
  base: unstyledButton.raw({
    position: 'absolute',
    top: '[4px]',
    left: '[5px]',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '[20px]',
    height: '[20px]',
    borderRadius: 'sm',
    color: 'text',
    opacity: '0',
    pointerEvents: 'none',
    _hover: { backgroundColor: 'control.hover' },
  }),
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
    gap: '1',
    minWidth: '0',
    height: '[44px]',
    paddingInline: '1.5',
    pointerEvents: 'auto',
    // when even icons do not fit, the tabs scroll (no scrollbar) rather than run under the tools
    overflowX: 'auto',
    scrollbarWidth: 'none',
    '&::-webkit-scrollbar': { display: 'none' },
  },
})

const selectWalkthroughRunning = selectTabSnapshot(selectIsWalkthrough)
const selectInspectingView = selectTabSnapshot(s => selectInspector(s).subject.type === 'view')

/**
 * Top bar: one row over the whole width, laid out on its own (not by the dock columns).
 * Left: views toggle and project; middle: tabs of open views; right: tools and the inspector toggle.
 */
export function ShellHeader() {
  const { leftOpen, rightOpen } = useDockShell(s => ({
    leftOpen: s.left.open,
    rightOpen: s.right.open,
  }))
  const trigger = useDockShellActions()
  const tab = useTab()
  // a walkthrough turns the tab bar into its controls
  const walkthrough = useTabSelector(selectWalkthroughRunning)
  // the inspector of the view has the tools of the view: the top bar leaves them out meanwhile
  const inspectingView = useTabSelector(selectInspectingView) && rightOpen

  return (
    <TopBar>
      <TopBarStack gap="1.5">
        <IconButton
          aria-label={leftOpen ? 'Hide views' : 'Show views'}
          {...leftOpen && { 'aria-pressed': 'true' }}
          onClick={() => tab.send({ type: 'leftDock.toggle' })}
        >
          <IconLayoutSidebar size={16} stroke={1.5} />
        </IconButton>
        <ProjectPicker />
      </TopBarStack>

      {walkthrough ? <WalkthroughBar /> : <ViewTabs />}

      <TopBarStack>
        {!inspectingView && (
          <>
            <StartWalkthrough placement="toolbar" />
            <ViewVariantMenu />
          </>
        )}
        <IconButton
          aria-label="Search"
          aria-keyshortcuts="Meta+K"
          title="Search (⌘K)"
          onClick={() => trigger.openSearch()}
        >
          <IconSearch size={16} stroke={1.5} />
        </IconButton>
        <ColorSchemeToggle />
        <ExportMenu
          position="bottom-end"
          target={
            <TextButton>
              <IconDownload size={16} stroke={1.5} />
              Export
            </TextButton>
          }
        />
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
