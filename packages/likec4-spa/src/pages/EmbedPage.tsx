// SPDX-License-Identifier: MIT
//
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import { LikeC4ModelProvider, pickViewBounds, StaticLikeC4Diagram } from '@likec4/diagram'
import { useSearch } from '@tanstack/react-router'
import { LikeC4ModelContext } from '../context/LikeC4ModelContext'
import { useCurrentViewModel, useTransparentBackground } from '../hooks'
import { useRelationshipBrowserScope } from '../relationship-browser/scope'

export function EmbedPage() {
  const {
    padding = 20,
    dynamic,
  } = useSearch({
    strict: false,
  })
  const viewModel = useCurrentViewModel()
  const [relationshipBrowserScope] = useRelationshipBrowserScope()
  const diagram = viewModel.$layouted

  useTransparentBackground(!!diagram)

  const bounds = pickViewBounds(diagram, dynamic)

  return (
    <div
      style={{
        position: 'absolute',
        top: 0,
        left: '50%',
        boxSizing: 'border-box',
        padding,
        transform: 'translateX(-50%)',
        aspectRatio: `${bounds.width + padding * 2} / ${bounds.height + padding * 2}`,
        width: '100vw',
        maxWidth: bounds.width + padding * 2,
        height: 'auto',
        maxHeight: '100vh',
      }}
    >
      <LikeC4ModelProvider likec4model={viewModel.$model}>
        <StaticLikeC4Diagram
          view={diagram}
          fitView={true}
          background={'transparent'}
          fitViewPadding={0}
          dynamicViewVariant={dynamic}
          enableRelationshipDetails
          enableRelationshipBrowser
          relationshipBrowserScope={relationshipBrowserScope}
          initialWidth={bounds.width}
          initialHeight={bounds.height} />
      </LikeC4ModelProvider>
    </div>
  )
}
