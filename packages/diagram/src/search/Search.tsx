// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2025 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { SearchActorRef, SearchActorSnapshot } from './searchActor'
import { css } from '@likec4/styles/css'
import { Box, Txt, VStack } from '@likec4/styles/jsx'
import { searchOverlay } from '@likec4/styles/recipes'
import { Grid, GridCol, Group, ScrollArea } from '@mantine/core'
import { useHotkeys, useMergedRef } from '@mantine/hooks'
import { useTimeoutEffect } from '@react-hookz/web'
import { useSelector } from '@xstate/react'
import { AnimatePresence, LayoutGroup } from 'motion/react'
import { forwardRef, memo, useRef, useState } from 'react'
import { isTruthy } from 'remeda'
import { PortalToContainer } from '../custom'
import { useDiagram } from '../hooks/useDiagram'
import { Overlay } from '../overlays/overlay/Overlay'
import { ElementsColumn } from './components/ElementsColumn'
import { PickDeploymentView, PickRelationshipView, PickView } from './components/PickView'
import { RelationshipsColumn } from './components/RelationshipsColumn'
import { SearchByTags } from './components/SearchByTags'
import { LikeC4SearchInput } from './components/SearchInput'
import { focusToFirstFoundElement, moveFocusToSearchInput } from './components/utils'
import { ViewsColumn } from './components/ViewsColum'
import { useSearchContext } from './SearchContext'
import { XStateSearchAdapter } from './XStateSearchAdapter'

const overlayClasses = searchOverlay()

const classes = {
  dialog: overlayClasses.dialog,
  body: overlayClasses.body,
}

export const scrollAreaCss = css({
  height: [
    '100%',
    '100cqh',
  ],
  '& .mantine-ScrollArea-viewport': {
    minHeight: '100%',
    '& > div': {
      minHeight: '100%',
      height: '100%',
    },
  },
})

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
  const ref = useRef<HTMLDivElement>(null)
  useTimeoutEffect(() => {
    if (isTruthy(searchActorRef.getSnapshot().context.searchValue)) {
      focusToFirstFoundElement(ref.current)
    }
  }, 200)

  return <SearchPanelContent ref={ref} />
}

/**
 * The shared search panel content used by both diagram and overview search.
 * Must be rendered inside a SearchContext.Provider.
 */
export const SearchPanelContent = forwardRef<HTMLDivElement>(
  (_, ref) => {
    const contentRef = useRef<HTMLDivElement>(null)
    // Kept in state: the columns are rendered before the viewports, and their virtualizers need the element
    const [elementsViewport, setElementsViewport] = useState<HTMLDivElement | null>(null)
    const [relationshipsViewport, setRelationshipsViewport] = useState<HTMLDivElement | null>(null)
    const [viewsViewport, setViewsViewport] = useState<HTMLDivElement | null>(null)

    const { pickViewFor, pickViewForDeployment, pickViewForRelationship } = useSearchContext()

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
            <Txt textStyle={'h6'} color={'text.non-essential'}>Elements</Txt>
          </GridCol>
          <GridCol span={4}>
            <Txt textStyle={'h6'} color={'text.non-essential'}>Relationships</Txt>
          </GridCol>
          <GridCol span={4}>
            <Txt textStyle={'h6'} color={'text.non-essential'}>Views</Txt>
          </GridCol>
        </Grid>
        <Grid
          gap="xxs"
          className={css({
            containerName: 'likec4-search-elements',
            containerType: 'size',
            overflow: 'hidden',
            flexGrow: 1,
          })}>
          <GridCol span={4}>
            <ScrollArea
              type="scroll"
              viewportRef={setElementsViewport}
              className={scrollAreaCss}
              pr="xs"
              scrollbars="y">
              <LayoutGroup id="likec4-search-elements">
                <AnimatePresence mode="wait" initial={false}>
                  <ElementsColumn scrollElement={elementsViewport} />
                </AnimatePresence>
              </LayoutGroup>
            </ScrollArea>
          </GridCol>
          <GridCol span={4}>
            <ScrollArea
              type="scroll"
              viewportRef={setRelationshipsViewport}
              className={scrollAreaCss}
              pr="xs"
              scrollbars="y">
              <LayoutGroup id="likec4-search-relationships">
                <AnimatePresence mode="popLayout" initial={false}>
                  <RelationshipsColumn scrollElement={relationshipsViewport} />
                </AnimatePresence>
              </LayoutGroup>
            </ScrollArea>
          </GridCol>
          <GridCol span={4}>
            <ScrollArea
              type="scroll"
              viewportRef={setViewsViewport}
              className={scrollAreaCss}
              pr="xs"
              scrollbars="y">
              <LayoutGroup id="likec4-search-views">
                <AnimatePresence mode="popLayout" initial={false}>
                  <ViewsColumn scrollElement={viewsViewport} />
                </AnimatePresence>
              </LayoutGroup>
            </ScrollArea>
          </GridCol>
        </Grid>
        {pickViewFor && <PickView elementFqn={pickViewFor} />}
        {pickViewForDeployment && <PickDeploymentView deploymentFqn={pickViewForDeployment} />}
        {pickViewForRelationship && <PickRelationshipView relationId={pickViewForRelationship} />}
      </Box>
    )
  },
)
SearchPanelContent.displayName = 'SearchPanelContent'
