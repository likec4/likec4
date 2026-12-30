// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import { createContext, useContext } from 'react'

/**
 * How much of the nodes is rendered:
 * - `full`: everything, with transitions between layouts
 * - `static`: a node of a large graph, without transitions, its ports are known from the layout
 * - `title`: same, and only what is readable from far away
 */
export type NodeDetail = 'full' | 'static' | 'title'

export const NodeDetailContext = createContext<NodeDetail>('full')

export const useNodeDetail = (): NodeDetail => useContext(NodeDetailContext)
