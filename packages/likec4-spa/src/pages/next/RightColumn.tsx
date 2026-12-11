import { IconX } from '@tabler/icons-react'
import { useViewContext } from '../../hooks'
import { Inspector } from './Inspector'
import { useDockShell, useDockShellActions } from './store'
import { IconButton, SideDock } from './ui'

/**
 * Right dock: the inspector of the selected element
 */
export function RightColumn() {
  const { projectId } = useViewContext()
  const { selected, width } = useDockShell(s => ({ selected: s.selected, width: s.right.width }))
  const trigger = useDockShellActions()

  return (
    <SideDock side="right" aria-label="Inspector" data-open={selected !== null} style={{ width }}>
      {selected && (
        <>
          <IconButton
            type="button"
            aria-label="Close"
            css={{ position: 'absolute', top: '2', right: '2' }}
            onClick={() => trigger.closeInspector()}
          >
            <IconX size={16} stroke={1.5} />
          </IconButton>
          <Inspector fqn={selected} projectId={projectId} />
        </>
      )}
    </SideDock>
  )
}
