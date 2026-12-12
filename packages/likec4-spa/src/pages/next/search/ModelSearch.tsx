import type { LikeC4Model } from '@likec4/core/model'
import type { Fqn, ViewId } from '@likec4/core/types'
import { useLikeC4Styles, ViewIcon } from '@likec4/diagram'
import { css } from '@likec4/styles/css'
import { styled } from '@likec4/styles/jsx'
import { unstyledButton } from '@likec4/styles/patterns'
import { button } from '@likec4/styles/recipes'
import { Combobox, ScrollArea, useCombobox } from '@mantine/core'
import { useHotkeys } from '@mantine/hooks'
import { IconArrowRight, IconSearch, IconX } from '@tabler/icons-react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { useProjectModel, useViewContext } from '../../../hooks'
import { newTabId, useNavigateToTab, useNavigateToView } from '../shell.context'
import { useTab } from '../shell.ctx'
import { useDockShell, useDockShellActions } from '../store'
import { selectTabDiagram } from '../tab.machine'
import { viewTitle } from '../ViewsBrowser'
import {
  type SearchFilter,
  type SearchGroup,
  type SearchHit,
  type SearchScope,
  createModelSearchIndex,
  filterToken,
  SEARCH_SCOPES,
  searchModel,
  splitMatch,
  suggestFilters,
  typedFilterToken,
} from './model-search'

const SCOPE_LABELS: Record<SearchScope, string> = {
  all: 'All',
  elements: 'Elements',
  views: 'Views',
  relationships: 'Relationships',
}

/**
 * The search of the model, over the shell: ⌘K or / opens it, as the search button does.
 * The diagram recedes behind it (see `RelationshipsLayer`).
 */
export function ModelSearch() {
  const open = useDockShell(s => s.search)
  const { openSearch, closeSearch } = useDockShellActions()
  useHotkeys(
    open ? [] : [
      ['mod+k', () => openSearch(), { preventDefault: true }],
      ['/', () => openSearch(), { preventDefault: true }],
    ],
  )
  return open ? <SearchDialog onClose={() => closeSearch()} /> : null
}

interface Action {
  readonly label: string
  readonly keys: '↵' | '⌘↵' | '⌥↵'
  run(): void
}

/**
 * The view to show an element on: its own, else the view shown if the element is on it, else the first with it
 */
function viewToReveal(element: LikeC4Model.Element, shownViewId: ViewId): LikeC4Model.View | null {
  const views = [...element.views()]
  return element.defaultView ?? views.find(v => v.id === shownViewId) ?? views[0] ?? null
}

/**
 * What the hit offers, the first on Enter, the second on ⌘Enter, the third on ⌥Enter
 */
function useActions(hit: SearchHit | null, close: () => void): Action[] {
  const model = useProjectModel()
  const tab = useTab()
  const { projectId, viewId } = useViewContext()
  const navigateToView = useNavigateToView()
  const navigateToTab = useNavigateToTab()
  const diagram = () => selectTabDiagram(tab.getSnapshot())
  const done = (fn: () => void) => () => {
    close()
    fn()
  }

  if (!hit) {
    return []
  }
  const reveal = (fqn: Fqn): Action | null => {
    const element = model.findElement(fqn)
    const view = element && viewToReveal(element, viewId)
    if (!element || !view) {
      return null
    }
    return {
      label: view.id === viewId ? `Show on this view` : `Show on ${viewTitle(view.titleOrId)}`,
      keys: '↵',
      run: done(() => tab.send({ type: 'element.reveal', fqn, viewId: view.id })),
    }
  }
  const inspect = (fqn: Fqn, keys: Action['keys']): Action => ({
    label: 'Show in inspector',
    keys,
    // as the details the diagram asks for: shown with a way back, the inspector opens if closed
    run: done(() => tab.send({ type: 'diagram.openElementDetails', fqn })),
  })
  const relationships = (fqn: Fqn, keys: Action['keys']): Action => ({
    label: 'Relationships',
    keys,
    run: done(() => diagram().send({ type: 'open.relationshipsBrowser', fqn })),
  })

  switch (hit.type) {
    case 'element': {
      const show = reveal(hit.id)
      return show
        ? [show, inspect(hit.id, '⌘↵'), relationships(hit.id, '⌥↵')]
        : [inspect(hit.id, '↵'), relationships(hit.id, '⌘↵')]
    }
    case 'view':
      return [
        { label: 'Open view', keys: '↵', run: done(() => navigateToView(hit.id)) },
        {
          label: 'Open in new tab',
          keys: '⌘↵',
          run: done(() => navigateToTab({ id: newTabId(), projectId, viewId: hit.id })),
        },
      ]
    case 'relationship':
      return [
        {
          label: 'Relationship details',
          keys: '↵',
          run: done(() =>
            diagram().send({
              type: 'open.relationshipDetails',
              params: { source: hit.source.id, target: hit.target.id },
            })
          ),
        },
        { ...(reveal(hit.source.id) ?? inspect(hit.source.id, '⌘↵')), label: `Show ${hit.source.title}`, keys: '⌘↵' },
        { ...(reveal(hit.target.id) ?? inspect(hit.target.id, '⌥↵')), label: `Show ${hit.target.title}`, keys: '⌥↵' },
      ]
  }
}

