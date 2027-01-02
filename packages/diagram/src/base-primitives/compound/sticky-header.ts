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
  /**
   * Size relative to the header at its own place
   */
  scale: number
  /**
   * Height of the part that is not visible, because the header of another compound takes its place
   */
  hiddenTop: number
  /**
   * Whether the header left its place at the top of the compound, and covers the content
   */
  isOverContent: boolean
}

/**
 * Place of the compound header, when a part of the compound is out of the view.
 * The header follows the viewport, but never leaves the compound.
 *
 * Headers over the content take one row: the header of a nested compound pushes out the header of its parent,
 * and uncovers it again when the nested compound leaves the view.
 *
 * All values are in flow coordinates.
 *
 * @param top - headers do not go above this line
 * @param nested - compounds directly inside this one
 * @returns `null` when the header is visible at its own place, or the compound is not visible at all
 */
export function stickyHeader(
  compound: BBox,
  viewport: BBox,
  top: number,
  zoom: number,
  nested: Iterable<BBox> = [],
): StickyHeader | null {
  const right = compound.x + compound.width,
    bottom = compound.y + compound.height,
    viewportRight = viewport.x + viewport.width,
    viewportBottom = viewport.y + viewport.height
  if (
    compound.x >= viewportRight || right <= viewport.x
    || compound.y >= viewportBottom || bottom <= viewport.y
  ) {
    return null
  }
  if (compound.x >= viewport.x && right <= viewportRight && compound.y >= top) {
    return null
  }
  // Does not grow with the zoom, a big header would cover the content
  const stuckHeight = HEADER_HEIGHT / Math.max(zoom, 1)
  // Shrinks while its own place goes above the line, so it does not jump from one size to another
  const height = clamp(compound.y + HEADER_HEIGHT - top, { min: stuckHeight, max: HEADER_HEIGHT })
  const scale = height / HEADER_HEIGHT
  const minWidth = Math.min(MIN_WIDTH * scale, compound.width)
  const x = clamp(viewport.x, { min: compound.x, max: right - minWidth })
  const width = clamp(viewportRight, { min: x + minWidth, max: right }) - x
  if (compound.y >= top) {
    return { x, y: compound.y, width, scale, hiddenTop: 0, isOverContent: false }
  }

  // Leaves the view together with the bottom of the compound
  const y = Math.min(top, bottom - height)
  let covered = 0
  let pushed = 0
  // Of the visible part, the minimal width may go out of the view
  const middle = (Math.max(x, viewport.x) + Math.min(x + width, viewportRight)) / 2
  for (const box of nested) {
    const boxBottom = box.y + box.height
    if (box.x > middle || box.x + box.width < middle || box.y >= y + height || boxBottom <= y) {
      continue
    }
    if (boxBottom < y + height) {
      covered = Math.max(covered, boxBottom - y)
    } else {
      pushed = Math.max(pushed, y + height - box.y)
    }
  }
  return { x, y: y - pushed, width, scale, hiddenTop: Math.min(covered + pushed, height), isOverContent: true }
}
