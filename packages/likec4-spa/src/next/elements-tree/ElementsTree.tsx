import type { LikeC4Model } from '@likec4/core/model'
import type { Fqn } from '@likec4/core/types'
import { useLikeC4Model } from '@likec4/diagram'
import { css } from '@likec4/styles/css'
import { styled } from '@likec4/styles/jsx'
import { IconChevronRight } from '@tabler/icons-react'
import { type Range, defaultRangeExtractor, useVirtualizer } from '@tanstack/react-virtual'
import {
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useElementLook } from '../elements/element-look'
import { ElementLabel } from '../elements/ElementLabel'
import { selectTabSnapshot, useTab, useTabSelector } from '../state/ctx'
import { selectExpandedElement, selectInspectedElement } from '../state/tab.selectors'
import { DockBody } from '../ui/dock'
import { RowButton } from '../ui/rows'
import { expandTo, isTreeKey, moveInTree, setExpanded, treeRows } from './elements-tree'

/**
 * The element the inspector shows: the one it is expanded on, or the one it has as a dock
 */
const selectCurrent = selectTabSnapshot(s => {
  const expanded = selectExpandedElement(s)
  // expanded on a deployed instance or a deployment node: none of the tree
  return expanded ? (expanded.type === 'element' ? expanded.fqn : null) : selectInspectedElement(s)
})

/** Indent of a level, and of the roots from the edge of the dock */
const LEVEL_INDENT = 16
const ROOT_INDENT = 2

/** Height of a row: its title is one line, cut */
const ROW_HEIGHT = 30

/** Room above the first row and below the last one */
const TREE_PADDING = 8

/**
 * Left dock: the elements of the project as the model nests them.
 * A row shows its element in the inspector, and on the diagram when the view has it;
 * the element the inspector shows is the current row, whatever picked it.
 * While the inspector is expanded, a row expands it on its element (the tab decides, see `element.show`).
 * Only the rows in sight are rendered.
 */
export function ElementsTree() {
  const model = useLikeC4Model()
  // another project: nothing of the tree left stays expanded
  return <Tree key={model.projectId} model={model} />
}

function fqnOfRow(target: EventTarget): Fqn | null {
  const fqn = target instanceof Element ? target.closest<HTMLElement>('[data-fqn]')?.dataset['fqn'] : undefined
  // only the rows have it, with the id of their element
  return fqn ? fqn as Fqn : null
}