const hitDomId = (index: number) => `likec4-search-hit-${index}`

function SearchDialog({ onClose }: { onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const actionsRef = useRef<HTMLDivElement>(null)
  const model = useProjectModel()
  const index = useMemo(() => createModelSearchIndex(model), [model])
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<ReadonlyArray<SearchFilter>>([])
  const [scope, setScope] = useState<SearchScope>('all')
  const [active, setActive] = useState(0)
  const deferredQuery = useDeferredValue(query)
  const { groups, counts } = useMemo(
    () => searchModel(index, { text: deferredQuery, filters }, scope),
    [index, deferredQuery, filters, scope],
  )

  // The filter typed at the end of the text has suggestions, until Escape dismisses them
  const typedToken = typedFilterToken(query)
  const suggestions = useMemo(
    () => typedToken ? suggestFilters(index.facets, typedToken, filters) : [],
    [index, typedToken, filters],
  )
  const [dismissed, setDismissed] = useState<string | null>(null)
  const suggesting = suggestions.length > 0 && typedToken !== dismissed
  const combobox = useCombobox({
    opened: suggesting,
    onOpenedChange: opened => !opened && setDismissed(typedToken),
  })
  useEffect(() => {
    if (suggesting) {
      combobox.selectFirstOption()
    }
  }, [suggesting, suggestions, combobox])

  /** A suggestion picked: the typed filter becomes a chip */
  const addFilter = (token: string) => {
    const facet = suggestions.find(f => filterToken(f.filter) === token)
    if (!facet || !typedToken) {
      return
    }
    setFilters(current => [...current, facet.filter])
    setQuery(q => q.slice(0, q.length - typedToken.length))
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
  const rows = useMemo(() => listRows(groups), [groups])
  // what ↑ ↓ go through: the hits, and the rows that show all of a group
  const items = useMemo(() => rows.filter(r => r.type !== 'title'), [rows])
  const activeIndex = Math.min(active, items.length - 1)
  const item = items[activeIndex] ?? null
  const current = item?.type === 'hit' ? item.hit : null
  const hitActions = useActions(current, onClose)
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
  const move = (delta: number) => setActive(a => Math.max(0, Math.min(items.length - 1, a + delta)))
  const run = (n: number) => actions[n]?.run()

  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const input = e.currentTarget
    const atEnd = input.selectionStart === input.value.length && input.selectionEnd === input.value.length
    // The suggestions are open: the combobox has ↑ ↓ and Enter, Tab picks too, Escape closes them (not the search)
    if (suggesting) {
      if (e.key === 'Tab') {
        e.preventDefault()
        combobox.clickSelectedOption()
      }
      if (e.key === 'Escape') {
        e.preventDefault()
        setDismissed(typedToken)
      }
      return
    }
    switch (true) {
      // the last chip goes, once the text is empty
      case e.key === 'Backspace' && input.value === '' && filters.length > 0: {
        e.preventDefault()
        const last = filters.at(-1)
        if (last) {
          removeFilter(last)
        }
        break
      }
      case e.key === 'ArrowDown':
        e.preventDefault()
        move(1)
        break
      case e.key === 'ArrowUp':
        e.preventDefault()
        move(-1)
        break
      case e.key === 'Tab': {
        e.preventDefault()
        const at = SEARCH_SCOPES.indexOf(scope)
        const next = (at + (e.shiftKey ? -1 : 1) + SEARCH_SCOPES.length) % SEARCH_SCOPES.length
        changeScope(SEARCH_SCOPES[next] ?? 'all')
        break
      }
      case e.key === 'Enter':
        e.preventDefault()
        run(e.metaKey || e.ctrlKey ? 1 : e.altKey ? 2 : 0)
        break
      // to the actions of the hit; the caret moves in the text until its end
      case e.key === 'ArrowRight' && atEnd && actions.length > 0:
        e.preventDefault()
        actionsRef.current?.querySelector<HTMLButtonElement>('button')?.focus()
        break
    }
  }

  const onActionsKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const buttons = [...(actionsRef.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])]
    const at = buttons.findIndex(b => b === document.activeElement)
    switch (e.key) {
      case 'ArrowRight':
        e.preventDefault()
        buttons[Math.min(at + 1, buttons.length - 1)]?.focus()
        break
      case 'ArrowLeft':
        e.preventDefault()
        if (at <= 0) {
          inputRef.current?.focus()
        } else {
          buttons[at - 1]?.focus()
        }
        break
      // back to the list
      case 'ArrowUp':
      case 'ArrowDown':
        e.preventDefault()
        inputRef.current?.focus()
        move(e.key === 'ArrowDown' ? 1 : -1)
        break
    }
  }

  return (
    <Dialog
      ref={dialogRef}
      aria-label="Search the model"
      data-likec4-search="true"
      onCancel={e => {
        e.preventDefault()
        onClose()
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
      <Header>
        <styled.span display="inline-flex" color="text.dimmed">
          <IconSearch size={18} stroke={1.5} aria-hidden="true" />
        </styled.span>
        <Field>
          <Combobox
            store={combobox}
            withinPortal={false}
            position="bottom-start"
            offset={10}
            width={300}
            onOptionSubmit={addFilter}
          >
            {/* the combobox has the keys and the aria of its options only while they are open */}
            <Combobox.Target withKeyboardNavigation={suggesting} withAriaAttributes={suggesting}>
              <SearchInput
                ref={inputRef}
                autoFocus
                role="combobox"
                aria-label="Search elements, views and relationships"
                aria-expanded="true"
                aria-controls="likec4-search-results"
                aria-autocomplete="list"
                {...item && { 'aria-activedescendant': hitDomId(activeIndex) }}
                placeholder={filters.length > 0 ? 'Search' : 'Search, or type #tag, kind:name, meta:key=value'}
                value={query}
                spellCheck={false}
                onChange={e => changeQuery(e.target.value)}
                onKeyDown={onInputKeyDown}
              />
            </Combobox.Target>
            <Combobox.Dropdown>
              <Combobox.Options aria-label="Filters">
                <ScrollArea.Autosize mah={280} type="hover" overscrollBehavior="contain">
                  {suggestions.map(facet => (
                    <Combobox.Option key={filterToken(facet.filter)} value={filterToken(facet.filter)}>
                      <styled.span display="flex" alignItems="center" gap="2">
                        <styled.span flex="1" minWidth="0" truncate>
                          <FilterLabel filter={facet.filter} />
                        </styled.span>
                        <styled.span textStyle="caption" color="text.dimmed" fontVariantNumeric="tabular-nums">
                          {facet.count}
                        </styled.span>
                      </styled.span>
                    </Combobox.Option>
                  ))}
                </ScrollArea.Autosize>
              </Combobox.Options>
            </Combobox.Dropdown>
          </Combobox>
        </Field>
        <Scopes role="tablist" aria-label="Search in">
          {SEARCH_SCOPES.map(s => (
            <ScopeButton
              key={s}
              type="button"
              role="tab"
              tabIndex={-1}
              aria-selected={s === scope}
              onMouseDown={e => e.preventDefault()}
              onClick={() => changeScope(s)}
            >
              {SCOPE_LABELS[s]}
              <styled.span color="text.dimmed" fontVariantNumeric="tabular-nums">{counts[s]}</styled.span>
            </ScopeButton>
          ))}
        </Scopes>
      </Header>

      {filters.length > 0 && (
        <FilterRow role="group" aria-label="Filters">
          {filters.map(filter => (
            <FilterChip
              key={filterToken(filter)}
              type="button"
              tabIndex={-1}
              aria-label={`Remove ${filterToken(filter)}`}
              title="Remove"
              onMouseDown={e => e.preventDefault()}
              onClick={() => removeFilter(filter)}
            >
              <span>
                <FilterLabel filter={filter} />
              </span>
              <IconX size={12} stroke={2} aria-hidden="true" />
            </FilterChip>
          ))}
          <ClearFilters
            type="button"
            tabIndex={-1}
            onMouseDown={e => e.preventDefault()}
            onClick={clearFilters}
          >
            Clear
          </ClearFilters>
        </FilterRow>
      )}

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

        <Preview aria-live="polite">
          {current && <HitPreview hit={current} />}
          {item?.type === 'more' && (
            <styled.p margin="0" textStyle="control" color="text.dimmed">
              {`${item.group.hits.length} of ${item.group.total} ${
                SCOPE_LABELS[item.group.scope].toLowerCase()
              } are shown here. Show all of them in their own scope, or press Tab to switch scopes.`}
            </styled.p>
          )}
          {actions.length > 0 && (
            <ActionRow ref={actionsRef} role="toolbar" aria-label="Actions" onKeyDown={onActionsKeyDown}>
              {actions.map((action, i) => (
                <ActionButton
                  key={action.label}
                  type="button"
                  variant={i === 0 ? 'accent' : 'default'}
                  boxShadow={i > 0 ? '[inset 0 0 0 1px {colors.border.default}]' : undefined}
                  size="md"
                  tabIndex={-1}
                  onClick={() => action.run()}
                >
                  {action.label}
                  <Kbd data-on-accent={i === 0 || undefined}>{action.keys}</Kbd>
                </ActionButton>
              ))}
            </ActionRow>
          )}
        </Preview>
      </Body>

      <Footer>
        <span>
          <Kbd>↑</Kbd> <Kbd>↓</Kbd> Move
        </span>
        {actions[0] && (
          <span>
            <Kbd>↵</Kbd> {actions[0].label}
          </span>
        )}
        <span>
          <Kbd>→</Kbd> Actions
        </span>
        <span>
          <Kbd>Tab</Kbd> Scope
        </span>
        <styled.span flex="1" />
        <span>
          <Kbd>Esc</Kbd> Close
        </span>
      </Footer>
    </Dialog>
  )
}

type ListRow =
  | { readonly type: 'title'; readonly group: SearchGroup }
  | { readonly type: 'hit'; readonly hit: SearchHit; readonly index: number }
  /** At the end of a group that shows only some of its hits */
  | { readonly type: 'more'; readonly group: SearchGroup; readonly index: number }

/** The rows of the results: the title of each group, its hits, and a row to show all of it if cut */
function listRows(groups: ReadonlyArray<SearchGroup>): ListRow[] {
  const rows: ListRow[] = []
  let index = 0
  for (const group of groups) {
    rows.push({ type: 'title', group })
    for (const hit of group.hits) {
      rows.push({ type: 'hit', hit, index: index++ })
    }
    if (group.hits.length < group.total) {
      rows.push({ type: 'more', group, index: index++ })
    }
  }
  return rows
}

const TITLE_HEIGHT = 30
const HIT_HEIGHT = 44

/**
 * The results, with the titles of their groups, in a scroll area: only the rows in sight (and a few more)
 * are rendered. The focus stays in the search field, the active row is scrolled into sight.
 */
function ResultList({ rows, total, active, query, onHover, onPick, empty }: {
  rows: ReadonlyArray<ListRow>
  /** How many rows ↑ ↓ go through */
  total: number
  /** Index of the active row, -1 if none */
  active: number
  query: string
  onHover: (index: number) => void
  onPick: (index: number) => void
  empty: string
}) {
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null)
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => viewport,
    estimateSize: i => rows[i]?.type === 'title' ? TITLE_HEIGHT : HIT_HEIGHT,
    getItemKey: i => {
      const row = rows[i]
      switch (row?.type) {
        case undefined:
          return i
        case 'title':
          return `title:${row.group.scope}`
        case 'more':
          return `more:${row.group.scope}`
        case 'hit':
          return `${row.hit.type}:${row.hit.id}`
      }
    },
    paddingStart: 6,
    paddingEnd: 12,
    overscan: 8,
  })

  // new results start from the top
  useEffect(() => {
    virtualizer.scrollToOffset(0)
  }, [rows, virtualizer])

  // the active row stays in sight (the first one with the title of its group)
  const activeRow = rows.findIndex(r => r.type !== 'title' && r.index === active)
  useEffect(() => {
    if (activeRow === 1) {
      virtualizer.scrollToOffset(0)
    } else if (activeRow > 0) {
      virtualizer.scrollToIndex(activeRow, { align: 'auto' })
    }
  }, [activeRow, virtualizer])

  return (
    <ScrollArea
      viewportRef={setViewport}
      scrollbars="y"
      type="hover"
      overscrollBehavior="contain"
      className={resultsClass}
    >
      {rows.length === 0 && <styled.p margin="0" padding="4" textStyle="control" color="text.dimmed">{empty}</styled.p>}
      <div
        id="likec4-search-results"
        role="listbox"
        aria-label="Results"
        style={{ height: virtualizer.getTotalSize(), position: 'relative' }}
      >
        {virtualizer.getVirtualItems().map(item => {
          const row = rows[item.index]
          if (!row) {
            return null
          }
          return (
            <VirtualRow
              key={item.key}
              data-index={item.index}
              ref={virtualizer.measureElement}
              style={{ transform: `translateY(${item.start}px)` }}
            >
              {row.type === 'title'
                ? (
                  <GroupTitle aria-hidden="true">
                    <span>{SCOPE_LABELS[row.group.scope]}</span>
                    <styled.span fontVariantNumeric="tabular-nums">
                      {row.group.hits.length < row.group.total
                        ? `${row.group.hits.length} of ${row.group.total}`
                        : row.group.total}
                    </styled.span>
                  </GroupTitle>
                )
                : row.type === 'more'
                ? (
                  <MoreRow
                    group={row.group}
                    index={row.index}
                    setSize={total}
                    selected={row.index === active}
                    onHover={() => onHover(row.index)}
                    onPick={() => onPick(row.index)}
                  />
                )
                : (
                  <HitRow
                    hit={row.hit}
                    index={row.index}
                    setSize={total}
                    query={query}
                    selected={row.index === active}
                    onHover={() => onHover(row.index)}
                    onPick={() => onPick(row.index)}
                  />
                )}
            </VirtualRow>
          )
        })}
      </div>
    </ScrollArea>
  )
}

