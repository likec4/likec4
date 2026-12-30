// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import { createContext } from 'react'

/**
 * Element for edge labels, `null` until the diagram is mounted
 */
export const EdgeLabelLayerContext = createContext<HTMLElement | null>(null)
