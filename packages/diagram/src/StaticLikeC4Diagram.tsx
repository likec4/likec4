// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { Any, UnknownLayouted } from '@likec4/core/types'
import type { JSX } from 'react/jsx-runtime'
import type { LikeC4DiagramProperties } from './LikeC4Diagram.props'
import { cx } from '@likec4/styles/css'
import { Controls } from '@xyflow/react'
import { LikeC4Diagram } from './LikeC4Diagram'
import { useNormalizedViewPadding } from './LikeC4Diagram.props'

export type StaticLikeC4DiagramProps<A extends Any> = Pick<
  LikeC4DiagramProperties<A>,
  | 'view'
  | 'projectId'
  | 'className'
  | 'fitView'
  | 'fitViewPadding'
  | 'background'
  | 'enableElementDetails'
  | 'enableRelationshipDetails'
  | 'enableRelationshipBrowser'
  | 'relationshipBrowserScope'
  | 'enableElementTags'
  | 'reduceGraphics'
  | 'initialWidth'
  | 'initialHeight'
  | 'initialZoom'
  | 'maxZoom'
  | 'minZoom'
  | 'pannable'
  | 'zoomable'
  | 'renderIcon'
  | 'renderNodes'
  | 'dynamicViewVariant'
  | 'where'
>

/**
 * StaticLikeC4Diagram is a component that renders a LikeC4 diagram in a static way.
 * (Export/Embed)
 *
 * @internal
 */
export function StaticLikeC4Diagram<A extends Any = UnknownLayouted>({
  view,
  projectId,
  fitView = true,
  fitViewPadding = '8px',
  enableRelationshipDetails = false,
  enableRelationshipBrowser = enableRelationshipDetails,
  background = 'transparent',
  zoomable = false,
  className,
  ...rest
}: StaticLikeC4DiagramProps<A>): JSX.Element {
  const controlsPadding = useNormalizedViewPadding(fitViewPadding)
  return (
    <LikeC4Diagram
      view={view}
      projectId={projectId}
      className={cx(className, 'likec4-static-view')}
      fitView={fitView}
      fitViewPadding={fitViewPadding}
      pannable={false}
      zoomable={zoomable}
      controls={false}
      background={background}
      enableNotations={false}
      enableElementDetails={false}
      enableRelationshipDetails={enableRelationshipDetails}
      enableRelationshipBrowser={enableRelationshipBrowser}
      enableDynamicViewWalkthrough={false}
      showNavigationButtons={false}
      enableCompareWithLatest={false}
      enableFocusMode={false}
      enableSearch={false}
      nodesSelectable={false}
      enableElementTags={false}
      enableNotes={false}
      {...rest}
    >
      {zoomable && (
        <Controls showInteractive={false} fitViewOptions={{ padding: controlsPadding, maxZoom: 1, duration: 350 }} />
      )}
    </LikeC4Diagram>
  )
}
