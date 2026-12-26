import type { LastSearch } from '../state/dock'
import { styled } from '@likec4/styles/jsx'
import { unstyledButton } from '@likec4/styles/patterns'
import { Combobox, Kbd, ScrollArea, useCombobox } from '@mantine/core'
import { IconSearch, IconX } from '@tabler/icons-react'
import { m } from 'motion/react'
import { type ComponentProps, useDeferredValue, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { useProjectModel } from '../../hooks'
import { selectDockShell, useShellSelector } from '../state/ctx'
import { RecipeButton } from '../ui/buttons'
import { HitPreview } from './HitPreview'
import { hitDomId, listRows, SCOPE_LABELS } from './list-rows'
import {
  type SearchFilter,
  type SearchScope,
  createModelSearchIndex,
  filterToken,
  queryFromRequest,
  SEARCH_SCOPES,
  searchModel,
  suggestFilters,
  typedFilterToken,
} from './model-search'
import { ResultList } from './ResultList'
import { type Action, useHitActions } from './useHitActions'

const KEY_SHORTCUTS: Record<Action['keys'], string> = {
  '↵': 'Enter',
  '⌘↵': 'Meta+Enter',
  '⌥↵': 'Alt+Enter',
}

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

  // The filter typed at the end of the text has suggestions, until Escape dismisses them
  const typedToken = typedFilterToken(deferredQuery)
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
  const hitActions = useHitActions(current, onClose)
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
      case e.key === 'ArrowDown': {
        e.preventDefault()
        move(1)
        break
      }
      case e.key === 'ArrowUp': {
        e.preventDefault()
        move(-1)
        break
      }
      case e.key === 'Tab': {
        e.preventDefault()
        const at = SEARCH_SCOPES.indexOf(scope)
        const next = (at + (e.shiftKey ? -1 : 1) + SEARCH_SCOPES.length) % SEARCH_SCOPES.length
        changeScope(SEARCH_SCOPES[next] ?? 'all')
        break
      }
      case e.key === 'Enter': {
        e.preventDefault()
        run(e.metaKey || e.ctrlKey ? 1 : e.altKey ? 2 : 0)
        break
      }
      // to the actions of the hit; the caret moves in the text until its end
      // the actions are in the preview, hidden in a narrow window
      case e.key === 'ArrowRight' && atEnd && actions.length > 0 && actionsRef.current?.offsetParent != null:
        e.preventDefault()
        actionsRef.current?.querySelector<HTMLButtonElement>('button')?.focus()
        break
    }
  }

  const onActionsKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const buttons = [...(actionsRef.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])]
    const at = buttons.findIndex(b => b === document.activeElement)
    switch (e.key) {
      case 'ArrowRight': {
        e.preventDefault()
        buttons[Math.min(at + 1, buttons.length - 1)]?.focus()
        break
      }
      case 'ArrowLeft': {
        e.preventDefault()
        if (at <= 0) {
          inputRef.current?.focus()
        } else {
          buttons[at - 1]?.focus()
        }
        break
      }
      // back to the list
      case 'ArrowUp':
      case 'ArrowDown': {
        e.preventDefault()
        inputRef.current?.focus()
        move(e.key === 'ArrowDown' ? 1 : -1)
        break
      }
    }
  }

  const actionRow = actions.length > 0 && (
    <ActionRow ref={actionsRef} role="toolbar" aria-label="Actions" onKeyDown={onActionsKeyDown}>
      {actions.map((action, i) => (
        <RecipeButton
          key={action.label}
          type="button"
          variant={i === 0 ? 'accent' : 'outline'}
          size="md"
          tabIndex={-1}
          // the keys are in the footer and in the tooltip
          title={`${action.label} (${action.keys})`}
          aria-keyshortcuts={KEY_SHORTCUTS[action.keys]}
          onClick={() => action.run()}
        >
          {action.label}
        </RecipeButton>
      ))}
    </ActionRow>
  )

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

          {/* the active option is announced already: the preview is not a live region */}
          <Preview>
            {current && <HitPreview hit={current} actions={actionRow} onClose={onClose} />}
            {item?.type === 'more' && (
              <>
                <styled.p margin="0" textStyle="control" color="text.dimmed">
                  {`${item.group.hits.length} of ${item.group.total} ${
                    SCOPE_LABELS[item.group.scope].toLowerCase()
                  } are shown here. Show all of them in their own scope, or press Tab to switch scopes.`}
                </styled.p>
                {actionRow}
              </>
            )}
          </Preview>
        </Body>

        <Footer>
          <span>
            <Kbd size="xs">↑</Kbd> <Kbd size="xs">↓</Kbd> Move
          </span>
          {actions[0] && (
            <span>
              <Kbd size="xs">↵</Kbd> {actions[0].label}
            </span>
          )}
          {actions[1] && (
            <styled.span hideBelow="sm">
              <Kbd size="xs">⌘↵</Kbd> {actions[1].label}
            </styled.span>
          )}
          <styled.span hideBelow="sm">
            <Kbd size="xs">→</Kbd> Actions
          </styled.span>
          <styled.span hideBelow="sm">
            <Kbd size="xs">Tab</Kbd> Scope
          </styled.span>
          <styled.span flex="1" />
          <span>
            <Kbd size="xs">Esc</Kbd> Close
          </span>
        </Footer>
      </Surface>
    </Dialog>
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

const Field = styled('div', {
  base: {
    flex: '1',
    minWidth: '0',
    smDown: { flexBasis: '[calc(100% - 40px)]' },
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
    smDown: { maxWidth: 'full', overflowX: 'auto' },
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
    smDown: { display: 'none' },
  },
})

const ActionRow = styled('div', {
  base: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '1.5',
    marginTop: '4',
    marginBottom: '5',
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
    '& > span': { whiteSpace: 'nowrap' },
  },
})