/** A filter as the field shows it: its prefix dimmed, `kind:` app, `owner:` checkout */
function FilterLabel({ filter }: { filter: SearchFilter }) {
  const [prefix, name] = (() => {
    switch (filter.type) {
      case 'tag':
        return ['#', filter.tag]
      case 'kind':
        return ['kind: ', filter.kind]
      case 'metadata':
        return [`${filter.key}: `, filter.value]
    }
  })()
  return (
    <>
      <styled.span color="text.dimmed">{prefix}</styled.span>
      {name}
    </>
  )
}

function Highlighted({ text, query }: { text: string; query: string }) {
  const parts = splitMatch(text, query)
  if (!parts) {
    return <>{text}</>
  }
  return (
    <>
      {parts[0]}
      <Mark>{parts[1]}</Mark>
      {parts[2]}
    </>
  )
}

/** The row at the end of a cut group: it switches to the scope of the group */
function MoreRow({ group, index, setSize, selected, onHover, onPick }: {
  group: SearchGroup
  index: number
  setSize: number
  selected: boolean
  onHover: () => void
  onPick: () => void
}) {
  return (
    <Row
      id={hitDomId(index)}
      role="option"
      aria-selected={selected}
      aria-setsize={setSize}
      aria-posinset={index + 1}
      data-selected={selected || undefined}
      onMouseDown={e => e.preventDefault()}
      onMouseMove={selected ? undefined : onHover}
      onClick={onPick}
    >
      <styled.span display="inline-flex" flex="none" width="[16px]" justifyContent="center" color="text.dimmed">
        <IconArrowRight size={16} stroke={1.5} aria-hidden="true" />
      </styled.span>
      <styled.span flex="1" minWidth="0" textStyle="control" color="text.dimmed" truncate>
        Show all {group.total} {SCOPE_LABELS[group.scope].toLowerCase()}
      </styled.span>
      {selected && <Kbd>↵</Kbd>}
    </Row>
  )
}

