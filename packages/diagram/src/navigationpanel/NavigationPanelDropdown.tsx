import type { ViewId } from '@likec4/core/types'
import type { ChangeEvent, MouseEvent as ReactMouseEvent } from 'react'
import {
  type LikeC4ViewModel,
  type LikeC4ViewsFolder,
  isLikeC4ViewsFolder,
  VIEW_FOLDERS_SEPARATOR,
} from '@likec4/core/model'
import { compareNaturalHierarchically, ifilter, ifirst, nonexhaustive, toArray } from '@likec4/core/utils'
import { css, cx } from '@likec4/styles/css'
import { Box, HStack, VStack } from '@likec4/styles/jsx'
import { vstack } from '@likec4/styles/patterns'
import { button, listItem, navigationPanel } from '@likec4/styles/recipes'
import {
  Breadcrumbs,
  createScopedKeydownHandler,
  Divider,
  Highlight,
  Input,
  PopoverDropdown,
  ScrollAreaAutosize,
  UnstyledButton,
} from '@mantine/core'
import { useMountEffect } from '@react-hookz/web'
import {
  IconAlertTriangleFilled,
  IconChevronRight,
  IconFolderFilled,
  IconSearch,
} from '@tabler/icons-react'
import { deepEqual } from 'fast-equals'
import {
  type ComponentPropsWithoutRef,
  type KeyboardEventHandler,
  memo,
  useCallback,
  useMemo,
  useRef,
} from 'react'
import { isArray, isEmpty, isTruthy, pipe, sort } from 'remeda'
import { EmptyBox } from '../components/EmptyBox'
import { ErrorBoundary } from '../components/ErrorFallback'
import { type NavigationLinkProps, NavigationLink } from '../components/NavigationLink'
import { ViewIcon } from '../components/ViewIcon'
import { type CurrentViewModel, useOptionalCurrentViewModel } from '../hooks/useCurrentViewModel'
import { useOnDiagramEvent } from '../hooks/useDiagram'
import { useOptionalLikeC4Model } from '../hooks/useLikeC4Model'
import { Tooltip } from './_common'
import { ProjectsMenu } from './dropdown/ProjectsMenu'
import {
  selectNavigationContext,
  useNavigationActor,
  useNavigationActorRef,
  useNavigationActorSelector,
} from './hooks'

const scopedKeydownHandler: KeyboardEventHandler<HTMLElement> = createScopedKeydownHandler({
  siblingSelector: '[data-likec4-focusable]',
  parentSelector: '[data-likec4-breadcrumbs-dropdown]',
  activateOnFocus: false,
  loop: true,
  orientation: 'vertical',
})

const hasSearchQuerySelector = selectNavigationContext(s =>
  !!s.searchQuery && s.searchQuery.replaceAll(VIEW_FOLDERS_SEPARATOR, '').trim().length >= 2
)

export const NavigationPanelDropdown = memo(() => {
  const actor = useNavigationActor()
  const hasSearchQuery = useNavigationActorSelector(hasSearchQuerySelector)

  useOnDiagramEvent('paneClick', () => {
    actor.closeDropdown()
  })

  useOnDiagramEvent('nodeClick', () => {
    actor.closeDropdown()
  })
  useOnDiagramEvent('edgeClick', () => {
    actor.closeDropdown()
  })

  return (
    <PopoverDropdown
      className={cx(
        'nowheel',
        vstack({
          layerStyle: 'surface.popover',
          padding: '2',
          gap: 'xs',
          pointerEvents: 'all',
        }),
      )}
      data-likec4-breadcrumbs-dropdown
      onMouseLeave={() => actor.send({ type: 'dropdown.mouseLeave' })}
      onMouseEnter={() => actor.send({ type: 'dropdown.mouseEnter' })}
    >
      <ErrorBoundary
        variant="message"
        onReset={() => {
          actor.clearSearch()
          return actor.closeDropdown()
        }}>
        <ProjectsMenu />
        <HStack gap="xs">
          <SearchInput />
        </HStack>
        <ScrollAreaAutosize
          scrollbars="x"
          type="auto"
          offsetScrollbars="present"
          classNames={{
            root: css({
              maxWidth: [
                '[calc(100vw - 50px)]',
                '[calc(100cqw - 50px)]',
              ],
            }),
          }}
          styles={{
            viewport: {
              overscrollBehavior: 'none',
            },
          }}
        >
          {hasSearchQuery
            ? <SearchResults />
            : <FolderColumns />}
        </ScrollAreaAutosize>
      </ErrorBoundary>
    </PopoverDropdown>
  )
})
NavigationPanelDropdown.displayName = 'NavigationPanelDropdown'

