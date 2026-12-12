import { IconArrowLeft, IconX } from '@tabler/icons-react'
import { Activity } from 'react'
import { EdgeInspector } from './EdgeInspector'
import { ElementInspector, ViewInspector } from './Inspector'
import { selectTabSnapshot, useTab, useTabSelector } from './shell.ctx'
import { useDockShellStore } from './store'
import { selectInspector } from './tab.machine'
import { IconButton, SideDock } from './ui'

const selectRight = selectTabSnapshot(s => ({
  ...selectInspector(s),
  viewId: s.context.view.id,
}))

/**
 * Right dock: the inspector of the tab shown. Shows what the tab's inspector picked:
 * an element, or the view of the tab. Only the user opens and hides it (the same for all tabs).
 */
export function RightColumn() {
  const { trigger, use } = useDockShellStore()
  const { open, width } = use.right()
  const tab = useTab()
  const { subject, canGoBack, viewId } = useTabSelector(selectRight)

  return (
    <SideDock side="right" aria-label="Inspector" data-open={open} style={{ width }}>
      {canGoBack && (
        <IconButton
          aria-label="Back"
          style={{ position: 'absolute', top: 8, insetInlineEnd: 40 }}
          onClick={() => tab.send({ type: 'inspector.back' })}
        >
          <IconArrowLeft size={16} stroke={1.5} />
        </IconButton>
      )}
      <IconButton
        aria-label="Hide inspector"
        style={{ position: 'absolute', top: 8, insetInlineEnd: 8 }}
        onClick={() => trigger.toggleRight()}
      >
        <IconX size={16} stroke={1.5} />
      </IconButton>
      <Activity mode={open ? 'visible' : 'hidden'}>
        {subject.type === 'element' && <ElementInspector fqn={subject.fqn} />}
        {subject.type === 'edge' && <EdgeInspector viewId={viewId} edgeId={subject.id} />}
        {subject.type === 'view' && <ViewInspector viewId={viewId} />}
      </Activity>
    </SideDock>
  )
}