function HitRow({ hit, index, setSize, query, selected, onHover, onPick }: {
  hit: SearchHit
  index: number
  /** All the hits: only some are rendered */
  setSize: number
  query: string
  selected: boolean
  onHover: () => void
  onPick: () => void
}) {
  const model = useProjectModel()
  const styles = useLikeC4Styles()
  const icon = (() => {
    switch (hit.type) {
      case 'element': {
        const element = model.findElement(hit.id)
        return <Square style={{ backgroundColor: element ? styles.colors(element.color).elements.fill : undefined }} />
      }
      case 'view': {
        const view = model.findView(hit.id)
        return view ? <ViewIcon view={view} colored size={16} /> : null
      }
      case 'relationship':
        return (
          <styled.span display="inline-flex" color="text.dimmed">
            <IconArrowRight size={16} stroke={1.5} />
          </styled.span>
        )
    }
  })()
  const [title, caption] = (() => {
    switch (hit.type) {
      case 'element':
        return [hit.title, hit.path.length > 0 ? hit.path.join(' / ') : hit.kind]
      case 'view':
        return [viewTitle(hit.title), hit.folder.length > 0 ? hit.folder.join(' / ') : `${hit.viewType} view`]
      case 'relationship':
        return hit.title
          ? [hit.title, `${hit.source.title} → ${hit.target.title}`]
          : [`${hit.source.title} → ${hit.target.title}`, hit.technology]
    }
  })()
  return (
    <Row
      id={hitDomId(index)}
      role="option"
      aria-selected={selected}
      aria-setsize={setSize}
      aria-posinset={index + 1}
      data-selected={selected || undefined}
      // the focus stays in the search field
      onMouseDown={e => e.preventDefault()}
      onMouseMove={selected ? undefined : onHover}
      onClick={onPick}
    >
      <styled.span display="inline-flex" flex="none" width="[16px]" justifyContent="center">{icon}</styled.span>
      <styled.span display="flex" flexDirection="column" minWidth="0" flex="1">
        <styled.span textStyle="control" fontWeight="medium" color="text" truncate>
          <Highlighted text={title} query={query} />
        </styled.span>
        {caption && <styled.span textStyle="caption" color="text.dimmed" truncate>{caption}</styled.span>}
      </styled.span>
      {selected && <Kbd>↵</Kbd>}
    </Row>
  )
}

