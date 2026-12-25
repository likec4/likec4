import { SequenceOutline } from '@likec4/diagram'
import { Activity } from 'react'
import { ChangedViews } from './ChangedViews'
import { selectDockShell, selectTabSnapshot, useShellSelector, useTab, useTabSelector } from './ctx'
import { DiffFooter } from './DiffFooter'
import { DiffModeSwitch } from './DiffModeSwitch'
import { selectLeftWidth } from './dock'
import { DockHead, DockHeadButton } from './DockHead'
import { DockResizeHandle } from './DockResizeHandle'
import { LayoutDrifts } from './LayoutDrifts'
import { LayoutSwitch } from './LayoutSwitch'
import { ModelDiffChanges } from './ModelDiffChanges'
import { KeepSelectionHighlighted } from './selection-highlight'
import {
  selectIsComparing,
  selectIsDiffDock,
  selectLeftDockMode,
  selectLeftDockOpen,
} from './tab.machine'
import { SideDock } from './ui'
import { ViewsNav } from './ViewsNav'

const selectDock = selectTabSnapshot(s => ({
  open: selectLeftDockOpen(s),
  mode: selectLeftDockMode(s),
  comparing: selectIsComparing(s),
  diff: selectIsDiffDock(s),
}))

const labels = {
  views: 'Views',
  outline: 'Walkthrough steps',
  drifts: 'Layout drifts',
  changes: 'Changes of the diff',
} as const

const selectLeftWidthValue = selectDockShell(selectLeftWidth)

/**
 * Left dock: the project's views, the walkthrough outline while a walkthrough runs,
 * the drifts while the diagram compares its manual layout with the latest auto layout,
 * or what the selected model diff changes.
 * Whether it is open and what it shows are the active tab's (its `leftDock` region).
 * Its width is the same for all tabs (the layout's), the steps of a walkthrough have their own;
 * the views filter is the same for all tabs too, it lives in this component.
 */
export function LeftColumn() {
  const width = useShellSelector(selectLeftWidthValue)
  const { open, mode, comparing, diff } = useTabSelector(selectDock)

  return (
    <>
      <SideDock
        side="left"
        aria-label={diff && mode === 'views' ? 'Changed views' : labels[mode]}
        data-open={open}
        style={{ width }}>
        {diff && <DiffTabs changes={mode === 'changes'} />}
        {mode === 'changes' && open && (
          <>
            <DiffModeSwitch />
            <ModelDiffChanges />
            <KeepSelectionHighlighted />
          </>
        )}
        {comparing && open && (
          <DockHead>
            <LayoutSwitch fullWidth />
          </DockHead>
        )}
        {diff && (
          <Activity mode={open && mode === 'views' ? 'visible' : 'hidden'}>
            <ChangedViews />
          </Activity>
        )}
        <Activity mode={open && mode === 'views' && !diff ? 'visible' : 'hidden'}>
          <ViewsNav />
        </Activity>
        {mode === 'outline' && <SequenceOutline controls={false} />}
        {comparing && open && <LayoutDrifts />}
        {diff && open && <DiffFooter />}
        {/* with the dock closed too */}
        {comparing && <KeepSelectionHighlighted />}
      </SideDock>
      {open && <DockResizeHandle dock={mode === 'outline' ? 'steps' : 'views'} width={width} />}
    </>
  )
}

/**
 * With a model diff selected: switch between its changes and the views it changes
 */
function DiffTabs({ changes }: {
  /** The changes are shown, not the views */
  changes: boolean
}) {
  const tab = useTab()
  return (
    <DockHead role="tablist" aria-label="Left dock">
      <DockHeadButton role="tab" aria-selected={changes} onClick={() => tab.send({ type: 'leftDock.showChanges' })}>
        Diff
      </DockHeadButton>
      <DockHeadButton role="tab" aria-selected={!changes} onClick={() => tab.send({ type: 'leftDock.showViews' })}>
        Changed views
      </DockHeadButton>
    </DockHead>
  )
}
