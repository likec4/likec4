// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import type { BBox } from '@likec4/core/types'
import type { ReactFlowState } from '@xyflow/react'
import { useStore } from '@xyflow/react'
import { shallowEqual } from 'fast-equals'

/**
 * Space around the viewport, relative to its size, that counts as visible.
 * Elements there are ready before they come into the view.
 */
const MARGIN = 0.5
/** The area moves in steps of this part of the viewport */
const STEP = 0.25

/**
 * Part of the diagram around the viewport, in flow coordinates.
 *
 * It changes in steps, not on every frame: pan and zoom inside a step return the same area.
 * At any moment it covers the viewport and at least `MARGIN` of its size on every side.
 */
export function areaAroundViewport(
  { transform: [tx, ty, zoom], width, height }: Pick<ReactFlowState, 'transform' | 'width' | 'height'>,
): BBox | null {
  if (width === 0 || height === 0) {
    return null
  }
  // Round the zoom down to half-octaves, so the area is never smaller than needed
  const steppedZoom = 2 ** (Math.floor(Math.log2(zoom) * 2) / 2)
  const viewWidth = width / steppedZoom,
    viewHeight = height / steppedZoom,
    stepX = viewWidth * STEP,
    stepY = viewHeight * STEP
  return {
    x: Math.floor(-tx / zoom / stepX) * stepX - viewWidth * MARGIN,
    y: Math.floor(-ty / zoom / stepY) * stepY - viewHeight * MARGIN,
    width: viewWidth * (1 + 2 * MARGIN + STEP),
    height: viewHeight * (1 + 2 * MARGIN + STEP),
  }
}

const selectNothing = () => null

/**
 * @see areaAroundViewport
 */
export function useAreaAroundViewport({ enabled }: { enabled: boolean }): BBox | null {
  return useStore(enabled ? areaAroundViewport : selectNothing, shallowEqual)
}

export function isInArea(area: BBox, box: BBox): boolean {
  return box.x < area.x + area.width
    && box.x + box.width > area.x
    && box.y < area.y + area.height
    && box.y + box.height > area.y
}
