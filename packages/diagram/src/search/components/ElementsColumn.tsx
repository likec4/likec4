// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2025 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { DeploymentFqn, Fqn, NodeId, NonEmptyArray } from '@likec4/core/types'
import {
  nameFromFqn,
} from '@likec4/core/utils'
import { css, cx, cx as clsx } from '@likec4/styles/css'
import { Box, Txt } from '@likec4/styles/jsx'
import { searchOverlay } from '@likec4/styles/recipes'
import {
  type RenderTreeNodePayload,
  ActionIcon,
  Badge,
  flattenTreeData,
  FlatTreeNode,
  Highlight,
  Tooltip,
  useTree,
} from '@mantine/core'
import { IconChevronRight } from '@tabler/icons-react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { type KeyboardEventHandler, memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { last, mapToObj } from 'remeda'
import { IconOrShapeRenderer } from '../../context/IconRenderer'
import { useCallbackRef } from '../../hooks/useCallbackRef'
import { useSearchContext } from '../SearchContext'
import { virtualList, virtualRow } from './_shared.css'
import * as styles from './ElementsColumn.css'
import { ElementTitleAndId, whenContainerIsNarrow } from './ElementsColumn.css'
import { type ElementsColumnData, type LikeC4ModelTreeNodeData, useElementsColumnData } from './useElementsColumnData'
import { focusColumn, focusVirtualRow, moveFocusToSearchInput, stopAndPrevent } from './utils'
import { NothingFound } from './ViewsColum'

const btn = searchOverlay()

export const ElementsColumn = memo(({ scrollElement }: { scrollElement: HTMLDivElement | null }) => {
  const data = useElementsColumnData()

  const handleClick = useHandleElementSelection()

  if (data.treeData.length === 0) {
    return <NothingFound />
  }

  return <ElementsTree data={data} handleClick={handleClick} scrollElement={scrollElement} />
})

/** Position of each node among its siblings, as `[aria-posinset, aria-setsize]`. */
function siblingPositions(
  nodes: ReadonlyArray<LikeC4ModelTreeNodeData>,
  into = new Map<string, [number, number]>(),
): Map<string, [number, number]> {
  nodes.forEach((node, i) => {
    into.set(node.value, [i + 1, nodes.length])
    siblingPositions(node.children, into)
  })
  return into
}

/**
 * The tree is flattened to the visible nodes (`flattenTreeData`) and virtualized, large models have thousands of elements.
 */
