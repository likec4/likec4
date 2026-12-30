// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import type { BBox } from '@likec4/core/types'
import type { InternalNode, ReactFlowState } from '@xyflow/react'
import type { XYDragParams } from '@xyflow/system'
import type { HTMLAttributes, PropsWithChildren, Ref } from 'react'
import type { StickyHeaders } from '../../base/StickyHeadersContext'
import { cva, cx } from '@likec4/styles/css'
import { useStore, useStoreApi } from '@xyflow/react'
import { getNodeDimensions, XYDrag } from '@xyflow/system'
import { shallowEqual } from 'fast-equals'
import { useCallback, useContext, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { ZIndexes } from '../../base/const'
import { isZoomTooSmall } from '../../hooks/useXYFlow'
import { CompoundHeaderContext } from './CompoundHeaderContext'
import { type StickyHeader, HEADER_HEIGHT, stickyHeader } from './sticky-header'

/**
 * Part of the compound header (title or button), moves to the sticky header when there is one.
 */
export function CompoundHeaderPart({ children }: PropsWithChildren) {
  const header = useContext(CompoundHeaderContext)
  return header ? createPortal(children, header) : children
}

type NodeLookups = Pick<ReactFlowState, 'nodeLookup' | 'parentLookup'>

function countAncestors({ nodeLookup }: NodeLookups, id: string): number {
  let count = 0
  let parentId = nodeLookup.get(id)?.parentId
  while (parentId) {
    count++
    parentId = nodeLookup.get(parentId)?.parentId
  }
  return count
}

const boxOf = (node: InternalNode) => ({ ...node.internals.positionAbsolute, ...getNodeDimensions(node) })

function* nestedCompounds(lookups: NodeLookups, id: string): Generator<BBox> {
  const { nodeLookup, parentLookup } = lookups
  for (const childId of parentLookup.get(id)?.keys() ?? []) {
    // Nodes in `parentLookup` may have outdated positions
    const child = parentLookup.has(childId) && nodeLookup.get(childId)
    if (!child) {
      continue
    }
    if (child.hidden) {
      // Has no header, but compounds inside it may be visible
      yield* nestedCompounds(lookups, childId)
    } else {
      yield boxOf(child)
    }
  }
}

type StickyHeaderState = StickyHeader & { level: number; draggable: boolean }

/**
 * @param isShown - whether the sticky header is rendered now
 */
function useStickyHeader(id: string, top: number, isShown: boolean): StickyHeaderState | null {
  return useStore(
    useCallback((state: ReactFlowState) => {
      const { nodesDraggable, transform: [tx, ty, zoom], width, height } = state
      const node = state.nodeLookup.get(id)
      if (!node || width === 0 || height === 0 || isZoomTooSmall(zoom)) {
        return null
      }
      // Moving the title to another place replaces its element, and the drag by touch stops with the touched element
      if (node.dragging && !isShown) {
        return null
      }
      const compound = boxOf(node)
      const header = stickyHeader(
        compound,
        { x: -tx / zoom, y: -ty / zoom, width: width / zoom, height: height / zoom },
        (top - ty) / zoom,
        zoom,
        nestedCompounds(state, id),
      ) ?? (node.dragging
        ? { x: compound.x, y: compound.y, width: compound.width, scale: 1, hiddenTop: 0, isOverContent: false }
        : null)
      return header && { ...header, level: countAncestors(state, id), draggable: node.draggable ?? nodesDraggable }
    }, [id, top, isShown]),
    shallowEqual,
  )
}

/**
 * What React Flow does with `selectNodesOnDrag`, it does not export this handler.
 */
function selectOnDragStart(store: ReturnType<typeof useStoreApi>, id: string) {
  const { addSelectedNodes, unselectNodesAndEdges, multiSelectionActive, nodeLookup } = store.getState()
  const node = nodeLookup.get(id)
  if (!node) {
    return
  }
  store.setState({ nodesSelectionActive: false })
  if (!node.selected) {
    addSelectedNodes([id])
  } else if (multiSelectionActive) {
    unselectNodesAndEdges({ nodes: [node], edges: [] })
  }
}

/**
 * React Flow listens for the drag on the element of the node, but the sticky header is outside of it.
 */
function useDragByHeader(
  nodeId: string,
  header: HTMLElement | null,
  { draggable, selectable, nodeClickDistance }: { draggable: boolean; selectable: boolean; nodeClickDistance: number },
) {
  const store = useStoreApi()
  useEffect(() => {
    if (!header || !draggable) {
      return
    }
    const drag = XYDrag({
      // Types differ only because of `exactOptionalPropertyTypes`
      getStoreItems: store.getState as XYDragParams['getStoreItems'],
      onNodeMouseDown: id => selectOnDragStart(store, id),
    })
    drag.update({ domNode: header, nodeId, isSelectable: selectable, noDragClassName: 'nodrag', nodeClickDistance })
    return () => drag.destroy()
  }, [store, nodeId, header, draggable, selectable, nodeClickDistance])
}

const stickyHeaderCss = cva({
  base: {
    position: 'absolute',
    top: '0',
    left: '0',
    transformOrigin: 'top left',
    borderBottomWidth: '0',
    '& .likec4-compound-title': {
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
      lineHeight: '[1.3]',
    },
    '&:is([data-likec4-dimmed])': {
      opacity: '[0.25]',
    },
  },
  variants: {
    isOverContent: {
      true: {
        // Elements under the header must not react to the cursor
        pointerEvents: 'all',
        '--_header-bg':
          'color-mix(in oklab, var(--likec4-palette-fill) var(--_compound-transparency), var(--colors-diagram-background))',
        background: '[var(--_header-bg)]',
        backgroundClip: 'padding-box',
        borderColor: 'transparent',
        borderTopColor: '[var(--_header-bg)]',
        borderTopStyle: 'solid',
        borderRadius: '0',
        boxShadow: '[0 6px 6px -4px rgb(0 0 0 / 35%)]',
      },
      false: {
        background: 'transparent',
        borderColor: 'transparent',
        boxShadow: 'none',
      },
    },
    selectable: {
      true: {
        '& .action-btn': {
          pointerEvents: 'all',
          cursor: 'pointer',
        },
      },
    },
    draggable: {
      true: {
        '& .likec4-compound-title-container': {
          pointerEvents: 'all',
          cursor: 'grab',
        },
      },
    },
  },
})

type CompoundStickyHeaderProps = HTMLAttributes<HTMLDivElement> & {
  ref: Ref<HTMLDivElement>
  /**
   * Current element of the {@link ref}
   */
  element: HTMLElement | null
  nodeId: string
  selectable: boolean
  headers: StickyHeaders
}

/**
 * Follows the viewport while the header of the compound is out of the view.
 *
 * Rendered above the elements: the compound itself is below them.
 */
export function CompoundStickyHeader({
  element,
  nodeId,
  selectable,
  headers: { layer, top, nodeClickDistance },
  className,
  style,
  ...rest
}: CompoundStickyHeaderProps) {
  const header = useStickyHeader(nodeId, top, element !== null)
  const draggable = header?.draggable ?? false
  useDragByHeader(nodeId, element, { draggable, selectable, nodeClickDistance })
  if (!header) {
    return null
  }
  return createPortal(
    <div
      {...rest}
      className={cx(className, stickyHeaderCss({ isOverContent: header.isOverContent, selectable, draggable }))}
      style={{
        ...style,
        // Headers of nested compounds are above
        zIndex: Math.min(ZIndexes.EdgeLabel + 1 + header.level, ZIndexes.Max),
        width: header.width / header.scale,
        height: HEADER_HEIGHT,
        transform: `translate(${header.x}px, ${header.y}px) scale(${header.scale})`,
        // Keeps the shadow at the bottom
        ...header.hiddenTop > 0 && { clipPath: `inset(${header.hiddenTop / header.scale}px 0 -12px)` },
      }}
    />,
    layer,
  )
}
