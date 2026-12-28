import {
  type LikeC4Model,
  type LikeC4ViewModel,
  type LikeC4ViewsFolder,
  VIEW_FOLDERS_SEPARATOR,
} from '@likec4/core/model'
import { createFuzzySearch, useDiagram, ViewIcon } from '@likec4/diagram'
import { css } from '@likec4/styles/css'
import { type HTMLStyledProps, styled } from '@likec4/styles/jsx'
import { ScrollAreaAutosize } from '@mantine/core'
import { useStore } from '@nanostores/react'
import { IconChevronRight, IconFolderFilled, IconSearch } from '@tabler/icons-react'
import {
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useLikeC4ProjectContext } from '../../context/safeCtx'
import { useCurrentViewId } from '../../hooks'
import { useShellActor } from '../state/ctx'
import { newTabId } from '../state/navigation'
import { RowButton, RowCaption, RowLink, RowText } from '../ui/rows'
import {
  type NavColumn,
  type NavColumns,
  type NavPosition,
  entryPosition,
  followPath,
  isNavKey,
  isTypingKey,
  navigate,
  tabbablePosition,
} from './views-browser-nav'

/**
 * Where a picked view opens: in the active tab (⌘-click: a new tab), or always in a new tab (the `+` of the tab bar)
 */
export type ViewsBrowserMode = 'tab' | 'newTab'

/** Columns shown at once: the others are a horizontal scroll away */
const VISIBLE_COLUMNS = 3

/**
 * The project's views, for the dropdown of the tab bar: the folders as columns, or the views whose title,
 * id or folder match the query. As wide and as tall as what it shows (one column for a project without folders).
 * Its own state, from the model only: the query and the open folder.
 *
 * Keyboard: focus is on the rows themselves, links and buttons (roving tabindex: Tab goes from the search
 * field to one row of the list), see {@link navigate}. Down from the field enters the list, typing on a row
 * goes on in the field, Enter in the field opens the first search result.
 * Escape clears the query first (`onSearchingChange` tells the popover not to close on it), then closes.
 */
