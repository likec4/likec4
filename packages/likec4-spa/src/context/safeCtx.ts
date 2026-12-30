import type { LikeC4Styles } from '@likec4/core'
import type { LikeC4Model, LikeC4ViewModel } from '@likec4/core/model'
import type { LayoutedView, ProjectDocs, ProjectId, UnknownLayouted, ViewId } from '@likec4/core/types'
import type { Project } from 'likec4:projects'
import type { ReadableAtom } from 'nanostores'
import type { ProjectDiffsState } from '../components/model-diff/state'
import type { LikeC4ViewContextValue } from './LikeC4ViewContext'
import { createContext, useContext } from 'react'

/**
 * To improve experience with HMR, contexts live in a separate file and act as a boundary for hooks
 */

/**
 * The project the user is in: its model and diffs, as atoms
 */
export interface LikeC4ProjectContextValue extends ProjectDiffsState {
  readonly projectId: ProjectId
  readonly $project: ReadableAtom<Project>
  readonly $model: ReadableAtom<LikeC4Model.Layouted>
  readonly $styles: ReadableAtom<LikeC4Styles>
  /**
   * The docs of the project and what they mention, without the texts
   */
  readonly $docs: ReadableAtom<ProjectDocs>
  /**
   * Returns a stable atom for a view with the given ID
   */
  $viewmodel: (viewId: ViewId) => ReadableAtom<LikeC4ViewModel<UnknownLayouted, LayoutedView<UnknownLayouted>> | null>
}

export const LikeC4ProjectCtx = createContext<LikeC4ProjectContextValue | null>(null)
LikeC4ProjectCtx.displayName = 'LikeC4ProjectContext'

/**
 * @throws If called outside of `LikeC4ProjectContext`
 */
export function useLikeC4ProjectContext(): LikeC4ProjectContextValue {
  const ctx = useContext(LikeC4ProjectCtx)
  if (ctx === null) {
    throw new Error('LikeC4ProjectContext is not provided')
  }
  return ctx
}

export const LikeC4ViewCtx = createContext<LikeC4ViewContextValue | null>(null)
LikeC4ViewCtx.displayName = 'LikeC4ViewContext'

/**
 * @throws If called outside of `LikeC4ViewContext`
 */
export function useLikeC4ViewContext(): LikeC4ViewContextValue {
  const ctx = useContext(LikeC4ViewCtx)
  if (ctx === null) {
    throw new Error('LikeC4ViewContext is not provided')
  }
  return ctx
}
