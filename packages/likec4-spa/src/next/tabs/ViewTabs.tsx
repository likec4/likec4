import type { ShellTab } from '../state/shell.machine'
import type { TabActorRef } from '../state/tab.machine'
import { css } from '@likec4/styles/css'
import { styled } from '@likec4/styles/jsx'
import { Popover, PopoverDropdown, PopoverTarget } from '@mantine/core'
import { IconPlus } from '@tabler/icons-react'
import { useNavigate } from '@tanstack/react-router'
import { useSelector } from '@xstate/react'
import { shallowEqual } from 'fast-equals'
import { isSingleProject } from 'likec4:projects'
import { useRef, useState } from 'react'
import { selectShellSnapshot, selectTabSnapshot, useShellActor, useShellSelector } from '../state/ctx'
import { IconButton } from '../ui/buttons'
import { Separator } from '../ui/Separator'
import { type ViewsBrowserMode, ViewsBrowser } from '../views/ViewsBrowser'
import { BackToView } from './BackToView'
import { HistoryButtons } from './HistoryButtons'
import { type TabButtonProps, TabButton } from './TabButton'
import { TabScroller } from './TabScroller'
import { WorkspaceTab } from './WorkspaceTab'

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
export function ViewTabs() {
  const shell = useShellActor()
  const { tabs, activeTabId } = useShellSelector(selectTabs)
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
    const nextMode = browser === mode ? null : mode
    if (nextMode) {
      const tabBar = tabBarRef.current?.getBoundingClientRect()
      if (tabBar) {
        setCenterShift(Math.round(window.innerWidth / 2 - (tabBar.left + tabBar.width / 2)))
      }
    }
    setBrowser(nextMode)
    setSearching(false)
  }
  const closeBrowser = () => {
    setBrowser(null)
    setSearching(false)
  }

  const activate = (tab: ShellTab) => {
    if (tab.id !== activeTabId) {
      closeBrowser()
      shell.send({ type: 'navigateTo', tab })
    } else {
      toggleBrowser('tab')
    }
  }

  const close = (tab: ShellTab) => {
    shell.send({ type: 'tab.close', tabId: tab.id })
  }

  return (
    <TabsRow>
      {hasWorkspace && (
        <WorkspaceTab
          selected={false}
          inTabList={false}
          onActivate={() => {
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
          <CenterPanel ref={tabBarRef}>
            <TabScroller selectedId={activeTabId}>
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
                      element={tab.dormant.expandedElement}
                      doc={tab.dormant.doc}
                      {...props}
                    />
                  )
              })}
            </TabScroller>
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
      <BackToView />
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

const [selectView, eq] = selectTabSnapshot(({ context }) => ({
  id: context.view.id,
  title: context.view.title ?? context.view.id,
  _type: context.view._type,
  expandedElement: context.expandedElement,
  doc: context.doc,
}))

/**
 * A live tab, titled with the view it shows now, or what is over it: the element its inspector
 * is expanded on, or a doc
 */
function LiveTabButton({ actor, ...props }: TabButtonProps & { actor: TabActorRef }) {
  const { expandedElement, doc, ...view } = useSelector(actor, selectView, eq)
  return <TabButton title={view.title} view={view} element={expandedElement} doc={doc} {...props} />
}

/**
 * Tab bar: no panel of its own, like the rest of the top bar; only the active tab is drawn as a tab.
 * The tabs scroll when they do not fit, `+` stays in place after them.
 */
const CenterPanel = styled('div', {
  base: {
    display: 'flex',
    alignItems: 'center',
    minWidth: '0',
    paddingInlineEnd: '1',
    pointerEvents: 'auto',
  },
}, {
  defaultProps: {
    style: {
      height: 44,
    },
  },
})
