import type { LikeC4Model } from '@likec4/core/model'
import type { DiffId, ProjectDocs, ProjectId } from '@likec4/core/types'
import type { ProjectDiffs } from 'likec4:diffs'
import type { ElementIconRenderer } from 'likec4:icons'
import type { ReadableAtom } from 'nanostores'
import type { ProjectDiffsState } from '../components/model-diff/state'
import { IconRendererProvider, LikeC4StylesProvider } from '@likec4/diagram'
import { useStore } from '@nanostores/react'
import { useSearch } from '@tanstack/react-router'
import { type PropsWithChildren, useEffect, useMemo } from 'react'
import { createProjectAtoms } from './atoms'
import { LikeC4ProjectCtx, useLikeC4ProjectContext } from './safeCtx'

/**
 * Provides the project the user is in: its model, diffs and docs as atoms, and its icons.
 * Components subscribe only to what they show; the diagrams get the model from `LikeC4ModelContext`.
 * Icons are loaded by the route loader (`loadProjectIcons`), so they render without suspending.
 */
export function LikeC4ProjectContext(
  { projectId, $model, $diffs, $docs, IconRenderer, children }: PropsWithChildren<{
    projectId: ProjectId
    $model: ReadableAtom<LikeC4Model.Layouted>
    $diffs: ReadableAtom<ProjectDiffs>
    $docs: ReadableAtom<ProjectDocs>
    IconRenderer: ElementIconRenderer | null
  }>,
) {
  const value = useMemo(() => createProjectAtoms(projectId, $model, $diffs, $docs), [
    projectId,
    $model,
    $diffs,
    $docs,
  ])
  return (
    <LikeC4ProjectCtx value={value}>
      <IconRendererProvider value={IconRenderer}>
        <LikeC4ProjectStylesProvider>
          {children}
        </LikeC4ProjectStylesProvider>
      </IconRendererProvider>
      <KeepSyncWithSearchParam key={projectId} selectDiff={value.selectDiff} />
    </LikeC4ProjectCtx>
  )
}

function LikeC4ProjectStylesProvider({ children }: PropsWithChildren) {
  const styles = useStore(useLikeC4ProjectContext().$styles)
  return (
    <LikeC4StylesProvider value={styles}>
      {children}
    </LikeC4StylesProvider>
  )
}

function KeepSyncWithSearchParam({ selectDiff }: { selectDiff: ProjectDiffsState['selectDiff'] }) {
  const diffId = useSearch({
    from: '__root__',
    select: (search) => search.diff ?? null,
  }) as DiffId | null

  useEffect(() => {
    if (diffId) {
      selectDiff(diffId)
    }
  }, [diffId, selectDiff])
  return null
}
