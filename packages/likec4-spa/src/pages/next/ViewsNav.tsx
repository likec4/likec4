import type { ViewId } from '@likec4/core/types'
import type { MouseEvent, ReactNode } from 'react'
import { imap, toArray } from '@likec4/core/utils'
import { styled } from '@likec4/styles/jsx'
import { useStore } from '@nanostores/react'
import { atom, computed } from 'nanostores'
import { useMemo } from 'react'
import { entries, filter, groupBy, map, pipe } from 'remeda'
import { useLikeC4ProjectContext } from '../../context/safeCtx'
import { DockBody, RowLink, Section, SectionTitle } from './ui'

const GROUPS = {
  element: { title: 'Views' },
  dynamic: { title: 'Dynamic views' },
  deployment: { title: 'Deployment views' },
} as const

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
export function ViewsNav() {
  const { $model } = useLikeC4ProjectContext()
  const { $groups, $query } = useMemo(() => {
    const $query = atom('')

    const $views = computed($model, (model) =>
      pipe(
        model.views(),
        imap(v => ({
          id: v.id,
          type: v._type,
          title: v.titleOrId,
        })),
        toArray(),
      ))

    const $groups = computed([$views, $query], (views, query) =>
      pipe(
        views,
        filter(
          (v) => query === '' || v.title.toLowerCase().includes(query) || v.id.toLowerCase().includes(query),
        ),
        groupBy(v => v.type),
        entries(),
        map(([type, views]) => ({
          ...GROUPS[type],
          type,
          views,
        })),
      ))

    return {
      $groups,
      $query,
    }
  }, [$model])

  const groups = useStore($groups)
  const query = useStore($query)

  return (
    <>
      <styled.div padding="2" borderBottomWidth="default" borderBottomStyle="solid" borderColor="border.subtle">
        <FilterInput
          type="search"
          value={query}
          onChange={e => $query.set(e.currentTarget.value)}
          placeholder="Filter views"
          aria-label="Filter views"
        />
      </styled.div>
      <DockBody as="nav" padding="2">
        {groups.map(group => (
          <Section key={group.type} marginBottom="3">
            <SectionTitle paddingInline="2" paddingBlock="1" marginBottom="0">{group.title}</SectionTitle>
            {group.views.map(v => <ViewLink key={v.id} view={v} />)}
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

/** A view of the list, the one shown is marked */
export function ViewLink({ view, hint, onClick, children }: {
  view: { id: ViewId; title: string }
  /** On hover: the title with its folders, where it tells views of the same title apart */
  hint?: string | undefined
  onClick?: ((event: MouseEvent) => void) | undefined
  children?: ReactNode
}) {
  return (
    <RowLink
      from="/project/$projectId/"
      to="./next/$viewId/"
      params={{ viewId: view.id }}
      title={hint}
      onClick={onClick}
      activeProps={{
        'aria-current': 'page',
      }}
      search
    >
      <span>{view.title}</span>
      {children}
    </RowLink>
  )
}
