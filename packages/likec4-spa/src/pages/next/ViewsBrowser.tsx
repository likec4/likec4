import type { LikeC4Model, LikeC4ViewModel, LikeC4ViewsFolder } from '@likec4/core/model'
import type { MouseEvent, ReactNode } from 'react'
import { VIEW_FOLDERS_SEPARATOR } from '@likec4/core/model'
import { ViewIcon } from '@likec4/diagram'
import { css } from '@likec4/styles/css'
import { type HTMLStyledProps, styled } from '@likec4/styles/jsx'
import { unstyledButton } from '@likec4/styles/patterns'
import { ScrollAreaAutosize } from '@mantine/core'
import { useStore } from '@nanostores/react'
import { IconChevronRight, IconFolderFilled, IconSearch } from '@tabler/icons-react'
import { useState } from 'react'
import { useViewContext } from '../../hooks'
import { newTabId, useNavigateToTab } from './shell.context'
import { RowButton, RowCaption, RowLink, RowText } from './ui'

/**
 * Where a picked view opens: in the active tab (⌘-click: a new tab), or always in a new tab (the `+` of the tab bar)
 */
export type ViewsBrowserMode = 'tab' | 'newTab'

/** Columns shown at once: the ones before are in the folder path above them */
const VISIBLE_COLUMNS = 3

/**
 * The project's views, for the dropdown of the tab bar: the folders as columns, or the views whose title,
 * id or folder match the query. As wide and as tall as what it shows (one column for a project without folders).
 * Its own state, from the model only: the query and the open folder.
 */
