import { IconX } from '@tabler/icons-react'
import { useViewContext } from '../../hooks'
import { ElementInspector, ViewInspector } from './Inspector'
import { useDockShell, useDockShellActions } from './store'
import { IconButton, SideDock } from './ui'

/**
 * Right dock: the inspector. Shows the selected element, or the current view when nothing is selected.
 * Only the user opens and hides it.
 */
export function RightColumn() {
  const { projectId, viewId } = useViewContext()
  const { open, width, selected } = useDockShell(s => ({
    open: s.right.open,
    width: s.right.width,
    selected: s.selected,
  }))
  const trigger = useDockShellActions()

  return (
    <SideDock side="right" aria-label="Inspector" data-open={open} style={{ width }}>
      <IconButton
        type="button"
        aria-label="Hide inspector"
        css={{ position: 'absolute', top: '2', right: '2' }}
        onClick={() => trigger.toggleRight()}
      >
        <IconX size={16} stroke={1.5} />
      </IconButton>
      {selected
        ? <ElementInspector fqn={selected} projectId={projectId} />
        : <ViewInspector viewId={viewId} />}
    </SideDock>
  )
}
