// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import { type PanelProps, Panel } from '@xyflow/react'
import { useTopPanelRef } from './TopPanels'

export function TopPanel(props: PanelProps & { position: 'top-left' | 'top-center' | 'top-right' }) {
  return <Panel ref={useTopPanelRef()} {...props} />
}
