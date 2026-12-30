import { useLikeC4Styles, ViewIcon } from '@likec4/diagram'
import { css } from '@likec4/styles/css'
import { styled } from '@likec4/styles/jsx'
import { ScrollArea } from '@mantine/core'
import { IconArrowRight } from '@tabler/icons-react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { type MouseEvent, type RefObject, useEffect, useState } from 'react'
import { ShapeMark } from '../elements/ShapeMark'
import { Key } from '../ui/keys'
import { useAimedHover } from './aimed-hover'
import { type ListRow, deploymentCaption, GROUP_HITS, hitDomId, SCOPE_LABELS } from './list-rows'
import { type SearchGroup, type SearchHit, splitMatch } from './model-search'

const TITLE_HEIGHT = 30

const HIT_HEIGHT = 44

/**
 * The results, with the titles of their groups, in a scroll area: only the rows in sight (and a few more)
 * are rendered. The focus stays in the search field, the active row is scrolled into sight.
 * The pointer makes a row active, but not on its way to the preview (see `useAimedHover`).
 */
export function ResultList({ rows, total, active, query, aimAt, onHover, onPick, empty }: {
  rows: ReadonlyArray<ListRow>
  /** How many rows ↑ ↓ go through */
  total: number
  /** Index of the active row, -1 if none */
  active: number
  query: string
  /** The preview of the active row, beside the results */
  aimAt: RefObject<HTMLElement | null>
  onHover: (index: number) => void
  onPick: (index: number) => void
  empty: string
}) {
  const aim = useAimedHover({ active, onHover, target: aimAt })
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null)
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => viewport,
    estimateSize: i => rows[i]?.type === 'title' ? TITLE_HEIGHT : HIT_HEIGHT,
    getItemKey: i => {
      const row = rows[i]
      switch (row?.type) {
        case undefined:
          return i
        case 'title':
          return `title:${row.group.scope}`
        case 'more':
          return `more:${row.group.scope}`
        case 'hit':
          return `${row.hit.type}:${row.hit.id}`
      }
    },
    paddingStart: 6,
    paddingEnd: 12,
    overscan: 8,
  })

  // new results start from the top
  useEffect(() => {
    virtualizer.scrollToOffset(0)
  }, [rows, virtualizer])

  // the active row stays in sight (the first one with the title of its group)
  const activeRow = rows.findIndex(r => r.type !== 'title' && r.index === active)
  useEffect(() => {
    if (activeRow === 1) {
      virtualizer.scrollToOffset(0)
    } else if (activeRow > 0) {
      virtualizer.scrollToIndex(activeRow, { align: 'auto' })
    }
  }, [activeRow, virtualizer])

  return (
    <ScrollArea
      viewportRef={setViewport}
      scrollbars="y"
      type="hover"
      overscrollBehavior="contain"
      className={resultsClass}
      onMouseLeave={aim.leave}
    >
      {rows.length === 0 && <styled.p margin="0" padding="4" textStyle="control" color="text.dimmed">{empty}</styled.p>}
      <div
        id="likec4-search-results"
        role="listbox"
        aria-label="Results"
        style={{ height: virtualizer.getTotalSize(), position: 'relative' }}
      >
        {virtualizer.getVirtualItems().map(item => {
          const row = rows[item.index]
          if (!row) {
            return null
          }
          return (
            <VirtualRow
              key={item.key}
              data-index={item.index}
              ref={virtualizer.measureElement}
              style={{ transform: `translateY(${item.start}px)` }}
            >
              {row.type === 'title'
                ? (
                  <GroupTitle aria-hidden="true">
                    <span>{SCOPE_LABELS[row.group.scope]}</span>
                    <styled.span fontVariantNumeric="tabular-nums">
                      {row.group.hits.length < row.group.total
                        ? `${row.group.hits.length} of ${row.group.total}`
                        : row.group.total}
                    </styled.span>
                  </GroupTitle>
                )
                : row.type === 'more'
                ? (
                  <MoreRow
                    group={row.group}
                    index={row.index}
                    setSize={total}
                    selected={row.index === active}
                    onHover={e => aim.over(e, row.index)}
                    onPick={() => onPick(row.index)}
                  />
                )
                : (
                  <HitRow
                    hit={row.hit}
                    index={row.index}
                    setSize={total}
                    query={query}
                    selected={row.index === active}
                    onHover={e => aim.over(e, row.index)}
                    onPick={() => onPick(row.index)}
                  />
                )}
            </VirtualRow>
          )
        })}
      </div>
    </ScrollArea>
  )
}

function Highlighted({ text, query }: { text: string; query: string }) {
  const parts = splitMatch(text, query)
  if (!parts) {
    return <>{text}</>
  }
  return (
    <>
      {parts[0]}
      <Mark>{parts[1]}</Mark>
      {parts[2]}
    </>
  )
}

