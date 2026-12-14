import type { ViewId } from '@likec4/core/types'
import type { PropsWithChildren } from 'react'
import { createViewAtoms } from './atoms'
import { LikeC4ViewCtx, useLikeC4ProjectContext } from './safeCtx'

/**
 * The view the user is on: atoms of the view id, its view model and its view (in the selected layout)
 */
export type LikeC4ViewContextValue = ReturnType<typeof createViewAtoms>

/**
 * Provides the view the user is on, inside `LikeC4ProjectContext`.
 * A new view id creates a new context, so children read the new view in the same render,
 * and the layout is back to manual.
 */
export function LikeC4ViewContext({ viewId, children }: PropsWithChildren<{ viewId: ViewId }>) {
  const { $model } = useLikeC4ProjectContext()
  return (
    <LikeC4ViewCtx value={createViewAtoms($model, viewId)}>
      {children}
    </LikeC4ViewCtx>
  )
}
