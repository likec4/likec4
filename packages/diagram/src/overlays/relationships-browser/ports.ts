// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import type { RelationshipsBrowserTypes } from './_types'
import { type NodeHandle, Position } from '@xyflow/react'

type Side = 'in' | 'out'

/**
 * Vertical position of the port, relative to the node
 */
export function portTop(type: 'element' | 'compound', height: number, index: number, total: number): number {
  return type === 'compound'
    // From the top, closer to each other if there is not enough space
    ? (index + 1) * Math.min(20, height / (total + 1))
    : 15 + (index + 1) * ((height - 30) / (total + 1))
}

/**
 * Layout handles for static edges and React Flow before mounted nodes are measured.
 */
export function portHandles(
  type: 'element' | 'compound',
  { width, height }: { width: number; height: number },
  ports: RelationshipsBrowserTypes.Ports,
): NodeHandle[] {
  const handles = (side: Side) =>
    ports[side].map((id, i): NodeHandle => ({
      id,
      type: side === 'in' ? 'target' : 'source',
      position: side === 'in' ? Position.Left : Position.Right,
      x: side === 'in' ? 0 : width,
      y: portTop(type, height, i, ports[side].length),
      width: 0,
      height: 0,
    }))
  return [...handles('in'), ...handles('out')]
}
