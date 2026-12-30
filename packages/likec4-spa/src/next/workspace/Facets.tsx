import { styled } from '@likec4/styles/jsx'
import { unstyledButton } from '@likec4/styles/patterns'
import { Dot } from './ColorValue'
import { type HomeFilter, buildHomeFacets, isFiltered } from './home-data'
import { themeFill } from './theme-fill'

/**
 * Chips of the `colorBy` values and of the areas, when the projects overview has them
 */
export function Facets({ facets, filter, onChange }: {
  facets: ReturnType<typeof buildHomeFacets>
  filter: HomeFilter
  onChange: (filter: HomeFilter) => void
}) {
  if (!facets.colorBy && facets.areas.length === 0) {
    return null
  }
  const toggle = (list: ReadonlyArray<string>, value: string) =>
    list.includes(value) ? list.filter(v => v !== value) : [...list, value]
  return (
    <FacetsBar role="toolbar" aria-label="Filters">
      {facets.colorBy && (
        <FacetGroup role="group" aria-label={facets.colorBy.title}>
          <FacetLabel aria-hidden>{facets.colorBy.title}</FacetLabel>
          {facets.colorBy.entries.map(entry => (
            <Chip
              key={entry.value}
              type="button"
              aria-pressed={filter.colorValues.includes(entry.value)}
              onClick={() => onChange({ ...filter, colorValues: toggle(filter.colorValues, entry.value) })}
            >
              <Dot style={{ background: themeFill(entry.color) }} />
              {entry.value}
              <ChipCount>{entry.count}</ChipCount>
            </Chip>
          ))}
        </FacetGroup>
      )}
      {facets.areas.length > 0 && (
        <FacetGroup role="group" aria-label="Area">
          <FacetLabel aria-hidden>Area</FacetLabel>
          {facets.areas.map(area => (
            <Chip
              key={area.name}
              type="button"
              aria-pressed={filter.areas.includes(area.name)}
              onClick={() => onChange({ ...filter, areas: toggle(filter.areas, area.name) })}
            >
              {area.name}
              <ChipCount>{area.count}</ChipCount>
            </Chip>
          ))}
        </FacetGroup>
      )}
      {isFiltered(filter) && (
        <ClearButton type="button" onClick={() => onChange({ ...filter, colorValues: [], areas: [] })}>
          Clear filters
        </ClearButton>
      )}
    </FacetsBar>
  )
}

const FacetsBar = styled('div', {
  base: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '[6px 16px]',
    marginTop: '3.5',
  },
})

const FacetGroup = styled('div', {
  base: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '1.5',
  },
})

const FacetLabel = styled('span', {
  base: {
    textStyle: 'caption',
    marginInlineEnd: '0.5',
  },
})

const Chip = styled('button', {
  base: {
    layerStyle: 'button.outline',
    flex: 'none',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '1.5',
    height: '[26px]',
    paddingInline: '2.5',
    borderRadius: '[999px]',
    textStyle: 'control',
    fontWeight: 'medium',
    fontSize: 'xs',
    cursor: 'pointer',
  },
})

const ChipCount = styled('span', {
  base: {
    textStyle: 'count',
  },
})

const ClearButton = styled('button', {
  base: unstyledButton.raw({
    layerStyle: 'button.default',
    height: '[26px]',
    paddingInline: '2',
    borderRadius: 'sm',
    textStyle: 'control',
    fontWeight: 'medium',
    fontSize: 'xs',
    color: 'accent.light.text',
    cursor: 'pointer',
  }),
})