function Tree({ model }: { model: LikeC4Model }) {
  const tab = useTab()
  const look = useElementLook()
  const current = useTabSelector(selectCurrent)
  const scrollRef = useRef<HTMLDivElement>(null)

  // the roots start expanded: two levels tell what the project is made of
  const [expanded, setExpandedState] = useState<ReadonlySet<Fqn>>(() => new Set([...model.roots()].map(r => r.id)))
  // the row with the focus, or the one that had it last: the tab stop of the tree
  const [focused, setFocused] = useState<Fqn | null>(null)
  // the row to focus once it is rendered
  const pendingFocus = useRef<Fqn | null>(null)

  // the row to bring into sight once the tree shows it
  const pendingScroll = useRef<Fqn | null>(null)

  // The current element is in the tree, wherever it was picked: its ancestors expand, once per element
  // (they can be collapsed after that). Before the paint, so the tree is not seen without them
  useLayoutEffect(() => {
    if (current) {
      pendingScroll.current = current
      setExpandedState(expanded => expandTo(expanded, current))
    }
  }, [current])

  const rows = useMemo(() => treeRows(model.roots(), expanded), [model, expanded])
  const indexOf = useMemo(() => new Map(rows.map((row, index) => [row.element.id, index])), [rows])

  const tabStop = [focused, current]
    .map(fqn => (fqn === null ? undefined : indexOf.get(fqn)))
    .find(index => index !== undefined) ?? 0

  // only the rows in sight (and a few more) are rendered: a model may have thousands of elements
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    getItemKey: index => rows[index]?.element.id ?? index,
    estimateSize: () => ROW_HEIGHT,
    paddingStart: TREE_PADDING,
    paddingEnd: TREE_PADDING,
    // a row brought into sight keeps this room too: the first and the last one show the ends of the tree
    scrollPaddingStart: TREE_PADDING,
    scrollPaddingEnd: TREE_PADDING,
    overscan: 8,
    // the tab stop is rendered out of sight too: Tab finds the tree, and the row with the focus keeps it
    rangeExtractor: useCallback((range: Range) => {
      const indexes = defaultRangeExtractor(range)
      return tabStop >= range.count || indexes.includes(tabStop)
        ? indexes
        : [...indexes, tabStop].sort((a, b) => a - b)
    }, [tabStop]),
  })

  const rowOf = (fqn: Fqn) => scrollRef.current?.querySelector<HTMLElement>(`[data-fqn="${CSS.escape(fqn)}"]`)

  /** Brings a row into sight and focuses it: at once, or after it is rendered (it becomes the tab stop for that) */
  const focusRow = (fqn: Fqn) => {
    const index = indexOf.get(fqn)
    if (index === undefined) {
      return
    }
    virtualizer.scrollToIndex(index, { align: 'auto' })
    const row = rowOf(fqn)
    if (row) {
      row.focus({ preventScroll: true })
    } else {
      pendingFocus.current = fqn
      setFocused(fqn)
    }
  }

  useLayoutEffect(() => {
    const row = pendingFocus.current && rowOf(pendingFocus.current)
    if (row) {
      pendingFocus.current = null
      row.focus({ preventScroll: true })
    }
  }, [focused])

  // ...and its row comes into sight, once it is among the rows (also when the tree is shown again).
  // Only then: not when the rows around it change later
  const scrollToPending = useEffectEvent(() => {
    const fqn = pendingScroll.current
    const index = fqn === null ? undefined : indexOf.get(fqn)
    if (index !== undefined) {
      pendingScroll.current = null
      virtualizer.scrollToIndex(index, { align: 'auto' })
    }
  })
  useEffect(() => {
    scrollToPending()
  }, [current, indexOf])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!isTreeKey(e.key) || e.altKey || e.ctrlKey || e.metaKey) {
      return
    }
    const fqn = fqnOfRow(e.target)
    const index = fqn === null ? undefined : indexOf.get(fqn)
    if (index === undefined) {
      return
    }
    e.preventDefault()
    const move = moveInTree(rows, index, e.key)
    switch (move.type) {
      case 'focus':
        focusRow(move.id)
        break
      case 'expand':
      case 'collapse':
        setExpandedState(setExpanded(expanded, move.id, move.type === 'expand'))
        break
      case 'stay':
        break
    }
  }

  const onFocus = (e: FocusEvent<HTMLDivElement>) => {
    const fqn = fqnOfRow(e.target)
    if (fqn) {
      setFocused(fqn)
    }
  }

  // the tab decides where: in the expanded inspector, or on its view and in the inspector
  const show = (fqn: Fqn) => tab.send({ type: 'element.show', fqn })

  const toggle = (e: MouseEvent, fqn: Fqn, open: boolean) => {
    // not a click on the row: the element is not shown
    e.stopPropagation()
    setExpandedState(setExpanded(expanded, fqn, open))
  }

  if (rows.length === 0) {
    return (
      <DockBody padding="2">
        <styled.p textStyle="body" color="text.dimmed" padding="2">This project has no elements.</styled.p>
      </DockBody>
    )
  }

  return (
    <DockBody ref={scrollRef} onKeyDown={onKeyDown} onFocus={onFocus}>
      <styled.div
        role="tree"
        aria-label="Elements"
        position="relative"
        marginInline="2"
        style={{ height: virtualizer.getTotalSize() }}
      >
        {virtualizer.getVirtualItems().map(item => {
          const row = rows[item.index]
          if (!row) {
            return null
          }
          const { element, level, hasChildren, expanded: isExpanded, posInSet, setSize } = row
          return (
            <RowButton
              key={item.key}
              role="treeitem"
              aria-level={level}
              aria-posinset={posInSet}
              aria-setsize={setSize}
              aria-selected={element.id === current}
              {...hasChildren && { 'aria-expanded': isExpanded }}
              tabIndex={item.index === tabStop ? 0 : -1}
              data-fqn={element.id}
              position="absolute"
              top="0"
              left="0"
              gap="0.5"
              css={treeRowCss}
              style={{
                height: item.size,
                transform: `translateY(${item.start}px)`,
                paddingInlineStart: ROOT_INDENT + (level - 1) * LEVEL_INDENT,
              }}
              onClick={() => show(element.id)}
            >
              {/* the arrows do it from the keyboard */}
              <Expander
                aria-hidden
                {...isExpanded && { 'data-expanded': true }}
                {...hasChildren
                  ? { onClick: (e: MouseEvent) => toggle(e, element.id, !isExpanded) }
                  : { visibility: 'hidden' }}
              >
                <IconChevronRight size={14} stroke={1.75} />
              </Expander>
              <ElementLabel look={look(element)} flex="1">
                <styled.span truncate>{element.title}</styled.span>
              </ElementLabel>
            </RowButton>
          )
        })}
      </styled.div>
    </DockBody>
  )
}

/**
 * A row of the tree, not of a list:
 * - the first span is the expander, not the text a list row cuts;
 * - an expanded row is not a part of a path (many are at once), so it has no fill of its own: the chevron tells it
 */
const treeRowCss = css.raw({
  '&[aria-expanded=true]:not([aria-selected=true])': {
    backgroundColor: { base: 'transparent', _hover: 'control.hover' },
  },
})

/** Expands and collapses a row, over its whole height: a wider target than the chevron it shows */
const Expander = styled('span', {
  base: {
    flex: 'none',
    alignSelf: 'stretch',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '[22px]',
    // out to the top and the bottom of the row, which has a padding of its own
    marginBlock: '-1',
    color: 'text.dimmed',
    borderRadius: 'xs',
    _hover: { color: 'control.text.hover' },
    '&[data-expanded] svg': { transform: 'rotate(90deg)' },
  },
})
