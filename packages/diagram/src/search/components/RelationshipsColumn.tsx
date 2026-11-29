import type { LikeC4Model } from '@likec4/core/model'
import { cx } from '@likec4/styles/css'
import { Box } from '@likec4/styles/jsx'
import { searchOverlay } from '@likec4/styles/recipes'
import { type ElementProps, type UnstyledButtonProps, Highlight, ThemeIcon, UnstyledButton } from '@mantine/core'
import { IconArrowRight, IconArrowsLeftRight } from '@tabler/icons-react'
import { m } from 'motion/react'
import { memo, useMemo } from 'react'
import { useLikeC4Model } from '../../hooks/useLikeC4Model'
import { useNormalizedSearch } from '../hooks'
import { METADATA_SEARCH_PREFIX } from '../metadata-search'
import { createRelationshipSearch } from '../relationship-search'
import { useSearchContext } from '../SearchContext'
import { ElementViewCount } from './ElementsColumn'
import { NothingFound } from './ViewsColum'
import * as styles from './ViewsColumn.css'
import { VirtualResultList } from './VirtualResultList'

const useFoundRelationships = () => {
  const likec4model = useLikeC4Model()
  const search = useNormalizedSearch()
  const relationships = useMemo(() => [...likec4model.relationships()], [likec4model])
  const searchRelationships = useMemo(() => createRelationshipSearch(relationships), [relationships])
  return useMemo(() => {
    const isFilter = search.startsWith('#') || search.startsWith('kind:') || search.startsWith(METADATA_SEARCH_PREFIX)
    return {
      found: searchRelationships(search),
      highlight: isFilter ? [] : search.split(/\s+/).filter(Boolean),
    }
  }, [searchRelationships, search])
}

const getRelationshipKey = (relationship: LikeC4Model.Relationship) => relationship.id

export const RelationshipsColumn = memo(({ scrollElement }: { scrollElement: HTMLDivElement | null }) => {
  const { found, highlight } = useFoundRelationships()

  if (found.length === 0) {
    return <NothingFound key="nothing-found" />
  }

  return (
    <m.div key="relationships-column">
      <VirtualResultList
        column="relationships"
        items={found}
        scrollElement={scrollElement}
        getKey={getRelationshipKey}
        estimateSize={73}
        arrowLeft={['elements']}
        arrowRight={['views']}
        renderRow={(relationship, index) => (
          <RelationshipButton
            relationship={relationship}
            highlight={highlight}
            tabIndex={index === 0 ? 0 : -1}
          />
        )}
      />
    </m.div>
  )
})

const btn = searchOverlay()

function RelationshipButton(
  { className, relationship: r, highlight, ...props }:
    & {
      relationship: LikeC4Model.Relationship
      highlight: string[]
    }
    & UnstyledButtonProps
    & ElementProps<'button'>,
) {
  const ctx = useSearchContext()
  const views = useMemo(() => [...r.views()], [r])
  const details = [r.title ?? 'untitled', r.technology].filter(Boolean).join(' · ')

  const select = () => {
    const [view, ...others] = views
    switch (true) {
      case !view:
        return
      case others.length === 0:
        ctx.navigateTo(view.id)
        return
      default:
        ctx.openPickViewForRelationship(r.id)
    }
  }

  return (
    <UnstyledButton
      {...props}
      className={cx(btn.button, 'group', styles.focusable, styles.viewButton, className)}
      data-likec4-relationship={r.id}
      {...views.length === 0 && { 'data-disabled': true }}
      onClick={(e) => {
        e.stopPropagation()
        select()
      }}
      onKeyDown={(e) => {
        if (e.nativeEvent.code === 'Space') {
          e.stopPropagation()
          select()
        }
      }}>
      <ThemeIcon variant="transparent" className={btn.buttonIcon!}>
        {r.isBidirectional ? <IconArrowsLeftRight size={16} /> : <IconArrowRight size={16} />}
      </ThemeIcon>
      <Box style={{ flexGrow: 1, minWidth: 0 }}>
        <Highlight component="div" highlight={highlight} className={btn.buttonTitle!} lineClamp={1}>
          {`${r.source.title} ${r.isBidirectional ? '↔' : '→'} ${r.target.title}`}
        </Highlight>
        <Highlight component="div" highlight={highlight} className={btn.buttonDescription!} lineClamp={1}>
          {details}
        </Highlight>
      </Box>
      <ElementViewCount viewsCount={views.length} />
    </UnstyledButton>
  )
}
