import { styled } from '@likec4/styles/jsx'
import { useStore } from '@xstate/store-react'
import { useEffect } from 'react'
import { useViewContext } from '../../hooks'
import { LeftColumn } from './LeftColumn'
import { RightColumn } from './RightColumn'
import { ShellCenter } from './ShellCenter'
import { ShellDiagram } from './ShellDiagram'
import { ShellHeader } from './ShellHeader'
import { DockShellContext, dockShellLogic, selectGridColumns, useDockShell } from './store'
import { ShellGrid } from './ui'

/**
 * Prototype: the diagram fills the window; a transparent grid over it holds the top bar
 * (one row over the whole width), the views on the left and the inspector on the right.
 * The middle row is a grid so a dock can later expand over the whole area. State lives in the shell store.
 */
export function DockShell() {
  const store = useStore(dockShellLogic)
  const { viewId } = useViewContext()
  // Another view: the selection belongs to the previous one, the inspector shows the new view
  useEffect(() => {
    store.trigger.select({ fqn: null })
  }, [store, viewId])

  return (
    <DockShellContext value={store}>
      <styled.div position="relative" width="full" height="full" overflow="hidden">
        <ShellDiagram />
        <ShellLayout />
      </styled.div>
    </DockShellContext>
  )
}

function ShellLayout() {
  const columns = useDockShell(selectGridColumns)
  return (
    <ShellGrid style={{ gridTemplateColumns: columns }}>
      <ShellHeader />
      <LeftColumn />
      <ShellCenter />
      <RightColumn />
    </ShellGrid>
  )
}
