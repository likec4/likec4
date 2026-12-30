// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import type { BBox } from '@likec4/core/types'
import { clamp } from 'remeda'

export const HEADER_HEIGHT = 36
/** Enough for both buttons */
const MIN_WIDTH = 64

export type StickyHeader = {
  x: number
  y: number
  width: number
}

/**
 * Place of the compound header, when a side of the compound is out of the view.
 * The header moves only sideways: it stays at the top of the compound, and goes out of the view with it.
 *
 * All values are in flow coordinates.
 *
 * @returns `null` when the whole header is visible at its own place, or not visible at all
 */
export function stickyHeader(compound: BBox, viewport: BBox): StickyHeader | null {
  const right = compound.x + compound.width,
    viewportRight = viewport.x + viewport.width,
    viewportBottom = viewport.y + viewport.height
  if (
    compound.x >= viewportRight || right <= viewport.x
    || compound.y >= viewportBottom || compound.y + HEADER_HEIGHT <= viewport.y
  ) {
    return null
  }
  if (compound.x >= viewport.x && right <= viewportRight) {
    return null
  }
  const minWidth = Math.min(MIN_WIDTH, compound.width)
  const x = clamp(viewport.x, { min: compound.x, max: right - minWidth })
  return {
    x,
    y: compound.y,
    width: clamp(viewportRight, { min: x + minWidth, max: right }) - x,
  }
}
