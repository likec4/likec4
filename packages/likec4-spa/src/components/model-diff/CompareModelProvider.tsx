import type { LayoutedView } from '@likec4/core'
import { LikeC4ModelProvider } from '@likec4/diagram'
import { type PropsWithChildren, useMemo } from 'react'
import { useProjectModel } from '../../hooks'
import { compareLookupModel } from './compare-model'
import { useModelDiffState } from './state'

/**
 * Provides the model of the project to the diagram.
 * While a diff is selected, detail popups read the model that matches the compare view.
 */
export function CompareModelProvider(
  { children, compareView }: PropsWithChildren<{ compareView: LayoutedView | null }>,
) {
  const before = useProjectModel()
  const { diffId, mode } = useModelDiffState()
  const model = useMemo(
    () => compareView && diffId ? compareLookupModel(before, { diffId, mode, view: compareView }) : before,
    [before, compareView, diffId, mode],
  )
  return <LikeC4ModelProvider likec4model={model}>{children}</LikeC4ModelProvider>
}
