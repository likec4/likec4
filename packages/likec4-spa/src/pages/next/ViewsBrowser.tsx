import type { LikeC4Model, LikeC4ViewModel, LikeC4ViewsFolder } from '@likec4/core/model'
import type { MouseEvent, ReactNode } from 'react'
import { VIEW_FOLDERS_SEPARATOR } from '@likec4/core/model'
import { ViewIcon } from '@likec4/diagram'
import { css } from '@likec4/styles/css'
import { type HTMLStyledProps, styled } from '@likec4/styles/jsx'
import { unstyledButton } from '@likec4/styles/patterns'
import { useStore } from '@nanostores/react'
import { IconChevronRight, IconFolder, IconSearch } from '@tabler/icons-react'
import { useState } from 'react'
import { useViewContext } from '../../hooks'
import { newTabId, useNavigateToTab } from './shell.context'
import { IconButton, RowButton, RowCaption, RowLink, RowText } from './ui'

/**
 * Where a picked view opens: in the active tab (⌘-click: a new tab), or always in a new tab (the `+` of the tab bar)
 */
export type ViewsBrowserMode = 'tab' | 'newTab'

/** Columns shown at once: the ones before are in the folder path above them */
const VISIBLE_COLUMNS = 3

/**
 * The project's views, for the dropdown of the tab bar: the folders as columns (a folder that is a view itself opens
 * the view, its chevron opens the folder), or the views whose title, id or folder match the query.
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
      <styled.div padding="2.5" borderBottomWidth="default" borderBottomStyle="solid" borderColor="border.subtle">
        <styled.label
          display="flex"
          alignItems="center"
          gap="2"
          height="[34px]"
          paddingInline="2.5"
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
          <IconSearch size={16} stroke={1.5} />
          <SearchInput
            type="search"
            value={query}
            onChange={e => setQuery(e.currentTarget.value)}
            placeholder={mode === 'newTab'
              ? 'Open a view in a new tab…'
              : 'Search views by title or id · ⌘-click opens in a new tab'}
            aria-label="Search views"
            data-autofocus
          />
        </styled.label>
      </styled.div>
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
 * the folders before them are in the path above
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
      <styled.nav
        aria-label="Folder path"
        display="flex"
        alignItems="center"
        gap="1"
        minHeight="[24px]"
        paddingInline="3"
        paddingTop="2"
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
      <styled.div display="flex" gap="1" height="[340px]" paddingInline="2" paddingTop="1.5" paddingBottom="2.5">
        {folders.slice(hidden).map((folder, i) => (
          <Column key={folder.path} role="list" {...i > 0 && { 'data-divided': '' }}>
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

const Column = styled('div', {
  base: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5',
    flex: '[0 1 260px]',
    minWidth: '0',
    paddingInline: '1',
    overflowY: 'auto',
    overscrollBehavior: 'contain',
    '&[data-divided]': {
      borderInlineStartWidth: 'default',
      borderInlineStartStyle: 'solid',
      borderInlineStartColor: 'border.subtle',
    },
  },
})

/** Item of a list: its row (a link or a button) takes the width left by the buttons after it */
function Item(props: HTMLStyledProps<'div'>) {
  return (
    <styled.div
      role="listitem"
      display="flex"
      gap="0.5"
      css={{ '& > :first-child': { flex: '1', minWidth: '0' } }}
      {...props}
    />
  )
}

const isUnder = (path: string, folder: LikeC4ViewsFolder) =>
  path === folder.path || path.startsWith(folder.path + VIEW_FOLDERS_SEPARATOR)

/**
 * A column: the subfolders, then the views (but the ones that are a subfolder's own view, shown on the subfolder)
 */
function FolderItems({ folder, openPath, viewId, onOpenFolder, pick }: RowsProps & {
  folder: LikeC4ViewsFolder
  openPath: string
  onOpenFolder: (path: string) => void
}) {
  const shownOnFolders = new Set(folder.folders.flatMap(f => f.defaultView ? [f.defaultView.id] : []))
  return (
    <>
      {folder.folders.map(sub => {
        const view = sub.defaultView
        const expanded = isUnder(openPath, sub)
        return (
          <Item key={sub.path}>
            {view
              ? <ViewRow view={view} label={sub.title} viewId={viewId} pick={pick} expanded={expanded} />
              : (
                <RowButton {...expanded && { 'aria-expanded': 'true' }} onClick={() => onOpenFolder(sub.path)}>
                  <span>{sub.title}</span>
                  <IconFolder size={16} stroke={1.5} className={rowIconClass} />
                </RowButton>
              )}
            <IconButton
              type="button"
              aria-label={`Open folder ${sub.title}`}
              onClick={() => onOpenFolder(sub.path)}
              alignSelf="stretch"
              height="auto"
              color="text.dimmed"
            >
              <IconChevronRight size={14} stroke={1.5} />
            </IconButton>
          </Item>
        )
      })}
      {folder.views.filter(v => !shownOnFolders.has(v.id)).map(view => (
        <Item key={view.id}>
          <ViewRow view={view} label={lastSegment(view)} viewId={viewId} pick={pick} />
        </Item>
      ))}
    </>
  )
}

const rowIconClass = css({ order: '-1', flex: 'none', color: 'text.dimmed' })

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
function ViewRow({ view, label, ...props }: RowsProps & {
  view: LikeC4ViewModel
  label: string
  expanded?: boolean
}) {
  const description = view.description.nonEmpty ? view.description.text : null
  return (
    <ViewLink view={view} {...props}>
      <RowText>
        <span title={label}>{label}</span>
        {description && <RowCaption title={description}>{description}</RowCaption>}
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
    <styled.div
      role="list"
      display="flex"
      flexDirection="column"
      gap="0.5"
      height="[364px]"
      paddingInline="2"
      paddingTop="1.5"
      paddingBottom="2.5"
      overflowY="auto"
      overscrollBehavior="contain"
    >
      {found.map(view => (
        <Item key={view.id}>
          <ViewLink view={view} {...props}>
            <span>{lastSegment(view)}</span>
            <styled.span flex="1" minWidth="0" textAlign="end" textStyle="caption" color="text.dimmed" truncate>
              {folderPath(view.folder)}
            </styled.span>
          </ViewLink>
        </Item>
      ))}
      {found.length === 0 && (
        <styled.p textStyle="body" color="text.dimmed" padding="2">
          No views match “{query}”.
        </styled.p>
      )}
    </styled.div>
  )
}

const folderPath = (folder: LikeC4ViewsFolder) =>
  folder.isRoot ? 'All views' : folder.breadcrumbs.map(b => b.title).join(' / ')

/**
 * A link to a view in the active tab: the view of the tab is current, the open folder's own view is expanded
 */
function ViewLink({ view, viewId, pick, expanded = false, children }: RowsProps & {
  view: LikeC4ViewModel
  expanded?: boolean | undefined
  children: ReactNode
}) {
  return (
    <RowLink
      from="/project/$projectId/"
      to="./next/$viewId/"
      params={{ viewId: view.id }}
      search
      {...view.id === viewId
        ? { 'aria-current': 'page' }
        : expanded && { 'aria-expanded': 'true' }}
      onClick={pick(view)}
    >
      {children}
      <ViewIcon view={view} colored size={16} stroke={1.5} className={css({ order: '-1', flex: 'none' })} />
    </RowLink>
  )
}
