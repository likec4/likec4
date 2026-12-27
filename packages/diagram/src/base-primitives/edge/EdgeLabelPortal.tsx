// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import type { PropsWithChildren } from 'react'
import { useContext } from 'react'
import { createPortal } from 'react-dom'
import { EdgeLabelLayerContext } from '../../base/EdgeLabelLayerContext'

/**
 * Renders edge labels into the label layer of the diagram.
 *
 * `EdgeLabelRenderer` of React Flow looks for its layer in the DOM inside a store selector,
 * so with one per label it runs a `querySelector` per label on every frame of pan and zoom.
 * The diagram has only one, and labels get its element from the context.
 */
export function EdgeLabelPortal({ children }: PropsWithChildren) {
  const layer = useContext(EdgeLabelLayerContext)
  return layer ? createPortal(children, layer) : null
}
