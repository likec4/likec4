// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import { createContext } from 'react'

export type StickyHeaders = {
  /**
   * Element for headers of compounds that are partly out of the view
   */
  layer: HTMLElement
  /**
   * Space at the top of the viewport taken by panels, in pixels
   */
  top: number
  /**
   * Same as for nodes: mouse moves within this distance are a click, not a drag
   */
  nodeClickDistance: number
}

/**
 * `null` when headers do not follow the viewport
 */
export const StickyHeadersContext = createContext<StickyHeaders | null>(null)
