// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import type { ReactFlowState } from '@xyflow/react'
import type { XYDragParams } from '@xyflow/system'
import type { HTMLAttributes, PropsWithChildren, Ref } from 'react'
import type { StickyHeaders } from '../../base/StickyHeadersContext'
import { cva, cx } from '@likec4/styles/css'
import { useStore, useStoreApi } from '@xyflow/react'
import { getNodeDimensions, XYDrag } from '@xyflow/system'
import { shallowEqual } from 'fast-equals'
import { createContext, useCallback, useContext, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { ZIndexes } from '../../base/const'
import { isZoomTooSmall } from '../../hooks/useXYFlow'
import { type StickyHeader, HEADER_HEIGHT, stickyHeader } from './sticky-header'

/**
 * Element of the sticky header, `null` while the header is at its own place
 */
export const CompoundHeaderContext = createContext<HTMLElement | null>(null)

/**
 * Part of the compound header (title or button), moves to the sticky header when there is one.
 */
export function CompoundHeaderPart({ children }: PropsWithChildren) {
  const header = useContext(CompoundHeaderContext)
  return header ? createPortal(children, header) : children
}

type StickyHeaderState = StickyHeader & { draggable: boolean }

/**
 * @param isShown - whether the sticky header is rendered now
 */
function useStickyHeader(id: string, isShown: boolean): StickyHeaderState | null {
  return useStore(
    useCallback(({ nodeLookup, nodesDraggable, transform: [tx, ty, zoom], width, height }: ReactFlowState) => {
      const node = nodeLookup.get(id)
      if (!node || width === 0 || height === 0 || isZoomTooSmall(zoom)) {
        return null
      }
      // Moving the title to another place replaces its element, and the drag by touch stops with the touched element
      if (node.dragging && !isShown) {
        return null
      }
      const compound = { ...node.internals.positionAbsolute, ...getNodeDimensions(node) }
      const header = stickyHeader(
        compound,
        { x: -tx / zoom, y: -ty / zoom, width: width / zoom, height: height / zoom },
      ) ?? (node.dragging ? { x: compound.x, y: compound.y, width: compound.width } : null)
      return header && { ...header, draggable: node.draggable ?? nodesDraggable }
    }, [id, isShown]),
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
    borderBottomWidth: '0',
    borderColor: 'transparent',
    background: 'transparent',
    boxShadow: 'none',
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
 * Follows the viewport sideways while a side of the compound is out of the view.
 *
 * Rendered above the elements: the compound itself is below them.
 */
export function CompoundStickyHeader({
  element,
  nodeId,
  selectable,
  headers: { layer, nodeClickDistance },
  className,
  style,
  ...rest
}: CompoundStickyHeaderProps) {
  const header = useStickyHeader(nodeId, element !== null)
  const draggable = header?.draggable ?? false
  useDragByHeader(nodeId, element, { draggable, selectable, nodeClickDistance })
  if (!header) {
    return null
  }
  return createPortal(
    <div
      {...rest}
      className={cx(className, stickyHeaderCss({ selectable, draggable }))}
      style={{
        ...style,
        zIndex: ZIndexes.Max,
        width: header.width,
        height: HEADER_HEIGHT,
        transform: `translate(${header.x}px, ${header.y}px)`,
      }}
    />,
    layer,
  )
}
