import type { ProjectId, ViewId } from '@likec4/core/types'
import type { CSSProperties, MouseEvent, PropsWithChildren } from 'react'
import { expandedSearch } from '../state/navigation'
import { RowLink } from './rows'

export type ViewLinkProps = {
  /** Project ID for navigation */
  projectId?: ProjectId
  /** Tab ID for navigation */
  tabId?: string
  view: { id: ViewId; title: string }
  /** On hover: the title with its folders, where it tells views of the same title apart */
  hint?: string | undefined
  onClick?: ((event: MouseEvent) => void) | undefined
  className?: string
  style?: CSSProperties
}

/** A view of the list, the one shown is marked */
export function ViewLink({
  view,
  projectId,
  tabId,
  hint,
  children,
  ...rest
}: PropsWithChildren<ViewLinkProps>) {
  return (
    <RowLink
      {...rest}
      from="/project/$projectId/"
      to="./next/$viewId/"
      params={projectId ? { projectId, viewId: view.id } : { viewId: view.id }}
      title={hint}
      activeProps={{
        'aria-current': 'page',
      }}
      // the inspector collapses: it was expanded over the view left
      search={(s) => ({ ...s, ...expandedSearch(null), ...tabId && { tab: tabId } })}
    >
      <span>{view.title}</span>
      {children}
    </RowLink>
  )
}
