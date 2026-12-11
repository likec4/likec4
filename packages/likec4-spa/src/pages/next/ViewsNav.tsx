import type { ProjectId, ViewId } from '@likec4/core/types'
import { styled } from '@likec4/styles/jsx'
import { useMemo, useState } from 'react'
import { useProjectModel } from '../../hooks'
import { DockBody, RowLink, Section, SectionTitle } from './ui'

const GROUPS = [
  { type: 'element', title: 'Views' },
  { type: 'dynamic', title: 'Dynamic views' },
  { type: 'deployment', title: 'Deployment views' },
] as const

const FilterInput = styled('input', {
  base: {
    width: 'full',
    height: '[30px]',
    paddingInline: '2',
    borderRadius: 'sm',
    textStyle: 'control',
    color: 'text',
    backgroundColor: 'surface.field',
    border: 'none',
    outline: 'none',
    _placeholder: { color: 'text.subtle' },
    _hover: { backgroundColor: 'surface.field.hover' },
    _focusVisible: {
      outlineWidth: 'strong',
      outlineStyle: 'solid',
      outlineColor: 'border.focus',
      outlineOffset: '[-1px]',
    },
  },
})

/**
 * Left dock: the project's views, grouped by kind, with a filter.
 */
export function ViewsNav({
  currentViewId,
  projectId,
  onPick,
}: {
  currentViewId: ViewId
  projectId: ProjectId
  onPick: () => void
}) {
  const model = useProjectModel()
  const [query, setQuery] = useState('')

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase()
    const views = [...model.views()].filter(v =>
      q === '' || v.titleOrId.toLowerCase().includes(q) || v.id.toLowerCase().includes(q)
    )
    return GROUPS
      .map(g => ({ ...g, views: views.filter(v => v._type === g.type) }))
      .filter(g => g.views.length > 0)
  }, [model, query])

  return (
    <>
      <styled.div padding="2" borderBottomWidth="default" borderBottomStyle="solid" borderColor="border.subtle">
        <FilterInput
          type="search"
          value={query}
          onChange={e => setQuery(e.currentTarget.value)}
          placeholder="Filter views"
          aria-label="Filter views"
        />
      </styled.div>
      <DockBody as="nav" padding="2">
        {groups.map(group => (
          <Section key={group.type} marginBottom="3">
            <SectionTitle paddingInline="2" paddingBlock="1" marginBottom="0">{group.title}</SectionTitle>
            {group.views.map(v => (
              <RowLink
                key={v.id}
                to="/project/$projectId/next/$viewId/"
                params={{ projectId, viewId: v.id }}
                search
                onClick={onPick}
                aria-current={v.id === currentViewId ? 'page' : undefined}
              >
                <span>{v.titleOrId}</span>
              </RowLink>
            ))}
          </Section>
        ))}
        {groups.length === 0 && (
          <styled.p textStyle="body" color="text.dimmed" padding="2">
            No views match “{query}”.
          </styled.p>
        )}
      </DockBody>
    </>
  )
}
