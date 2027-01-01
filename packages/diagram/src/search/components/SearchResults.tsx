import { css } from '@likec4/styles/css'
import { Grid, GridCol, ScrollArea } from '@mantine/core'
import { AnimatePresence, LayoutGroup } from 'motion/react'
import { useState } from 'react'
import { useSearchContext } from '../SearchContext'
import { ElementsColumn } from './ElementsColumn'
import { PickRelationshipView, PickView } from './PickView'
import { RelationshipsColumn } from './RelationshipsColumn'
import { ViewsColumn } from './ViewsColum'

const scrollAreaCss = css({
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

/**
 * The columns with what is found, and the dialogs to pick a view.
 * Loaded on demand (see `Search.tsx`): they bring the fuzzy search and the virtual lists
 */
export function SearchResults() {
  // Kept in state: the columns are rendered before the viewports, and their virtualizers need the element
  const [elementsViewport, setElementsViewport] = useState<HTMLDivElement | null>(null)
  const [relationshipsViewport, setRelationshipsViewport] = useState<HTMLDivElement | null>(null)
  const [viewsViewport, setViewsViewport] = useState<HTMLDivElement | null>(null)

  const { pickViewFor, pickViewForRelationship } = useSearchContext()

  return (
    <>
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
      {pickViewForRelationship && <PickRelationshipView relationId={pickViewForRelationship} />}
    </>
  )
}
