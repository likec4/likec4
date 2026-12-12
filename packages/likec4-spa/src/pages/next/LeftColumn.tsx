import { SequenceOutline } from '@likec4/diagram'
import { styled, UnstyledButton } from '@likec4/styles/jsx'
import { Activity } from 'react'
import { selectIsWalkthrough, selectLeftColumnMode } from './leftColumn.machine'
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
 * What it shows is the left column actor's (a child of the shell); its size and whether it is open, the layout's.
 */
export function LeftColumn() {
  const leftColumn = useShellSelector(selectLeftColumn)
  // the shell starts on mount, its children with it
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
  mode: selectLeftColumnMode(s),
  walkthrough: selectIsWalkthrough(s),
}))

function LeftDock() {
  const { open, width } = useDockShellStore().use.left()
  const { mode, walkthrough } = useLeftColumnSelector(selectDock)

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
