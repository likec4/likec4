import { Activity } from 'react'
import { useDockShellStore } from './store'
import { SideDock } from './ui'
import { ViewsNav } from './ViewsNav'

/**
 * Left dock: the project's views
 */
export function LeftColumn() {
  const { open, width } = useDockShellStore().use.left()

  return (
    <SideDock
      side="left"
      aria-label="Views"
      data-open={open}
      style={{ width }}
      onTransitionEnd={(e) => {
        console.log(`onTransitionEnd`, e)
      }}>
      <Activity mode={open ? 'visible' : 'hidden'}>
        <ViewsNav />
      </Activity>
    </SideDock>
  )
}
