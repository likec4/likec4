import { styled } from '@likec4/styles/jsx'
import { useStore } from '@nanostores/react'
import { IconSearch } from '@tabler/icons-react'
import { m } from 'motion/react'
import { type ComponentProps, useEffect, useRef, useState } from 'react'
import { useProjectModel } from '../../hooks'
import { selectDockShell, useShellSelector } from '../state/ctx'
import { useEscape } from '../state/useEscape'
import { HitActions } from './HitActions'
import { GROUP_HITS, hitDomId } from './list-rows'
import {
  SEARCH_SCOPES,
} from './model-search'
import { QuickFilters } from './QuickFilters'
import { ResultList } from './ResultList'
import { ScopeTabs } from './ScopeTabs'
import { useSearchStore } from './search-store'
import { SearchField } from './SearchField'
import { SearchFooter } from './SearchFooter'
import { SearchPreview } from './SearchPreview'
import { type Action, useHitActions } from './useHitActions'

/**
 * What the diagram asked the search for (a tag clicked); empty when it opens as it was left
 */
const selectSearchRequest = selectDockShell(dock => dock.search ? dock.searchRequest : '')

/**
 * @param onClose closes the search. Its store keeps it as it is left; Escape cancels it, and it is forgotten
 */
export function SearchDialog({ onClose }: { onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const actionsRef = useRef<HTMLDivElement>(null)
  const previewRef = useRef<HTMLDivElement>(null)
  const model = useProjectModel()
  // the search of this model, as it was left: what is typed, the filters, the scope, and what they find
  const store = useSearchStore()
  // opens with what the diagram asked for (a tag clicked), as a chip if it is a filter of the model
  const request = useShellSelector(selectSearchRequest)
  useState(() => {
    if (request !== '') {
      store.ask(request)
    }
  })
  const index = useStore(store.$index)
  const query = useStore(store.$text)
  // the text the hits are of: the search follows the typing
  const searchedQuery = useStore(store.$searchedText)
  const filters = useStore(store.$filters)
  const scope = useStore(store.$scope)
  const counts = useStore(store.$counts)
  const rows = useStore(store.$rows)
  // what ↑ ↓ go through, and which of them the keys act on
  const items = useStore(store.$items)
  const activeIndex = useStore(store.$active)
  const item = items[activeIndex] ?? null
  const current = item?.type === 'hit' ? item.hit : null
  const hitActions = useHitActions(model, current, onClose)
  const actions: Action[] = item?.type === 'more'
    ? [{
      label: `Show all ${item.group.total} ${GROUP_HITS[item.group.scope]}`,
      keys: '↵',
      // as Tab to its scope, on the first of those that were not shown
      run: () => store.showAll(item.group.scope),
    }]
    : hitActions

  // the search as it was left comes back selected: typing starts a new one, an arrow edits it
  useEffect(() => {
    if (query !== '' && request === '') {
      inputRef.current?.select()
    }
  }, [])

  // Escape cancels it: the search is forgotten
  const cancel = () => {
    store.reset()
    onClose()
  }
  useEscape(true, cancel)

  // modal: the rest of the page is inert, focus stays in it
  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) {
      dialog.showModal()
    }
    return () => dialog?.close()
  }, [])

  const moveScope = (delta: 1 | -1) => {
    const next = (SEARCH_SCOPES.indexOf(scope) + delta + SEARCH_SCOPES.length) % SEARCH_SCOPES.length
    store.setScope(SEARCH_SCOPES[next] ?? 'all')
  }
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
      // asked to close by other means than the key (the back gesture)
      onCancel={e => {
        e.preventDefault()
        cancel()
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
            deferredQuery={searchedQuery}
            filters={filters}
            activeDescendant={item ? hitDomId(activeIndex) : undefined}
            onQueryChange={store.setText}
            onAddFilter={store.addFilter}
            onRemoveFilter={store.removeFilter}
            onMove={store.move}
            onMoveScope={moveScope}
            onRun={run}
            onFocusActions={focusActions}
          />
          <ScopeTabs scope={scope} counts={counts} onChange={store.setScope} />
        </Header>

        <QuickFilters
          facets={index.facets}
          filters={filters}
          onToggle={store.toggleFilter}
          onClear={store.clearFiltersOf}
        />

        <Body>
          <ResultList
            rows={rows}
            total={items.length}
            active={activeIndex}
            query={searchedQuery}
            aimAt={previewRef}
            onHover={store.setActive}
            // the pointer made it the active one already: its first action
            onPick={i => i === activeIndex ? run(0) : store.setActive(i)}
            empty={query.trim() === '' && filters.length === 0
              ? 'Nothing to show here.'
              : query.trim() === ''
              ? 'Nothing has all these filters. Remove one with Backspace.'
              : `Nothing matches “${query.trim()}”. Try another word, or another scope with Tab.`}
          />

          <SearchPreview
            ref={previewRef}
            item={item}
            actions={
              <HitActions
                ref={actionsRef}
                actions={actions}
                onLeave={() => inputRef.current?.focus()}
                onMove={store.move} />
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