export function ViewsBrowser({ mode, onPicked, onSearchingChange }: {
  mode: ViewsBrowserMode
  onPicked: () => void
  /** The query is not empty: Escape clears it instead of closing the browser */
  onSearchingChange?: (searching: boolean) => void
}) {
  const { projectId, $model } = useLikeC4ProjectContext()
  const viewId = useCurrentViewId()
  const model = useStore($model)
  const shell = useShellActor()
  const diagram = useDiagram()

  const search = useMemo(() => {
    return createFuzzySearch(
      [...model.views()],
      [
        { name: 'title', weight: 8, getFn: e => e.titleOrId },
        { name: 'id', weight: 6, getFn: e => e.id },
        {
          name: 'path',
          weight: 4,
          getFn: e => e.folder.isRoot ? null : e.folder.path,
        },
        { name: 'drifted', weight: 4, getFn: e => e.hasLayoutDrifts ? 'drifted' : null },
        { name: 'tags', weight: 3, getFn: e => e.tags.map(tag => `#${tag}`) },
        { name: 'type', weight: 2, getFn: e => e._type },
        { name: 'description', weight: 1, getFn: e => e.description.text },
      ],
    )
  }, [model])
  const [query, setQuery] = useState('')
  const [folderPath, setFolderPath] = useState(() => model.findView(viewId)?.folder.path ?? '')
  // the row Tab goes to: the one focused last
  const [lastFocused, setLastFocused] = useState<NavPosition | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const fieldRef = useRef<HTMLInputElement>(null)
  // a row to focus once it is rendered (in a column that opens with the key)
  const focusRequest = useRef<NavPosition | null>(null)

  const pick: Pick = view => e => {
    // only left mouse button
    if (e.button !== 0) {
      return
    }
    const inNewTab = mode === 'newTab' || e.metaKey || e.ctrlKey
    if (!inNewTab && (e.shiftKey || e.altKey)) {
      // the browser follows the link (Shift: a new window)
      return
    }
    e.preventDefault()
    if (inNewTab) {
      if (view.isLayouted()) {
        shell.send({
          type: 'navigateTo.newtab',
          params: {
            projectId,
            view: view.$layouted,
          },
        })
      } else {
        shell.send({
          type: 'navigateTo',
          params: {
            tabId: newTabId(),
            projectId,
            viewId: view.id,
          },
        })
      }
    } else {
      diagram.navigateTo(view.id)
    }
    onPicked()
  }
  const q = query.trim()
  const results = q.length < 2 ? null : search(q)
  const folders = folderChain(model, folderPath)
  const nav: NavColumns = results
    ? { columns: [{ path: '', rows: results.map(() => ({ folder: null })) }], follow: false }
    : { columns: folders.map(navColumn), follow: true }
  const tabbable = tabbablePosition(nav, lastFocused)

  const updateQuery = (value: string) => {
    setQuery(value)
    setLastFocused(null)
    onSearchingChange?.(value !== '')
  }

  const rowAt = ({ column, row }: NavPosition) =>
    rootRef.current?.querySelector<HTMLElement>(`[data-nav-column="${column}"][data-nav-row="${row}"]`) ?? null

  const focusRow = (position: NavPosition) => {
    const row = rowAt(position)
    if (row) {
      row.focus({ preventScroll: true })
      row.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
  }

  /** Focuses a row, after opening `openPath` when it is not the open folder yet */
  const focusAt = (position: NavPosition, openPath?: string) => {
    if (openPath !== undefined && openPath !== folderPath) {
      // the columns change with the key: focus the row once they are rendered
      focusRequest.current = position
      setFolderPath(openPath)
    } else {
      // the folder is open already (setting the same path would not render again)
      focusRow(position)
    }
  }

  useLayoutEffect(() => {
    const position = focusRequest.current
    if (position) {
      focusRequest.current = null
      focusRow(position)
    }
  })

  const onRowKeyDown = (e: KeyboardEvent, from: NavPosition, row: HTMLElement) => {
    if (isTypingKey(e)) {
      // the key goes on to the field: its character (or Backspace) lands at the end of the query
      const field = fieldRef.current
      field?.focus()
      field?.setSelectionRange(field.value.length, field.value.length)
      return
    }
    const key = e.key
    // ⌘ / Ctrl only with Enter (a new tab): no other modified key is ours
    if (!isNavKey(key) || e.altKey || e.shiftKey || ((e.metaKey || e.ctrlKey) && key !== 'Enter')) {
      return
    }
    e.preventDefault()
    const move = navigate(nav, from, key)
    switch (move.type) {
      case 'focus': {
        focusAt(move.position, move.openPath)
        break
      }
      case 'field': {
        fieldRef.current?.focus()
        break
      }
      case 'activate': {
        activate(row, e)
        break
      }
    }
  }

  const onFieldKeyDown = (e: KeyboardEvent) => {
    const entry = entryPosition(nav)
    switch (true) {
      case e.key === 'ArrowDown' && entry !== null: {
        e.preventDefault()
        focusAt(entry, followPath(nav, entry))
        break
      }
      // Enter opens the first search result
      case e.key === 'Enter' && results !== null && entry !== null: {
        const first = rowAt(entry)
        if (first) {
          e.preventDefault()
          activate(first, e)
        }
        break
      }
    }
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.nativeEvent.isComposing) {
      return
    }
    // Escape clears the query (the popover closes on it only when there is none)
    if (e.key === 'Escape') {
      if (query !== '') {
        e.preventDefault()
        e.stopPropagation()
        updateQuery('')
        fieldRef.current?.focus()
      }
      return
    }
    if (e.target === fieldRef.current) {
      onFieldKeyDown(e)
      return
    }
    const row = navRow(e.target)
    if (row) {
      onRowKeyDown(e, row.position, row.element)
    }
  }

  const onFocus = (e: FocusEvent<HTMLDivElement>) => {
    const row = navRow(e.target)
    if (row) {
      setLastFocused(row.position)
    }
  }

  const rowProps: NavRowProps = (column, row) => ({
    'data-nav-column': column,
    'data-nav-row': row,
    tabIndex: tabbable?.column === column && tabbable.row === row ? 0 : -1,
  })

  return (
    <styled.div ref={rootRef} display="contents" onKeyDown={onKeyDown} onFocus={onFocus}>
      <styled.label
        display="flex"
        alignItems="center"
        gap="2"
        height="[30px]"
        paddingInline="2"
        borderRadius="sm"
        backgroundColor="surface.field"
        color="text.dimmed"
        _focusWithin={{
          outlineWidth: 'strong',
          outlineStyle: 'solid',
          outlineColor: 'border.focus',
          outlineOffset: '[-1px]',
        }}
      >
        <IconSearch size={14} stroke={1.5} />
        <SearchInput
          ref={fieldRef}
          type="search"
          value={query}
          onChange={e => updateQuery(e.currentTarget.value)}
          placeholder={mode === 'newTab' ? 'Open in a new tab: search by title or id' : 'Search by title or id'}
          aria-label="Search views"
          title="⌘-click (or ⌘↩) a view to open it in a new tab"
          data-autofocus
        />
      </styled.label>
      {results === null
        ? (
          <FolderColumns
            folders={folders}
            viewId={viewId}
            folderPath={folderPath}
            onOpenFolder={setFolderPath}
            pick={pick}
            rowProps={rowProps} />
        )
        : <SearchResults found={results} query={q} viewId={viewId} pick={pick} rowProps={rowProps} />}
    </styled.div>
  )
}

