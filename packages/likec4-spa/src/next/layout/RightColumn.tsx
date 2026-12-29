import { isEventFromSearch } from '@likec4/diagram/custom'
import { styled } from '@likec4/styles/jsx'
import { IconArrowLeft, IconArrowsDiagonal, IconChevronLeft, IconPin, IconX } from '@tabler/icons-react'
import { type CSSProperties, type MouseEvent, useCallback, useEffect } from 'react'
import { EdgeInspector } from '../inspector/EdgeInspector'
import { ElementInspector } from '../inspector/ElementInspector'
import { ViewInspector } from '../inspector/ViewInspector'
import { selectDockShell, selectTabSnapshot, useShellSelector, useTab, useTabSelector } from '../state/ctx'
import {
  selectExpandedElement,
  selectInspector,
  selectInspectorMode,
  selectInspectorShownAs,
} from '../state/tab.selectors'
import { IconButton, RecipeButton } from '../ui/buttons'
import { DockContent } from './DockContent'
import { DockResizeHandle } from './DockResizeHandle'
import { SideDock } from './ShellGrid'
import { useSwipeAway } from './useSwipeAway'

const selectRight = selectTabSnapshot(s => ({
  ...selectInspector(s),
  mode: selectInspectorMode(s),
  shownAs: selectInspectorShownAs(s),
  viewId: s.context.view.id,
  viewTitle: s.context.view.title ?? s.context.view.id,
  expandedOn: selectExpandedElement(s),
}))

const selectWidth = selectDockShell(d => d.right.width)

/**
 * Right dock: the inspector of the tab shown. Shows what the tab's inspector picked:
 * an element, a relationship, or the view of the tab.
 * The tab says how (see `InspectorMode`), and its buttons only tell the tab: pinned it is a column the diagram
 * fits beside; floating over the diagram it has a pin to keep it, and goes on Escape; expanded on an element
 * it takes the place of the diagram and shows only that element, with a way back to the view.
 * Its width is the same for all tabs, the layout's.
 */
export function RightColumn() {
  const width = useShellSelector(selectWidth)
  const tab = useTab()
  const { mode, shownAs, subject, canGoBack, viewId, viewTitle, expandedOn } = useTabSelector(selectRight)
  const open = mode !== 'closed'
  const peek = mode === 'peek'
  const expanded = mode === 'expanded'
  // On its way out it stays where it was shown (in its column, over the diagram, or in place of it), with what
  // it showed: the element it was expanded on is the one the inspector is left on
  const expandedFqn = expandedOn?.fqn ?? (subject.type === 'element' ? subject.fqn : null)
  const showsExpanded = shownAs === 'expanded' && expandedFqn !== null
  // the buttons in the corner (32px each, with the gap): the title of the inspector keeps clear of them
  const actions = showsExpanded ? 0 : 1 + (canGoBack ? 1 : 0) + (peek ? 1 : 0) + (subject.type === 'element' ? 1 : 0)
  const style: CSSProperties & Record<'--inspector-actions', string> = {
    // expanded, as wide as the place it takes
    ...shownAs !== 'expanded' && { width },
    '--inspector-actions': `${actions * 32}px`,
  }

  const dismiss = useCallback(() => tab.send({ type: 'inspector.dismiss' }), [tab])
  const collapse = useCallback(() => tab.send({ type: 'inspector.collapse' }), [tab])
  const toggle = useCallback(() => tab.send({ type: 'inspector.toggle' }), [tab])
  // A double click on the inspector itself, not on what has its own click (a link, a button, a field,
  // the resize handle) and not in a menu it opened: the tab expands or collapses it
  const onDoubleClick = (event: MouseEvent<HTMLElement>) => {
    const target = event.target
    if (
      !(target instanceof Element)
      || !event.currentTarget.contains(target)
      || target.closest(HAS_OWN_CLICK) !== null
    ) {
      return
    }
    // the word the double click selected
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
        <ExpandedBar>
          <RecipeButton type="button" variant="outline" size="sm" onClick={collapse}>
            <IconChevronLeft size={14} stroke={1.75} aria-hidden />
            Back to {viewTitle}
          </RecipeButton>
        </ExpandedBar>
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
      <DockContent open={open}>
        {showsExpanded && <ElementInspector key={expandedFqn} fqn={expandedFqn} expanded />}
        {!showsExpanded && subject.type === 'element' && <ElementInspector fqn={subject.fqn} />}
        {!showsExpanded && subject.type === 'edge' && <EdgeInspector viewId={viewId} edgeId={subject.id} />}
        {!showsExpanded && subject.type === 'view' && <ViewInspector viewId={viewId} />}
      </DockContent>
      {open && !expanded && <DockResizeHandle dock="inspector" width={width} />}
    </SideDock>
  )
}

/** What handles its own clicks: a double click there is not one on the inspector */
const HAS_OWN_CLICK =
  'a, button, input, textarea, select, label, summary, [contenteditable=true], [role=button], [role=separator], [role=slider], [role=tab]'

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
