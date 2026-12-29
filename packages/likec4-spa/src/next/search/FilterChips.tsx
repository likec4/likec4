import { styled } from '@likec4/styles/jsx'
import { unstyledButton } from '@likec4/styles/patterns'
import { IconX } from '@tabler/icons-react'
import { FilterLabel } from './FilterLabel'
import { type SearchFilter, filterToken } from './model-search'

/**
 * The applied filters, under the field: each chip removes its filter. The focus stays in the search field
 */
export function FilterChips({ filters, onRemove, onClear }: {
  filters: ReadonlyArray<SearchFilter>
  onRemove: (filter: SearchFilter) => void
  onClear: () => void
}) {
  if (filters.length === 0) {
    return null
  }
  return (
    <FilterRow role="group" aria-label="Filters">
      {filters.map(filter => (
        <FilterChip
          key={filterToken(filter)}
          type="button"
          tabIndex={-1}
          aria-label={`Remove ${filterToken(filter)}`}
          title="Remove"
          onMouseDown={e => e.preventDefault()}
          onClick={() => onRemove(filter)}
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
        onClick={onClear}
      >
        Clear
      </ClearFilters>
    </FilterRow>
  )
}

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
    _hover: { backgroundColor: 'control.hover', color: 'control.text.hover' },
    _focusVisible: { outline: '[2px solid {colors.border.focus}]', outlineOffset: '[1px]' },
  }),
})