/** The root and every folder down to the open one */
function folderChain(model: LikeC4Model, path: string): LikeC4ViewsFolder[] {
  const open = model.findViewFolder(path)
  return open && !open.isRoot ? [model.rootViewFolder, ...open.breadcrumbs] : [model.rootViewFolder]
}

/** Rows of a folder column for the keyboard: the subfolders, then the views */
const navColumn = (folder: LikeC4ViewsFolder): NavColumn => ({
  path: folder.path,
  rows: [
    ...folder.folders.map(sub => ({ folder: sub.path })),
    ...folder.views.map(() => ({ folder: null })),
  ],
})

/** The row a keyboard event is on, by its position attributes */
function navRow(target: EventTarget): { element: HTMLElement; position: NavPosition } | null {
  if (!(target instanceof HTMLElement)) {
    return null
  }
  const column = Number(target.dataset['navColumn'] ?? NaN)
  const row = Number(target.dataset['navRow'] ?? NaN)
  return Number.isInteger(column) && Number.isInteger(row) ? { element: target, position: { column, row } } : null
}

/**
 * Opens a row from the keyboard as a click does, with the modifiers of the key (⌘ / Ctrl: a new tab)
 */
function activate(row: HTMLElement, e: { metaKey: boolean; ctrlKey: boolean }) {
  row.dispatchEvent(
    new globalThis.MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      view: window,
      metaKey: e.metaKey,
      ctrlKey: e.ctrlKey,
    }),
  )
}

const SearchInput = styled('input', {
  base: {
    flex: '1',
    minWidth: '0',
    height: 'full',
    border: 'none',
    outline: 'none',
    background: 'transparent',
    textStyle: 'control',
    color: 'text',
    _placeholder: { color: 'text.subtle' },
  },
})

type Pick = (view: LikeC4ViewModel) => (e: MouseEvent) => void

/** Attributes of a row for the keyboard: its position and whether Tab goes to it */
type NavRowProps = (column: number, row: number) => {
  'data-nav-column': number
  'data-nav-row': number
  tabIndex: 0 | -1
}

type RowsProps = {
  viewId: string
  pick: Pick
  rowProps: NavRowProps
}

/**
 * The root and every folder down to the open one, a column each. As wide as the last three of them:
 * with more it scrolls sideways, and starts from the last ones, where the open folder is
 */
