import { useVirtualizer } from '@tanstack/react-virtual'
import { type KeyboardEvent, type ReactNode, useEffect, useRef } from 'react'
import { useCallbackRef } from '../../hooks/useCallbackRef'
import { virtualList, virtualRow } from './_shared.css'
import { type SearchColumn, focusColumn, focusVirtualRow, moveFocusToSearchInput, stopAndPrevent } from './utils'

/**
 * Rows of a search column, rendered only while they are in or near the visible part of `scrollElement`.
 * Arrow keys move by row index, so the next row gets focus even if it was not rendered yet.
 */
export function VirtualResultList<T>({
  column,
  items,
  scrollElement,
  getKey,
  estimateSize,
  arrowLeft,
  arrowRight,
  renderRow,
}: {
  column: Exclude<SearchColumn, 'elements'>
  items: ReadonlyArray<T>
  scrollElement: HTMLDivElement | null
  getKey: (item: T) => string
  estimateSize: number
  arrowLeft: ReadonlyArray<SearchColumn>
  arrowRight: ReadonlyArray<SearchColumn>
  renderRow: (item: T, index: number) => ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollElement,
    getItemKey: index => {
      const item = items[index]
      return item ? getKey(item) : index
    },
    estimateSize: () => estimateSize,
    overscan: 8,
  })

  // new results start from the top
  useEffect(() => {
    virtualizer.scrollToOffset(0)
  }, [items, virtualizer])

  const onKeyDownCapture = useCallbackRef((e: KeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement
    const index = Number(target.closest<HTMLElement>('[data-index]')?.dataset['index'] ?? -1)
    if (index < 0) {
      return
    }
    switch (e.key) {
      case 'ArrowUp': {
        stopAndPrevent(e)
        if (index === 0) {
          moveFocusToSearchInput(target)
          return
        }
        focusVirtualRow(virtualizer, ref.current, index - 1)
        return
      }
      case 'ArrowDown': {
        stopAndPrevent(e)
        if (index < items.length - 1) {
          focusVirtualRow(virtualizer, ref.current, index + 1)
        }
        return
      }
      case 'Home':
      case 'End': {
        stopAndPrevent(e)
        focusVirtualRow(virtualizer, ref.current, e.key === 'Home' ? 0 : items.length - 1)
        return
      }
      case 'ArrowLeft':
      case 'ArrowRight': {
        const columns = e.key === 'ArrowLeft' ? arrowLeft : arrowRight
        if (focusColumn(target, target.getBoundingClientRect().y, columns)) {
          stopAndPrevent(e)
        }
        return
      }
    }
  })

  return (
    <div
      ref={ref}
      className={virtualList}
      style={{ height: virtualizer.getTotalSize() }}
      {...{ [`data-likec4-search-${column}`]: true }}
      onKeyDownCapture={onKeyDownCapture}>
      {virtualizer.getVirtualItems().map(row => {
        const item = items[row.index]
        if (item === undefined) {
          return null
        }
        return (
          <div
            key={row.key}
            data-index={row.index}
            ref={virtualizer.measureElement}
            className={virtualRow}
            style={{ transform: `translateY(${row.start}px)` }}>
            {renderRow(item, row.index)}
          </div>
        )
      })}
    </div>
  )
}
