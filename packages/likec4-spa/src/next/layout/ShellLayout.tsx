import { ModelSearch } from '../search/ModelSearch'
import { selectDockShell, selectTabSnapshot, useShellSelector, useTabSelector } from '../state/ctx'
import { selectGridColumns } from '../state/dock'
import { selectIsCovered } from '../state/tab.selectors'
import { ShellHeader } from '../top-bar/ShellHeader'
import { LeftColumn } from './LeftColumn'
import { RightColumn } from './RightColumn'
import { ShellCenter } from './ShellCenter'
import { ShellGrid } from './ShellGrid'

const selectGridLayout = selectDockShell(d => ({
  columns: selectGridColumns(d),
  resizing: d.resizing,
}))

const selectCovered = selectTabSnapshot(selectIsCovered)

export function ShellLayout() {
  const { columns, resizing } = useShellSelector(selectGridLayout)
  const covered = useTabSelector(selectCovered)
  return (
    <ShellGrid
      style={{ gridTemplateColumns: columns }}
      {...resizing && { 'data-resizing': true }}
      {...covered && { 'data-covered': true }}
    >
      <ShellHeader />
      <LeftColumn />
      <ShellCenter />
      <RightColumn />
      <ModelSearch />
    </ShellGrid>
  )
}