const selectNormalizedSearchQuery = selectNavigationContext(s => s.searchQuery.toLowerCase())

const compare = compareNaturalHierarchically(VIEW_FOLDERS_SEPARATOR)

const SearchResults = memo(() => {
  const likec4model = useOptionalLikeC4Model()
  const actor = useNavigationActor()
  const searchQuery = useNavigationActorSelector(selectNormalizedSearchQuery)
  const isSearchByPath = searchQuery.includes(VIEW_FOLDERS_SEPARATOR)
  const searchQueryParts = isSearchByPath
    ? searchQuery.split(VIEW_FOLDERS_SEPARATOR).map(h => h.trim()).filter(isTruthy)
    : searchQuery

  const highlight = isArray(searchQueryParts) && searchQueryParts.length > 0
    ? searchQueryParts
    : [searchQuery]

  const found = likec4model ?
    pipe(
      likec4model.views(),
      ifilter(v => {
        // if search query contains folder separator, search in view data
        if (isArray(searchQueryParts) && searchQueryParts.length > 0) {
          // iterate through breadcrumbs and check if each next breadcrumb matches the next highlight
          // if all breadcrumbs match, return true
          const acc = v.breadcrumbs
            .reduce((acc, b) => {
              if (acc >= searchQueryParts.length) {
                return acc
              }
              // if current breadcrumb matches the current highlight, increment the index
              // and continue to the next breadcrumb
              const breadcrumbTitle = isLikeC4ViewsFolder(b) ? b.title : b.titleOrId
              if (breadcrumbTitle.toLowerCase().startsWith(searchQueryParts[acc]!)) {
                return acc + 1
              }
              return acc
            }, 0)
          return acc >= searchQueryParts.length
        }
        return v.id.toLowerCase().includes(searchQuery)
          || v.titleOrId.toLowerCase().includes(searchQuery)
          || v.breadcrumbs.some(b => b.title?.toLowerCase().startsWith(searchQuery))
      }),
      ifirst(20),
      toArray(),
      sort((a, b) => compare(a.folder.path, b.folder.path)),
    ) :
    []

  return (
    <ScrollAreaAutosize
      scrollbars="xy"
      offsetScrollbars={false}
      className={css({
        width: '100%',
        maxWidth: [
          '[calc(100vw - 250px)]',
          '[calc(100cqw - 250px)]',
        ],
        maxHeight: [
          '[calc(100vh - 200px)]',
          '[calc(100cqh - 200px)]',
        ],
      })}>
      <VStack gap="0.5">
        {found.length === 0 && (
          <EmptyBox style={{ minWidth: 200 }}>
            no results
          </EmptyBox>
        )}
        {found.map(v => (
          <FoundedView
            key={v.id}
            view={v}
            highlight={highlight}
            onClick={e => {
              e.stopPropagation()
              actor.selectView(v.id)
            }}
            data-likec4-focusable
            onKeyDown={scopedKeydownHandler}
          />
        ))}
      </VStack>
    </ScrollAreaAutosize>
  )
})

interface FoundedViewProps {
  view: LikeC4ViewModel
  highlight: string[]
}

const foundedViewClass = cx(
  listItem({ size: 'sm' }),
  css({
    gap: 'xxs',
    // Keyboard navigation moves focus through the rows while the pointer may hover another row:
    // the focused row (the one Enter opens) gets the light accent, so it never looks like a hovered one.
    // Breadcrumbs take their colors from `control.text` and `text.dimmed`: remap them to accent text.
    _focus: {
      outline: 'none',
      backgroundColor: {
        base: 'accent.light',
        _hover: 'accent.light.hover',
      },
      color: 'accent.light.text',
      '--colors-control-text': '{colors.accent.light.text}',
      '--colors-control-text-hover': '{colors.accent.light.text.hover}',
      '--colors-text-dimmed': '{colors.accent.light.text.dimmed}',
      '& mark': {
        backgroundColor: 'transparent',
        color: 'inherit',
      },
    },
  }),
)

const breadcrumbTitle = navigationPanel().breadcrumb

