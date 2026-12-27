import type { LastSearch } from '../state/dock'
import { styled } from '@likec4/styles/jsx'
import { IconSearch } from '@tabler/icons-react'
import { m } from 'motion/react'
import { type ComponentProps, useDeferredValue, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { useProjectModel } from '../../hooks'
import { selectDockShell, useShellSelector } from '../state/ctx'
import { FilterChips } from './FilterChips'
import { HitActions } from './HitActions'
import { hitDomId, listRows, SCOPE_LABELS } from './list-rows'
import {
  type SearchFilter,
  type SearchScope,
  createModelSearchIndex,
  queryFromRequest,
  SEARCH_SCOPES,
  searchModel,
  typedFilterToken,
} from './model-search'
import { ResultList } from './ResultList'
import { ScopeTabs } from './ScopeTabs'
import { SearchField } from './SearchField'
import { SearchFooter } from './SearchFooter'
import { SearchPreview } from './SearchPreview'
import { type Action, useHitActions } from './useHitActions'

/**
 * What the search opens with: the request of the diagram, or the search as it was left
 */
const selectSearchStart = selectDockShell(dock => ({
  request: dock.search ? dock.searchRequest : '',
  last: dock.lastSearch,
}))

/**
 * @param onClose closes the search: as it is left (`last`), or cancelled with Escape (`null`, forgotten)
 */
export function SearchDialog({ onClose: close }: { onClose: (last: LastSearch | null) => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const actionsRef = useRef<HTMLDivElement>(null)
  const model = useProjectModel()
  const index = useMemo(() => createModelSearchIndex(model), [model])
  // opens with what the diagram asked for (a tag clicked), as a chip if it is a filter of the model,
  // else with the search as it was left in this project
  const { request, last } = useShellSelector(selectSearchStart)
  const [initial] = useState((): Omit<LastSearch, 'projectId'> =>
    request === '' && last?.projectId === model.projectId
      ? last
      : { ...queryFromRequest(index.facets, request), scope: 'all' }
  )
  const [query, setQuery] = useState(initial.text)
  const [filters, setFilters] = useState<ReadonlyArray<SearchFilter>>(initial.filters)
  const [scope, setScope] = useState<SearchScope>(initial.scope)
  /** Closes the search as it is now, to open with it again */
  const onClose = useEffectEvent(() => close({ projectId: model.projectId, text: query, filters, scope }))
  const [active, setActive] = useState(0)
  const deferredQuery = useDeferredValue(query, query)
  const { rows, counts, items } = useMemo(
    () => {
      const { groups, counts } = searchModel(index, { text: deferredQuery, filters }, scope)
      const rows = listRows(groups)
      // what ↑ ↓ go through: the hits, and the rows that show all of a group
      const items = rows.filter(r => r.type !== 'title')
      return { rows, counts, items }
    },
    [index, deferredQuery, filters, scope],
  )

  /** The filter typed at the end of the text becomes a chip */
  const addFilter = (filter: SearchFilter) => {
    setFilters(current => [...current, filter])
    // the token in the text now: the suggestions follow the deferred text, which may lag behind
    setQuery(q => q.slice(0, q.length - (typedFilterToken(q)?.length ?? 0)))
    setActive(0)
  }
  const clearFilters = () => {
    setFilters([])
    setActive(0)
  }
  const removeFilter = (filter: SearchFilter) => {
    setFilters(current => current.filter(f => f !== filter))
    setActive(0)
  }

  const activeIndex = Math.min(active, items.length - 1)
  const item = items[activeIndex] ?? null
  const current = item?.type === 'hit' ? item.hit : null
  const hitActions = useHitActions(model, current, onClose)
  const actions: Action[] = item?.type === 'more'
    ? [{
      label: `Show all ${item.group.total} ${SCOPE_LABELS[item.group.scope].toLowerCase()}`,
      keys: '↵',
      // as Tab to its scope, on the first of those that were not shown
      run: () => {
        setScope(item.group.scope)
        setActive(item.group.hits.length)
      },
    }]
    : hitActions

  // the search as it was left comes back selected: typing starts a new one, an arrow edits it
  useEffect(() => {
    if (initial.text !== '' && request === '') {
      inputRef.current?.select()
    }
  }, [])

  // modal: the rest of the page is inert, focus stays in it, Escape cancels it
  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) {
      dialog.showModal()
    }
    return () => dialog?.close()
  }, [])

  const changeQuery = (value: string) => {
    setQuery(value)
    setActive(0)
  }
  const changeScope = (next: SearchScope) => {
    setScope(next)
    setActive(0)
  }
  const moveScope = (delta: 1 | -1) => {
    const next = (SEARCH_SCOPES.indexOf(scope) + delta + SEARCH_SCOPES.length) % SEARCH_SCOPES.length
    changeScope(SEARCH_SCOPES[next] ?? 'all')
  }
  const move = (delta: 1 | -1) => setActive(a => Math.max(0, Math.min(items.length - 1, a + delta)))
  const run = (n: number) => actions[n]?.run()

  const focusActions = (): boolean => {
    const row = actionsRef.current
    // the actions are in the preview, hidden in a narrow window
    if (!row || row.offsetParent === null) {
      return false
    }
    row.querySelector<HTMLButtonElement>('button')?.focus()
    return true
  }

  return (
    <Dialog
      ref={dialogRef}
      aria-label="Search the model"
      data-likec4-search="true"
      // Escape cancels it: the search is forgotten
      onCancel={e => {
        e.preventDefault()
        close(null)
      }}
      // a click on the backdrop closes it
      onClick={e => e.target === e.currentTarget && onClose()}
      // a click on what takes no focus (the preview, around the rows) leaves it in the search field,
      // where the keys work; the scrollbars and the controls keep theirs
      onMouseDown={e => {
        const target = e.target as Element
        if (!target.closest('input, button, a, [class*="ScrollArea-scrollbar"]') && target !== e.currentTarget) {
          e.preventDefault()
        }
      }}
    >
      <Surface {...surfaceMotion}>
        <Header>
          <styled.span display="inline-flex" color="text.dimmed">
            <IconSearch size={18} stroke={1.5} aria-hidden="true" />
          </styled.span>
          <SearchField
            ref={inputRef}
            index={index}
            query={query}
            deferredQuery={deferredQuery}
            filters={filters}
            activeDescendant={item ? hitDomId(activeIndex) : undefined}
            onQueryChange={changeQuery}
            onAddFilter={addFilter}
            onRemoveFilter={removeFilter}
            onMove={move}
            onMoveScope={moveScope}
            onRun={run}
            onFocusActions={focusActions}
          />
          <ScopeTabs scope={scope} counts={counts} onChange={changeScope} />
        </Header>

        <FilterChips filters={filters} onRemove={removeFilter} onClear={clearFilters} />

        <Body>
          <ResultList
            rows={rows}
            total={items.length}
            active={activeIndex}
            query={deferredQuery}
            onHover={setActive}
            // the pointer made it the active one already: its first action
            onPick={i => i === activeIndex ? run(0) : setActive(i)}
            empty={query.trim() === '' && filters.length === 0
              ? 'Nothing to show here.'
              : query.trim() === ''
              ? 'Nothing has all these filters. Remove one with Backspace.'
              : `Nothing matches “${query.trim()}”. Try another word, or another scope with Tab.`}
          />

          <SearchPreview
            item={item}
            actions={
              <HitActions ref={actionsRef} actions={actions} onLeave={() => inputRef.current?.focus()} onMove={move} />
            }
            onClose={onClose}
          />
        </Body>

        <SearchFooter actions={actions} />
      </Surface>
    </Dialog>
  )
}

