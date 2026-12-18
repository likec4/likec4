import type { KeyboardEvent } from 'react'
import { getHotkeyHandler } from '@mantine/hooks'
import { type AnyEventObject, type CallbackActorLogic, type NonReducibleUnknown, fromCallback } from 'xstate'
import { isEventFromSearch } from '../../utils/search-event'

export type HotKeyEvent = { type: 'key.esc' | `key.arrow.${'left' | 'right' | 'up' | 'down'}` }

export interface HotkeyActorLogic extends CallbackActorLogic<AnyEventObject, NonReducibleUnknown, HotKeyEvent> {}

// export const escHotkeyHandler = once(function createHotkeyHandler() {

//   const handlers: Array<(event: KeyboardEvent) => void> = []

//   const onEsc = getHotkeyHandler([
//     ['Escape', (event: KeyboardEvent) => {
//       if (hasAtLeast(handlers, 1)) {
//         event.stopPropagation()
//         last(handlers)(event)
//       }
//     }, {
//       preventDefault: true,
//     }],
//   ])
//   const singleHandler = (event: globalThis.KeyboardEvent) => {
//     if (!isEventFromSearch(event)) {
//       onEsc(event)
//     }
//   }

//   const addEscHandler = (handler: (event: KeyboardEvent) => void) => {
//     if (handlers.length === 0) {
//       document.body.addEventListener('keydown', singleHandler)
//     }
//     handlers.push(handler)
//     return () => {
//       handlers.splice(handlers.indexOf(handler), 1)
//       if (handlers.length === 0) {
//         document.body.removeEventListener('keydown', singleHandler)
//       }
//     }
//   }

//   return { addEscHandler }
// })

export const hotkeyActorLogic: HotkeyActorLogic = fromCallback(({ sendBack }: {
  sendBack: (event: HotKeyEvent) => void
}) => {
  const escHandler = getHotkeyHandler([
    ['Escape', (event: KeyboardEvent) => {
      event.stopPropagation()
      sendBack({ type: 'key.esc' })
    }, {
      preventDefault: true,
    }],
  ])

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
  const onEsc = (event: globalThis.KeyboardEvent) => {
    if (!isEventFromSearch(event)) {
      escHandler(event)
    }
  }
  const onArrows = (event: globalThis.KeyboardEvent) => {
    if (!isEventFromSearch(event)) {
      arrowshandler(event)
    }
  }
  document.body.addEventListener('keydown', onEsc)
  document.body.addEventListener('keydown', onArrows, { capture: true })
  return () => {
    document.body.removeEventListener('keydown', onEsc)
    document.body.removeEventListener('keydown', onArrows, { capture: true })
  }
})

// export interface EscapeActorLogic
//   extends CallbackActorLogic<AnyEventObject, NonReducibleUnknown, { type: 'key.esc' }> {}
// export const escapeActorLogic: EscapeActorLogic = fromCallback(({ sendBack }: {
//   sendBack: (event: HotKeyEvent) => void
// }) => {
//   const { addEscHandler } = escHotkeyHandler()
//   // Leave keys pressed in the search overlay to the search
//   return addEscHandler(() => {
//     sendBack({ type: 'key.esc' })
//   })
// })

// export const arrowsHotkeys: HotkeyActorLogic = fromCallback(({ sendBack }: {
//   sendBack: (event: HotkeyArrowsEvent) => void
// }) => {
//   const onArrows = getHotkeyHandler([
//     ['ArrowLeft', (event: KeyboardEvent) => {
//       event.stopPropagation()
//       sendBack({ type: 'key.arrow.left' })
//     }, {
//       preventDefault: true,
//     }],
//     ['ArrowUp', (event: KeyboardEvent) => {
//       event.stopPropagation()
//       sendBack({ type: 'key.arrow.up' })
//     }, {
//       preventDefault: true,
//     }],
//     ['ArrowRight', (event: KeyboardEvent) => {
//       event.stopPropagation()
//       sendBack({ type: 'key.arrow.right' })
//     }, {
//       preventDefault: true,
//     }],
//     ['ArrowDown', (event: KeyboardEvent) => {
//       event.stopPropagation()
//       sendBack({ type: 'key.arrow.down' })
//     }, {
//       preventDefault: true,
//     }],
//   ])
//   document.body.addEventListener('keydown', onArrows, { capture: true })
//   return () => {
//     document.body.removeEventListener('keydown', onArrows, { capture: true })
//   }
// })
