import { SequenceOutline } from '@likec4/diagram'
import { Activity } from 'react'
import { useDockShellStore } from './store'
import { SideDock } from './ui'
import { ViewsNav } from './ViewsNav'

/**
 * Left dock: the project's views, or the walkthrough outline while a walkthrough runs
 */
export function LeftColumn() {
  const { open, width, walkthrough } = useDockShellStore().use.left()

  return (
    <SideDock
      side="left"
      aria-label={walkthrough ? 'Walkthrough steps' : 'Views'}
      data-open={open}
      style={{ width }}>
      <Activity mode={open && !walkthrough ? 'visible' : 'hidden'}>
        <ViewsNav />
      </Activity>
      {walkthrough && <SequenceOutline />}
    </SideDock>
  )
}
