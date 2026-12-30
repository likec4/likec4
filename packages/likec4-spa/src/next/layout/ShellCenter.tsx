import { EditorPanel } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { useRafCallback, useResizeObserver } from '@react-hookz/web'
import { use, useRef } from 'react'
import { SharedLinkNotice } from '../controls/SharedLinkNotice'
import { useShellActions } from '../state/useShellActions'
import { Center } from './ShellGrid'
import { ZoomControlsSlot } from './zoom-slot'

/**
 * The free area between the docks. Reports where it is and how wide the shell is, once the docks settle,
 * so the diagram does not re-render on every frame of the column transition.
 * Holds the tools of the diagram: the layout ones while it is edited at its top left, the zoom at its bottom left.
 */
export function ShellCenter() {
  const ref = useRef<HTMLDivElement>(null)
  const trigger = useShellActions()
  const setZoomSlot = use(ZoomControlsSlot)

  const [measure] = useRafCallback(
    (_entry: ResizeObserverEntry) => {
      const center = ref.current
      const grid = center?.parentElement
      if (!center || !grid) {
        return
      }
      trigger.centerMeasured({
        insets: {
          top: center.offsetTop,
          left: center.offsetLeft,
          right: grid.clientWidth - center.offsetLeft - center.offsetWidth,
          bottom: grid.clientHeight - center.offsetTop - center.offsetHeight,
        },
        // the room the docks share: the center changes with it
        shellWidth: grid.clientWidth,
      })
    },
  )
  useResizeObserver(ref, measure)

  return (
    <Center ref={ref}>
      <styled.div position="absolute" top="2" left="2">
        <EditorPanel />
      </styled.div>
      <styled.div
        position="absolute"
        top="2"
        insetInline="2"
        display="flex"
        justifyContent="center"
        pointerEvents="none">
        <SharedLinkNotice />
      </styled.div>
      <styled.div ref={setZoomSlot} position="absolute" bottom="2" left="2" />
    </Center>
  )
}