export function ViewsBrowser({ mode, onPicked }: { mode: ViewsBrowserMode; onPicked: () => void }) {
  const { projectId, viewId, $likec4model } = useViewContext()
  const model = useStore($likec4model)
  const navigateToTab = useNavigateToTab()
  const [query, setQuery] = useState('')
  const [folderPath, setFolderPath] = useState(() => model.findView(viewId)?.folder.path ?? '')

  const pick: Pick = view => e => {
    if (mode === 'newTab' || e.metaKey || e.ctrlKey) {
      e.preventDefault()
      navigateToTab({ id: newTabId(), projectId, viewId: view.id })
    }
    onPicked()
  }
  const q = query.trim().toLowerCase()

  return (
    <>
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
          type="search"
          value={query}
          onChange={e => setQuery(e.currentTarget.value)}
          placeholder={mode === 'newTab' ? 'Open in a new tab: search by title or id' : 'Search by title or id'}
          aria-label="Search views"
          title="⌘-click a view to open it in a new tab"
          data-autofocus
        />
      </styled.label>
      {q === ''
        ? (
          <FolderColumns
            model={model}
            viewId={viewId}
            folderPath={folderPath}
            onOpenFolder={setFolderPath}
            pick={pick} />
        )
        : <SearchResults model={model} query={q} viewId={viewId} pick={pick} />}
    </>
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

type RowsProps = {
  viewId: string
  pick: Pick
}

/**
 * The root and every folder down to the open one, a column each; the last three are shown,
 * the folders before them are in the path above (only then)
 */
function FolderColumns({ model, viewId, folderPath, onOpenFolder, pick }: RowsProps & {
  model: LikeC4Model
  folderPath: string
  onOpenFolder: (path: string) => void
}) {
  const open = model.findViewFolder(folderPath)
  const folders = open && !open.isRoot ? [model.rootViewFolder, ...open.breadcrumbs] : [model.rootViewFolder]
  const hidden = Math.max(0, folders.length - VISIBLE_COLUMNS)

  return (
    <>
      {hidden > 0 && (
        <styled.nav
          aria-label="Folder path"
          display="flex"
          alignItems="center"
          gap="1"
          marginBottom="-1"
          textStyle="caption"
          color="text.dimmed"
        >
          {folders.slice(0, hidden + 1).map((folder, i) => (
            <styled.span key={folder.path} display="contents">
              {i > 0 && <span aria-hidden="true">/</span>}
              <CrumbButton type="button" onClick={() => onOpenFolder(folder.isRoot ? '' : folder.path)}>
                {folder.isRoot ? 'All views' : folder.title}
              </CrumbButton>
            </styled.span>
          ))}
        </styled.nav>
      )}
      <styled.div display="flex" gap="2.5" minHeight="0">
        {folders.slice(hidden).map((folder, i) => (
          <Column key={folder.path} divided={i > 0}>
            <FolderItems
              folder={folder}
              openPath={folderPath}
              viewId={viewId}
              onOpenFolder={onOpenFolder}
              pick={pick} />
          </Column>
        ))}
      </styled.div>
    </>
  )
}

const CrumbButton = styled('button', {
  base: unstyledButton.raw({
    paddingInline: '1.5',
    paddingBlock: '0.5',
    borderRadius: 'sm',
    cursor: 'pointer',
    _hover: { backgroundColor: 'surface.hover', color: 'text' },
  }),
})

/**
 * A column: as wide as its rows, between 250px and 400px, fills the panel when the search makes it wider;
 * scrolls (Mantine scroll area, as in the navigation panel) when taller than the screen allows
 */
function Column({ divided, children }: { divided: boolean; children: ReactNode }) {
  return (
    <ScrollAreaAutosize
      scrollbars="y"
      mah="calc(100vh - 160px)"
      overscrollBehavior="contain"
      offsetScrollbars="present"
      className={columnClass}
      {...divided && { 'data-divided': '' }}
    >
      <ColumnList role="list">{children}</ColumnList>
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
function FolderItems({ folder, openPath, viewId, onOpenFolder, pick }: RowsProps & {
  folder: LikeC4ViewsFolder
  openPath: string
  onOpenFolder: (path: string) => void
}) {
  return (
    <>
      {folder.folders.map(sub => (
        <Item key={sub.path}>
          <RowButton
            className="group"
            {...isUnder(openPath, sub) && { 'aria-expanded': 'true' }}
            onClick={() => onOpenFolder(sub.path)}
          >
            <span>{sub.title}</span>
            <IconFolderFilled size={16} className={folderIconClass} />
            <IconChevronRight size={12} stroke={1.5} className={chevronClass} />
          </RowButton>
        </Item>
      ))}
      {folder.views.map(view => (
        <Item key={view.id}>
          <ViewRow view={view} viewId={viewId} pick={pick} />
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

/** Title of a view without its folders */
const lastSegment = (view: LikeC4ViewModel) => viewTitle(view.titleOrId)

/**
 * Title of a view without its folders: the last part of its title path
 */
export function viewTitle(title: string): string {
  return title.split(VIEW_FOLDERS_SEPARATOR).at(-1)?.trim() || title
}

/**
 * A view in a column: its title over its description, marked when its layout drifted
 */
function ViewRow({ view, ...props }: RowsProps & { view: LikeC4ViewModel }) {
  const label = lastSegment(view)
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
      <styled.span width="[6px]" height="[6px]" borderRadius="[50%]" backgroundColor="status.warning.filled" />
      drifted
    </styled.span>
  )
}

/**
 * Views whose folder path and title, or id, contain the query: the title, and its folder on the right
 */
function SearchResults({ model, query, ...props }: RowsProps & { model: LikeC4Model; query: string }) {
  const found = [...model.views()].filter(v =>
    v.id.toLowerCase().includes(query)
    || `${folderPath(v.folder)} / ${lastSegment(v)}`.toLowerCase().includes(query)
  )
  return (
    <ScrollAreaAutosize
      scrollbars="y"
      mah="calc(100vh - 160px)"
      overscrollBehavior="contain"
      offsetScrollbars="present">
      <styled.div
        role="list"
        display="flex"
        flexDirection="column"
        gap="0.5"
        maxWidth="[min(640px, calc(100vw - 48px))]"
      >
        {found.map(view => (
          <Item key={view.id}>
            <ViewLink view={view} {...props}>
              <span>{lastSegment(view)}</span>
              {!view.folder.isRoot && (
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
function ViewLink({ view, viewId, pick, children }: RowsProps & {
  view: LikeC4ViewModel
  children: ReactNode
}) {
  return (
    <RowLink
      from="/project/$projectId/"
      to="./next/$viewId/"
      params={{ viewId: view.id }}
      search
      {...view.id === viewId && { 'aria-current': 'page' }}
      onClick={pick(view)}
    >
      {children}
      <ViewIcon view={view} colored size={16} className={viewIconClass} />
    </RowLink>
  )
}

const viewIconClass = css({ order: '-1', flex: 'none' })
