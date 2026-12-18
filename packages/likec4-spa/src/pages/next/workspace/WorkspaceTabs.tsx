import type { SavedTab } from '../tab.state'
import { styled } from '@likec4/styles/jsx'
import { TabButton, WorkspaceTab } from '../TabButton'
import { useOpenInShell } from './saved-tabs'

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
