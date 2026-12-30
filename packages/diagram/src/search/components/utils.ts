import type { LikeC4Model } from '@likec4/core/model'
import type { Virtualizer } from '@tanstack/react-virtual'
import { preferSummary } from '@likec4/core/types'
import { isFunction } from 'remeda'
import { createFuzzySearch } from '../fuzzy'
import { focusable } from './_shared.css'

export function stopAndPrevent(e: React.KeyboardEvent | KeyboardEvent) {
  e.stopPropagation()
  e.preventDefault()
  return
}

export function centerY(element: HTMLElement) {
  const rect = element.getBoundingClientRect()
  const y = rect.y + Math.floor(rect.height / 2)
  return y
}

export function moveFocusToSearchInput(from: HTMLElement | null | undefined) {
  if (!from) {
    console.error('moveFocusToSearchInput: from is null or undefined')
    return
  }
  const root = from.getRootNode() as Document | ShadowRoot
  if (!isFunction(root.querySelector)) {
    console.error('moveFocusToSearchInput: root.querySelector is not a function')
    return
  }
  let input = root.querySelector('[data-likec4-search-input]') as HTMLInputElement | null
  // If the input is already focused, keep the caret and selection where the user put them
  if (input && root.activeElement !== input) {
    const length = input.value.length
    input.focus()
    input.setSelectionRange(length, length)
  }
}

const columnSelector = '[data-likec4-search-elements], [data-likec4-search-relationships], [data-likec4-search-views]'

/**
 * Focuses the first result of the first column that has any. Columns are virtualized,
 * so the column is scrolled to the top first and focusing is retried until the row renders.
 */
export function focusToFirstFoundElement(from: HTMLElement | null | undefined) {
  if (!from) {
    console.error('focusToFirstFoundElement: from is null or undefined')
    return
  }
  const root = from.getRootNode() as Document | ShadowRoot
  if (!isFunction(root.querySelector)) {
    console.error('focusToFirstFoundElement: root.querySelector is not a function')
    return
  }
  const column = root
    .querySelector<HTMLElement>('[data-likec4-search] [data-index]')
    ?.closest<HTMLElement>(columnSelector)
  if (!column) {
    return
  }
  column.closest('.mantine-ScrollArea-viewport')?.scrollTo({ top: 0 })
  focusWhenRendered(
    column,
    () => column.querySelector<HTMLElement>(`[data-index="0"] :is([role=treeitem], .${focusable})`),
  )
}

/**
 * Focuses the element returned by `find`, retrying for a few frames until it renders.
 * Gives up if the user moves focus elsewhere in the meantime. Focus lost because the focused row unmounted does not count.
 */
function focusWhenRendered(scope: HTMLElement, find: () => HTMLElement | null | undefined): void {
  const root = scope.getRootNode() as Document | ShadowRoot
  const doc = scope.ownerDocument
  const requestedFrom = root.activeElement
  const focusMovedElsewhere = () =>
    !!doc.activeElement && doc.activeElement !== doc.body && root.activeElement !== requestedFrom
  let attempts = 0
  const tryFocus = () => {
    if (focusMovedElsewhere()) {
      return
    }
    const target = find()
    if (target) {
      target.focus({ preventScroll: true })
      return
    }
    if (attempts++ < 5) {
      requestAnimationFrame(tryFocus)
    }
  }
  tryFocus()
}

export type SearchColumn = 'elements' | 'relationships' | 'views'

export function queryAllFocusable(
  from: HTMLElement | null | undefined,
  where: SearchColumn,
  selector: string = `.${focusable}`,
): HTMLButtonElement[] {
  if (!from) {
    console.error('queryAllFocusable: from is null or undefined')
    return []
  }
  const root = from.getRootNode() as Document | ShadowRoot
  if (!isFunction(root.querySelectorAll)) {
    console.error('queryAllFocusable: root.querySelectorAll is not a function')
    return []
  }
  const elements = root.querySelectorAll<HTMLButtonElement>(`[data-likec4-search-${where}] ${selector}`)
  return [...elements]
}

const columnButtonSelector: Record<SearchColumn, string> = {
  elements: '.likec4-element-button',
  relationships: `.${focusable}`,
  views: `.${focusable}`,
}

/**
 * Moves focus to the first of `columns` that has results, on its first button below `y` (or its last one).
 * Returns false when none of the columns has results.
 */
export function focusColumn(from: HTMLElement, y: number, columns: ReadonlyArray<SearchColumn>): boolean {
  for (const column of columns) {
    const button = queryAllFocusable(from, column, columnButtonSelector[column])
      .find((el, i, all) => centerY(el) > y || i === all.length - 1)
    if (button) {
      button.focus()
      return true
    }
  }
  return false
}

/**
 * Scrolls a virtualized row into view and focuses it (or the element matching `selector` in it).
 * The row may render only after the scroll, so focusing is retried for a few frames.
 */
export function focusVirtualRow(
  virtualizer: Pick<Virtualizer<HTMLDivElement, Element>, 'scrollToIndex'>,
  root: HTMLElement | null,
  index: number,
  selector: string = `.${focusable}`,
): void {
  if (!root) {
    return
  }
  virtualizer.scrollToIndex(index, { align: 'auto' })
  focusWhenRendered(root, () => root.querySelector<HTMLElement>(`[data-index="${index}"] ${selector}`))
}

/**
 * Workaround: defers execution of the callback, to finish search panel close animation.
 * Otherwise, there could be weird artifacts when navigating to large diagrams.
 * @todo Find a better way to handle this, possibly with animationend event.
 */
export function whenSearchAnimationEnds(
  callback: () => void,
): void {
  setTimeout(callback, 400)
}

/**
 * Title of the view prefixed with the folders it belongs to, e.g. `Folder 1 / Folder 2 / View`.
 * Views at the root are returned as is.
 */
export function viewTitleWithFolder(view: Pick<LikeC4Model.View, 'folder' | 'titleOrUntitled'>): string {
  if (view.folder.isRoot) {
    return view.titleOrUntitled
  }
  return [...view.folder.breadcrumbs.map(folder => folder.title), view.titleOrUntitled].join(' / ')
}

/**
 * Fuzzy search over the views (see `createFuzzySearch`): matches the view id, its title with the folder path,
 * and its summary or description.
 */
export function createViewSearch<V extends LikeC4Model.View>(views: readonly V[]): (search: string) => V[] {
  return createFuzzySearch(views, [
    { name: 'id', getFn: view => view.id },
    { name: 'title', getFn: view => viewTitleWithFolder(view) },
    { name: 'description', getFn: view => preferSummary(view.$view)?.md ?? '' },
  ])
}
