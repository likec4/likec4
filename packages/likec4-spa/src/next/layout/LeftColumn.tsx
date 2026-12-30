import { type OutlineSteps, SequenceOutline } from '@likec4/diagram'
import { HStack, Txt } from '@likec4/styles/jsx'
import { useStore } from '@nanostores/react'
import { Activity } from 'react'
import { useLikeC4ProjectContext } from '../../context/safeCtx'
import { ChangedViews } from '../changes/ChangedViews'
import { DiffFooter } from '../changes/DiffFooter'
import { DiffModeSwitch } from '../changes/DiffModeSwitch'
import { KeepSelectionHighlighted } from '../changes/KeepSelectionHighlighted'
import { LayoutDrifts } from '../changes/LayoutDrifts'
import { ModelDiffChanges } from '../changes/ModelDiffChanges'
import { LayoutSwitch } from '../controls/LayoutSwitch'
import { DocsTree } from '../docs/DocsTree'
import { ElementsTree } from '../elements-tree/ElementsTree'
import { selectDockShell, selectTabSnapshot, useShellSelector, useTab, useTabSelector } from '../state/ctx'
import { type LeftDockSection, selectLeftWidth } from '../state/dock'
import { selectIsComparing, selectIsDiffDock, selectLeftDockMode, selectLeftDockOpen } from '../state/tab.selectors'
import { useShellActions } from '../state/useShellActions'
import { RecipeButton } from '../ui/buttons'
import { DockHead, DockHeadButton } from '../ui/dock'
import { ViewsNav } from '../views/ViewsNav'
import { DockContent } from './DockContent'
import { DockResizeHandle } from './DockResizeHandle'
import { SideDock } from './ShellGrid'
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
  docs: 'Docs',
  outline: 'Walkthrough steps',
  drifts: 'Layout drifts',
  changes: 'Changes of the diff',
} as const

const selectLeft = selectDockShell(d => ({
  width: selectLeftWidth(d),
  section: d.left.section,
  steps: d.left.walkthroughSteps,
}))

/**
 * Left dock: the project's views, the tree of its elements or its docs, the walkthrough outline while a walkthrough runs,
 * the drifts while the diagram compares its manual layout with the latest auto layout,
 * or what the selected model diff changes.
 * Whether it is open and what it shows are the active tab's (its `leftDock` region).
 * Its width is the same for all tabs (the layout's), the steps of a walkthrough have their own;
 * so are the choices between all steps and the current one, and between the views, the elements and the docs,
 * and the views filter, which lives in this component.
 */
export function LeftColumn() {
  const { width, steps, ...left } = useShellSelector(selectLeft)
  const hasDocs = useStore(useLikeC4ProjectContext().$docs).docs.length > 0
  // chosen in another project
  const section = left.section === 'docs' && !hasDocs ? 'views' : left.section
  const { open, mode, comparing, diff } = useTabSelector(selectDock)
  const tab = useTab()
  const onlyStep = mode === 'outline' && steps === 'current'
  const ref = useSwipeAway<HTMLElement>({
    side: 'left',
    enabled: open,
    onAway: () => tab.send({ type: 'leftDock.toggle' }),
  })

  return (
    <>
      <SideDock
        ref={ref}
        side="left"
        aria-label={leftDockLabel(mode, diff, section)}
        data-open={open}
        fitContent={onlyStep}
        style={{ width }}>
        <DockContent open={open}>
          {diff && (mode === 'views' || mode === 'changes') && <DiffState mode={mode} />}
          {mode === 'outline' && <WalkthroughState steps={steps} />}
          {comparing && <CompareLayoutsState />}
          <Activity mode={mode === 'views' && !diff ? 'visible' : 'hidden'}>
            <BrowseState section={section} hasDocs={hasDocs} />
          </Activity>
        </DockContent>
        {/* comparing layouts: with the dock closed too */}
        {(comparing || (open && mode === 'changes')) && <KeepSelectionHighlighted />}
      </SideDock>
      {/* not for a single step: the handle is as tall as the shell, and the card is not */}
      {open && !onlyStep && <DockResizeHandle dock={mode === 'outline' ? 'steps' : 'views'} width={width} />}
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
 * The project: its views, the tree of its elements, or its docs (if it has any). All stay as they were left
 * (the filter, what is expanded) while another one is shown
 */
function BrowseState({ section, hasDocs }: { section: LeftDockSection; hasDocs: boolean }) {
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
        {hasDocs && (
          <DockHeadButton
            role="tab"
            aria-selected={section === 'docs'}
            onClick={() => trigger.showLeftSection({ section: 'docs' })}>
            Docs
          </DockHeadButton>
        )}
      </DockHead>
      <Activity mode={section === 'views' ? 'visible' : 'hidden'}>
        <ViewsNav />
      </Activity>
      <Activity mode={section === 'elements' ? 'visible' : 'hidden'}>
        <ElementsTree />
      </Activity>
      {hasDocs && (
        <Activity mode={section === 'docs' ? 'visible' : 'hidden'}>
          <DocsTree />
        </Activity>
      )}
    </>
  )
}

/**
 * The steps of the walkthrough: all of them, or the card of the current one.
 * The button says what it leads to
 */
function WalkthroughState({ steps }: { steps: OutlineSteps }) {
  const trigger = useShellActions()
  const onlyStep = steps === 'current'
  return (
    <>
      <HStack justifyContent="space-between" paddingInlineStart="2.5" paddingInlineEnd="1.5" paddingTop="1.5">
        <Txt caption>{onlyStep ? 'Current step' : 'Outline'}</Txt>
        <RecipeButton
          variant="outline"
          size="sm"
          onClick={() => trigger.showSteps({ steps: onlyStep ? 'all' : 'current' })}>
          {onlyStep ? 'All steps' : 'Only this step'}
        </RecipeButton>
      </HStack>
      <SequenceOutline controls={false} steps={steps} />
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
