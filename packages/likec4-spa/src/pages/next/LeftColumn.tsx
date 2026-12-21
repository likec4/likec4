import { SequenceOutline } from '@likec4/diagram'
import { styled, UnstyledButton } from '@likec4/styles/jsx'
import { Activity } from 'react'
import { selectDockShell, selectTabSnapshot, useShellSelector, useTab, useTabSelector } from './ctx'
import { selectLeftWidth } from './dock'
import { DockResizeHandle } from './DockResizeHandle'
import { selectIsWalkthrough, selectLeftDockMode, selectLeftDockOpen } from './tab.machine'
import { SideDock } from './ui'
import { ViewsNav } from './ViewsNav'

const selectDock = selectTabSnapshot(s => ({
  open: selectLeftDockOpen(s),
  mode: selectLeftDockMode(s),
  walkthrough: selectIsWalkthrough(s),
}))

const selectLeftWidthValue = selectDockShell(selectLeftWidth)

/**
 * Left dock: the project's views, or the walkthrough outline while a walkthrough runs.
 * Whether it is open and what it shows are the active tab's (its `leftDock` region).
 * Its width is the same for all tabs (the layout's); the views filter too, it lives in this component.
 */
export function LeftColumn() {
  const width = useShellSelector(selectLeftWidthValue)
  const { open, mode, walkthrough } = useTabSelector(selectDock)

  return (
    <SideDock
      side="left"
      aria-label={mode === 'outline' ? 'Walkthrough steps' : 'Views'}
      data-open={open}
      style={{ width }}>
      {open && <DockResizeHandle side="left" width={width} />}
      {walkthrough && <ModeTabs mode={mode} />}
      <Activity mode={open && mode === 'views' ? 'visible' : 'hidden'}>
        <ViewsNav />
      </Activity>
      {walkthrough && (
        <Activity mode={mode === 'outline' ? 'visible' : 'hidden'}>
          <SequenceOutline controls={false} />
        </Activity>
      )}
    </SideDock>
  )
}

/**
 * During a walkthrough: switch between its steps and the views, the walkthrough goes on
 */
function ModeTabs({ mode }: { mode: 'views' | 'outline' }) {
  const tab = useTab()
  return (
    <ModeTabList role="tablist" aria-label="Left dock">
      <ModeTab selected={mode === 'outline'} onClick={() => tab.send({ type: 'leftDock.showOutline' })}>
        Steps
      </ModeTab>
      <ModeTab selected={mode === 'views'} onClick={() => tab.send({ type: 'leftDock.showViews' })}>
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
