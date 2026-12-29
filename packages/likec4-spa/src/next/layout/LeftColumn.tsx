import { SequenceOutline } from '@likec4/diagram'
import { Activity } from 'react'
import { ChangedViews } from '../changes/ChangedViews'
import { DiffFooter } from '../changes/DiffFooter'
import { DiffModeSwitch } from '../changes/DiffModeSwitch'
import { KeepSelectionHighlighted } from '../changes/KeepSelectionHighlighted'
import { LayoutDrifts } from '../changes/LayoutDrifts'
import { ModelDiffChanges } from '../changes/ModelDiffChanges'
import { LayoutSwitch } from '../controls/LayoutSwitch'
import { ElementsTree } from '../elements-tree/ElementsTree'
import { selectDockShell, selectTabSnapshot, useShellSelector, useTab, useTabSelector } from '../state/ctx'
import { type LeftDockSection, selectLeftWidth } from '../state/dock'
import { selectIsComparing, selectIsDiffDock, selectLeftDockMode, selectLeftDockOpen } from '../state/tab.selectors'
import { useShellActions } from '../state/useShellActions'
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
  elements: 'Elements',
  outline: 'Walkthrough steps',
  drifts: 'Layout drifts',
  changes: 'Changes of the diff',
} as const

const selectLeft = selectDockShell(d => ({
  width: selectLeftWidth(d),
  section: d.left.section,
}))

/**
 * Left dock: the project's views or the tree of its elements, the walkthrough outline while a walkthrough runs,
 * the drifts while the diagram compares its manual layout with the latest auto layout,
 * or what the selected model diff changes.
 * Whether it is open and what it shows are the active tab's (its `leftDock` region).
 * Its width is the same for all tabs (the layout's), the steps of a walkthrough have their own;
 * so is the choice between the views and the elements, and the views filter, which lives in this component.
 */
export function LeftColumn() {
  const { width, section } = useShellSelector(selectLeft)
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
        aria-label={leftDockLabel(mode, diff, section)}
        data-open={open}
        style={{ width }}>
        <Activity mode={visible ? 'visible' : 'hidden'}>
          {diff && (mode === 'views' || mode === 'changes') && <DiffState mode={mode} />}
          {mode === 'outline' && <SequenceOutline controls={false} />}
          {comparing && <CompareLayoutsState />}
          <Activity mode={mode === 'views' && !diff ? 'visible' : 'hidden'}>
            <BrowseState section={section} />
          </Activity>
        </Activity>
        {/* comparing layouts: with the dock closed too */}
        {(comparing || (open && mode === 'changes')) && <KeepSelectionHighlighted />}
      </SideDock>
      {open && <DockResizeHandle dock={mode === 'outline' ? 'steps' : 'views'} width={width} />}
    </>
  )
}

function leftDockLabel(mode: keyof typeof labels, diff: boolean, section: LeftDockSection): string {
  switch (true) {
    case mode !== 'views':
      return labels[mode]
    case diff:
      return 'Changed views'
    default:
      return labels[section]
  }
}

/**
 * The project: its views, or the tree of its elements. Both stay as they were left
 * (the filter, what is expanded) while the other one is shown
 */
function BrowseState({ section }: { section: LeftDockSection }) {
  const trigger = useShellActions()
  return (
    <>
      <DockHead role="tablist" aria-label="Left dock">
        <DockHeadButton
          role="tab"
          aria-selected={section === 'views'}
          onClick={() => trigger.showLeftSection({ section: 'views' })}>
          Views
        </DockHeadButton>
        <DockHeadButton
          role="tab"
          aria-selected={section === 'elements'}
          onClick={() => trigger.showLeftSection({ section: 'elements' })}>
          Elements
        </DockHeadButton>
      </DockHead>
      <Activity mode={section === 'views' ? 'visible' : 'hidden'}>
        <ViewsNav />
      </Activity>
      <Activity mode={section === 'elements' ? 'visible' : 'hidden'}>
        <ElementsTree />
      </Activity>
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
