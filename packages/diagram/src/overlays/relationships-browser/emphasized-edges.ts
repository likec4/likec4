// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import type { RelationshipsBrowserTypes } from './_types'

type Edge = RelationshipsBrowserTypes.Edge

export const isEmphasized = (edge: Edge) => edge.selected === true || edge.data.hovered === true

/**
 * Edges of a large graph that need all features of React Flow: hovered and selected.
 * All others are drawn by `StaticEdges`
 */
export const emphasizedEdges = (edges: Edge[]): Edge[] => edges.filter(isEmphasized)
