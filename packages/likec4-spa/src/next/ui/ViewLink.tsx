import type { ViewId } from '@likec4/core/types'
import type { MouseEvent, ReactNode } from 'react'
import { RowLink } from './rows'

/** A view of the list, the one shown is marked */
export function ViewLink({ view, hint, onClick, children }: {
  view: { id: ViewId; title: string }
  /** On hover: the title with its folders, where it tells views of the same title apart */
  hint?: string | undefined
  onClick?: ((event: MouseEvent) => void) | undefined
  children?: ReactNode
}) {
  return (
    <RowLink
      from="/project/$projectId/"
      to="./next/$viewId/"
      params={{ viewId: view.id }}
      title={hint}
      onClick={onClick}
      activeProps={{
        'aria-current': 'page',
      }}
      search
    >
      <span>{view.title}</span>
      {children}
    </RowLink>
  )
}
