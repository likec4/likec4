import type { KeyboardEvent, PointerEvent } from 'react'
import { styled } from '@likec4/styles/jsx'
import { useDockShellStore } from './hooks'
import { LEFT_WIDTH, RIGHT_WIDTH } from './store'

const limits = { left: LEFT_WIDTH, right: RIGHT_WIDTH } as const

/**
 * The inner edge of a dock, to resize it: drag it, or with the focus the arrow keys
 * (16px, 80px with Shift), Home and End; a double click puts the default width back.
 * The width is the same for all tabs, and kept for the next visit.
 */
export function DockResizeHandle({ side, width }: { side: 'left' | 'right'; width: number }) {
  const { trigger } = useDockShellStore()
  const { min, max, default: defaultWidth } = limits[side]
  const resize = side === 'left'
    ? (next: number) => trigger.resizeLeft({ width: next })
    : (next: number) => trigger.resizeRight({ width: next })
  // the left dock grows to the right, the right one to the left
  const direction = side === 'left' ? 1 : -1

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) {
      return
    }
    e.preventDefault()
    const handle = e.currentTarget
    handle.setPointerCapture(e.pointerId)
    const startX = e.clientX
    const startWidth = width
    trigger.setResizing({ resizing: true })
    const onMove = (ev: globalThis.PointerEvent) => resize(startWidth + direction * (ev.clientX - startX))
    const onUp = () => {
      handle.removeEventListener('pointermove', onMove)
      handle.removeEventListener('pointerup', onUp)
      handle.removeEventListener('pointercancel', onUp)
      trigger.setResizing({ resizing: false })
    }
    handle.addEventListener('pointermove', onMove)
    handle.addEventListener('pointerup', onUp)
    handle.addEventListener('pointercancel', onUp)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 80 : 16
    switch (e.key) {
      case 'ArrowLeft':
      case 'ArrowRight': {
        e.preventDefault()
        const towardRight = e.key === 'ArrowRight' ? 1 : -1
        resize(width + towardRight * direction * step)
        break
      }
      case 'Home':
        e.preventDefault()
        resize(min)
        break
      case 'End':
        e.preventDefault()
        resize(max)
        break
    }
  }

  return (
    <Handle
      side={side}
      role="separator"
      aria-label={side === 'left' ? 'Resize views' : 'Resize inspector'}
      aria-orientation="vertical"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={width}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      onDoubleClick={() => resize(defaultWidth)}
    />
  )
}

/** On the inner edge of the dock, inside it (the dock clips what is outside): a line shows on hover and focus */
const Handle = styled('div', {
  base: {
    position: 'absolute',
    zIndex: '[2]',
    top: '0',
    bottom: '0',
    width: '[8px]',
    cursor: '[ew-resize]',
    touchAction: 'none',
    outline: 'none',
    _after: {
      content: '""',
      position: 'absolute',
      top: '2',
      bottom: '2',
      width: '[2px]',
      borderRadius: '[1px]',
      backgroundColor: 'transparent',
      transitionProperty: 'background-color',
      transitionDuration: '[150ms]',
    },
    '&:is(:hover, :focus-visible, :active)::after': {
      backgroundColor: 'border.focus',
    },
  },
  variants: {
    side: {
      left: { right: '0', _after: { right: '[1px]' } },
      right: { left: '0', _after: { left: '[1px]' } },
    },
  },
})
