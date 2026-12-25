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
  selectIsWalkthrough,
  selectLeftDockMode,
  selectLeftDockOpen,
} from './tab.machine'
import { SideDock } from './ui'
import { ViewsNav } from './ViewsNav'

const selectDock = selectTabSnapshot(s => ({
  open: selectLeftDockOpen(s),
  mode: selectLeftDockMode(s),
  walkthrough: selectIsWalkthrough(s),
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
 * Its width is the same for all tabs (the layout's); the views filter too, it lives in this component.
 */
export function LeftColumn() {
  const width = useShellSelector(selectLeftWidthValue)
  const { open, mode, walkthrough, comparing, diff } = useTabSelector(selectDock)

  return (
    <SideDock
      side="left"
      aria-label={diff && mode === 'views' ? 'Changed views' : labels[mode]}
      data-open={open}
      style={{ width }}>
      {walkthrough && (
        <ModeTabs
          own={{ label: 'Steps', selected: mode === 'outline', show: 'leftDock.showOutline' }}
          views="Views"
        />
      )}
      {diff && (
        <ModeTabs
          own={{ label: 'Diff', selected: mode === 'changes', show: 'leftDock.showChanges' }}
          views="Changed views"
        />
      )}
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
      {walkthrough && (
        <Activity mode={mode === 'outline' ? 'visible' : 'hidden'}>
          <SequenceOutline controls={false} />
        </Activity>
      )}
      {comparing && open && <LayoutDrifts />}
      {diff && open && <DiffFooter />}
      {/* with the dock closed too */}
      {comparing && <KeepSelectionHighlighted />}
      {open && <DockResizeHandle side="left" width={width} />}
    </SideDock>
  )
}

/**
 * During a walkthrough, or with a model diff selected: switch between its own list and the views, it goes on
 */
function ModeTabs({ own, views }: {
  own: { label: string; selected: boolean; show: 'leftDock.showOutline' | 'leftDock.showChanges' }
  /** The label of the views: all of them, or those the diff changes */
  views: string
}) {
  const tab = useTab()
  return (
    <DockHead role="tablist" aria-label="Left dock">
      <DockHeadButton role="tab" aria-selected={own.selected} onClick={() => tab.send({ type: own.show })}>
        {own.label}
      </DockHeadButton>
      <DockHeadButton role="tab" aria-selected={!own.selected} onClick={() => tab.send({ type: 'leftDock.showViews' })}>
        {views}
      </DockHeadButton>
    </DockHead>
  )
}
