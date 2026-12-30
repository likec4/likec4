import type { NavigationPanelActorRef, NavigationPanelActorSnapshot } from './actor'
import { getViewFolderPath } from '@likec4/core/model'
import {
  Popover,
  PopoverTarget,
} from '@mantine/core'
import { useSelector } from '@xstate/react'
import { LayoutGroup } from 'motion/react'
import { memo, useEffect } from 'react'
import { useTopPanelRef } from '../base/TopPanels'
import { NavigationPanel as StyledNavigationPanel } from '../components/NavigationPanel'
import { selectDiagramContext, useDiagramSelector } from '../hooks/useDiagram'
import { useMantinePortalProps } from '../hooks/useMantinePortalProps'
import { ComparePanel } from './comparepanel'
import { EditorPanel } from './editorpanel'
import { NavigationPanelActorContextProvider } from './hooks'
import { NavigationPanelControls } from './NavigationPanelControls'
import { NavigationPanelDropdown } from './NavigationPanelDropdown'

const select = selectDiagramContext(s => ({
  viewId: s.view.id,
  viewFolder: getViewFolderPath(s.view.title ?? '') ?? '',
}))

const stateHasActiveTag = (state: NavigationPanelActorSnapshot) => state.hasTag('active')
export const NavigationPanel = memo<{
  actorRef: NavigationPanelActorRef
  isComparing: boolean
}>(({ actorRef, isComparing }) => {
  const opened = useSelector(actorRef, stateHasActiveTag)
  const portalProps = useMantinePortalProps()
  const topPanelRef = useTopPanelRef()

  const { viewId, viewFolder } = useDiagramSelector(select)

  useEffect(() => {
    actorRef.send({ type: 'update.inputs', inputs: { viewId, viewFolder } })
  }, [actorRef, viewId, viewFolder])

  return (
    <StyledNavigationPanel.Root>
      <NavigationPanelActorContextProvider value={actorRef}>
        <LayoutGroup>
          <Popover
            offset={{
              mainAxis: 4,
            }}
            opened={opened}
            position="bottom-start"
            trapFocus={opened}
            keepMounted={false}
            {...portalProps}
            transitionProps={{
              exitDuration: 110,
            }}
            clickOutsideEvents={['pointerdown', 'mousedown', 'click']}
            onDismiss={() => actorRef.send({ type: 'dropdown.dismiss' })}
          >
            <PopoverTarget>
              <StyledNavigationPanel.Body
                ref={topPanelRef}
                layout="size"
                layoutDependency={viewId}
                data-panel="navigation"
                onMouseLeave={() => actorRef.send({ type: 'breadcrumbs.mouseLeave' })}
              >
                <NavigationPanelControls />
              </StyledNavigationPanel.Body>
            </PopoverTarget>
            <NavigationPanelDropdown />
          </Popover>
        </LayoutGroup>
        {isComparing && <ComparePanel />}
        <EditorPanel />
      </NavigationPanelActorContextProvider>
    </StyledNavigationPanel.Root>
  )
})
NavigationPanel.displayName = 'NavigationPanel'
