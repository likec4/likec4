import type { LikeC4Model } from '@likec4/core/model'
import type { LayoutType, ProjectId, ViewId } from '@likec4/core/types'
import type { ProjectDiffs } from 'likec4:diffs'
import type { ReadableAtom } from 'nanostores'
import { DefaultMap, DefaultWeakMap, nonNullable } from '@likec4/core'
import { $projects } from 'likec4:projects'
import { atom, batched, computed, onMount, readonlyType } from 'nanostores'
import { createProjectDiffsState } from '../components/model-diff/state'

const viewAtomsCache = new DefaultWeakMap(($model: ReadableAtom<LikeC4Model.Layouted>) => {
  return new DefaultMap((viewId: ViewId) => {
    const $viewId = readonlyType(atom(viewId))
    const $viewmodel = computed($model, (model) => model.findView(viewId))
    const $layoutType = atom<LayoutType>('manual')
    const $view = batched([$viewmodel, $layoutType], (viewModel, layoutType) => {
      return (layoutType === 'auto' ? viewModel?.$view : viewModel?.$layouted) ?? null
    })
    onMount($view, () => {
      // Reset layout type when view is unmounted
      return () => {
        $layoutType.set('manual')
      }
    })

    return {
      $viewId,
      $viewmodel,
      $layoutType,
      $view,
      setLayoutType: (layoutType: LayoutType) => $layoutType.set(layoutType),
    }
  })
})

export function createViewAtoms($model: ReadableAtom<LikeC4Model.Layouted>, viewId: ViewId) {
  return viewAtomsCache.get($model).get(viewId)
}

const projectAtomsCache = new DefaultMap((projectId: ProjectId) => {
  const $projectId = readonlyType(atom(projectId))
  const $project = computed(
    $projects,
    projects => nonNullable(projects.find(p => p.id === projectId), `Project ${projectId} not found`),
  )
  return {
    $projectId,
    $project,
  }
})

export function createProjectAtoms(
  projectId: ProjectId,
  $model: ReadableAtom<LikeC4Model.Layouted>,
  $diffs: ReadableAtom<ProjectDiffs>,
) {
  return {
    ...projectAtomsCache.get(projectId),
    $model,
    ...createProjectDiffsState($diffs),
    $viewmodel: (viewId: ViewId) => viewAtomsCache.get($model).get(viewId).$viewmodel,
  }
}
