import { useDebouncedCallback, useRafCallback, useResizeObserver } from '@react-hookz/web'
import { useRef } from 'react'
import { RelationshipsPanel } from './RelationshipsPanel'
import { useDockShellActions } from './store'
import { Center } from './ui'

/**
 * The free area between the docks. Reports where it is, once the docks settle,
 * so the diagram does not re-render on every frame of the column transition.
 * The relationships browser of the tab takes it, over the diagram.
 */
export function ShellCenter() {
  const ref = useRef<HTMLDivElement>(null)
  const trigger = useDockShellActions()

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
      })
    },
  )
  useResizeObserver(ref, measure)

  return (
    <Center ref={ref}>
      <RelationshipsPanel />
    </Center>
  )
}
