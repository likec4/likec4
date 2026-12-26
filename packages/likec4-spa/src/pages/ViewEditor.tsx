// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2025 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import { createLikeC4Editor, LikeC4Diagram, LikeC4EditorProvider } from '@likec4/diagram'
import { useCallbackRef } from '@mantine/hooks'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { isDevelopment } from 'likec4:app-config'
import { isAIAvailable, likec4rpc, openSourceInEditor } from 'likec4:rpc'
import { useMemo } from 'react'
import { LazyAIChat } from '../aichat'
import { CompareModelProvider } from '../components/model-diff/CompareModelProvider'
import { ModelDiffPanel } from '../components/model-diff/ModelDiffPanel'
import {
  useViewContext,
} from '../hooks'
import { useRelationshipBrowserScope } from '../relationship-browser/scope'
import {
  FocusElementFromUrl,
  ListenForDiagramStateChanges,
  OpenRelationshipBrowserFromUrl,
  ViewNotFoundOrDiffPanel,
} from './ViewReact'

export function ViewEditor() {
  const navigate = useNavigate()
  const {
    isComparing,
    view,
    compareView,
    setLayoutType,
    viewId,
    projectId,
    $likec4model,
  } = useViewContext()
  const [relationshipBrowserScope, setRelationshipBrowserScope] = useRelationshipBrowserScope()
  const { dynamic } = useSearch({ strict: false })

  const onNavigateTo = useCallbackRef((viewId: string) => {
    void navigate({
      to: './',
      viewTransition: false,
      params: (current: any) => ({
        ...current,
        viewId,
      }),
      search: true,
    })
  })

  const editor = useMemo(() => createLikeC4Editor({
    fetchView: (id, layout) => {
      const model = $likec4model.get().view(id)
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
  }), [$likec4model, projectId])

  // A view that only a diff introduces has no saved view, just the compare view
  if (!view) {
    return <ViewNotFoundOrDiffPanel viewId={viewId} />
  }

  const notations = view.notation?.nodes ?? []
  const hasNotations = notations.length > 0

  return (
    <div data-likec4-vignette style={{ position: 'relative', width: '100%', height: '100%' }}>
      <CompareModelProvider compareView={compareView}>
        <LikeC4EditorProvider editor={!isComparing ? editor : null}>
          <LikeC4Diagram
            view={view}
            projectId={projectId}
            zoomable
            pannable
            controls
            fitViewPadding={{
              top: '70px',
              bottom: '32px',
              left: '50px',
              right: '32px',
            }}
            showNavigationButtons
            enableNotations={isDevelopment || hasNotations}
            enableSearch
            enableDynamicViewWalkthrough={!isComparing}
            enableFocusMode
            enableElementDetails
            enableRelationshipDetails
            enableRelationshipBrowser
            relationshipBrowserScope={relationshipBrowserScope}
            onRelationshipBrowserScopeChange={setRelationshipBrowserScope}
            enableElementTags
            enableCompareWithLatest={!isComparing}
            dynamicViewVariant={dynamic}
            onNavigateTo={onNavigateTo}
            onOpenSource={openSourceInEditor ? (params) => openSourceInEditor!({ ...params, projectId }) : undefined}
            onLayoutTypeChange={setLayoutType}
            onLogoClick={() => {
              void navigate({
                to: '/',
              })
            }}
          >
            <ListenForDiagramStateChanges />
            <OpenRelationshipBrowserFromUrl />
            <FocusElementFromUrl />
            <LazyAIChat />
          </LikeC4Diagram>
        </LikeC4EditorProvider>
      </CompareModelProvider>
      <ModelDiffPanel viewId={view.id} />
    </div>
  )
}
