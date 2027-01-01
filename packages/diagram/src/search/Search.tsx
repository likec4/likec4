// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2025 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { SearchActorRef, SearchActorSnapshot } from './searchActor'
import { Box, Txt, VStack } from '@likec4/styles/jsx'
import { searchOverlay } from '@likec4/styles/recipes'
import { Grid, GridCol, Group } from '@mantine/core'
import { useHotkeys, useMergedRef } from '@mantine/hooks'
import { useTimeoutEffect } from '@react-hookz/web'
import { useSelector } from '@xstate/react'
import { AnimatePresence } from 'motion/react'
import { type RefObject, forwardRef, lazy, memo, Suspense, useRef, useState } from 'react'
import { isTruthy } from 'remeda'
import { PortalToContainer } from '../custom'
import { useDiagram } from '../hooks/useDiagram'
import { Overlay } from '../overlays/overlay/Overlay'
import { SearchByTags } from './components/SearchByTags'
import { LikeC4SearchInput } from './components/SearchInput'
import { focusToFirstFoundElement, moveFocusToSearchInput } from './components/utils'
import { XStateSearchAdapter } from './XStateSearchAdapter'

const overlayClasses = searchOverlay()

const classes = {
  dialog: overlayClasses.dialog,
  body: overlayClasses.body,
}

const selectIsOpened = (s: SearchActorSnapshot) => {
  try {
    return s.status === 'active' && (s.value === 'opened' || s.value === 'pickView')
  } catch (e) {
    console.error(e)
    return false
  }
}

export const Search = memo(({ searchActorRef }: { searchActorRef: SearchActorRef }) => {
  const diagram = useDiagram()
  const isOpened = useSelector(searchActorRef, selectIsOpened)

  const close = () => {
    searchActorRef.send({ type: 'close' })
  }
  const open = (event: KeyboardEvent) => {
    event.stopPropagation()
    diagram.openSearch()
  }

  useHotkeys(
    isOpened ? [] : [
      ['mod+k', open, {
        preventDefault: true,
      }],
      ['mod+f', open, {
        preventDefault: true,
      }],
    ],
  )

  return (
    <PortalToContainer>
      <XStateSearchAdapter searchActorRef={searchActorRef}>
        <AnimatePresence
          onExitComplete={() => {
            searchActorRef.send({ type: 'animation.presence.end' })
          }}>
          {isOpened && (
            <Overlay
              fullscreen
              withBackdrop={false}
              classes={classes}
              openDelay={0}
              onClose={close}
              motionPreset="lift"
              data-likec4-search="true"
            >
              <SearchOverlayBody searchActorRef={searchActorRef} />
            </Overlay>
          )}
        </AnimatePresence>
      </XStateSearchAdapter>
    </PortalToContainer>
  )
})
Search.displayName = 'Search'

function SearchOverlayBody({ searchActorRef }: { searchActorRef: SearchActorRef }) {
  // As it was on opening: what is typed while the results are loading must not move the focus from the input
  const [openedWithSearch] = useState(() => isTruthy(searchActorRef.getSnapshot().context.searchValue))
  return <SearchPanelContent focusFirstFound={openedWithSearch} />
}

const SearchResults = /* @__PURE__ */ lazy(async () => {
  const { SearchResults } = await import('./components/SearchResults')
  return { default: SearchResults }
})

/**
 * Is next to the results, so it is mounted when they are loaded
 */
function FocusFirstFound({ contentRef }: { contentRef: RefObject<HTMLDivElement | null> }) {
  useTimeoutEffect(() => {
    focusToFirstFoundElement(contentRef.current)
  }, 200)
  return null
}

type SearchPanelContentProps = {
  /**
   * Focus the first result when the panel opens, instead of the input
   * @default false
   */
  focusFirstFound?: boolean | undefined
}

/**
 * The shared search panel content used by both diagram and overview search.
 * Must be rendered inside a SearchContext.Provider.
 * The input is there at once, the results are loaded on first use.
 */
export const SearchPanelContent = forwardRef<HTMLDivElement, SearchPanelContentProps>(
  ({ focusFirstFound = false }, ref) => {
    const contentRef = useRef<HTMLDivElement>(null)

    return (
      <Box ref={useMergedRef(ref, contentRef)} display={'contents'}>
        <Group
          className={'group'}
          wrap="nowrap"
          onClick={e => {
            e.stopPropagation()
            moveFocusToSearchInput(contentRef.current)
          }}>
          <VStack flex={'1'} px={'sm'}>
            <LikeC4SearchInput />
            <SearchByTags />
          </VStack>
        </Group>
        <Grid>
          <GridCol span={4} pl={'md'}>
            <Txt textStyle={'caption'}>Elements</Txt>
          </GridCol>
          <GridCol span={4}>
            <Txt textStyle={'caption'}>Relationships</Txt>
          </GridCol>
          <GridCol span={4}>
            <Txt textStyle={'caption'}>Views</Txt>
          </GridCol>
        </Grid>
        <Suspense fallback={null}>
          <SearchResults />
          {focusFirstFound && <FocusFirstFound contentRef={contentRef} />}
        </Suspense>
      </Box>
    )
  },
)
SearchPanelContent.displayName = 'SearchPanelContent'
