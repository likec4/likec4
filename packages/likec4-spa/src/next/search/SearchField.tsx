import type { KeyboardEvent, Ref } from 'react'
import { styled } from '@likec4/styles/jsx'
import { Combobox, ScrollArea, useCombobox } from '@mantine/core'
import { useEffect, useMemo, useState } from 'react'
import { FilterLabel } from './FilterLabel'
import {
  type ModelSearchIndex,
  type SearchFilter,
  filterToken,
  suggestFilters,
  typedFilterToken,
} from './model-search'

/**
 * The search field, with suggestions for the filter typed at the end of its text. The focus stays in it,
 * so it has the keys of the whole search: the list, the scopes, the actions and the chips.
 */
export function SearchField({
  ref,
  index,
  query,
  deferredQuery,
  filters,
  activeDescendant,
  onQueryChange,
  onAddFilter,
  onRemoveFilter,
  onMove,
  onMoveScope,
  onRun,
  onFocusActions,
}: {
  ref: Ref<HTMLInputElement>
  index: ModelSearchIndex
  query: string
  /** The text the results are of, it may lag behind {@link query} */
  deferredQuery: string
  filters: ReadonlyArray<SearchFilter>
  /** Id of the active row of the results */
  activeDescendant: string | undefined
  onQueryChange: (query: string) => void
  /** A suggestion picked: the filter typed at the end of the text becomes a chip */
  onAddFilter: (filter: SearchFilter) => void
  onRemoveFilter: (filter: SearchFilter) => void
  /** Moves the active row, by ↑ ↓ */
  onMove: (delta: 1 | -1) => void
  /** Goes to the scope beside, by Tab */
  onMoveScope: (delta: 1 | -1) => void
  /** Runs an action of the active row by its index, by Enter */
  onRun: (action: number) => void
  /** Moves the focus to the actions, by →. False if there are none to focus */
  onFocusActions: () => boolean
}) {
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

  const onOptionSubmit = (token: string) => {
    const facet = suggestions.find(f => filterToken(f.filter) === token)
    if (facet) {
      onAddFilter(facet.filter)
    }
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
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
          onRemoveFilter(last)
        }
        break
      }
      case e.key === 'ArrowDown': {
        e.preventDefault()
        onMove(1)
        break
      }
      case e.key === 'ArrowUp': {
        e.preventDefault()
        onMove(-1)
        break
      }
      case e.key === 'Tab': {
        e.preventDefault()
        onMoveScope(e.shiftKey ? -1 : 1)
        break
      }
      case e.key === 'Enter': {
        e.preventDefault()
        onRun(e.metaKey || e.ctrlKey ? 1 : e.altKey ? 2 : 0)
        break
      }
      // to the actions of the hit; the caret moves in the text until its end
      case e.key === 'ArrowRight' && atEnd: {
        if (onFocusActions()) {
          e.preventDefault()
        }
        break
      }
    }
  }

  return (
    <Field>
      <Combobox
        store={combobox}
        withinPortal={false}
        position="bottom-start"
        offset={10}
        width={300}
        onOptionSubmit={onOptionSubmit}
      >
        {/* the combobox has the keys and the aria of its options only while they are open */}
        <Combobox.Target withKeyboardNavigation={suggesting} withAriaAttributes={suggesting}>
          <SearchInput
            ref={ref}
            autoFocus
            role="combobox"
            aria-label="Search elements, views and relationships"
            aria-expanded="true"
            aria-controls="likec4-search-results"
            aria-autocomplete="list"
            {...activeDescendant && { 'aria-activedescendant': activeDescendant }}
            placeholder={filters.length > 0 ? 'Search' : 'Search, or type #tag, kind:name, meta:key=value'}
            value={query}
            spellCheck={false}
            onChange={e => onQueryChange(e.target.value)}
            onKeyDown={onKeyDown}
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
  )
}

const Field = styled('div', {
  base: {
    flex: '1',
    minWidth: '0',
    smDown: { flexBasis: '[calc(100% - 40px)]' },
    display: 'flex',
    alignItems: 'center',
  },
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
