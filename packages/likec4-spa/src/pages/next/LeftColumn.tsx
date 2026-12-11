import { useViewContext } from '../../hooks'
import { useDockShell, useDockShellActions } from './store'
import { SideDock } from './ui'
import { ViewsNav } from './ViewsNav'

/**
 * Left dock: the project's views
 */
export function LeftColumn() {
  const { projectId, viewId } = useViewContext()
  const { open, width } = useDockShell(s => s.left)
  const trigger = useDockShellActions()

  return (
    <SideDock side="left" aria-label="Views" data-open={open} style={{ width }}>
      <ViewsNav currentViewId={viewId} projectId={projectId} onPick={() => trigger.closeInspector()} />
    </SideDock>
  )
}
