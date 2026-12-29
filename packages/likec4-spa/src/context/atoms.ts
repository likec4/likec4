import type { LikeC4Model } from '@likec4/core/model'
import type { LayoutType, ProjectId, ViewId } from '@likec4/core/types'
import type { ProjectDiffs } from 'likec4:diffs'
import type { ReadableAtom } from 'nanostores'
import { DefaultMap, DefaultWeakMap, nonNullable } from '@likec4/core'
import { deepEqual } from 'fast-equals'
import { type Project as ProjectData, $projects } from 'likec4:projects'
import { atom, computed } from 'nanostores'
import { createProjectDiffsState } from '../components/model-diff/state'
import { type DriftedNode, driftTree } from './drift-tree'

const viewAtomsCache = new DefaultWeakMap(($model: ReadableAtom<LikeC4Model.Layouted>) => {

  const $styles = computed($model, (model) => model.$styles)
  $styles.eq = (a, b) => !!a && a.fingerprint === b.fingerprint

  const viewAtoms = new DefaultMap((viewId: ViewId) => {
    const $viewmodel = computed($model, (model) => model.findView(viewId))
    const $layoutType = atom<LayoutType>('manual')
    const $view = computed([$viewmodel, $layoutType], (viewModel, layoutType) => {
      return (layoutType === 'auto' ? viewModel?.$view : viewModel?.$layouted) ?? null
    })
    const $driftedNodes = computed($viewmodel, (viewModel): Record<LayoutType, DriftedNode[]> | null => {
      const manual = viewModel?.$manual
      if (!viewModel || !manual) {
        return null
      }
      const latest = viewModel.$view
      return {
        manual: driftTree(manual, latest),
        auto: driftTree(latest, manual),
      }
    })

    return {
      viewId,
      $viewmodel,
      $layoutType: $layoutType as ReadableAtom<LayoutType>,
      $view,
      /**
       * What drifted between the manual layout and the latest auto layout, with the nodes of both:
       * as each of the layouts shows it, `null` without a manual layout
       */
      $driftedNodes,
      $model,
      setLayoutType: (layoutType: LayoutType) => $layoutType.set(layoutType),
    } as const
  })

  return {
    $styles,
    get: (viewId: ViewId) => viewAtoms.get(viewId),
  }
})

export function createViewAtoms($model: ReadableAtom<LikeC4Model.Layouted>, viewId: ViewId) {
  return viewAtomsCache.get($model).get(viewId)
}
export type ViewAtoms = ReturnType<typeof createViewAtoms>

const projectAtomsCache = new DefaultMap((projectId: ProjectId) => {
  const $project = computed(
    $projects,
    projects => nonNullable(projects.find(p => p.id === projectId), `Project ${projectId} not found`),
  )
  $project.eq = deepEqual
  return {
    projectId,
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
    $styles: viewAtomsCache.get($model).$styles,
    ...createProjectDiffsState($diffs),
    /**
     * Returns a stable atom for a view with the given ID
     */
    $viewmodel: (viewId: ViewId) => viewAtomsCache.get($model).get(viewId).$viewmodel,
  }
}

export function projectAtom(projectId: ProjectId): ReadableAtom<ProjectData> {
  return projectAtomsCache.get(projectId).$project
}
