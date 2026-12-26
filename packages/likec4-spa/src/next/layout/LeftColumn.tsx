import { SequenceOutline } from '@likec4/diagram'
import { Activity } from 'react'
import { ChangedViews } from '../changes/ChangedViews'
import { DiffFooter } from '../changes/DiffFooter'
import { DiffModeSwitch } from '../changes/DiffModeSwitch'
import { KeepSelectionHighlighted } from '../changes/KeepSelectionHighlighted'
import { LayoutDrifts } from '../changes/LayoutDrifts'
import { ModelDiffChanges } from '../changes/ModelDiffChanges'
import { LayoutSwitch } from '../controls/LayoutSwitch'
import { selectDockShell, selectTabSnapshot, useShellSelector, useTab, useTabSelector } from '../state/ctx'
import { selectLeftWidth } from '../state/dock'
import { selectIsComparing, selectIsDiffDock, selectLeftDockMode, selectLeftDockOpen } from '../state/tab.selectors'
import { DockHead, DockHeadButton } from '../ui/dock'
import { ViewsNav } from '../views/ViewsNav'
import { DockResizeHandle } from './DockResizeHandle'
import { SideDock } from './ShellGrid'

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
