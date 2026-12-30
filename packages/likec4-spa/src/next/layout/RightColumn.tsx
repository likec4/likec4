import { isEventFromSearch } from '@likec4/diagram/custom'
import { styled } from '@likec4/styles/jsx'
import { IconArrowLeft, IconArrowsDiagonal, IconArrowsDiagonalMinimize2, IconPin, IconX } from '@tabler/icons-react'
import { type CSSProperties, type MouseEvent, useCallback, useEffect } from 'react'
import { DeploymentNodeInspector } from '../inspector/DeploymentNodeInspector'
import { EdgeInspector } from '../inspector/EdgeInspector'
import { ElementInspector } from '../inspector/ElementInspector'
import { InstanceInspector } from '../inspector/InstanceInspector'
import { ViewInspector } from '../inspector/ViewInspector'
import { selectDockShell, selectTabSnapshot, useShellSelector, useTab, useTabSelector } from '../state/ctx'
import { selectRightWidth } from '../state/dock'
import {
  selectExpandedElement,
  selectInspector,
  selectInspectorMode,
  selectInspectorShownAs,
} from '../state/tab.selectors'
import { type ElementSubject, expandedSubject, isElementSubject } from '../state/tab.state'
import { IconButton } from '../ui/buttons'
import { DockContent } from './DockContent'
import { DockResizeHandle } from './DockResizeHandle'
import { SideDock } from './ShellGrid'
import { useSwipeAway } from './useSwipeAway'

const selectRight = selectTabSnapshot(s => ({
  ...selectInspector(s),
  mode: selectInspectorMode(s),
  shownAs: selectInspectorShownAs(s),
  viewId: s.context.view.id,
  expandedOn: selectExpandedElement(s),
}))

const selectWidth = selectDockShell(selectRightWidth)

/** The inspector of an element: of the model, a deployed instance or a deployment node */
function InspectorOf({ subject, expanded = false }: { subject: ElementSubject; expanded?: boolean }) {
  switch (subject.type) {
    case 'element':
      return <ElementInspector fqn={subject.fqn} expanded={expanded} />
    case 'instance':
      return <InstanceInspector fqn={subject.fqn} expanded={expanded} />
    case 'deploymentNode':
      return <DeploymentNodeInspector fqn={subject.fqn} expanded={expanded} />
  }
}

/**
 * Right dock: the inspector of the tab shown. Shows what the tab's inspector picked:
 * an element, a relationship, or the view of the tab.
 * The tab says how (see `InspectorMode`), and its buttons only tell the tab: pinned it is a column the diagram
 * fits beside; floating over the diagram it has a pin to keep it, and goes on Escape; expanded on an element
 * (of the model, a deployed instance or a deployment node) it takes the place of the diagram and shows only that one
 * (the way back to the view is after the tabs, see `BackToView`; the button in its corner collapses it into the dock).
 * Its width is the same for all tabs, the layout's.
 */