/**
 * What the active hit is, in short: the inspector has the rest
 */
function HitPreview({ hit }: { hit: SearchHit }) {
  const model = useProjectModel()
  const styles = useLikeC4Styles()
  switch (hit.type) {
    case 'element': {
      const element = model.findElement(hit.id)
      return (
        <div>
          <styled.div display="flex" alignItems="center" gap="3">
            <BigSquare
              style={{ backgroundColor: element ? styles.colors(element.color).elements.fill : undefined }}
            />
            <styled.h2 margin="0" textStyle="sectionTitle" color="text.heading" overflowWrap="anywhere">
              {hit.title}
            </styled.h2>
          </styled.div>
          <styled.div textStyle="caption" color="text.dimmed" marginTop="1">
            {hit.kind} · <styled.span fontFamily="mono">{hit.id}</styled.span>
          </styled.div>
          {hit.tags.length > 0 && <Tags tags={hit.tags} />}
          {hit.summary && <PreviewText>{hit.summary}</PreviewText>}
        </div>
      )
    }
    case 'view': {
      const view = model.findView(hit.id)
      return (
        <div>
          <styled.div display="flex" alignItems="center" gap="3">
            {view && <ViewIcon view={view} colored size={24} />}
            <styled.h2 margin="0" textStyle="sectionTitle" color="text.heading" overflowWrap="anywhere">
              {viewTitle(hit.title)}
            </styled.h2>
          </styled.div>
          <styled.div textStyle="caption" color="text.dimmed" marginTop="1">
            {[`${hit.viewType} view`, ...hit.folder].join(' · ')}
          </styled.div>
          {hit.tags.length > 0 && <Tags tags={hit.tags} />}
          {hit.description && <PreviewText>{hit.description}</PreviewText>}
        </div>
      )
    }
    case 'relationship': {
      const fill = (fqn: Fqn) => {
        const element = model.findElement(fqn)
        return element ? styles.colors(element.color).elements.fill : undefined
      }
      return (
        <div>
          <styled.div textStyle="caption" color="text.dimmed">Relationship</styled.div>
          <styled.h2
            margin="0"
            marginTop="1"
            textStyle="sectionTitle"
            color="text.heading"
            display="flex"
            flexWrap="wrap"
            alignItems="center"
            gap="2">
            <Square style={{ backgroundColor: fill(hit.source.id) }} />
            {hit.source.title}
            <styled.span color="text.dimmed" display="inline-flex" aria-label="to">
              <IconArrowRight size={16} stroke={1.5} aria-hidden="true" />
            </styled.span>
            <Square style={{ backgroundColor: fill(hit.target.id) }} />
            {hit.target.title}
          </styled.h2>
          {(hit.title || hit.technology) && (
            <PreviewText>
              {[hit.title, hit.technology].filter(Boolean).join(' · ')}
            </PreviewText>
          )}
          {hit.tags.length > 0 && <Tags tags={hit.tags} />}
        </div>
      )
    }
  }
}

