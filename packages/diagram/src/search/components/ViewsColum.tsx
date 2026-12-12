// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2025 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { LikeC4Model } from '@likec4/core/model'
import type { Fqn, ViewId } from '@likec4/core/types'
import { css, cx } from '@likec4/styles/css'
import { Box, HStack } from '@likec4/styles/jsx'
import { searchOverlay } from '@likec4/styles/recipes'
import {
  type ElementProps,
  type UnstyledButtonProps,
  createScopedKeydownHandler,
  Highlight,
  UnstyledButton,
} from '@mantine/core'
import { m } from 'motion/react'
import { memo, useDeferredValue, useMemo } from 'react'
import { EmptyBox } from '../../components/EmptyBox'
import { ViewIcon } from '../../components/ViewIcon'
import { useLikeC4Model } from '../../hooks/useLikeC4Model'
import { METADATA_SEARCH_PREFIX } from '../metadata-search'
import { useSearchContext } from '../SearchContext'
import { createViewSearch, viewTitleWithFolder } from './utils'
import * as styles from './ViewsColumn.css'
import { VirtualResultList } from './VirtualResultList'

export const NothingFound = () => (
  <EmptyBox fullsize as={m.div}>
    Nothing found
  </EmptyBox>
)

const useFoundViews = () => {
  const { currentViewId, normalizedSearch, navigateTo } = useSearchContext()
  const likec4model = useLikeC4Model()
  const search = useDeferredValue(normalizedSearch, normalizedSearch)
  const allViews = useMemo(() => [...likec4model.views()], [likec4model])
  const fuzzy = useMemo(() => createViewSearch(allViews), [allViews])
  return useMemo(() => {
    let views = allViews
    if (search) {
      if (search.startsWith('kind:') || search.startsWith(METADATA_SEARCH_PREFIX)) {
        views = []
      } else if (search.startsWith('#')) {
        const searchTag = search.slice(1)
        views = views.filter(view => view.tags.some((tag) => tag.toLocaleLowerCase().includes(searchTag)))
      } else {
        views = fuzzy(search)
      }
    }
    return [views, { navigateTo, search, currentViewId }] as const
  }, [allViews, fuzzy, search, currentViewId, navigateTo])
}

const getViewKey = (view: LikeC4Model.View) => view.id

export const ViewsColumn = memo(({ scrollElement }: { scrollElement: HTMLDivElement | null }) => {
  const [views, { navigateTo, search, currentViewId }] = useFoundViews()

  if (views.length === 0) {
    return <NothingFound key="nothing-found" />
  }

  return (
    <div key="views-column">
      <VirtualResultList
        column="views"
        items={views}
        scrollElement={scrollElement}
        getKey={getViewKey}
        estimateSize={73}
        arrowLeft={['relationships', 'elements']}
        arrowRight={['elements']}
        renderRow={(view, tabIndex) => (
          <ViewButton
            view={view}
            currentViewId={currentViewId ?? ''}
            search={search}
            tabIndex={tabIndex}
            navigateTo={navigateTo}
          />
        )}
      />
    </div>
  )
})

const btn = searchOverlay()

export function ViewButton(
  { className, view, loop = false, search, focusOnElement, currentViewId, navigateTo, ...props }:
    & {
      view: LikeC4Model.View
      currentViewId: string
      search: string
      loop?: boolean
      focusOnElement?: Fqn
      navigateTo: (viewId: ViewId, focusOnElement?: Fqn) => void
    }
    & UnstyledButtonProps
    & ElementProps<'button'>,
) {
  const nextViewId = view.id
  const isCurrentView = nextViewId === currentViewId
  const label = viewTitleWithFolder(view)

  return (
    <UnstyledButton
      {...props}
      className={cx(btn.button, 'group', styles.focusable, styles.viewButton, className)}
      data-likec4-view={view.id}
      {...(isCurrentView && !focusOnElement) && { 'data-disabled': true }}
      onClick={(e) => {
        e.stopPropagation()
        navigateTo(nextViewId, focusOnElement)
      }}
      onKeyDown={createScopedKeydownHandler({
        siblingSelector: '[data-likec4-view]',
        parentSelector: '[data-likec4-search-views]',
        activateOnFocus: false,
        loop,
        orientation: 'vertical',
        onKeyDown: (e) => {
          if (e.nativeEvent.code === 'Space') {
            e.stopPropagation()
            navigateTo(nextViewId, focusOnElement)
          }
        },
      })}>
      <div className={btn.buttonIcon!} data-icon-size="md">
        <ViewIcon view={view} />
      </div>
      <Box style={{ flexGrow: 1 }}>
        <HStack gap={'xs'} flexWrap="nowrap">
          <Highlight component="div" highlight={search} className={btn.buttonTitle!} lineClamp={2} title={label}>
            {label}
          </Highlight>
          {isCurrentView && <span className={currentBadge}>current</span>}
        </HStack>
        <Highlight
          highlight={view.description.nonEmpty ? search : ''}
          component="div"
          className={btn.buttonDescription!}
          lineClamp={1}>
          {view.description.text || 'No description'}
        </Highlight>
      </Box>
    </UnstyledButton>
  )
}

// "you are here" mark: the quiet accent of the current item
// on the hovered / focused row (a solid accent) it turns dark with light text, to stay readable
const currentBadge = css({
  flexShrink: 0,
  textStyle: 'count',
  color: {
    base: 'accent.light.text',
    _groupHover: 'likec4.accent.0',
    _groupFocus: 'likec4.accent.0',
  },
  backgroundColor: {
    base: 'accent.light',
    _groupHover: 'likec4.accent.9',
    _groupFocus: 'likec4.accent.9',
  },
  paddingInline: '1.5',
  borderRadius: 'sm',
})