function ElementsTree({
  data: {
    searchTerms,
    treeData,
    expanded,
  },
  handleClick,
  scrollElement,
}: {
  data: ElementsColumnData
  handleClick: (element: LikeC4ModelTreeNodeData) => void
  scrollElement: HTMLDivElement | null
}) {
  const ref = useRef<HTMLDivElement>(null)
  const tree = useTree({
    multiple: false,
  })

  // Every search result re-applies its expansion, even with the same ancestors,
  // so a node collapsed manually in an earlier search does not hide current matches
  useEffect(() => {
    tree.collapseAllNodes()
    if (!expanded) {
      return
    }
    tree.setExpandedState(mapToObj(expanded, (id) => [id, true]))
  }, [treeData])

  const rows = useMemo(() => flattenTreeData(treeData, tree.expandedState), [treeData, tree.expandedState])
  const positions = useMemo(() => siblingPositions(treeData), [treeData])

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollElement,
    getItemKey: index => rows[index]?.node.value ?? index,
    estimateSize: () => 89,
    overscan: 8,
  })

  // new results start from the top
  useEffect(() => {
    virtualizer.scrollToOffset(0)
  }, [treeData, virtualizer])

  // FlatTreeNode does not set these, and assistive technology cannot infer them from the rows in view
  useLayoutEffect(() => {
    ref.current?.querySelectorAll<HTMLElement>('[data-index] > [role=treeitem]').forEach(item => {
      const row = rows[Number(item.parentElement?.dataset['index'])]
      const position = row && positions.get(row.node.value)
      if (!row || !position) {
        return
      }
      item.setAttribute('aria-level', String(row.level))
      item.setAttribute('aria-posinset', String(position[0]))
      item.setAttribute('aria-setsize', String(position[1]))
    })
  })

  const virtualItems = virtualizer.getVirtualItems()
  // Row 0 unmounts when scrolled away, so the first mounted row keeps the tree in the Tab order
  const tabStop = virtualItems[0]?.index

  const focusRow = (index: number) => focusVirtualRow(virtualizer, ref.current, index, '[role=treeitem]')

  const onKeyDownCapture: KeyboardEventHandler = useCallbackRef((e) => {
    const target = e.target as HTMLElement
    const index = Number(target.closest<HTMLElement>('[data-index]')?.dataset['index'] ?? -1)
    const row = rows[index]
    if (!row) {
      return
    }
    switch (e.key) {
      case 'ArrowUp': {
        stopAndPrevent(e)
        if (index === 0) {
          moveFocusToSearchInput(target)
          return
        }
        focusRow(index - 1)
        return
      }
      case 'ArrowDown': {
        stopAndPrevent(e)
        if (index < rows.length - 1) {
          focusRow(index + 1)
        }
        return
      }
      case 'Home':
      case 'End': {
        stopAndPrevent(e)
        focusRow(e.key === 'Home' ? 0 : rows.length - 1)
        return
      }
      case 'ArrowLeft': {
        // collapsing is left to the tree node
        if ((row.hasChildren && row.expanded) || !row.parent) {
          return
        }
        stopAndPrevent(e)
        focusRow(rows.findIndex(r => r.node.value === row.parent))
        return
      }
      case 'ArrowRight': {
        // expanding is left to the tree node
        if (row.hasChildren && !row.expanded) {
          return
        }
        const label = target.querySelector<HTMLElement>('.mantine-Tree-label') ?? target
        if (focusColumn(target, label.getBoundingClientRect().y, ['relationships', 'views'])) {
          stopAndPrevent(e)
        }
        return
      }
      case ' ':
      case 'Enter': {
        stopAndPrevent(e)
        handleClick(row.node as LikeC4ModelTreeNodeData)
        return
      }
    }
  })

  return (
    <div
      role="tree"
      data-tree-root
      data-likec4-search-elements
      className={styles.treeRoot}
      onKeyDownCapture={onKeyDownCapture}>
      <div ref={ref} className={virtualList} style={{ height: virtualizer.getTotalSize() }}>
        {virtualItems.map(item => {
          const row = rows[item.index]
          if (!row) {
            return null
          }
          return (
            <div
              key={item.key}
              data-index={item.index}
              ref={virtualizer.measureElement}
              className={virtualRow}
              style={{ transform: `translateY(${item.start}px)` }}>
              <FlatTreeNode
                node={row.node}
                level={row.level}
                parent={row.parent}
                hasChildren={row.hasChildren}
                expanded={row.expanded}
                tree={tree}
                tabIndex={item.index === tabStop ? 0 : -1}
                renderNode={p => <ElementTreeNode {...p} searchTerms={searchTerms} handleClick={handleClick} />}
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}

function ElementTreeNode(
  { node: fromNode, elementProps, expanded, handleClick, searchTerms }: RenderTreeNodePayload & {
    searchTerms: NonEmptyArray<string>
    handleClick: (node: LikeC4ModelTreeNodeData) => void
  },
) {
  const node = fromNode as LikeC4ModelTreeNodeData
  const { label, element } = node
  const { viewsCount } = element

  return (
    <div {...elementProps} className={cx(elementProps.className, 'mantine-Tree-label', styles.treeLabel)}>
      <ElementExpandIcon expanded={expanded} hasChildren={node.hasChildren ?? false} />
      <button
        type="button"
        tabIndex={-1}
        data-value={element.id}
        className={clsx(btn.button, 'group', 'likec4-element-button')}
        {...viewsCount > 0 && {
          onClick: (e) => {
            if (!node.hasChildren || expanded) {
              e.stopPropagation()
              handleClick(node)
            }
          },
        }}
      >
        <IconOrShapeRenderer element={element} className={cx(btn.buttonIcon, styles.elementIcon)} />
        <Box style={{ flexGrow: 1 }}>
          <ElementTitleAndId>
            <ElementTitle highlight={searchTerms}>
              {label}
            </ElementTitle>
            <ElementId elementId={element.id} highlight={searchTerms} />
          </ElementTitleAndId>
          <Highlight
            component="div"
            highlight={searchTerms}
            className={btn.buttonDescription!}
            lineClamp={1}>
            {element.summary || 'No description'}
          </Highlight>
        </Box>
        {element.isDeployment && !node.parent && <Badge size="xs" fz={9} radius={'sm'} flex={'none'}>deployment</Badge>}
        <ElementViewCount viewsCount={viewsCount} />
      </button>
    </div>
  )
}

function useHandleElementSelection() {
  const ctx = useSearchContext()

  const selectElement = ({ id, navigateTo, viewsCount }: LikeC4ModelTreeNodeData['element']) => {
    if (navigateTo) {
      ctx.navigateTo(navigateTo, id as Fqn)
      return
    }
    if (viewsCount > 0) {
      ctx.openPickView(id as Fqn)
    }
  }

  const selectDeploymentNode = ({ id, navigateTo, viewsCount }: LikeC4ModelTreeNodeData['element']) => {
    if (navigateTo) {
      ctx.navigateTo(navigateTo, undefined, id as string as NodeId)
      return
    }
    if (viewsCount > 0) {
      ctx.openPickViewForDeployment(id as DeploymentFqn)
    }
  }

  return useCallbackRef(({ element }: LikeC4ModelTreeNodeData) => {
    if (element.isDeployment) {
      selectDeploymentNode(element)
    } else {
      selectElement(element)
    }
  })
}

const ElementExpandIcon = ({ expanded, hasChildren }: { expanded: boolean; hasChildren: boolean }) => {
  return (
    <ActionIcon
      variant="transparent"
      tabIndex={-1}
      className={clsx(styles.elementExpandIcon)}
      style={{
        visibility: hasChildren ? 'visible' : 'hidden',
      }}>
      <IconChevronRight
        stroke={3.5}
        style={{
          transition: 'transform 150ms ease',
          transform: `rotate(${expanded ? '90deg' : '0'})`,
        }} />
    </ActionIcon>
  )
}

const ElementTitle = Highlight.withProps({
  component: 'div',
  className: btn.buttonTitle,
  lineClamp: 1,
  children: undefined as any,
  highlight: [] as string[],
})

const ElementId = ({ elementId, highlight }: { elementId: string; highlight: [string, ...string[]] }) => {
  return (
    <Tooltip label={elementId} withinPortal={false} fz={'xs'} disabled={!elementId.includes('.')}>
      <Highlight
        component="div"
        highlight={last(highlight)}
        className={cx(
          css({
            fontSize: 'xxs',
            lineHeight: 'sm',
            display: 'block',
            fontWeight: 'medium',
            whiteSpace: 'nowrap',
            padding: '[1px 5px]',
            borderRadius: 'sm',
            background: `mantine.dark[9]/30`,
            _light: {
              background: `mantine.gray[3]/20`,
            },
            [whenContainerIsNarrow]: {
              display: 'none',
            },
          }),
          btn.buttonMeta,
        )}>
        {nameFromFqn(elementId)}
      </Highlight>
    </Tooltip>
  )
}

export const ElementViewCount = ({ viewsCount }: { viewsCount: number }) => {
  let label: string
  if (viewsCount === 0) {
    label = 'No views'
  } else {
    label = `${viewsCount} view${viewsCount > 1 ? 's' : ''}`
  }
  return (
    <Txt
      as={'div'}
      className={cx(
        css({
          flex: 'none',
          fontSize: 'xxs',
          fontWeight: 'medium',
          whiteSpace: 'nowrap',
          lineHeight: '[1.1]',
          [styles.whenContainerIsNarrow]: {
            display: 'none',
          },
        }),
        btn.buttonMeta,
      )}
      size={'xs'}>
      {label}
    </Txt>
  )
}