function Tags({ tags }: { tags: ReadonlyArray<string> }) {
  return (
    <styled.ul
      aria-label="Tags"
      listStyle="none"
      margin="0"
      marginTop="3"
      padding="0"
      display="flex"
      flexWrap="wrap"
      gap="1.5">
      {tags.map(tag => (
        <styled.li key={tag} layerStyle="surface.sunken" textStyle="caption" paddingInline="1.5" borderRadius="sm">
          #{tag}
        </styled.li>
      ))}
    </styled.ul>
  )
}

const Dialog = styled('dialog', {
  base: {
    layerStyle: 'surface.popover',
    position: 'fixed',
    insetBlockStart: '[84px]',
    marginInline: 'auto',
    marginBlock: '0',
    padding: '0',
    width: '[min(960px, calc(100vw - 32px))]',
    maxWidth: 'none',
    height: '[min(600px, calc(100dvh - 120px))]',
    maxHeight: 'none',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    color: 'text',
    // in the top layer, but inside the shell grid, which lets the pointer through to the diagram
    pointerEvents: 'auto',
    // the diagram recedes behind it instead
    '&::backdrop': { backgroundColor: 'transparent' },
  },
})

const Header = styled('div', {
  base: {
    display: 'flex',
    alignItems: 'center',
    gap: '2.5',
    flex: 'none',
    minHeight: '[52px]',
    paddingInline: '3.5',
    borderBottom: '[1px solid {colors.border.subtle}]',
  },
})

