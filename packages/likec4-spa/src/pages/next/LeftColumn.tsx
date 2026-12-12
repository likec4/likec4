import { SequenceOutline } from '@likec4/diagram'
import { styled, UnstyledButton } from '@likec4/styles/jsx'
import { Activity } from 'react'
import { selectIsWalkthrough, selectLeftColumnMode, selectLeftColumnOpen } from './leftColumn.machine'
import {
  LeftColumnActorContext,
  selectLeftColumnSnapshot,
  useLeftColumnActor,
  useLeftColumnSelector,
  useShellSelector,
} from './shell.ctx'
import { selectLeftColumn } from './shell.machine'
import { useDockShellStore } from './store'
import { SideDock } from './ui'
import { ViewsNav } from './ViewsNav'

/**
 * Left dock: the project's views, or the walkthrough outline while a walkthrough runs.
 * Shows the left column actor of the active tab: whether it is open and what it shows.
 * Its width is the same for all tabs (the layout's); the views filter too, it lives in this component.
 */
export function LeftColumn() {
  const leftColumn = useShellSelector(selectLeftColumn)
  // none until the first tab opens
  if (!leftColumn) {
    return null
  }
  return (
    <LeftColumnActorContext value={leftColumn}>
      <LeftDock />
    </LeftColumnActorContext>
  )
}

const selectDock = selectLeftColumnSnapshot(s => ({
  open: selectLeftColumnOpen(s),
  mode: selectLeftColumnMode(s),
  walkthrough: selectIsWalkthrough(s),
}))

function LeftDock() {
  const { width } = useDockShellStore().use.left()
  const { open, mode, walkthrough } = useLeftColumnSelector(selectDock)

  return (
    <SideDock
      side="left"
      aria-label={mode === 'outline' ? 'Walkthrough steps' : 'Views'}
      data-open={open}
      style={{ width }}>
      {walkthrough && <ModeTabs mode={mode} />}
      <Activity mode={open && mode === 'views' ? 'visible' : 'hidden'}>
        <ViewsNav />
      </Activity>
      {walkthrough && (
        <Activity mode={mode === 'outline' ? 'visible' : 'hidden'}>
          <SequenceOutline />
        </Activity>
      )}
    </SideDock>
  )
}

/**
 * During a walkthrough: switch between its steps and the views, the walkthrough goes on
 */
function ModeTabs({ mode }: { mode: 'views' | 'outline' }) {
  const leftColumn = useLeftColumnActor()
  return (
    <ModeTabList role="tablist" aria-label="Left dock">
      <ModeTab selected={mode === 'outline'} onClick={() => leftColumn.send({ type: 'show.outline' })}>
        Steps
      </ModeTab>
      <ModeTab selected={mode === 'views'} onClick={() => leftColumn.send({ type: 'show.views' })}>
        Views
      </ModeTab>
    </ModeTabList>
  )
}

function ModeTab({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: string }) {
  return (
    <UnstyledButton
      type="button"
      role="tab"
      layerStyle="button.default"
      textStyle="control"
      fontWeight="medium"
      display="inline-flex"
      alignItems="center"
      justifyContent="center"
      flex="1"
      height="[26px]"
      borderRadius="sm"
      aria-selected={selected}
      onClick={onClick}
    >
      {children}
    </UnstyledButton>
  )
}

const ModeTabList = styled('div', {
  base: {
    display: 'flex',
    gap: '1',
    padding: '1.5',
    borderBottomWidth: 'default',
    borderBottomStyle: 'solid',
    borderColor: 'border.subtle',
  },
})