export function RightColumn() {
  const width = useShellSelector(selectWidth)
  const tab = useTab()
  const { mode, shownAs, subject, canGoBack, viewId, expandedOn } = useTabSelector(selectRight)
  const open = mode !== 'closed'
  const peek = mode === 'peek'
  const expanded = mode === 'expanded'
  // On its way out it stays where it was shown (in its column, over the diagram, or in place of it), with what
  // it showed: the element it was expanded on is the one the inspector is left on
  const expandedSubjectOrLast = expandedOn ? expandedSubject(expandedOn) : isElementSubject(subject) ? subject : null
  const showsExpanded = shownAs === 'expanded' && expandedSubjectOrLast !== null
  // the buttons in the corner (32px each, with the gap): the title of the inspector keeps clear of them
  const actions = 1 + (canGoBack ? 1 : 0) + (peek ? 1 : 0) + (isElementSubject(subject) ? 1 : 0)
  const style: CSSProperties & Record<'--inspector-actions', string> = {
    // expanded, as wide as the place it takes
    ...shownAs !== 'expanded' && { width },
    '--inspector-actions': showsExpanded ? EXPANDED_ACTIONS : `${actions * 32}px`,
  }

  const dismiss = useCallback(() => tab.send({ type: 'inspector.dismiss' }), [tab])
  const collapse = useCallback(() => tab.send({ type: 'inspector.collapse' }), [tab])
  const toggle = useCallback(() => tab.send({ type: 'inspector.toggle' }), [tab])
  // A double click where the inspector of an element is free, on the sides of its content and below it:
  // the tab expands or collapses it. Not on the content (there a double click selects a word),
  // not on what has its own click (a button of the dock, the resize handle) and not in a menu it opened
  const onDoubleClick = (event: MouseEvent<HTMLElement>) => {
    const target = event.target
    if (
      !isElementSubject(subject)
      || !(target instanceof Element)
      || !event.currentTarget.contains(target)
      || target.closest(NOT_FREE) !== null
    ) {
      return
    }
    // what the double click selected beside it
    window.getSelection()?.removeAllRanges()
    tab.send({ type: 'inspector.dblclick' })
  }
  useDismissOnEscape(peek, dismiss)
  useDismissOnEscape(expanded, collapse)
  const ref = useSwipeAway<HTMLElement>({
    side: 'right',
    enabled: open && !expanded,
    onAway: toggle,
  })

  return (
    <SideDock
      ref={ref}
      side="right"
      aria-label="Inspector"
      data-open={open}
      data-mode={shownAs}
      style={style}
      onDoubleClick={onDoubleClick}
    >
      {showsExpanded && (
        <DockActions>
          <IconButton aria-label="Collapse to the side" title="Collapse to the side" onClick={collapse}>
            <IconArrowsDiagonalMinimize2 size={16} stroke={1.5} />
          </IconButton>
        </DockActions>
      )}
      {!showsExpanded && (
        <DockActions>
          <IconButton aria-label="Hide inspector" onClick={toggle}>
            <IconX size={16} stroke={1.5} />
          </IconButton>
          {peek && (
            <IconButton
              key="pin"
              aria-label="Keep inspector open"
              title="Keep open"
              onClick={() => tab.send({ type: 'inspector.pin' })}>
              <IconPin size={16} stroke={1.5} />
            </IconButton>
          )}
          {isElementSubject(subject) && (
            <IconButton
              key="page"
              aria-label="Open as page"
              title="Open as page"
              onClick={() => tab.send({ type: 'inspector.expand', subject })}>
              <IconArrowsDiagonal size={16} stroke={1.5} />
            </IconButton>
          )}
          {canGoBack && (
            <IconButton key="back" aria-label="Back" onClick={() => tab.send({ type: 'inspector.back' })}>
              <IconArrowLeft size={16} stroke={1.5} />
            </IconButton>
          )}
        </DockActions>
      )}
      <DockContent open={open}>
        {showsExpanded && <InspectorOf key={expandedSubjectOrLast.fqn} subject={expandedSubjectOrLast} expanded />}
        {!showsExpanded && isElementSubject(subject) && <InspectorOf subject={subject} />}
        {!showsExpanded && subject.type === 'edge' && <EdgeInspector viewId={viewId} edgeId={subject.id} />}
        {!showsExpanded && subject.type === 'view' && <ViewInspector viewId={viewId} />}
      </DockContent>
      {open && !expanded && <DockResizeHandle dock="inspector" width={width} />}
    </SideDock>
  )
}

/**
 * How far the title of the expanded page keeps from its right edge, for the one button in the corner.
 * The page is a column in the middle (see `InspectorBody`): the wider the inspector, the farther the column is
 * from the corner, down to nothing. `cqw` is of the `inspector` container, its body without the padding
 */
const EXPANDED_ACTIONS = 'max(0px, 32px - max(0px, (100cqw - 920px) / 2))'

/**
 * Where a double click is not one on the inspector: its content (marked by `InspectorBody`),
 * and what handles its own clicks
 */
const NOT_FREE = '[data-inspector-content], a, button, input, textarea, select, [role=button], [role=separator]'

/**
 * Escape closes the inspector that floats: after what handles it first (the relationships browser,
 * the search, a dropdown) and not while typing; the diagram still gets it (it clears its selection)
 */
function useDismissOnEscape(active: boolean, dismiss: () => void) {
  useEffect(() => {
    if (!active) {
      return
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || isEventFromSearch(event) || isTyping(event)) {
        return
      }
      dismiss()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [active, dismiss])
}

function isTyping(event: KeyboardEvent): boolean {
  const target = event.target
  return target instanceof HTMLElement
    && (target.isContentEditable || target.closest('input, textarea, select, [role=dialog], [role=menu]') !== null)
}

/** Back, pin and close, in the top corner of the dock; of the expanded page, the button that collapses it */
const DockActions = styled('div', {
  base: {
    position: 'absolute',
    top: '2',
    insetInlineEnd: '2',
    // over the head of the inspector, which sticks at the top
    zIndex: '[3]',
    display: 'flex',
    flexDirection: 'row-reverse',
    gap: '0.5',
  },
})
