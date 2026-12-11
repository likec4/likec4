import { styled } from '@likec4/styles/jsx'
import { useStore } from '@xstate/store-react'
import { LeftColumn } from './LeftColumn'
import { RightColumn } from './RightColumn'
import { ShellCenter } from './ShellCenter'
import { ShellDiagram } from './ShellDiagram'
import { ShellHeader } from './ShellHeader'
import { DockShellContext, dockShellLogic, selectGridColumns, useDockShell } from './store'
import { ShellGrid } from './ui'

/**
 * Prototype: the diagram fills the window; a transparent grid over it holds the top bar,
 * the views on the left and the inspector on the right. State lives in the shell store.
 */
export function DockShell() {
  const store = useStore(dockShellLogic)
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