function FoundedView(
  { view, highlight, ...props }: FoundedViewProps & Omit<ComponentPropsWithoutRef<'button'>, keyof FoundedViewProps>,
) {
  const folder = view.folder

  const icon = <ViewIcon view={view} />
  const viewLabel = (
    <Highlight
      key={view.id}
      component={'div'}
      className={cx(
        breadcrumbTitle,
        css({
          '& > mark': {
            backgroundColor: 'mark',
            color: 'mark.text',
          },
        }),
      )}
      maw={350}
      highlight={highlight}
    >
      {view.title ?? view.id}
    </Highlight>
  )
  const className = cx(
    props.className,
    'group',
    foundedViewClass,
  )

  if (folder.isRoot) {
    return (
      <UnstyledButton
        {...props}
        className={className}
      >
        {icon}
        {viewLabel}
      </UnstyledButton>
    )
  }

  const breadcrumbs = folder.breadcrumbs.map(b => (
    <Highlight
      key={b.path}
      component={'div'}
      data-dimmed="true"
      className={cx(
        css({
          // on the hovered row `text.dimmed` drops below 4.5:1
          _groupHover: {
            color: 'text',
          },
          '& > mark': {
            backgroundColor: 'mark',
            color: 'mark.text',
          },
        }),
        breadcrumbTitle,
      )}
      maw={170}
      highlight={highlight}
    >
      {b.title}
    </Highlight>
  ))
  breadcrumbs.push(
    <HStack gap="1">
      {icon}
      {viewLabel}
    </HStack>,
  )

  return (
    <UnstyledButton
      {...props}
      className={className}
    >
      {folderIcon}
      <Breadcrumbs separator={btnRightSection} separatorMargin={3}>
        {breadcrumbs}
      </Breadcrumbs>
    </UnstyledButton>
  )
}

const btnRightSection = <IconChevronRight size={12} stroke={1.5} className="mantine-rotate-rtl" />
const folderIcon = (
  <IconFolderFilled
    size={16}
    // stroke={1.5}
    className={css({
      opacity: {
        base: '0.3',
        _groupHover: '0.5',
        _groupActive: '0.5',
        _groupFocus: '0.5',
      },
    })} />
)

const ColumnScrollArea = ScrollAreaAutosize.withProps({
  scrollbars: 'y',
  className: css({
    maxHeight: [
      '[calc(100vh - 160px)]',
      '[calc(100cqh - 160px)]',
    ],
  }),
})

type ColumnItem =
  | {
    type: 'folder'
    folderPath: string
    title: string
    selected: boolean
  }
  | {
    type: 'view'
    viewType: 'element' | 'deployment' | 'dynamic' | 'index'
    viewId: ViewId
    title: string
    description: string | null
    selected: boolean
    hasLayoutDrifts: boolean
  }
type FolderColumnData = {
  folderPath: string
  items: Array<ColumnItem>
}

function folderColumn(
  folder: LikeC4ViewsFolder,
  context: {
    selectedFolder: string
    viewModel: CurrentViewModel
  },
): FolderColumnData {
  return {
    folderPath: folder.path,
    items: [
      ...folder.folders.map(s => ({
        type: 'folder' as const,
        folderPath: s.path,
        title: s.title,
        selected: context.selectedFolder.startsWith(s.path),
      })),
      ...folder.views.map(s => ({
        type: 'view' as const,
        viewType: s.id === 'index' ? 'index' as const : s._type,
        viewId: s.id,
        title: s.titleOrId,
        description: s.description.nonEmpty && s.description.text || null,
        selected: s.id === context.viewModel.id,
        hasLayoutDrifts: s.hasLayoutDrifts,
      })),
    ],
  }
}

const selectColumns = (viewModel: CurrentViewModel | null, selectedFolder: string): FolderColumnData[] => {
  if (!viewModel) {
    return []
  }
  const ctx = {
    selectedFolder,
    viewModel,
  }
  const likec4model = viewModel.$model
  const columns = [
    folderColumn(likec4model.rootViewFolder, ctx),
  ]
  const folder = likec4model.findViewFolder(ctx.selectedFolder)
  if (folder && !folder.isRoot) {
    for (const b of folder.breadcrumbs) {
      columns.push(folderColumn(b, ctx))
    }
  }
  return columns
}

const selectSelectedFolder = selectNavigationContext(c => c.selectedFolder)

const FolderColumns = memo(() => {
  const selectedFolder = useNavigationActorSelector(selectSelectedFolder)
  const viewModel = useOptionalCurrentViewModel()

  const columns = useMemo(() => selectColumns(viewModel, selectedFolder), [viewModel, selectedFolder])

  return (
    <HStack gap="xs" alignItems="stretch">
      {columns.flatMap((column, i) => [
        i > 0 && <Divider orientation="vertical" key={'divider' + i} />,
        <FolderColumn
          key={column.folderPath}
          data={column}
          isLast={i > 0 && i == columns.length - 1}
        />,
      ])}
    </HStack>
  )
})

