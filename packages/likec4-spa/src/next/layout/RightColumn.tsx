import { isEventFromSearch } from '@likec4/diagram/custom'
import { styled } from '@likec4/styles/jsx'
import { IconArrowLeft, IconPin, IconX } from '@tabler/icons-react'
import { type CSSProperties, Activity, useEffect, useState } from 'react'
import { EdgeInspector } from '../inspector/EdgeInspector'
import { ElementInspector } from '../inspector/ElementInspector'
import { ViewInspector } from '../inspector/ViewInspector'
import { selectDockShell, selectTabSnapshot, useShellSelector, useTab, useTabSelector } from '../state/ctx'
import { selectInspector } from '../state/tab.selectors'
import { useShellActions } from '../state/useShellActions'
import { IconButton } from '../ui/buttons'
import { DockResizeHandle } from './DockResizeHandle'
import { SideDock } from './ShellGrid'
import { useLingering } from './useLingering'
import { useSwipeAway } from './useSwipeAway'

const selectRight = selectTabSnapshot(s => ({
  ...selectInspector(s),
  viewId: s.context.view.id,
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
 */
export function RightColumn() {
  const trigger = useShellActions()
  const { mode, width } = useShellSelector(selectRightDock)
  const tab = useTab()
  const { subject, canGoBack, viewId } = useTabSelector(selectRight)
  const open = mode !== 'closed'
  const peek = mode === 'peek'
  // on its way out it stays where it was: in its column, or over the diagram
  const [place, setPlace] = useState<'pinned' | 'peek'>('peek')
  if (mode !== 'closed' && mode !== place) {
    setPlace(mode)
  }
  // the buttons in the corner (32px each, with the gap): the title of the inspector keeps clear of them
  const actions = 1 + (canGoBack ? 1 : 0) + (peek ? 1 : 0)
  const style: CSSProperties & Record<'--inspector-actions', string> = {
    width,
    '--inspector-actions': `${actions * 32}px`,
  }

  useDismissOnEscape(peek, trigger.dismissRight)
  const ref = useSwipeAway<HTMLElement>({
    side: 'right',
    enabled: open,
    onAway: trigger.toggleRight,
  })
  const visible = useLingering(open, ref)

  return (
    <SideDock
      ref={ref}
      side="right"
      aria-label="Inspector"
      data-open={open}
      data-mode={place}
      style={style}
    >
      <DockActions>
        <IconButton aria-label="Hide inspector" onClick={() => trigger.toggleRight()}>
          <IconX size={16} stroke={1.5} />
        </IconButton>
        {peek && (
          <IconButton key="pin" aria-label="Keep inspector open" title="Keep open" onClick={() => trigger.pinRight()}>
            <IconPin size={16} stroke={1.5} />
          </IconButton>
        )}
        {canGoBack && (
          <IconButton key="back" aria-label="Back" onClick={() => tab.send({ type: 'inspector.back' })}>
            <IconArrowLeft size={16} stroke={1.5} />
          </IconButton>
        )}
      </DockActions>
      <Activity mode={visible ? 'visible' : 'hidden'}>
        {subject.type === 'element' && <ElementInspector fqn={subject.fqn} />}
        {subject.type === 'edge' && <EdgeInspector viewId={viewId} edgeId={subject.id} />}
        {subject.type === 'view' && <ViewInspector viewId={viewId} />}
      </Activity>
      {open && <DockResizeHandle dock="inspector" width={width} />}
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
