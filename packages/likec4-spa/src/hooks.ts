import type { LikeC4Model } from '@likec4/core/model'
import type { LayoutedView, ProjectId, UnknownLayouted, ViewId } from '@likec4/core/types'
import type { Project } from 'likec4:projects'
import type { SetNonNullable, Simplify } from 'type-fest'
import { useStore } from '@nanostores/react'
import { useIsomorphicLayoutEffect } from '@react-hookz/web'
import { notFound, useRouteContext, useSearch } from '@tanstack/react-router'
import { shallowEqual } from 'fast-equals'
import { computed } from 'nanostores'
import { useMemo } from 'react'
import { useLikeC4ProjectContext, useLikeC4ViewContext } from './context/safeCtx'

// To get the transparent background
// We need to add a class to the HTML element
export function useTransparentBackground(enabled = true) {
  useIsomorphicLayoutEffect(() => {
    const htmlEl = document.body.parentElement
    if (!htmlEl || enabled !== true) return
    // see ../../likec4.css
    const classname = 'transparent-bg'
    htmlEl.classList.add(classname)
    return () => {
      htmlEl.classList.remove(classname)
    }
  }, [enabled])
}

/**
 * Returns the model of the current project.
 * Re-renders on every change of the model: prefer a narrower atom where possible.
 */
export function useProjectModel(): LikeC4Model.Layouted {
  return useStore(useLikeC4ProjectContext().$model)
}

export function useLikeC4Views(): ReadonlyArray<LayoutedView> {
  const model = useProjectModel()
  return useMemo(() => [...model.views()].map(v => v.$layouted), [model])
}

export function useCurrentViewId(): ViewId {
  return useLikeC4ViewContext().viewId
}

/**
 * Returns the current view and a function to set the layout type.
 */
export function useCurrentViewModel(): LikeC4Model.View<UnknownLayouted> {
  const viewModel = useStore(useLikeC4ViewContext().$viewmodel)
  if (!viewModel) {
    throw notFound({ data: 'View not found' })
  }
  return viewModel
}

/**
 * Whether the workspace has a single project: there is no workspace overview and no other project to pick.
 * Counted by the root route.
 */
export function useIsSingleProject(): boolean {
  return useRouteContext({ from: '__root__', select: c => c.isSingleProject })
}

export function useCurrentProjectId(): ProjectId {
  return useLikeC4ProjectContext().projectId
}

export function useCurrentProject(): Project {
  const { $project } = useLikeC4ProjectContext()
  return useStore($project)
}

/**
 * Returns the current view and a function to set the layout type.
 */
export function useViewContext() {
  const { projectId, $model, $compareView, $diffState } = useLikeC4ProjectContext()
  const { viewId, $view, setLayoutType } = useLikeC4ViewContext()

  const $compareViewAtom = $compareView(viewId)

  const $viewAtom = useMemo(() => {
    const result = computed([$view, $compareViewAtom, $diffState], (view, compareView, { diffId }) => {
      return compareView ?
        {
          compareView,
          diffId,
          view: compareView,
          isComparing: true,
        } as const :
        {
          view,
          diffId,
          compareView: null,
          isComparing: false,
        } as const
    })
    result.eq = shallowEqual
    return result
  }, [$view, $compareViewAtom, $diffState])

  const viewState = useStore($viewAtom)

  const dynamicViewVariant = useSearch({
    select: s => s.dynamic ?? false,
    strict: false,
  }) || undefined

  return {
    projectId,
    viewId,
    setLayoutType,
    $likec4model: $model,
    dynamicViewVariant,
    ...viewState,
  }
}
export type ViewContext = ReturnType<typeof useViewContext>

/**
 * The view context with the view there (loaded, not only in a diff)
 */
export type LoadedViewContext = Simplify<SetNonNullable<ViewContext, 'view'>>

export function isLoadedViewContext(viewctx: ViewContext): viewctx is LoadedViewContext {
  return !!viewctx.view
}
