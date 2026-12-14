import { css } from '@likec4/styles/css'
import { type PointerEvent, useEffect, useRef } from 'react'
import { useDiagram } from '../../../hooks/safeContext'

const handle = css({
  position: 'absolute',
  top: '0',
  right: '0',
  bottom: '0',
  width: '[6px]',
  cursor: '[col-resize]',
  touchAction: 'none',
  userSelect: 'none',
  _hover: {
    backgroundColor: 'likec4.panel.border',
  },
  _active: {
    backgroundColor: 'likec4.panel.border',
  },
})

/** Right edge of the outline panel, dragged to change its width. */
export const OutlinePanelResizeHandle = ({ width }: { width: number }) => {
  const diagram = useDiagram()
  const dragStart = useRef<{ pointerX: number; width: number } | null>(null)
  // Pointer events can fire several times per frame, only the latest width is sent, once per frame
  const pendingWidth = useRef<number | null>(null)
  const frame = useRef<number | null>(null)

  const sendPendingWidth = () => {
    frame.current = null
    const width = pendingWidth.current
    pendingWidth.current = null
    if (width !== null) {
      diagram.send({ type: 'walkthrough.resizePanel', width })
    }
  }

  useEffect(() => () => {
    if (frame.current !== null) {
      cancelAnimationFrame(frame.current)
    }
  }, [])

  const endDrag = () => {
    dragStart.current = null
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize panel"
      className={handle}
      onPointerDown={(e: PointerEvent<HTMLDivElement>) => {
        if (e.button !== 0) {
          return
        }
        e.preventDefault()
        e.stopPropagation()
        e.currentTarget.setPointerCapture(e.pointerId)
        // The panel may be rendered narrower than the stored width, its CSS `maxWidth` clips it
        const renderedWidth = e.currentTarget.parentElement?.getBoundingClientRect().width
        dragStart.current = { pointerX: e.clientX, width: renderedWidth ?? width }
      }}
      onPointerMove={(e: PointerEvent<HTMLDivElement>) => {
        const start = dragStart.current
        if (start) {
          pendingWidth.current = start.width + e.clientX - start.pointerX
          frame.current ??= requestAnimationFrame(sendPendingWidth)
        }
      }}
      onLostPointerCapture={endDrag}
      onClick={e => e.stopPropagation()}
      onDoubleClick={e => e.stopPropagation()}
    />
  )
}
