import { DocBackdrop, DocPage } from '../docs/DocPage'
import { ModelSearch } from '../search/ModelSearch'
import { selectDockShell, selectTabSnapshot, useShellSelector, useTabSelector } from '../state/ctx'
import { selectGridColumns } from '../state/dock'
import { selectIsCovered, selectShownDoc } from '../state/tab.selectors'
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

const selectDoc = selectTabSnapshot(selectShownDoc)

export function ShellLayout() {
  const { columns, resizing } = useShellSelector(selectGridLayout)
  const covered = useTabSelector(selectCovered)
  const doc = useTabSelector(selectDoc)
  return (
    <>
      {doc && <DocBackdrop />}
      <ShellGrid
        style={{ gridTemplateColumns: columns }}
        {...resizing && { 'data-resizing': true }}
        {...covered && { 'data-covered': true }}
        {...doc && { 'data-doc': true }}
      >
        <ShellHeader />
        <LeftColumn />
        <ShellCenter />
        {doc && <DocPage key={doc.id} doc={doc} />}
        <RightColumn />
        <ModelSearch />
      </ShellGrid>
    </>
  )
}