function FolderColumns({ folders, viewId, folderPath, onOpenFolder, pick, rowProps }: RowsProps & {
  folders: ReadonlyArray<LikeC4ViewsFolder>
  folderPath: string
  onOpenFolder: (path: string) => void
}) {
  const boxRef = useRef<HTMLDivElement>(null)
  const columnsRef = useRef<HTMLDivElement>(null)
  const scrolls = folders.length > VISIBLE_COLUMNS

  // before the browser focuses a row (the effect of the parent), which may scroll back to its column
  useLayoutEffect(() => {
    const box = boxRef.current
    const columns = [...columnsRef.current?.children ?? []]
    const last = columns.at(-1)
    if (!box || !last) {
      return
    }
    const first = columns.at(-VISIBLE_COLUMNS)
    // the columns are as wide as their titles: only the layout knows how much three of them take
    box.style.width = first && columns.length > VISIBLE_COLUMNS
      ? `${last.getBoundingClientRect().right - contentLeft(first)}px`
      : ''
    last.scrollIntoView({ block: 'nearest', inline: 'end' })
  }, [folderPath])

  // the view of the tab may be down in its column
  useLayoutEffect(() => {
    columnsRef.current?.querySelector('[aria-current=page]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [])

  return (
    <styled.div
      ref={boxRef}
      minWidth="full"
      maxWidth="[calc(100vw - 48px)]"
      // the scrollbar is at the very edge of the dropdown: over its padding (2)
      marginBottom={scrolls ? '-2' : '0'}
    >
      <ScrollAreaAutosize
        scrollbars="x"
        type="auto"
        // not "present": it hides the scrollbar until the box itself changes its size, and one more column may not
        offsetScrollbars={scrolls ? 'x' : false}
        overscrollBehavior="contain"
      >
        <styled.div ref={columnsRef} display="flex" gap="2.5">
          {folders.map((folder, i) => (
            <Column key={folder.path} divided={i > 0} label={folder.isRoot ? 'All views' : folder.title}>
              <FolderItems
                folder={folder}
                column={i}
                openPath={folderPath}
                viewId={viewId}
                onOpenFolder={onOpenFolder}
                pick={pick}
                rowProps={rowProps} />
            </Column>
          ))}
        </styled.div>
      </ScrollAreaAutosize>
    </styled.div>
  )
}

/** Where the rows of a column start: after its divider */
function contentLeft(column: Element): number {
  const { borderInlineStartWidth, paddingInlineStart } = getComputedStyle(column)
  return column.getBoundingClientRect().left
    + Number.parseFloat(borderInlineStartWidth)
    + Number.parseFloat(paddingInlineStart)
}

/**
 * A column: as wide as its rows, between 250px and 400px, fills the panel when the search makes it wider;
 * scrolls (Mantine scroll area, as in the navigation panel) when taller than the screen allows
 */
function Column({ divided, label, children }: { divided: boolean; label: string; children: ReactNode }) {
  return (
    <ScrollAreaAutosize
      scrollbars="y"
      mah="calc(100vh - 160px)"
      overscrollBehavior="contain"
      offsetScrollbars="present"
      className={columnClass}
      {...divided && { 'data-divided': '' }}
    >
      <ColumnList role="list" aria-label={label}>{children}</ColumnList>
    </ScrollAreaAutosize>
  )
}

const columnClass = css({
  flex: '[1 1 auto]',
  minWidth: '[250px]',
  '&[data-divided]': {
    paddingInlineStart: '2.5',
    borderInlineStartWidth: 'default',
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'border.subtle',
  },
})

const ColumnList = styled('div', {
  base: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5',
    minWidth: '[250px]',
    maxWidth: '[400px]',
  },
})

/** Item of a list: its row as in the navigation panel (8px × 10px padding, 8px between the icon and the text, medium titles) */
function Item(props: HTMLStyledProps<'div'>) {
  return (
    <styled.div
      role="listitem"
      display="flex"
      css={{
        '& > :first-child': {
          flex: '1',
          minWidth: '0',
          gap: '2',
          paddingBlock: '2',
          paddingInline: '2.5',
          // titles are medium in every row, as in the navigation panel: the current row stands out by its fill
          fontWeight: 'medium',
          // as the listItem recipe: a ring inside the row, the columns clip what is outside
          _focusVisible: {
            outlineWidth: 'strong',
            outlineStyle: 'solid',
            outlineColor: 'border.focus',
            outlineOffset: '[-2px]',
          },
        },
      }}
      {...props}
    />
  )
}

const isUnder = (path: string, folder: LikeC4ViewsFolder) =>
  path === folder.path || path.startsWith(folder.path + VIEW_FOLDERS_SEPARATOR)

/**
 * A column: the subfolders, then the views
 */
function FolderItems({ folder, column, openPath, viewId, onOpenFolder, pick, rowProps }: RowsProps & {
  folder: LikeC4ViewsFolder
  /** Index of the column, for the keyboard */
  column: number
  openPath: string
  onOpenFolder: (path: string) => void
}) {
  const subfolders = folder.folders
  return (
    <>
      {subfolders.map((sub, i) => (
        <Item key={sub.path}>
          <RowButton
            className="group"
            {...rowProps(column, i)}
            {...isUnder(openPath, sub) && { 'aria-expanded': 'true' }}
            onClick={() => onOpenFolder(sub.path)}
          >
            <span>{sub.title}</span>
            <IconFolderFilled size={16} className={folderIconClass} />
            <IconChevronRight size={12} stroke={1.5} className={chevronClass} />
          </RowButton>
        </Item>
      ))}
      {folder.views.map((view, i) => (
        <Item key={view.id}>
          <ViewRow view={view} viewId={viewId} pick={pick} nav={rowProps(column, subfolders.length + i)} />
        </Item>
      ))}
    </>
  )
}

const folderIconClass = css({
  order: '-1',
  flex: 'none',
  opacity: '0.3',
  _groupHover: { opacity: '0.5' },
})

const chevronClass = css({ flex: 'none' })

/**
 * A view in a column: its title over its description, marked when its layout drifted
 */
function ViewRow({ view, ...props }: ViewLinkProps & { view: LikeC4ViewModel }) {
  const label = view.titleOrId
  const description = view.description.nonEmpty ? view.description.text : null
  return (
    <ViewLink view={view} {...props}>
      <RowText>
        <span title={label}>{label}</span>
        {/* the description does not widen the column: the titles do */}
        {description && <RowCaption title={description} contain="inline-size">{description}</RowCaption>}
      </RowText>
      {view.hasLayoutDrifts && <Drifted />}
    </ViewLink>
  )
}

function Drifted() {
  return (
    <styled.span
      flex="none"
      display="inline-flex"
      alignItems="center"
      gap="1"
      marginInlineStart="auto"
      textStyle="caption"
      fontWeight="medium"
      color="status.warning.light.text"
    >
      <styled.span
        backgroundColor="status.warning.filled"
        style={{
          display: 'inline-block',
          width: 6,
          height: 6,
          borderRadius: 3,
        }}
      />
      drifted
    </styled.span>
  )
}

/**
 * The views found: the title, and its folder on the right
 */
function SearchResults({ found, query, rowProps, ...props }: RowsProps & {
  found: ReadonlyArray<LikeC4ViewModel>
  query: string
}) {
  return (
    <ScrollAreaAutosize
      scrollbars="y"
      mah="calc(100vh - 160px)"
      overscrollBehavior="contain"
      offsetScrollbars="present">
      <styled.div
        role="list"
        aria-label="Views found"
        display="flex"
        flexDirection="column"
        gap="0.5"
        maxWidth="[min(640px, calc(100vw - 48px))]"
      >
        {found.map((view, i) => (
          <Item key={view.id}>
            <ViewLink view={view} nav={rowProps(0, i)} {...props}>
              <span>{view.titleOrId}</span>
              {view.hasLayoutDrifts && <Drifted />}
              {!view.folder.isRoot && !view.hasLayoutDrifts && (
                <styled.span flex="1" minWidth="0" textAlign="end" textStyle="caption" color="text.dimmed" truncate>
                  {folderPath(view.folder)}
                </styled.span>
              )}
            </ViewLink>
          </Item>
        ))}
        {found.length === 0 && (
          <styled.p textStyle="body" color="text.dimmed" padding="2">
            No views match “{query}”.
          </styled.p>
        )}
      </styled.div>
    </ScrollAreaAutosize>
  )
}

const folderPath = (folder: LikeC4ViewsFolder) => folder.isRoot ? '' : folder.breadcrumbs.map(b => b.title).join(' / ')

/**
 * A link to a view in the active tab: the view of the tab is current
 */
type ViewLinkProps = {
  viewId: string
  pick: Pick
  /** Keyboard attributes of the row */
  nav: ReturnType<NavRowProps>
}

function ViewLink({ view, viewId, pick, nav, children }: ViewLinkProps & {
  view: LikeC4ViewModel
  children: ReactNode
}) {
  return (
    <RowLink
      from="/project/$projectId/"
      to="./next/$viewId/"
      params={{ viewId: view.id }}
      search
      {...nav}
      {...view.id === viewId && { 'aria-current': 'page' }}
      onClick={pick(view)}
    >
      {children}
      <ViewIcon view={view} colored size={16} className={viewIconClass} />
    </RowLink>
  )
}

const viewIconClass = css({ order: '-1', flex: 'none' })
