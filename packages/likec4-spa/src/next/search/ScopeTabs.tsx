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
          <styled.span color="text.dimmed" fontVariantNumeric="tabular-nums">{counts[s]}</styled.span>
        </ScopeButton>
      ))}
    </Scopes>
  )
}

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
