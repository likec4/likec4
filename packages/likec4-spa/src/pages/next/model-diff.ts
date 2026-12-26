import type { CompareViewMode } from '@likec4/core/compute-view'
import type { DiffId, DiffSummary, ViewId } from '@likec4/core/types'
import { useCallbackRef } from '@likec4/diagram'
import { getRouteApi } from '@tanstack/react-router'
import { useLikeC4ProjectContext } from '../../context/safeCtx'
import { useCurrentViewId } from '../../hooks'

/** What the diagram shows of a view the diff changes */
export const compareModes = [
  { value: 'as-is', label: 'As-is', hint: 'The model before the diff' },
  { value: 'changes', label: 'Changes', hint: 'Both, with what is added, removed and modified' },
  { value: 'to-be', label: 'To-be', hint: 'The model after the diff' },
] as const satisfies ReadonlyArray<{ value: CompareViewMode; label: string; hint: string }>

/** Caption of a diff in a list */
export const viewsChanged = ({ views }: DiffSummary): string => {
  switch (views.length) {
    case 0:
      return 'Changes no views'
    case 1:
      return 'Changes 1 view'
    default:
      return `Changes ${views.length} views`
  }
}

const { useNavigate } = getRouteApi('/project/$projectId/next/$viewId')

/**
 * Selects a model diff of the project, or none (`null`), in the URL too.
 * If the view shown is not there then (it is only in the diff left), goes to one that is.
 */
export function useSelectDiff(): (next: DiffId | null) => void {
  const navigate = useNavigate()
  const viewId = useCurrentViewId()
  const { $model, $diffs, selectDiff } = useLikeC4ProjectContext()

  return useCallbackRef((next: DiffId | null) => {
    const model = $model.get()
    const search = { replace: true, viewTransition: false, resetScroll: false } as const
    const isInModel = (id: ViewId) => model.findView(id) !== null
    const isInDiff = $diffs.get().find(d => d.id === next)?.views.some(v => v.id === viewId) ?? false

    if (isInModel(viewId) || isInDiff) {
      selectDiff(next)
      void navigate({ ...search, search: prev => ({ ...prev, diff: next ?? undefined }) })
      return
    }

    const index = 'index' as ViewId
    const goTo = isInModel(index) ? index : [...model.views()][0]?.id
    if (!goTo) {
      return
    }
    // first to that view: without the diff there is nothing to show here
    void navigate({
      ...search,
      to: '/project/$projectId/next/$viewId/',
      params: prev => ({ ...prev, viewId: goTo }),
      search: prev => ({ ...prev, diff: next ?? undefined }),
    }).then(() => selectDiff(next))
  })
}
