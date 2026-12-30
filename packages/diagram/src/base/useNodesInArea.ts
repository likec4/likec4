// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import type { BBox } from '@likec4/core/types'
import type { BaseNode } from './types'
import { useMemo } from 'react'
import { useShownInBatches } from '../hooks/useShownInBatches'
import { isInArea } from './areaAroundViewport'

/**
 * Absolute boxes of nodes. Parents must go before their children.
 */
export function absoluteBoxes(nodes: ReadonlyArray<BaseNode>): Map<string, BBox> {
  const boxes = new Map<string, BBox>()
  for (const node of nodes) {
    const parent = node.parentId ? boxes.get(node.parentId) : undefined
    boxes.set(node.id, {
      x: node.position.x + (parent?.x ?? 0),
      y: node.position.y + (parent?.y ?? 0),
      width: node.width ?? node.initialWidth ?? 0,
      height: node.height ?? node.initialHeight ?? 0,
    })
  }
  return boxes
}

const hiddenCopies = new WeakMap<BaseNode, BaseNode>()

function hidden<N extends BaseNode>(node: N): N {
  let copy = hiddenCopies.get(node) as N | undefined
  if (!copy) {
    copy = { ...node, hidden: true }
    hiddenCopies.set(node, copy)
  }
  return copy
}

/**
 * Ids of the boxes in the area, from its centre outwards
 */
export function idsInArea(boxes: ReadonlyMap<string, BBox>, area: BBox): Set<string> {
  const centerX = area.x + area.width / 2,
    centerY = area.y + area.height / 2
  const found: Array<{ id: string; distance: number }> = []
  for (const [id, box] of boxes) {
    if (isInArea(area, box)) {
      found.push({
        id,
        distance: Math.hypot(box.x + box.width / 2 - centerX, box.y + box.height / 2 - centerY),
      })
    }
  }
  return new Set(found.sort((a, b) => a.distance - b.distance).map(({ id }) => id))
}

const NONE = new Set<string>()

/**
 * Hides nodes outside of the area. They stay in the array, so React Flow knows their positions
 * and draws edges to them, but they are not in the DOM.
 *
 * `onlyRenderVisibleElements` of React Flow is not enough: it checks every node on every frame,
 * and has no margin, so nodes appear when they are already in the view.
 *
 * @param area - `null` to show all nodes
 * @param batch - how many nodes may appear per frame
 */
export function useNodesInArea<N extends BaseNode>(nodes: N[], area: BBox | null, batch: number): N[] {
  const isEnabled = area !== null
  const boxes = useMemo(() => isEnabled ? absoluteBoxes(nodes) : null, [nodes, isEnabled])
  const visible = useMemo(() => boxes && area ? idsInArea(boxes, area) : NONE, [boxes, area])
  const shown = useShownInBatches(visible, batch)
  return useMemo(
    () => isEnabled ? nodes.map(node => shown.has(node.id) ? node : hidden(node)) : nodes,
    [nodes, shown, isEnabled],
  )
}
