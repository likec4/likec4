import type { KeyboardEvent } from 'react'
import { getHotkeyHandler } from '@mantine/hooks'
import { type AnyEventObject, type CallbackActorLogic, type NonReducibleUnknown, fromCallback } from 'xstate'
import { isEventFromSearch } from '../../utils/search-event'

export type HotKeyEvent = { type: 'key.esc' | `key.arrow.${'left' | 'right' | 'up' | 'down'}` }

export interface HotkeyActorLogic extends CallbackActorLogic<AnyEventObject, NonReducibleUnknown, HotKeyEvent> {}

/**
 * Listens to Escape until the returned function is called
 */
export type ListenToEscape = (onEscape: () => void) => () => void

/**
 * On its own on the page, the diagram listens to the document
 */
const listenToEscapeOnBody: ListenToEscape = onEscape => {
  const escHandler = getHotkeyHandler([
    ['Escape', (event: KeyboardEvent) => {
      event.stopPropagation()
      onEscape()
    }, {
      preventDefault: true,
    }],
  ])
  // Leave keys pressed in the search overlay to the search
  const onKeyDown = (event: globalThis.KeyboardEvent) => {
    if (!isEventFromSearch(event)) {
      escHandler(event)
    }
  }
  document.body.addEventListener('keydown', onKeyDown)
  return () => {
    document.body.removeEventListener('keydown', onKeyDown)
  }
}

/**
 * Escape and the arrows, while the diagram has a use for them (a focused element, a walkthrough).
 *
 * @param listenToEscape for a host that has more to close on Escape than the diagram, and decides whose turn it is:
 * it calls back when it is the diagram's. By default the diagram listens to the document
 */
export const createHotkeyActorLogic = (
  listenToEscape: ListenToEscape = listenToEscapeOnBody,
): HotkeyActorLogic => fromCallback(({ sendBack }: {
  sendBack: (event: HotKeyEvent) => void
}) => {
  const stopListeningToEscape = listenToEscape(() => sendBack({ type: 'key.esc' }))

  const arrowshandler = getHotkeyHandler([
    ['ArrowLeft', (event: KeyboardEvent) => {
      event.stopPropagation()
      sendBack({ type: 'key.arrow.left' })
    }, {
      preventDefault: true,
    }],
    ['ArrowUp', (event: KeyboardEvent) => {
      event.stopPropagation()
      sendBack({ type: 'key.arrow.up' })
    }, {
      preventDefault: true,
    }],
    ['ArrowRight', (event: KeyboardEvent) => {
      event.stopPropagation()
      sendBack({ type: 'key.arrow.right' })
    }, {
      preventDefault: true,
    }],
    ['ArrowDown', (event: KeyboardEvent) => {
      event.stopPropagation()
      sendBack({ type: 'key.arrow.down' })
    }, {
      preventDefault: true,
    }],
  ])
  // Leave keys pressed in the search overlay to the search
  const onArrows = (event: globalThis.KeyboardEvent) => {
    if (!isEventFromSearch(event)) {
      arrowshandler(event)
    }
  }
  document.body.addEventListener('keydown', onArrows, { capture: true })
  return () => {
    stopListeningToEscape()
    document.body.removeEventListener('keydown', onArrows, { capture: true })
  }
})

export const hotkeyActorLogic: HotkeyActorLogic = createHotkeyActorLogic()