const Field = styled('div', {
  base: {
    flex: '1',
    minWidth: '0',
    display: 'flex',
    alignItems: 'center',
  },
})

/** The applied filters, under the field: each chip removes its filter */
const FilterRow = styled('div', {
  base: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '1.5',
    flex: 'none',
    paddingBlock: '1.5',
    paddingInline: '2.5',
    borderBottom: '[1px solid {colors.border.subtle}]',
  },
})

const FilterChip = styled('button', {
  base: unstyledButton.raw({
    display: 'inline-flex',
    alignItems: 'center',
    gap: '1.5',
    height: '[24px]',
    paddingInlineStart: '2',
    paddingInlineEnd: '1.5',
    borderRadius: '[999px]',
    textStyle: 'caption',
    color: 'text',
    backgroundColor: 'surface.selected',
    boxShadow: '[inset 0 0 0 1px {colors.border.default}]',
    cursor: 'pointer',
    '& > svg': { color: 'text.dimmed' },
    _hover: { '& > svg': { color: 'text' } },
    _focusVisible: { outline: '[2px solid {colors.border.focus}]', outlineOffset: '[1px]' },
  }),
})

const ClearFilters = styled('button', {
  base: unstyledButton.raw({
    height: '[24px]',
    paddingInline: '2',
    borderRadius: 'sm',
    textStyle: 'caption',
    color: 'text.dimmed',
    cursor: 'pointer',
    _hover: { color: 'text', backgroundColor: 'control.hover' },
    _focusVisible: { outline: '[2px solid {colors.border.focus}]', outlineOffset: '[1px]' },
  }),
})

