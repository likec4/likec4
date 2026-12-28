// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2025 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { Fqn, ViewId } from '@likec4/core'
import {
  LikeC4Diagram,
  selectDiagramContext,
  useDiagram,
  useDiagramSelector,
  useOnDiagramEvent,
  useUpdateEffect,
} from '@likec4/diagram'
import { useCallbackRef } from '@mantine/hooks'
import { useStore } from '@nanostores/react'
import { useIsMounted, useUnmountEffect } from '@react-hookz/web'
import { useNavigate, useRouter, useSearch } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
import { CompareModelProvider } from '../components/model-diff/CompareModelProvider'
import { ModelDiffPanel, useSelectOwnerDiff } from '../components/model-diff/ModelDiffPanel'
import { NotFound } from '../components/NotFound'
import { headerOps } from '../components/view-page/state'
import { useLikeC4ProjectContext } from '../context/safeCtx'
import { useViewContext } from '../hooks'
import { useRelationshipBrowserScope } from '../relationship-browser/scope'

export function ViewReact() {
  const navigate = useNavigate()
  const {
    isComparing,
    view,
    compareView,
    setLayoutType,
    viewId,
    projectId,
  } = useViewContext()
  const [relationshipBrowserScope, setRelationshipBrowserScope] = useRelationshipBrowserScope()

  const dynamic = useSearch({
    from: '__root__',
    select: s => s.dynamic ?? false,
  })

  const onNavigateTo = useCallbackRef((viewId: string) => {
    void navigate({
      to: './',
      viewTransition: false,
      params: (current) => ({
        ...current,
        viewId,
      }),
      search: true,
    })
  })

  // A view that only a diff introduces has no saved view, just the compare view
  if (!view) {
    return <ViewNotFoundOrDiffPanel viewId={viewId} />
  }

  const notations = view.notation?.nodes ?? []
  const hasNotations = notations.length > 0

  return (
    <div data-likec4-vignette style={{ position: 'relative', width: '100%', height: '100%' }}>
      <CompareModelProvider compareView={compareView}>
        <LikeC4Diagram
          view={view}
          projectId={projectId}
          zoomable
          pannable
          controls
          fitViewPadding={{
            top: '70px',
            bottom: '32px',
            left: '32px',
            right: '32px',
          }}
          showNavigationButtons
          enableSearch
          enableFocusMode
          enableDynamicViewWalkthrough={!isComparing}
          dynamicViewVariant={dynamic || undefined}
          enableElementDetails
          enableRelationshipDetails
          enableRelationshipBrowser
          relationshipBrowserScope={relationshipBrowserScope}
          onRelationshipBrowserScopeChange={setRelationshipBrowserScope}
          enableElementTags
          enableCompareWithLatest={!isComparing}
          enableNotations={hasNotations}
          nodesSelectable
          onNavigateTo={onNavigateTo}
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
        </LikeC4Diagram>
      </CompareModelProvider>
      <ModelDiffPanel viewId={view.id} />
    </div>
  )
}

/**
 * Opens Relationship Browser when `?relationships={elementFqn}` URL parameter is present.
 * Handles both initial load and parameter changes during navigation.
 * Clears the URL parameters after opening to prevent reopening on navigation.
 */
export function OpenRelationshipBrowserFromUrl() {
  const [relationshipBrowserScope] = useRelationshipBrowserScope()
  const router = useRouter()
  const diagram = useDiagram()
  const { relationships, relationshipsScope } = useSearch({
    from: '__root__',
  })
  const processedRef = useRef<string | null>(null)
  const isInitializedRef = useRef(false)
  const isProcessingRef = useRef(Promise.resolve())
  const isMounted = useIsMounted()

  const openAndClear = (fqn: Fqn) => {
    const scope = relationshipsScope ?? relationshipBrowserScope
    const requestKey = `${fqn}:${scope}`
    isProcessingRef.current = isProcessingRef.current.then(async () => {
      if (!isMounted() || processedRef.current === requestKey) return
      try {
        processedRef.current = requestKey
        diagram.openRelationshipsBrowser(fqn, scope)
        await router.buildAndCommitLocation({
          search: (s: Record<string, unknown>) => {
            const { relationships: _, relationshipsScope: __, ...rest } = s
            return rest
          },
          replace: true,
          viewTransition: false,
        })
      } catch (error) {
        console.error('Failed to open relationship browser:', error)
      }
    })
  }

  const process = () => {
    if (!relationships) {
      processedRef.current = null
      return
    }
    const scope = relationshipsScope ?? relationshipBrowserScope
    const requestKey = `${relationships}:${scope}`
    if (processedRef.current !== requestKey) {
      void openAndClear(relationships)
    }
  }

  useOnDiagramEvent('initialized', () => {
    isInitializedRef.current = true
    process()
  })

  // Handle parameter changes after initialization
  useUpdateEffect(() => {
    process()
  }, [relationships, relationshipsScope])

  return null
}

/**
 * Focuses on an element when `?focusOnElement={elementFqn}` URL parameter is present.
 * Used when navigating from the overview search with an element target.
 * Clears the parameter after focusing to prevent refocusing on navigation.
 */
export function FocusElementFromUrl() {
  const router = useRouter()
  const diagram = useDiagram()
  const { focusOnElement } = useSearch({
    from: '__root__',
  })
  const processedRef = useRef<Fqn | null>(null)

  const focusAndClear = useCallbackRef((fqn: Fqn) => {
    try {
      if (processedRef.current === fqn) return
      processedRef.current = fqn
      diagram.focusOnElement(fqn)
      void router.buildAndCommitLocation({
        search: (s: Record<string, unknown>) => {
          const { focusOnElement: _, ...rest } = s
          return rest
        },
        replace: true,
        viewTransition: false,
      })
    } catch (error) {
      console.error('focusOnElement failed:', error)
    }
  })

  useOnDiagramEvent('initialized', () => {
    if (focusOnElement && processedRef.current !== focusOnElement) {
      focusAndClear(focusOnElement)
    }
  })

  useUpdateEffect(() => {
    if (!focusOnElement) {
      processedRef.current = null
    }
  }, [focusOnElement])

  return null
}

const selectDiagramState = selectDiagramContext((c) => ({
  dynamicViewVariant: c.dynamicViewVariant,
  isWalkthroughActive: !!c.activeWalkthrough,
}))
export function ListenForDiagramStateChanges() {
  const router = useRouter()
  const { dynamicViewVariant, isWalkthroughActive } = useDiagramSelector(selectDiagramState)

  useUpdateEffect(() => {
    const search = router.latestLocation.search.dynamic ?? 'diagram'
    if (search !== dynamicViewVariant) {
      void router.buildAndCommitLocation({
        search: (current: Record<string, unknown>) => ({
          ...current,
          dynamic: dynamicViewVariant,
        }),
        viewTransition: false,
      })
    }
  }, [dynamicViewVariant])

  useEffect(() => {
    headerOps.toggle(!isWalkthroughActive)
  }, [isWalkthroughActive])

  useUnmountEffect(() => {
    headerOps.show()
  })

  return null
}

/**
 * Shown when the view has neither a saved view nor a compare view:
 * not found, or the panel to select a diff that introduces the view.
 */
export function ViewNotFoundOrDiffPanel({ viewId }: { viewId: ViewId }) {
  const owners = useStore(useLikeC4ProjectContext().$ownersDiffView(viewId))
  useSelectOwnerDiff(owners)
  if (owners.length === 0) {
    return <NotFound />
  }
  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <ModelDiffPanel viewId={viewId} />
    </div>
  )
}