/**
 * Opens from the top a step smaller and fades in; closes quicker, fading out (the diagram comes back behind).
 * Under reduced motion the root `MotionConfig` keeps only the fades.
 */
const surfaceMotion = {
  initial: { opacity: 0, scale: 0.98 },
  animate: { opacity: 1, scale: 1, transition: { duration: 0.2, ease: [0.2, 0, 0, 1] } },
  exit: { opacity: 0, scale: 0.99, transition: { duration: 0.15, ease: 'easeOut' } },
} satisfies Pick<ComponentProps<typeof m.div>, 'initial' | 'animate' | 'exit'>

/** The modal box: in the top layer, the surface inside it animates */
const Dialog = styled('dialog', {
  base: {
    position: 'fixed',
    insetBlockStart: '[84px]',
    marginInline: 'auto',
    marginBlock: '0',
    padding: '0',
    width: '[min(960px, calc(100vw - 32px))]',
    maxWidth: 'none',
    height: '[min(600px, calc(100dvh - 120px))]',
    maxHeight: 'none',
    border: 'none',
    background: 'transparent',
    overflow: 'visible',
    color: 'text',
    // in the top layer, but inside the shell grid, which lets the pointer through to the diagram
    pointerEvents: 'auto',
    // the diagram recedes behind it instead
    '&::backdrop': { backgroundColor: 'transparent' },
  },
})

const Surface = styled(m.div, {
  base: {
    layerStyle: 'surface.popover',
    width: 'full',
    height: 'full',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    transformOrigin: 'top',
  },
}, {
  forwardProps: ['initial', 'animate', 'exit'],
})

const Header = styled('div', {
  base: {
    display: 'flex',
    alignItems: 'center',
    gap: '2.5',
    flex: 'none',
    minHeight: '[52px]',
    paddingInline: '3.5',
    // narrow: the scopes go under the field
    smDown: { flexWrap: 'wrap', rowGap: '0', paddingBottom: '2' },
    borderBottom: '[1px solid {colors.border.subtle}]',
  },
})

const Body = styled('div', {
  base: {
    flex: '1',
    minHeight: '0',
    display: 'flex',
  },
})