const FolderColumn = memo<{ data: FolderColumnData; isLast: boolean }>(({ data, isLast }) => {
  const ref = useRef<HTMLDivElement>(null)
  const actor = useNavigationActorRef()

  const onItemClicked = (item: ColumnItem) => (e: ReactMouseEvent) => {
    e.stopPropagation()
    if (item.type === 'folder') {
      actor.send({ type: 'select.folder', folderPath: item.folderPath })
    } else {
      actor.send({ type: 'select.view', viewId: item.viewId, viewFolder: data.folderPath })
    }
  }

  useMountEffect(() => {
    if (isLast && ref.current) {
      ref.current.scrollIntoView({
        block: 'nearest',
        inline: 'end',
        behavior: 'instant',
      })
    }
  })

  return (
    <Box mb={'1'} ref={ref}>
      <ColumnScrollArea>
        <VStack gap="0.5">
          {data.items.map((item, i) => (
            <FolderColumnItem
              key={`${data.folderPath}/${item.type}/${i}`}
              columnItem={item}
              onClick={onItemClicked(item)}
              miw={'250px'}
              maw={'clamp(300px, 30cqw, 400px)'}
            />
          ))}
        </VStack>
      </ColumnScrollArea>
    </Box>
  )
}, (prev, next) => prev.isLast === next.isLast && deepEqual(prev.data, next.data))
FolderColumn.displayName = 'FolderColumn'

const layoutDriftedIcon = (
  <IconAlertTriangleFilled
    size={10}
    className={css({
      position: 'absolute',
      color: 'status.warning.light.text',
    })}
    style={{
      left: -3,
      top: 16,
    }}
  />
)
const viewIconWithLayoutDrift = (view: Extract<ColumnItem, { type: 'view' }>) => {
  const icon = <ViewIcon type={view.viewType} />
  return view.hasLayoutDrifts ?
    (
      <div style={{ position: 'relative' }}>
        {icon}
        {layoutDriftedIcon}
      </div>
    ) :
    icon
}

function FolderColumnItem({
  columnItem,
  ...props
}: { columnItem: ColumnItem } & NavigationLinkProps) {
  switch (columnItem.type) {
    case 'folder':
      return (
        <NavigationLink
          key={columnItem.folderPath}
          expanded={columnItem.selected}
          label={columnItem.title}
          leftSection={folderIcon}
          rightSection={btnRightSection}
          {...props}
        />
      )
    case 'view':
      return (
        <Tooltip
          label={columnItem.description}
          disabled={!columnItem.description}
          multiline
          w={260}
          withinPortal
          position="left"
        >
          <NavigationLink
            key={columnItem.viewId}
            current={columnItem.selected}
            label={columnItem.title}
            description={columnItem.description}
            leftSection={viewIconWithLayoutDrift(columnItem)}
            {...props}
          />
        </Tooltip>
      )
    default:
      nonexhaustive(columnItem)
  }
}

const selectSearchQuery = selectNavigationContext(s => s.searchQuery)

const SearchInput = memo(() => {
  const value = useNavigationActorSelector(selectSearchQuery)
  const actor = useNavigationActor()
  const handleChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    actor.send({ type: 'searchQuery.change', value: e.currentTarget.value })
  }, [actor])

  return (
    <Input
      size="xs"
      placeholder="Search by title or id"
      variant="unstyled"
      height={26}
      value={value}
      onKeyDown={scopedKeydownHandler}
      onChange={handleChange}
      data-likec4-focusable
      classNames={{
        wrapper: css({
          flexGrow: 1,
          layerStyle: 'surface.field',
          rounded: 'sm',
        }),
        input: css({
          _placeholder: {
            color: 'text.dimmed',
          },
          _focus: {
            outline: 'none',
          },
        }),
      }}
      style={{
        ['--input-fz']: 'var(--font-sizes-sm)',
      }}
      leftSection={<IconSearch size={14} />}
      rightSectionPointerEvents="all"
      rightSectionWidth={'min-content'}
      rightSection={isEmpty(value)
        ? null
        : (
          <UnstyledButton
            className={button({ size: 'sm' })}
            onClick={(e) => {
              e.stopPropagation()
              actor.clearSearch()
            }}
          >
            clear
          </UnstyledButton>
        )}
    />
  )
})
SearchInput.displayName = 'SearchInput'
