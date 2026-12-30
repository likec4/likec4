import { styled } from '@likec4/styles/jsx'
import { SCOPE_LABELS } from './list-rows'
import { type SearchScope, SEARCH_SCOPES } from './model-search'

/**
 * What the search looks in, with how many hits each scope has. The focus stays in the search field
 */
export function ScopeTabs({ scope, counts, onChange }: {
  scope: SearchScope
  counts: Record<SearchScope, number>
  onChange: (scope: SearchScope) => void
}) {
  return (
    <Scopes role="tablist" aria-label="Search in">
      {SEARCH_SCOPES.map(s => (
        <ScopeButton
          key={s}
          type="button"
          role="tab"
          tabIndex={-1}
          aria-selected={s === scope}
          onMouseDown={e => e.preventDefault()}
          onClick={() => onChange(s)}
        >
          {SCOPE_LABELS[s]}
          <span data-scope-counts>{counts[s]}</span>
        </ScopeButton>
      ))}
    </Scopes>
  )
}

const Scopes = styled('div', {
  base: {
    display: 'flex',
    flex: 'none',
    padding: '1',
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
    height: '[22px]',
    paddingInline: '2',
    border: 'none',
    borderRadius: '[calc(var(--radii-sm) - 1px)]',
    background: 'transparent',
    color: 'control.text',
    cursor: 'pointer',
    _hover: {
      backgroundColor: 'surface.sunken.hover',
      color: 'control.text.hover',
    },
    _selected: {
      // !important to override hover
      backgroundColor: 'surface.default!',
      color: 'text',
      boxShadow: 'xs',
    },
    '& [data-scope-counts]': {
      fontSize: 'tiny',
      color: 'text.dimmed',
      fontVariantNumeric: 'tabular-nums',
    },
  },
})