/** The row at the end of a cut group: it switches to the scope of the group */
function MoreRow({ group, index, setSize, selected, onHover, onPick }: {
  group: SearchGroup
  index: number
  setSize: number
  selected: boolean
  onHover: (event: MouseEvent) => void
  onPick: () => void
}) {
  return (
    <Row
      id={hitDomId(index)}
      role="option"
      aria-selected={selected}
      aria-setsize={setSize}
      aria-posinset={index + 1}
      data-selected={selected || undefined}
      onMouseDown={e => e.preventDefault()}
      // on the active row too: the pointer leaves for the preview from it
      onMouseMove={onHover}
      onClick={onPick}
    >
      <styled.span display="inline-flex" flex="none" width="[16px]" justifyContent="center" color="text.dimmed">
        <IconArrowRight size={16} stroke={1.5} aria-hidden="true" />
      </styled.span>
      <styled.span flex="1" minWidth="0" textStyle="control" fontWeight="medium" color="text.dimmed" truncate>
        Show all {group.total} {GROUP_HITS[group.scope]}
      </styled.span>
      {selected && <Key sign="enter" aria-hidden />}
    </Row>
  )
}

function HitRow({ hit, index, setSize, query, selected, onHover, onPick }: {
  hit: SearchHit
  index: number
  /** All the hits: only some are rendered */
  setSize: number
  query: string
  selected: boolean
  onHover: (event: MouseEvent) => void
  onPick: () => void
}) {
  const styles = useLikeC4Styles()
  const icon = (() => {
    switch (hit.type) {
      case 'element':
      // a deployed instance and a deployment node by their shape too: the caption tells what they are
      case 'deployment': {
        return <ShapeMark shape={hit.shape} fill={styles.colors(hit.color).elements.fill} />
      }
      case 'view': {
        const viewType = hit.id === 'index' ? 'index' : hit.viewType
        return <ViewIcon type={viewType} colored size={16} />
      }
      case 'relationship':
        return (
          <styled.span display="inline-flex" color="text.dimmed">
            <IconArrowRight size={16} stroke={1.5} />
          </styled.span>
        )
    }
  })()
  const [title, caption] = (() => {
    switch (hit.type) {
      case 'element':
        return [hit.title, hit.id]
      case 'view':
        return [hit.title, hit.folder.length > 0 ? hit.folder.join(' / ') : `${hit.viewType} view`]
      case 'relationship':
        return hit.title
          ? [hit.title, `${hit.source.title} → ${hit.target.title}`]
          : [`${hit.source.title} → ${hit.target.title}`, hit.technology]
      case 'deployment':
        return [hit.title, deploymentCaption(hit)]
    }
  })()
  return (
    <Row
      id={hitDomId(index)}
      role="option"
      aria-selected={selected}
      aria-setsize={setSize}
      aria-posinset={index + 1}
      data-selected={selected || undefined}
      // the focus stays in the search field
      onMouseDown={e => e.preventDefault()}
      // on the active row too: the pointer leaves for the preview from it
      onMouseMove={onHover}
      onClick={onPick}
    >
      {/* the icon in the line of the title, the caption under the title */}
      <styled.span
        display="grid"
        gridTemplateColumns="[16px minmax(0, 1fr)]"
        columnGap="1.5"
        alignItems="center"
        minWidth="0"
        flex="1">
        <styled.span data-row-icon display="inline-flex" justifyContent="center">
          {icon}
        </styled.span>
        {/* the color of the row: the accent when selected */}
        <styled.span textStyle="control" fontWeight="medium" color="inherit" truncate>
          <Highlighted text={title} query={query} />
        </styled.span>
        {caption && (
          <styled.span gridColumn="2" textStyle="caption" color="text.dimmed" truncate>{caption}</styled.span>
        )}
      </styled.span>
      {selected && <Key sign="enter" aria-hidden />}
    </Row>
  )
}

const resultsClass = css({
  width: '[420px]',
  flex: 'none',
  height: 'full',
  borderInlineEnd: '[1px solid {colors.border.subtle}]',
  // narrow: the results alone, the keys still run the actions
  smDown: { width: 'auto', flex: '1', borderInlineEnd: 'none' },
})

const VirtualRow = styled('div', {
  base: {
    position: 'absolute',
    insetBlockStart: '0',
    insetInline: '1.5',
  },
})

const GroupTitle = styled('div', {
  base: {
    textStyle: 'caption',
    color: 'text.dimmed',
    display: 'flex',
    justifyContent: 'space-between',
    paddingInline: '2.5',
    paddingBlockStart: '2.5',
    paddingBlockEnd: '1',
  },
})

const Row = styled('div', {
  base: {
    display: 'flex',
    alignItems: 'center',
    gap: '2.5',
    minHeight: '[40px]',
    paddingInline: '2.5',
    paddingBlock: '1',
    borderRadius: 'sm',
    cursor: 'pointer',
    color: 'text',
    // the selected row speaks in the accent, as an activated `listItem`: its text, its captions (`text.dimmed`),
    // and its icon, mixed into the accent so that the color of the view or element still shows
    '&[data-selected]': {
      backgroundColor: 'surface.selected',
      color: 'accent.light.text',
      '--colors-text-dimmed': '{colors.accent.light.text.dimmed}',
      '& [data-row-icon] > svg': {
        // it keeps 35% of its own color
        color: '[color-mix(in oklab, {colors.likec4.view} 35%, {colors.accent.light.text})]',
      },
      '& [data-row-icon] > [data-likec4-shape]': {
        color: '[color-mix(in oklab, var(--shape-fill) 35%, {colors.accent.light.text})]',
      },
    },
  },
})

const Mark = styled('mark', {
  base: {
    backgroundColor: 'accent.light',
    color: 'inherit',
    borderRadius: '[2px]',
  },
})
