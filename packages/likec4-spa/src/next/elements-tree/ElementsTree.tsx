import type { LikeC4Model } from '@likec4/core/model'
import type { Fqn } from '@likec4/core/types'
import { useLikeC4Model } from '@likec4/diagram'
import { css } from '@likec4/styles/css'
import { styled } from '@likec4/styles/jsx'
import { IconChevronRight } from '@tabler/icons-react'
import { type FocusEvent, type KeyboardEvent, type MouseEvent, useEffect, useMemo, useRef, useState } from 'react'
import { useCurrentViewId } from '../../hooks'
import { useElementLook } from '../elements/element-look'
import { ElementLabel } from '../elements/ElementLabel'
import { selectTabSnapshot, useTab, useTabSelector } from '../state/ctx'
import { selectInspectedElement } from '../state/tab.selectors'
import { DockBody } from '../ui/dock'
import { RowButton } from '../ui/rows'
import { expandTo, isTreeKey, moveInTree, setExpanded, treeRows } from './elements-tree'

const selectCurrent = selectTabSnapshot(selectInspectedElement)

/** Indent of a level, and of the roots from the edge of the dock */
const LEVEL_INDENT = 16
const ROOT_INDENT = 2

/**
 * Left dock: the elements of the project as the model nests them.
 * A row shows its element in the inspector, and on the diagram when the view has it;
 * the element the inspector shows is the current row, whatever picked it.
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
  const viewId = useCurrentViewId()
  const look = useElementLook()
  const current = useTabSelector(selectCurrent)
  const rootRef = useRef<HTMLDivElement>(null)

  // the roots start expanded: two levels tell what the project is made of
  const [expanded, setExpandedState] = useState<ReadonlySet<Fqn>>(() => new Set([...model.roots()].map(r => r.id)))
  // the row with the focus, or the one that had it last: the tab stop of the tree
  const [focused, setFocused] = useState<Fqn | null>(null)

  // the current element is in the tree, wherever it was picked: its ancestors expand
  const [followed, setFollowed] = useState<Fqn | null>(null)
  if (current !== followed) {
    setFollowed(current)
    if (current) {
      setExpandedState(expandTo(expanded, current))
    }
  }

  const rows = useMemo(() => treeRows(model.roots(), expanded), [model, expanded])

  const rowOf = (fqn: Fqn) => rootRef.current?.querySelector<HTMLElement>(`[data-fqn="${CSS.escape(fqn)}"]`)

  // ...and in sight (also when the tree is shown again)
  useEffect(() => {
    if (current) {
      rootRef.current
        ?.querySelector(`[data-fqn="${CSS.escape(current)}"]`)
        ?.scrollIntoView({ block: 'nearest' })
    }
  }, [current])

  const tabStop = [focused, current].find(fqn => fqn !== null && rows.some(r => r.element.id === fqn))
    ?? rows[0]?.element.id

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!isTreeKey(e.key) || e.altKey || e.ctrlKey || e.metaKey) {
      return
    }
    const fqn = fqnOfRow(e.target)
    const index = rows.findIndex(r => r.element.id === fqn)
    if (index === -1) {
      return
    }
    e.preventDefault()
    const move = moveInTree(rows, index, e.key)
    switch (move.type) {
      case 'focus':
        rowOf(move.id)?.focus()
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

  // on the view of the tab the element is focused too; elsewhere only the inspector shows it
  const show = (fqn: Fqn) => tab.send({ type: 'element.reveal', fqn, viewId })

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
    <DockBody
      ref={rootRef}
      role="tree"
      aria-label="Elements"
      padding="2"
      onKeyDown={onKeyDown}
      onFocus={onFocus}
    >
      {rows.map(({ element, level, hasChildren, expanded: isExpanded }) => (
        <RowButton
          key={element.id}
          role="treeitem"
          aria-level={level}
          aria-selected={element.id === current}
          {...hasChildren && { 'aria-expanded': isExpanded }}
          tabIndex={element.id === tabStop ? 0 : -1}
          data-fqn={element.id}
          gap="0.5"
          css={treeRowCss}
          style={{ paddingInlineStart: ROOT_INDENT + (level - 1) * LEVEL_INDENT }}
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
      ))}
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
