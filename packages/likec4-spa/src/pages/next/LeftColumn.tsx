import { SequenceOutline } from '@likec4/diagram'
import { styled, UnstyledButton } from '@likec4/styles/jsx'
import { useSelector } from '@xstate/react'
import { Activity } from 'react'
import { type LeftColumnActorRef, selectIsWalkthrough, selectLeftColumnMode } from './leftColumn.machine'
import { useShellSelector } from './shell.context'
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
  return leftColumn ? <LeftDock leftColumn={leftColumn} /> : null
}

function LeftDock({ leftColumn }: { leftColumn: LeftColumnActorRef }) {
  const { open, width } = useDockShellStore().use.left()
  const mode = useSelector(leftColumn, selectLeftColumnMode)
  const walkthrough = useSelector(leftColumn, selectIsWalkthrough)

  return (
    <SideDock
      side="left"
      aria-label={mode === 'outline' ? 'Walkthrough steps' : 'Views'}
      data-open={open}
      style={{ width }}>
      {walkthrough && <ModeTabs leftColumn={leftColumn} mode={mode} />}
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
function ModeTabs({ leftColumn, mode }: { leftColumn: LeftColumnActorRef; mode: 'views' | 'outline' }) {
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
