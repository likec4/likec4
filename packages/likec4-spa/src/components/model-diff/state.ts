import type { DiffId, LayoutedView, ViewId } from '@likec4/core/types'
import type { ProjectDiffs } from 'likec4:diffs'
import type { ReadableAtom } from 'nanostores'
import { DefaultMap, DefaultWeakMap } from '@likec4/core'
import { type CompareViewMode, filterCompareView } from '@likec4/core/compute-view'
import { useStore } from '@nanostores/react'
import { deepEqual, shallowEqual } from 'fast-equals'
import { atom, computed } from 'nanostores'
import { isEmptyish } from 'remeda'
import { useLikeC4ProjectContext } from '../../context/safeCtx'
import { diffChanges } from './diff-changes'

const cache = new DefaultWeakMap(($projectsDiffs: ReadableAtom<ProjectDiffs>) => {
  const $mode = atom<CompareViewMode>('changes')

  const $lastSelectedDiff = atom<DiffId | null>(null)

  const $diff = computed([$lastSelectedDiff, $projectsDiffs], (lastSelectedDiff, diffs) => {
    return lastSelectedDiff ? diffs.diffs.find(d => d.id === lastSelectedDiff) ?? null : null
  })

  const $state = computed([$diff, $mode], (diff, mode) => ({
    diffId: diff?.id ?? null,
    mode,
  }))
  $state.eq = shallowEqual

  const $diffs = computed($projectsDiffs, diffs => diffs.diffs)

  const $diffViews = computed([$lastSelectedDiff, $projectsDiffs], (lastSelectedDiff, diffss) => {
    const views = lastSelectedDiff ? diffss.views[lastSelectedDiff] : undefined
    return isEmptyish(views) ? null : views as Record<ViewId, LayoutedView>
  })

  const compareViews = new DefaultMap((viewId: ViewId) => {
    const atom = computed([$projectsDiffs, $state], (diffs, { diffId, mode }) => {
      const view = diffId ? diffs.views?.[diffId]?.[viewId] : undefined
      return view ? filterCompareView(view, mode) : null
    })
    atom.eq = deepEqual
    return atom
  })

  const changesOfViews = new DefaultMap((viewId: ViewId) =>
    computed([$diffViews, $state], (views, { mode }) => {
      const view = views?.[viewId]
      return view ? diffChanges(view, mode) : null
    })
  )

  const ownersDiffView = new DefaultMap((viewId: ViewId) => {
    const atom = computed(
      $diffs,
      (diffs) => diffs.filter(diff => diff.views.some(item => item.id === viewId)).map(diff => diff.id),
    )
    atom.eq = deepEqual
    return atom
  })

  const $nullAtom = atom(null)

  const $hasDiffs = computed($projectsDiffs, diffs => diffs.diffs.length > 0)

  return {
    $hasDiffs,
    $diffState: $state,
    /**
     * Diff views for the active diff
     */
    $diffViews,
    /**
     * All diffs summary
     */
    $diffs,
    $compareView: (viewId: ViewId | undefined) => {
      return viewId ? compareViews.get(viewId) : $nullAtom
    },
    /**
     * What the active diff changes in the view, as the compare mode shows it; `null` if it changes nothing there
     */
    $diffChanges: (viewId: ViewId) => {
      return changesOfViews.get(viewId)
    },
    $ownersDiffView: (viewId: ViewId) => {
      return ownersDiffView.get(viewId)
    },
    selectDiff: (diffId: DiffId | null) => {
      $lastSelectedDiff.set(diffId)
    },
    selectCompareMode: (mode: CompareViewMode) => {
      $mode.set(mode)
    },
  }
})

export function createProjectDiffsState($diffs: ReadableAtom<ProjectDiffs>) {
  return cache.get($diffs)
}
export type ProjectDiffsState = ReturnType<typeof createProjectDiffsState>

/**
 * Selected diff (`null` if the project no longer has it) and compare mode
 */
export function useModelDiffState() {
  return useStore(useLikeC4ProjectContext().$diffState)
}
