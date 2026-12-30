// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import { createContext } from 'react'

/**
 * Element of the sticky header, `null` while the header is at its own place
 */
export const CompoundHeaderContext = createContext<HTMLElement | null>(null)
