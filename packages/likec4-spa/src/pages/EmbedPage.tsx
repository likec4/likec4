// SPDX-License-Identifier: MIT
//
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { BBox } from '@likec4/core/types'
import type { CSSProperties } from 'react'
import { LikeC4ModelProvider, pickViewBounds, StaticLikeC4Diagram } from '@likec4/diagram'
import { useFullscreenDocument } from '@mantine/hooks'
import { useSearch } from '@tanstack/react-router'
import { FullscreenButton } from '../components/FullscreenButton'
import { useCurrentViewModel, useTransparentBackground } from '../hooks'
import { useRelationshipBrowserScope } from '../relationship-browser/scope'

const FULLSCREEN_PADDING = 20

const fullscreenLayout: CSSProperties = {
  position: 'absolute',
  inset: 0,
}

const embedLayout = (bounds: BBox, padding: number): CSSProperties => ({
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
})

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

  const { fullscreen, toggle } = useFullscreenDocument()

  useTransparentBackground(!!diagram && !fullscreen)

  const bounds = pickViewBounds(diagram, dynamic)

  return (
    <div className="group" style={fullscreen ? fullscreenLayout : embedLayout(bounds, padding)}>
      <LikeC4ModelProvider likec4model={viewModel.$model}>
        <StaticLikeC4Diagram
          // Remount to fit the view again, the user may have moved it in full screen
          key={fullscreen ? 'fullscreen' : 'embed'}
          view={diagram}
          fitView={true}
          background={'transparent'}
          fitViewPadding={fullscreen ? FULLSCREEN_PADDING : 0}
          pannable={fullscreen}
          zoomable={fullscreen}
          dynamicViewVariant={dynamic}
          enableRelationshipDetails
          enableRelationshipBrowser
          relationshipBrowserScope={relationshipBrowserScope}
          initialWidth={bounds.width}
          initialHeight={bounds.height} />
      </LikeC4ModelProvider>
      <FullscreenButton fullscreen={fullscreen} onClick={toggle} />
    </div>
  )
}