const SearchInput = styled('input', {
  base: {
    flex: '1',
    minWidth: '0',
    height: '[32px]',
    border: 'none',
    outline: 'none',
    background: 'transparent',
    color: 'text',
    fontSize: '[16px]',
    _placeholder: { color: 'text.dimmed' },
  },
})

const Scopes = styled('div', {
  base: {
    display: 'flex',
    flex: 'none',
    padding: '0.5',
    gap: '0.5',
    borderRadius: 'sm',
    backgroundColor: 'surface.sunken',
  },
})

const ScopeButton = styled('button', {
  base: {
    textStyle: 'caption',
    fontWeight: 'medium',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '1.5',
    height: '[24px]',
    paddingInline: '2',
    border: 'none',
    borderRadius: 'xs',
    background: 'transparent',
    color: 'control.text',
    cursor: 'pointer',
    _hover: { color: 'control.text.hover' },
    '&[aria-selected=true]': { backgroundColor: 'surface.popover', color: 'text', boxShadow: 'xs' },
  },
})

const Body = styled('div', {
  base: {
    flex: '1',
    minHeight: '0',
    display: 'flex',
  },
})

const resultsClass = css({
  width: '[420px]',
  flex: 'none',
  height: 'full',
  borderInlineEnd: '[1px solid {colors.border.subtle}]',
})

const VirtualRow = styled('div', {
  base: {
    position: 'absolute',
    insetBlockStart: '0',
    insetInline: '1.5',
  },
})

const GroupTitle = styled('div', {
  base: {
    textStyle: 'caption',
    color: 'text.dimmed',
    display: 'flex',
    justifyContent: 'space-between',
    paddingInline: '2.5',
    paddingBlockStart: '2.5',
    paddingBlockEnd: '1',
  },
})

const Row = styled('div', {
  base: {
    display: 'flex',
    alignItems: 'center',
    gap: '2.5',
    minHeight: '[40px]',
    paddingInline: '2.5',
    paddingBlock: '1',
    borderRadius: 'sm',
    cursor: 'pointer',
    '&[data-selected]': { backgroundColor: 'surface.selected' },
  },
})

const Mark = styled('mark', {
  base: {
    backgroundColor: 'accent.light',
    color: 'inherit',
    borderRadius: '[2px]',
  },
})

const Square = styled('span', {
  base: {
    display: 'inline-block',
    flex: 'none',
    width: '[12px]',
    height: '[12px]',
    borderRadius: '[3px]',
  },
})

const BigSquare = styled('span', {
  base: {
    display: 'inline-block',
    flex: 'none',
    width: '[28px]',
    height: '[28px]',
    borderRadius: 'sm',
  },
})

const Preview = styled('div', {
  base: {
    flex: '1',
    minWidth: '0',
    overflowY: 'auto',
    overscrollBehavior: 'contain',
    paddingBlock: '5',
    paddingInline: '6',
    display: 'flex',
    flexDirection: 'column',
  },
})

const PreviewText = styled('p', {
  base: {
    margin: '0',
    marginTop: '3',
    textStyle: 'body',
    whiteSpace: 'pre-line',
  },
})

const ActionRow = styled('div', {
  base: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '1.5',
    marginTop: '5',
  },
})

/** The actions: the first is the accent one, the others are outlined */
const ActionButton = styled('button', button)

const Kbd = styled('kbd', {
  base: {
    fontFamily: 'mono',
    fontSize: '[11px]',
    lineHeight: '[16px]',
    paddingInline: '1',
    borderRadius: 'xs',
    boxShadow: '[inset 0 0 0 1px {colors.border.default}]',
    color: 'text.dimmed',
    '&[data-on-accent]': { color: 'inherit', boxShadow: '[inset 0 0 0 1px currentColor]', opacity: '0.8' },
  },
})

const Footer = styled('div', {
  base: {
    display: 'flex',
    alignItems: 'center',
    gap: '3.5',
    flex: 'none',
    height: '[36px]',
    paddingInline: '3.5',
    borderTop: '[1px solid {colors.border.subtle}]',
    textStyle: 'caption',
    color: 'text.dimmed',
  },
})
