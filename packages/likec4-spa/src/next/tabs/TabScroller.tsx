import { styled } from '@likec4/styles/jsx'
import { type PropsWithChildren, useEffect, useRef, useState } from 'react'

/**
 * The tabs of a tab bar in one row. They shrink to their minimal width, then the row scrolls:
 * without a scrollbar, an edge fades while there are more tabs behind it.
 * The selected tab is kept in view.
 */
export function TabScroller({ selectedId, children }: PropsWithChildren<{
  /** The row scrolls to the selected tab when this changes */
  selectedId?: string | null
}>) {
  const ref = useRef<HTMLDivElement>(null)
  const [more, setMore] = useState({ start: false, end: false })

  useEffect(() => {
    const row = ref.current
    if (!row) {
      return
    }
    const update = () => {
      // a pixel of tolerance: the scroll position is fractional
      const start = row.scrollLeft > 1
      const end = row.scrollLeft + row.clientWidth < row.scrollWidth - 1
      setMore(current => current.start === start && current.end === end ? current : { start, end })
    }
    // the row changes with the window, its content with the tabs and their titles
    const observer = new ResizeObserver(update)
    const observeAll = () => {
      observer.disconnect()
      observer.observe(row)
      for (const tab of row.children) {
        observer.observe(tab)
      }
    }
    observeAll()
    const tabs = new MutationObserver(observeAll)
    tabs.observe(row, { childList: true })
    row.addEventListener('scroll', update, { passive: true })
    return () => {
      observer.disconnect()
      tabs.disconnect()
      row.removeEventListener('scroll', update)
    }
  }, [])

  useEffect(() => {
    ref.current?.querySelector('[data-selected]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [selectedId])

  return (
    <Row
      ref={ref}
      role="tablist"
      aria-label="Open views"
      {...more.start && { 'data-more-start': '' }}
      {...more.end && { 'data-more-end': '' }}
      onWheel={e => {
        // a mouse has only the vertical wheel, and there is no scrollbar to drag
        if (e.deltaX === 0) {
          e.currentTarget.scrollLeft += e.deltaY
        }
      }}
    >
      {children}
    </Row>
  )
}

const Row = styled('div', {
  base: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5',
    minWidth: '0',
    height: 'full',
    paddingInline: '1',
    overflowX: 'auto',
    scrollbarWidth: 'none',
    '&::-webkit-scrollbar': { display: 'none' },
    // the selected tab stops clear of the faded edge
    scrollPaddingInline: '[24px]',
    '--fade-start': '0px',
    '--fade-end': '0px',
    '&[data-more-start]': { '--fade-start': '24px' },
    '&[data-more-end]': { '--fade-end': '24px' },
    '&:is([data-more-start], [data-more-end])': {
      maskImage:
        '[linear-gradient(to right, transparent, black var(--fade-start), black calc(100% - var(--fade-end)), transparent)]',
    },
  },
})
