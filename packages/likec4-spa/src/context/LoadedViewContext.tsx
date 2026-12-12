import type { LayoutedView } from '@likec4/core/types'
import type { ReactNode } from 'react'
import { createContext, use, useMemo } from 'react'
import { type ViewContext, useViewContext } from '../hooks'

/**
 * The view of the URL, loaded: as {@link useViewContext} gives it, with the view always there
 */
export type LoadedView = Omit<ViewContext, 'view'> & {
  /**
   * The view of the URL (its compare view while comparing), in the selected layout
   */
  readonly view: LayoutedView
}

const LoadedViewCtx = createContext<LoadedView | null>(null)
LoadedViewCtx.displayName = 'LoadedViewContext'

/**
 * Renders the children only once the view of the URL is there, and gives it to them ({@link useLoadedView}).
 * Inside `LikeC4ViewContext`.
 *
 * @param notLoaded what to render while there is no view (not found, or only in a diff)
 */
export function LoadedViewContext({ notLoaded, children }: { notLoaded: ReactNode; children: ReactNode }) {
  const { view, compareView, isComparing, projectId, viewId, setLayoutType, $likec4model, dynamicViewVariant } =
    useViewContext()
  const value = useMemo(
    () =>
      view
        ? { view, compareView, isComparing, projectId, viewId, setLayoutType, $likec4model, dynamicViewVariant }
        : null,
    [view, compareView, isComparing, projectId, viewId, setLayoutType, $likec4model, dynamicViewVariant],
  )
  if (!value) {
    return notLoaded
  }
  return <LoadedViewCtx value={value}>{children}</LoadedViewCtx>
}

/**
 * The view of the URL, loaded
 *
 * @throws If called outside of {@link LoadedViewContext}
 */
export function useLoadedView(): LoadedView {
  const ctx = use(LoadedViewCtx)
  if (!ctx) {
    throw new Error('LoadedViewContext is not provided')
  }
  return ctx
}
