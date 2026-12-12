import { IconX } from '@tabler/icons-react'
import { Activity } from 'react'
import { CurrentViewInspector, ElementInspector } from './Inspector'
import { useDockShellStore } from './store'
import { IconButton, SideDock } from './ui'

/**
 * Right dock: the inspector. Shows the selected element, or the current view when nothing is selected.
 * Only the user opens and hides it.
 */
export function RightColumn() {
  const { trigger, use } = useDockShellStore()
  const { open, width, selected } = use.right()

  return (
    <SideDock side="right" aria-label="Inspector" data-open={open} style={{ width }}>
      <IconButton
        aria-label="Hide inspector"
        style={{ position: 'absolute', top: 8, right: 8 }}
        onClick={() => trigger.toggleRight()}
      >
        <IconX size={16} stroke={1.5} />
      </IconButton>
      <Activity mode={open ? 'visible' : 'hidden'}>
        {selected
          ? <ElementInspector fqn={selected} />
          : <CurrentViewInspector />}
      </Activity>
    </SideDock>
  )
}
