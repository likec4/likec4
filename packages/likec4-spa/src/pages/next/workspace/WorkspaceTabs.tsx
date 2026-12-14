import type { ProjectId, ViewId } from '@likec4/core/types'
import type { SavedTab } from '../tab.state'
import { styled } from '@likec4/styles/jsx'
import { useNavigate } from '@tanstack/react-router'
import { $projects } from 'likec4:projects'
import { useCallback, useEffect, useState } from 'react'
import { newTabId } from '../shell.context'
import { SavedTabsStorage } from '../tab.state'
import { TabButton, WorkspaceTab } from '../TabButton'

/**
 * The tabs of the docking shell, as it saved them. Read after mount:
 * the shell saves its tabs when it unmounts, after the overview renders.
 */
export function useSavedTabs(): ReadonlyArray<SavedTab> {
  const [tabs, setTabs] = useState<ReadonlyArray<SavedTab>>([])
  useEffect(() => {
    // tabs of projects of this workspace (another one may have been served from this origin)
    const projectIds = new Set<string>($projects.get().map(p => p.id))
    setTabs(SavedTabsStorage.read().filter(t => projectIds.has(t.projectId)))
  }, [])
  return tabs
}

/**
 * Opens a view in the docking shell: in the saved tab with this id, or in a new tab
 */
export function useOpenInShell(): (
  target: { projectId: ProjectId; viewId: ViewId; tabId?: string | undefined },
) => void {
  const navigate = useNavigate()
  return useCallback(({ projectId, viewId, tabId }) => {
    void navigate({
      to: '/project/$projectId/next/$viewId/',
      params: { projectId, viewId },
      search: { tab: tabId ?? newTabId() },
    })
  }, [navigate])
}

/**
 * The tab bar of the workspace overview: the workspace tab, selected, and the tabs the docking shell saved.
 * Not the tabs of the shell (it does not run here): a click opens the shell on the tab, which wakes up there.
 */
export function WorkspaceTabs({ tabs }: { tabs: ReadonlyArray<SavedTab> }) {
  const openInShell = useOpenInShell()
  return (
    <TabStrip role="tablist" aria-label="Open views">
      <WorkspaceTab selected />
      {tabs.map(tab => (
        <TabButton
          key={tab.id}
          title={tab.title}
          view={{ id: tab.viewId, _type: tab.viewType }}
          selected={false}
          closable={false}
          onActivate={() => openInShell({ projectId: tab.projectId, viewId: tab.viewId, tabId: tab.id })}
        />
      ))}
    </TabStrip>
  )
}

/** Same as the tab bar of the shell */
const TabStrip = styled('div', {
  base: {
    display: 'flex',
    alignItems: 'center',
    gap: '1',
    minWidth: '0',
    height: '[44px]',
    paddingInline: '1.5',
    overflowX: 'auto',
    scrollbarWidth: 'none',
    '&::-webkit-scrollbar': { display: 'none' },
  },
})
