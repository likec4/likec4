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
import { useLingering } from './useLingering'
import { useSwipeAway } from './useSwipeAway'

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
  const tab = useTab()
  const ref = useSwipeAway<HTMLElement>({
    side: 'left',
    enabled: open,
    onAway: () => tab.send({ type: 'leftDock.toggle' }),
  })
  const visible = useLingering(open, ref)

  return (
    <>
      <SideDock
        ref={ref}
        side="left"
        aria-label={diff && mode === 'views' ? 'Changed views' : labels[mode]}
        data-open={open}
        style={{ width }}>
        <Activity mode={visible ? 'visible' : 'hidden'}>
          {diff && (mode === 'views' || mode === 'changes') && <DiffState mode={mode} />}
          {mode === 'outline' && <SequenceOutline controls={false} />}
          {comparing && <CompareLayoutsState />}
          <Activity mode={mode === 'views' && !diff ? 'visible' : 'hidden'}>
            <ViewsNav />
          </Activity>
        </Activity>
        {/* comparing layouts: with the dock closed too */}
        {(comparing || (open && mode === 'changes')) && <KeepSelectionHighlighted />}
      </SideDock>
      {open && <DockResizeHandle dock={mode === 'outline' ? 'steps' : 'views'} width={width} />}
    </>
  )
}

function DiffState({ mode }: { mode: 'changes' | 'views' }) {
  const tab = useTab()
  return (
    <>
      <DockHead role="tablist" aria-label="Left dock">
        <DockHeadButton
          role="tab"
          aria-selected={mode === 'changes'}
          onClick={() => tab.send({ type: 'leftDock.showChanges' })}>
          Diff
        </DockHeadButton>
        <DockHeadButton
          role="tab"
          aria-selected={mode === 'views'}
          onClick={() => tab.send({ type: 'leftDock.showViews' })}>
          Changed views
        </DockHeadButton>
      </DockHead>
      <Activity mode={mode === 'changes' ? 'visible' : 'hidden'}>
        <DiffModeSwitch />
        <ModelDiffChanges />
      </Activity>
      <Activity mode={mode === 'views' ? 'visible' : 'hidden'}>
        <ChangedViews />
      </Activity>
      <DiffFooter />
    </>
  )
}

function CompareLayoutsState() {
  return (
    <>
      <DockHead>
        <LayoutSwitch fullWidth />
      </DockHead>
      <LayoutDrifts />
    </>
  )
}
