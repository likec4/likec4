import { type Facet, type SearchFilter, filterToken } from './model-search'

/** A filter of the model as a chip of the quick filters */
export interface QuickFilterChip {
  readonly facet: Facet
  /** The filter as the text writes it (`#tag`, `kind:name`, `meta:key=value`): the key of the chip */
  readonly token: string
  /** It is one of the picked filters: the chip is pressed */
  readonly applied: boolean
}

/** The filters of one type, as a group of the quick filters */
export interface QuickFilterGroup {
  readonly type: SearchFilter['type']
  /** The title of the group */
  readonly label: string
  /** What its filters are, in a sentence: "All tags", "Clear kinds" */
  readonly plural: string
  /** Every filter of the type, the most used first */
  readonly chips: ReadonlyArray<QuickFilterChip>
  /**
   * The applied chips, in the order of the group: pinned before its row, out of its scroll,
   * and in sight while the group is collapsed too
   */
  readonly pinned: ReadonlyArray<QuickFilterChip>
  /** The chips of the row: the most used of those that are not applied */
  readonly shown: ReadonlyArray<QuickFilterChip>
}

/** The groups of the quick filters, in the order they are shown */
export const QUICK_FILTER_GROUPS: ReadonlyArray<Pick<QuickFilterGroup, 'type' | 'label' | 'plural'>> = [
  { type: 'tag', label: 'Tags', plural: 'tags' },
  { type: 'kind', label: 'Kind', plural: 'kinds' },
  { type: 'metadata', label: 'Metadata', plural: 'metadata' },
]

/** How many chips the row of a group has at most (its list has all of them); the pinned ones are not in the row */
export const QUICK_FILTERS_LIMIT = 30

/**
 * The filters of the model as the quick filters show them: by their type, the most used first.
 * A type the model has nothing of has no group
 */
export function quickFilterGroups(
  facets: ReadonlyArray<Facet>,
  applied: ReadonlyArray<SearchFilter>,
): QuickFilterGroup[] {
  const appliedTokens = new Set(applied.map(filterToken))
  const groups: QuickFilterGroup[] = []
  for (const { type, label, plural } of QUICK_FILTER_GROUPS) {
    const chips = facets
      .filter(facet => facet.filter.type === type)
      .map((facet): QuickFilterChip => {
        const token = filterToken(facet.filter)
        return { facet, token, applied: appliedTokens.has(token) }
      })
    if (chips.length > 0) {
      groups.push({
        type,
        label,
        plural,
        chips,
        pinned: chips.filter(chip => chip.applied),
        shown: chips.filter(chip => !chip.applied).slice(0, QUICK_FILTERS_LIMIT),
      })
    }
  }
  return groups
}
