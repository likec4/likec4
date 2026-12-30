import { styled } from '@likec4/styles/jsx'
import { expandedSubject } from '../state/tab.state'
import { TabButton } from '../tabs/TabButton'
import { TabScroller } from '../tabs/TabScroller'
import { WorkspaceTab } from '../tabs/WorkspaceTab'
import { useOpenInShell, useSavedTabs } from './saved-tabs'

/**
 * The tab bar of the workspace overview: the workspace tab, selected, and the tabs the docking shell saved.
 * Not the tabs of the shell (it does not run here): a click opens the shell on the tab, which wakes up there.
 */
export function WorkspaceTabs() {
  const tabs = useSavedTabs()
  const openInShell = useOpenInShell()
  return (
    <TabStrip>
      <TabScroller>
        <WorkspaceTab selected />
        {tabs.map(tab => (
          <TabButton
            key={tab.id}
            title={tab.title}
            view={{ id: tab.viewId, _type: tab.viewType }}
            element={tab.expandedElement}
            doc={tab.doc}
            selected={false}
            closable={false}
            onActivate={() =>
              openInShell({
                projectId: tab.projectId,
                viewId: tab.viewId,
                tabId: tab.id,
                expanded: tab.expandedElement ? expandedSubject(tab.expandedElement) : undefined,
                doc: tab.doc?.id,
              })}
          />
        ))}
      </TabScroller>
    </TabStrip>
  )
}

/** Same as the tab bar of the shell */
const TabStrip = styled('div', {
  base: {
    display: 'flex',
    alignItems: 'center',
    minWidth: '0',
    height: '[44px]',
  },
})
