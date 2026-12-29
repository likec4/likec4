import type { Fqn } from '@likec4/core/types'
import { ancestorsFqn } from '@likec4/core/utils'

/**
 * The tree of the elements of a project, as pure functions: the rows it shows and what a key does on a row.
 * Focus is on the rows themselves (roving tabindex), as in the views browser.
 */

/** What the tree needs of an element: the model's, or a plain one in a test */
export type TreeElement<E> = {
  readonly id: Fqn
  children(): Iterable<E>
}

/** A row of the tree: an element where it is nested */
export type TreeRow<E> = {
  element: E
  /** 1 for a root, as `aria-level` counts */
  level: number
  hasChildren: boolean
  /** Its nested elements are shown (never without them) */
  expanded: boolean
  /** Its place among the elements nested with it, from 1, and how many they are: only some rows are rendered */
  posInSet: number
  setSize: number
}

/**
 * The rows the tree shows, in their order: every root, and the nested elements of the expanded ones
 */
export function treeRows<E extends TreeElement<E>>(roots: Iterable<E>, expanded: ReadonlySet<Fqn>): TreeRow<E>[] {
  const rows: TreeRow<E>[] = []
  const walk = (elements: ReadonlyArray<E>, level: number): void => {
    elements.forEach((element, index) => {
      const children = [...element.children()]
      const hasChildren = children.length > 0
      const isExpanded = hasChildren && expanded.has(element.id)
      rows.push({
        element,
        level,
        hasChildren,
        expanded: isExpanded,
        posInSet: index + 1,
        setSize: elements.length,
      })
      if (isExpanded) {
        walk(children, level + 1)
      }
    })
  }
  walk([...roots], 1)
  return rows
}

/**
 * Expands or collapses an element: the same set if nothing changes
 */
export function setExpanded(expanded: ReadonlySet<Fqn>, fqn: Fqn, open: boolean): ReadonlySet<Fqn> {
  if (expanded.has(fqn) === open) {
    return expanded
  }
  const next = new Set(expanded)
  if (open) {
    next.add(fqn)
  } else {
    next.delete(fqn)
  }
  return next
}

/**
 * Expands the ancestors of an element, so its row is shown: the same set if they all are
 */
export function expandTo(expanded: ReadonlySet<Fqn>, fqn: Fqn): ReadonlySet<Fqn> {
  const ancestors = ancestorsFqn(fqn)
  return ancestors.every(a => expanded.has(a)) ? expanded : new Set([...expanded, ...ancestors])
}

export type TreeKey = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight' | 'Home' | 'End'

const treeKeys: ReadonlySet<string> = new Set<TreeKey>([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
])

export const isTreeKey = (key: string): key is TreeKey => treeKeys.has(key)

/**
 * What a key does on a row
 * - `focus`: focus another row (it may be out of sight, and not rendered)
 * - `expand`, `collapse`: of the row itself, the focus stays on it
 * - `stay`: nothing to move to (an end of the tree, a leaf), the key is still taken
 */
export type TreeMove =
  | { type: 'focus'; id: Fqn }
  | { type: 'expand'; id: Fqn }
  | { type: 'collapse'; id: Fqn }
  | { type: 'stay' }

const stay: TreeMove = { type: 'stay' }

/**
 * The move of a key pressed on the row at `index`, as a tree does it: up and down along the rows shown,
 * right into the nested elements (expanding them first), left out of them (collapsing them first)
 */
export function moveInTree<E extends TreeElement<E>>(
  rows: ReadonlyArray<TreeRow<E>>,
  index: number,
  key: TreeKey,
): TreeMove {
  const row = rows[index]
  if (!row) {
    return stay
  }
  const focus = (target: TreeRow<E> | undefined): TreeMove =>
    target && target !== row ? { type: 'focus', id: target.element.id } : stay

  switch (key) {
    case 'ArrowDown':
      return focus(rows[index + 1])
    case 'ArrowUp':
      return focus(rows[index - 1])
    case 'Home':
      return focus(rows[0])
    case 'End':
      return focus(rows.at(-1))
    case 'ArrowRight':
      switch (true) {
        case !row.hasChildren:
          return stay
        case row.expanded:
          // its first nested element is the next row
          return focus(rows[index + 1])
        default:
          return { type: 'expand', id: row.element.id }
      }
    case 'ArrowLeft':
      if (row.expanded) {
        return { type: 'collapse', id: row.element.id }
      }
      // the parent: the nearest row above that is less deep
      return focus(rows.slice(0, index).findLast(r => r.level < row.level))
  }
}
