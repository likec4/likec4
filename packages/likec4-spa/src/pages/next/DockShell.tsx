import { LikeC4ModelProvider } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { useDidUpdate } from '@mantine/hooks'
import { useStore } from '@nanostores/react'
import { useMemo } from 'react'
import { CompareModelProvider } from '../../components/model-diff/CompareModelProvider'
import { useCurrentViewId, useViewContext } from '../../hooks'
import { LeftColumn } from './LeftColumn'
import { RightColumn } from './RightColumn'
import { ShellCenter } from './ShellCenter'
import { ShellDiagram } from './ShellDiagram'
import { ShellHeader } from './ShellHeader'
import {
  createDockStore,
  DockShellContext,
  useDockShellStore,
} from './store'
import { ShellGrid } from './ui'

export function DockShell() {
  const store = useMemo(() => createDockStore(), [])
  const viewctx = useViewContext()
  useDidUpdate(() => {
    store.trigger.viewChanged()
  }, [store, viewctx.viewId])

  return (
    <DockShellContext value={store}>
      <styled.div data-likec4-vignette position="relative" width="full" height="full" overflow="hidden">
        <CompareModelProvider compareView={viewctx.compareView}>
          <ShellDiagram viewctx={viewctx}>
            <ShellLayout />
          </ShellDiagram>
        </CompareModelProvider>
      </styled.div>
    </DockShellContext>
  )
}

function ShellLayout() {
  const columns = useDockShellStore().use.gridColumns()
  return (
    <ShellGrid style={{ gridTemplateColumns: columns }}>
      <ShellHeader />
      <LeftColumn />
      <ShellCenter />
      <RightColumn />
    </ShellGrid>
  )
}
