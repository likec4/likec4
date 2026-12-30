import type { Facet, SearchFilter } from './model-search'
import { useEffect, useMemo, useState } from 'react'
import { type GroupChip, ChipGroup, ChipGroupBar } from '../ui/ChipGroup'
import { FilterLabel } from './FilterLabel'
import { type QuickFilterChip, quickFilterGroups } from './quick-filters'

type FilterType = SearchFilter['type']

/**
 * The filters of the model, under the field: its tags, kinds and metadata, the most used first, each a chip that
 * picks its filter and drops it again (see `ChipGroup`: the picked ones are pinned at the start of their group,
 * a group has a list of all its filters, and can be collapsed).
 * The focus stays in the search field, where the keys of the search work, and where the keys have the same filters:
 * `#tag`, `kind:name`, `meta:key=value`
 */
export function QuickFilters({ facets, filters, onToggle, onClear }: {
  /** The filters the model has, see `ModelSearchIndex.facets` */
  facets: ReadonlyArray<Facet>
  /** The picked ones: their chips are pressed */
  filters: ReadonlyArray<SearchFilter>
  onToggle: (filter: SearchFilter) => void
  /** Drops the picked filters of a group */
  onClear: (type: FilterType) => void
}) {
  const groups = useMemo(() => quickFilterGroups(facets, filters), [facets, filters])
  const [collapsed, setCollapsed] = useState<ReadonlyArray<FilterType>>([])
  // the group whose list of all filters is open, one at a time
  const [listOf, setListOf] = useState<FilterType | null>(null)

  // Escape closes the open list, not the search: the focus is in the search field, so the list does not see the key
  useEffect(() => {
    if (listOf === null) {
      return
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        setListOf(null)
      }
    }
    document.addEventListener('keydown', onKeyDown, true)
    return () => document.removeEventListener('keydown', onKeyDown, true)
  }, [listOf])

  if (groups.length === 0) {
    return null
  }
  return (
    <ChipGroupBar role="group" aria-label="Quick filters">
      {groups.map(group => (
        <ChipGroup
          key={group.type}
          label={group.label}
          plural={group.plural}
          pinned={group.pinned.map(asChip)}
          shown={group.shown.map(asChip)}
          all={group.chips.map(asChip)}
          collapsed={collapsed.includes(group.type)}
          listOpen={listOf === group.type}
          keepFocus
          onCollapse={() => {
            setCollapsed(was => was.includes(group.type) ? was.filter(t => t !== group.type) : [...was, group.type])
            setListOf(null)
          }}
          onListToggle={() => setListOf(was => was === group.type ? null : group.type)}
          onListClose={() => setListOf(was => was === group.type ? null : was)}
          onToggle={token => {
            const chip = group.chips.find(c => c.token === token)
            if (chip) {
              onToggle(chip.facet.filter)
            }
          }}
          onClear={() => onClear(group.type)}
        />
      ))}
    </ChipGroupBar>
  )
}

/** A filter as a chip of its group: a kind by its name alone, the group says what it is */
function asChip(chip: QuickFilterChip): GroupChip {
  const filter = chip.facet.filter
  return {
    key: chip.token,
    label: filter.type === 'kind' ? filter.kind : <FilterLabel filter={filter} />,
    count: chip.facet.count,
    pressed: chip.applied,
  }
}
