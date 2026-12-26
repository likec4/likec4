/**
 * Keyboard navigation of the views browser, as pure functions of its columns.
 *
 * The browser shows the folders from the root down to the open one, a column each (the last
 * {@link NavColumns.visible} of them), or one column of search results. Focus is on the rows themselves
 * (roving tabindex): a row is a link or a button, so it keeps its own semantics.
 */

/** A row of a column: a folder (its path) or a view (`null`) */
export type NavRow = {
  folder: string | null
}

/** A column: the subfolders and the views of a folder in their order, or the search results */
export type NavColumn = {
  /** Path of the folder of the column */
  path: string
  rows: ReadonlyArray<NavRow>
}

/**
 * Every column from the root down to the open folder (hidden ones included),
 * or one column of search results
 */
export type NavColumns = {
  columns: ReadonlyArray<NavColumn>
  /** How many of the last columns are shown; the ones before are behind the folder path */
  visible: number
  /**
   * The columns follow the focus (folder columns, not search results): a focused folder opens in the next column,
   * a focused view closes the columns after its own
   */
  follow: boolean
}

/** A row by its column (in all columns, hidden ones included) and its index in the column */
export type NavPosition = {
  column: number
  row: number
}

export type NavKey = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight' | 'Home' | 'End' | 'Enter'

const navKeys: ReadonlySet<string> = new Set<NavKey>([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
  'Enter',
])

export const isNavKey = (key: string): key is NavKey => navKeys.has(key)

/**
 * What a key does on a row
 * - `focus`: focus another row, after opening `openPath` (the new last column) when given
 *   (it may be open already)
 * - `field`: back to the search field
 * - `activate`: open the view of the row, as a click on it does
 * - `stay`: nothing to move to (an end of a column), the key is still taken
 */
export type NavMove =
  | { type: 'focus'; position: NavPosition; openPath?: string }
  | { type: 'field' }
  | { type: 'activate' }
  | { type: 'stay' }

const stay: NavMove = { type: 'stay' }

/** Index of the first shown column */
export const firstVisibleColumn = ({ columns, visible }: NavColumns): number => Math.max(0, columns.length - visible)

const isValid = ({ columns }: NavColumns, { column, row }: NavPosition): boolean =>
  column >= 0 && column < columns.length && row >= 0 && row < (columns[column]?.rows.length ?? 0)

/**
 * The folder to open when the row at `position` gets the focus, in columns that follow it:
 * the folder of the row, or for a view the folder of its column (the columns after it close)
 */
export function followPath(nav: NavColumns, { column, row }: NavPosition): string | undefined {
  if (!nav.follow) {
    return undefined
  }
  const col = nav.columns[column]
  const r = col?.rows[row]
  return col && r ? (r.folder ?? col.path) : undefined
}

/**
 * The row the list starts from: the first row of the deepest column (or the first search result)
 */
export function entryPosition({ columns }: NavColumns): NavPosition | null {
  const column = columns.length - 1
  return column >= 0 && (columns[column]?.rows.length ?? 0) > 0 ? { column, row: 0 } : null
}

/**
 * The row reached with Tab (the one row with `tabIndex=0`): the row focused last, while it is shown,
 * otherwise the row the list starts from
 */
export function tabbablePosition(nav: NavColumns, last: NavPosition | null): NavPosition | null {
  if (last && isValid(nav, last) && last.column >= firstVisibleColumn(nav)) {
    return last
  }
  return entryPosition(nav)
}

/**
 * What a navigation key does on the row at `from`:
 * - Up / Down: the previous / next row of the column; Up on the first row goes back to the search field
 * - Home / End: the first / last row of the column
 * - in columns that follow the focus, the row reached by these shows its folder in the next column
 *   (or, for a view, closes the columns after it), as Finder does
 * - Right (and Enter) on a folder opens it and focuses its first row; Right on a view does nothing
 * - Left: the folder row of the column in the column before, which keeps the column it came from open;
 *   a column behind the folder path is shown again
 * - Enter on a view opens it
 */
export function navigate(nav: NavColumns, from: NavPosition, key: NavKey): NavMove {
  const { columns, visible } = nav
  const column = columns[from.column]
  const row = column?.rows[from.row]
  if (!column || !row) {
    return stay
  }
  const focus = (position: NavPosition, openPath?: string): NavMove =>
    position.column === from.column && position.row === from.row
      ? stay
      : { type: 'focus', position, ...openPath !== undefined && { openPath } }
  // a move along the column: the reached row shows what it holds
  const along = (row: number): NavMove => {
    const position = { column: from.column, row }
    return focus(position, followPath(nav, position))
  }
  const last = column.rows.length - 1

  switch (key) {
    case 'ArrowUp':
      return from.row === 0 ? { type: 'field' } : along(from.row - 1)
    case 'ArrowDown':
      return along(Math.min(last, from.row + 1))
    case 'Home':
      return along(0)
    case 'End':
      return along(last)
    case 'ArrowRight':
    case 'Enter': {
      if (row.folder === null) {
        return key === 'Enter' ? { type: 'activate' } : stay
      }
      const first = { column: from.column + 1, row: 0 }
      // the folder shows in the next column already (it follows the focus): its first row shows what it holds
      const shown = columns[first.column]?.path === row.folder ? followPath(nav, first) : undefined
      return focus(first, shown ?? row.folder)
    }
    case 'ArrowLeft': {
      if (from.column === 0) {
        return stay
      }
      const parent = columns[from.column - 1]
      const index = parent?.rows.findIndex(r => r.folder === column.path) ?? -1
      const position = { column: from.column - 1, row: Math.max(0, index) }
      if (nav.follow) {
        // the column it came from stays the last one (this also shows a parent behind the folder path)
        return focus(position, column.path)
      }
      if (position.column >= firstVisibleColumn(nav)) {
        return focus(position)
      }
      // the parent is behind the folder path: drop the deepest columns until it is shown
      const deepest = columns[position.column + visible - 1]
      return deepest ? focus(position, deepest.path) : focus(position)
    }
  }
}

/**
 * A key that types into the search field: a printable character without ⌘ / Ctrl / Alt, or Backspace
 */
export function isTypingKey(e: { key: string; metaKey: boolean; ctrlKey: boolean; altKey: boolean }): boolean {
  if (e.metaKey || e.ctrlKey || e.altKey) {
    return false
  }
  return e.key === 'Backspace' || [...e.key].length === 1
}
