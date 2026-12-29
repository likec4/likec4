import type { Fqn, ViewId } from '@likec4/core/types'
import { createLikeC4Editor, LikeC4EditorProvider } from '@likec4/diagram'
import { createFileRoute, stripSearchParams } from '@tanstack/react-router'
import { isAIAvailable, isRpcAvailable, likec4rpc } from 'likec4:rpc'
import React, { lazy, Suspense, useMemo } from 'react'
import z from 'zod'
import { ErrorComponent } from '../../components/ErrorComponent'
import { NotFound } from '../../components/NotFound'
import { LikeC4ViewContext } from '../../context/LikeC4ViewContext'
import { useLikeC4ProjectContext } from '../../context/safeCtx'
import { isLoadedViewContext, useViewContext } from '../../hooks'
import { ViewNotFoundOrDiffPanel } from '../../pages/ViewReact'

const DockShell = lazy(async () => {
  const { DockShell } = await import('../../next/DockShell')
  return {
    default: DockShell,
  }
})

const DEFAULT_TAB_ID = 'main'

/**
 * Prototype of the docking shell (see the "LikeC4 shell prototype" artifact).
 * Lives next to the regular view route and does not change it.
 */
export const Route = createFileRoute('/project/$projectId/next/$viewId')({
  params: z.object({
    viewId: z.string().transform((v) => v as ViewId),
  }),
  validateSearch: z.object({
    dynamic: z.enum(['diagram', 'sequence'])
      .optional()
      .catch('sequence'),
    /**
     * The tab of the shell shown, created if there is none with this id
     */
    tab: z.string().min(1).default(DEFAULT_TAB_ID).catch(DEFAULT_TAB_ID),
    /**
     * The element the inspector of the tab is expanded on, over its view
     */
    element: z.string().min(1).transform(v => v as Fqn).optional().catch(undefined),
  }),
  search: {
    middlewares: [
      stripSearchParams({
        tab: DEFAULT_TAB_ID,
        dynamic: 'sequence',
      }),
    ],
  },
  component: NextViewPage,
  errorComponent: ErrorComponent,
  notFoundComponent: NotFound,
})

function NextViewPage() {
  const { viewId } = Route.useParams()
  return (
    <EditorContext>
      <LikeC4ViewContext viewId={viewId}>
        <LoadedView />
      </LikeC4ViewContext>
    </EditorContext>
  )
}

/**
 * The shell, once the view of the URL is there
 */
function LoadedView() {
  const tabId = Route.useSearch({ select: s => s.tab })
  const element = Route.useSearch({
    select: s => s.element ?? null,
    // a branded id is not JSON: the types of `select` ask for JSON unless structural sharing is off
    structuralSharing: false,
  })
  const viewctx = useViewContext()
  if (!isLoadedViewContext(viewctx)) {
    return <ViewNotFoundOrDiffPanel viewId={viewctx.viewId} />
  }
  return (
    <Suspense>
      <DockShell viewctx={viewctx} tabId={tabId} element={element} />
    </Suspense>
  )
}

function WithEditorContext({ children }: { children: React.ReactNode }) {
  const { projectId, $model } = useLikeC4ProjectContext()
  const editor = useMemo(() => createLikeC4Editor({
    fetchView: (id, layout) => {
      const model = $model.get().view(id)
      return layout === 'auto' ? model.$view : model.$layouted
    },
    handleChange: (viewId, change) => {
      const event = {
        projectId,
        viewId,
        change,
      }
      return likec4rpc.updateView(event)
    },
    ...(isAIAvailable && {
      applySemanticLayout: (viewId) => {
        return likec4rpc.applySemanticLayout({
          projectId,
          viewId,
        })
      },
    }),
  }), [$model, projectId])
  return (
    <LikeC4EditorProvider editor={editor}>
      {children}
    </LikeC4EditorProvider>
  )
}

function WithoutEditor({ children }: { children: React.ReactNode }) {
  return (
    <LikeC4EditorProvider editor={null}>
      {children}
    </LikeC4EditorProvider>
  )
}

const EditorContext = isRpcAvailable ? WithEditorContext : WithoutEditor
