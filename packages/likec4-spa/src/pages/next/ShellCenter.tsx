import { useDebouncedCallback, useResizeObserver } from '@react-hookz/web'
import { useRef } from 'react'
import { useDockShellActions } from './store'
import { Center } from './ui'

/**
 * The free area between the docks. Reports where it is, once the docks settle,
 * so the diagram does not re-render on every frame of the column transition.
 */
export function ShellCenter() {
  const ref = useRef<HTMLDivElement>(null)
  const trigger = useDockShellActions()

  const measure = useDebouncedCallback(
    () => {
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
    [trigger],
    150,
  )
  useResizeObserver(ref, measure)

  return <Center ref={ref} />
}
