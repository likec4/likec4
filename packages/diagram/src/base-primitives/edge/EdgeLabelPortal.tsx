// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import type { ReactFlowState } from '@xyflow/react'
import type { PropsWithChildren } from 'react'
import { useStore } from '@xyflow/react'
import { useMemo } from 'react'
import { createPortal } from 'react-dom'

const selectDomNode = (state: ReactFlowState) => state.domNode

/**
 * Renders edge labels into the label layer of React Flow, same as `EdgeLabelRenderer`.
 *
 * `EdgeLabelRenderer` looks the layer up inside a store selector, so every label runs
 * a `querySelector` on every store change, i.e. on every frame of pan and zoom.
 * Here the lookup runs once, when the DOM node of the diagram is set.
 */
export function EdgeLabelPortal({ children }: PropsWithChildren) {
  const domNode = useStore(selectDomNode)
  const layer = useMemo(() => domNode?.querySelector('.react-flow__edgelabel-renderer') ?? null, [domNode])
  return layer ? createPortal(children, layer) : null
}
