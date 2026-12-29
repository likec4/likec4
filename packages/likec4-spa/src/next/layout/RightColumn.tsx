import { isEventFromSearch } from '@likec4/diagram/custom'
import { styled } from '@likec4/styles/jsx'
import { IconArrowLeft, IconArrowsDiagonal, IconChevronLeft, IconPin, IconX } from '@tabler/icons-react'
import { type CSSProperties, Activity, useCallback, useEffect, useState } from 'react'
import { EdgeInspector } from '../inspector/EdgeInspector'
import { ElementInspector } from '../inspector/ElementInspector'
import { ViewInspector } from '../inspector/ViewInspector'
import { selectDockShell, selectTabSnapshot, useShellSelector, useTab, useTabSelector } from '../state/ctx'
import { selectExpandedElement, selectInspector, selectIsCovered } from '../state/tab.selectors'
import { useShellActions } from '../state/useShellActions'
import { IconButton, RecipeButton } from '../ui/buttons'
import { DockResizeHandle } from './DockResizeHandle'
import { SideDock } from './ShellGrid'
import { useLingering } from './useLingering'
import { useSwipeAway } from './useSwipeAway'

const selectRight = selectTabSnapshot(s => ({
  ...selectInspector(s),
  viewId: s.context.view.id,
  viewTitle: s.context.view.title ?? s.context.view.id,
  expandedOn: selectExpandedElement(s),
  covered: selectIsCovered(s),
}))

const selectRightDock = selectDockShell(d => ({
  mode: d.right.mode,
  width: d.right.width,
}))

/**
 * Right dock: the inspector of the tab shown. Shows what the tab's inspector picked:
 * an element, a relationship, or the view of the tab.
 * Pinned it is a column the diagram fits beside; opened by what the user picked it floats over the diagram
 * (see `RightDockMode`), with a pin to keep it, and goes on Escape.
 * Expanded on an element (see `ExpandedElement`) it takes the place of the diagram, whatever the dock is,
 * and shows only that element; Escape, or its way back to the view, collapses it.
 */
export function RightColumn() {
  const trigger = useShellActions()
  const { mode, width } = useShellSelector(selectRightDock)
  const tab = useTab()
  const { subject, canGoBack, viewId, viewTitle, expandedOn, covered } = useTabSelector(selectRight)
  const expanded = expandedOn !== null
  // not under a layer that covers the shell (the relationships)
  const open = expanded ? !covered : mode !== 'closed'
  const peek = mode === 'peek' && !expanded
  const collapse = useCallback(() => tab.send({ type: 'inspector.collapse' }), [tab])
  // on its way out it stays where it was: in its column, or over the diagram
  const [place, setPlace] = useState<'pinned' | 'peek'>('peek')
  if (mode !== 'closed' && mode !== place) {
    setPlace(mode)
  }
  // the buttons in the corner (32px each, with the gap): the title of the inspector keeps clear of them
  const actions = expanded ? 0 : 1 + (canGoBack ? 1 : 0) + (peek ? 1 : 0) + (subject.type === 'element' ? 1 : 0)
  const style: CSSProperties & Record<'--inspector-actions', string> = {
    // expanded, as wide as the place it takes
    ...!expanded && { width },
    '--inspector-actions': `${actions * 32}px`,
  }

  useDismissOnEscape(peek, trigger.dismissRight)
  useDismissOnEscape(expanded && open, collapse)
  const ref = useSwipeAway<HTMLElement>({
    side: 'right',
    enabled: open && !expanded,
    onAway: trigger.toggleRight,
  })
  const visible = useLingering(open, ref)

  return (
    <SideDock
      ref={ref}
      side="right"
      aria-label="Inspector"
      data-open={open}
      // expanded it is in its own place, neither a column nor floating
      data-mode={expanded ? 'expanded' : place}
      style={style}
    >
      {expanded && (
        <ExpandedBar>
          <RecipeButton type="button" variant="outline" size="sm" onClick={collapse}>
            <IconChevronLeft size={14} stroke={1.75} aria-hidden />
            Back to {viewTitle}
          </RecipeButton>
        </ExpandedBar>
      )}
      {!expanded && (
        <DockActions>
          <IconButton aria-label="Hide inspector" onClick={() => trigger.toggleRight()}>
            <IconX size={16} stroke={1.5} />
          </IconButton>
          {peek && (
            <IconButton key="pin" aria-label="Keep inspector open" title="Keep open" onClick={() => trigger.pinRight()}>
              <IconPin size={16} stroke={1.5} />
            </IconButton>
          )}
          {subject.type === 'element' && (
            <IconButton
              key="page"
              aria-label="Open as page"
              title="Open as page"
              onClick={() => tab.send({ type: 'inspector.expand', fqn: subject.fqn })}>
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
      <Activity mode={visible ? 'visible' : 'hidden'}>
        {expandedOn && <ElementInspector key={expandedOn.fqn} fqn={expandedOn.fqn} expanded />}
        {!expanded && subject.type === 'element' && <ElementInspector fqn={subject.fqn} />}
        {!expanded && subject.type === 'edge' && <EdgeInspector viewId={viewId} edgeId={subject.id} />}
        {!expanded && subject.type === 'view' && <ViewInspector viewId={viewId} />}
      </Activity>
      {open && !expanded && <DockResizeHandle dock="inspector" width={width} />}
    </SideDock>
  )
}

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

/** The way back to the view, over the expanded inspector: always in sight */
const ExpandedBar = styled('div', {
  base: {
    flex: 'none',
    display: 'flex',
    alignItems: 'center',
    padding: '2',
    borderBottomWidth: 'default',
    borderBottomStyle: 'solid',
    borderColor: 'border.subtle',
  },
})

/** Back, pin and close, in the top corner of the dock */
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
