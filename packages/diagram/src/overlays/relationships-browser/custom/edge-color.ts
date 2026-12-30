// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import type { RelationshipsBrowserTypes } from '../_types'
import { useRelationshipsBrowserState } from '../hooks'

type EdgeProps = Pick<RelationshipsBrowserTypes.EdgeProps, 'id' | 'data' | 'selected' | 'selectable'>

/**
 * Relationships that are grouped, or are not in the current view, have own color
 */
export function edgeColor(
  { relations, existsInCurrentView, color }: RelationshipsBrowserTypes.EdgeData,
  isGlobalScope: boolean,
): RelationshipsBrowserTypes.EdgeData['color'] {
  return (isGlobalScope && relations.length > 1) || !existsInCurrentView ? 'amber' : color
}

/**
 * @returns same props with the color to display
 */
export function useColoredEdge<P extends EdgeProps>(props: P): P {
  const isGlobalScope = useRelationshipsBrowserState(state => state.context.scope === 'global')
  const color = edgeColor(props.data, isGlobalScope)
  return color === props.data.color ? props : { ...props, data: { ...props.data, color } }
}
