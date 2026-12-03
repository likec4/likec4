import type { PropsWithChildren } from 'react'
import { useStore } from '@xstate/store-react'
import { WorkspaceSearchContext, workspaceSearchLogic } from './store'
import { WorkspaceSearch } from './WorkspaceSearch'

/**
 * State of the workspace search, shared by the trigger and the overlay.
 * Renders the overlay and binds `mod+K` and `/` to open it
 */
export function WorkspaceSearchProvider({ children }: PropsWithChildren) {
  const store = useStore(workspaceSearchLogic)
  return (
    <WorkspaceSearchContext value={store}>
      {children}
      <WorkspaceSearch />
    </WorkspaceSearchContext>
  )
}
