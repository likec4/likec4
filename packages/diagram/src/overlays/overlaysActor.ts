// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { Fqn } from '@likec4/core/types'
import type { KeyboardEvent } from 'react'
import type { DetailsSubject } from './element-details/subject'
import type { RelationshipDetailsRequest } from './relationship-details/actor'
import type { RelationshipsBrowserRequest } from './relationships-browser/actor'
import type { Overlays } from './types'
import { getHotkeyHandler } from '@mantine/hooks'
import { isString, last, reverse } from 'remeda'
import {
  type ActorRef,
  type SnapshotFrom,
  type StateMachine,
  assertEvent,
  fromCallback,
  raise,
  sendTo,
  setup,
} from 'xstate'
import { typedSystem } from '../likec4diagram/state/utils'
import { isEscapeForPopover, isEventFromSearch } from '../utils/search-event'
import { elementDetailsLogic } from './element-details/actor'
import { relationshipDetailsLogic } from './relationship-details/actor'
import { relationshipsBrowserLogic } from './relationships-browser/actor'

export type OverlayActorEvent =
  | { type: 'open.elementDetails' } & Overlays.ElementDetails.Input
  | { type: 'open.relationshipDetails' } & Overlays.RelationshipDetails.Input
  | { type: 'open.relationshipsBrowser' } & Overlays.RelationshipsBrowser.Input
  /**
   * Replace the subject of an open element details card (no new card is opened)
   */
  | { type: 'change.elementDetails'; actorId: string; subject: DetailsSubject }
  | { type: 'close'; actorId?: string | undefined } // Close last overlay if actorId is not provided
  | { type: 'close.all' }
  /**
   * From an open relationships browser
   */
  | RelationshipsBrowserRequest
  /**
   * From an open relationship details
   */
  | RelationshipDetailsRequest

export interface OverlaysContext {
  seq: number
  overlays: Array<
    | { type: 'elementDetails'; id: `elementDetails-${number}`; subject: DetailsSubject }
    | { type: 'relationshipDetails'; id: `relationshipDetails-${number}` }
    | { type: 'relationshipsBrowser'; id: `relationshipsBrowser-${number}`; subject: Fqn }
  >
}

export type OverlayActorEmitedEvent =
  | { type: 'opened'; overlay: 'elementDetails' | 'relationshipsBrowser' | 'relationshipDetails' }
  | { type: 'closed'; overlay: 'elementDetails' | 'relationshipsBrowser' | 'relationshipDetails' }
  | { type: 'idle' }

type HotKeyEvent = { type: 'close' }

// TODO: naming convention for actors
const hotkeyLogic = fromCallback(({ sendBack }: {
  sendBack: (event: HotKeyEvent) => void
}) => {
  const handler = getHotkeyHandler([
    ['Escape', (event: KeyboardEvent) => {
      event.stopPropagation()
      sendBack({ type: 'close' })
    }, {
      preventDefault: true,
    }],
  ])
  // Escape pressed in the search (opened on top of an overlay) closes the search, not the overlay,
  // and an open popover (a dropdown of the overlay) closes before the overlay
  const onKeyDown = (event: globalThis.KeyboardEvent) => {
    if (!isEventFromSearch(event) && !isEscapeForPopover(event)) {
      handler(event)
    }
  }
  document.body.addEventListener('keydown', onKeyDown, { capture: true })
  return () => {
    document.body.removeEventListener('keydown', onKeyDown, { capture: true })
  }
})

const machine = setup({
  types: {
    context: {} as OverlaysContext,
    events: {} as OverlayActorEvent,
    emitted: {} as OverlayActorEmitedEvent,
    children: {} as {
      hotkey: 'hotkey'
      [key: `elementDetails-${number}`]: 'elementDetails'
      [key: `relationshipDetails-${number}`]: 'relationshipDetails'
      [key: `relationshipsBrowser-${number}`]: 'relationshipsBrowser'
    },
  },
  actors: {
    relationshipDetails: relationshipDetailsLogic,
    elementDetails: elementDetailsLogic,
    relationshipsBrowser: relationshipsBrowserLogic,
    hotkey: hotkeyLogic,
  },
  guards: {
    'has overlays?': ({ context }) => context.overlays.length > 0,
    'close specific overlay?': ({ event }) => {
      return event.type === 'close' && isString(event.actorId)
    },
    'last: is relationshipDetails?': ({ context }) => {
      const lastOverlay = last(context.overlays)
      return lastOverlay?.type === 'relationshipDetails'
    },
    'last: is relationshipsBrowser?': ({ context }) => {
      const lastOverlay = last(context.overlays)
      return lastOverlay?.type === 'relationshipsBrowser'
    },
  },
})

type OverlayType = 'elementDetails' | 'relationshipsBrowser' | 'relationshipDetails'

const emitOpened = (overlay: OverlayType | `${OverlayType}-${number}`) =>
  machine.emit({
    type: 'opened',
    overlay: overlay.split('-')[0] as OverlayType,
  })

const emitClosed = (overlay: OverlayType | `${OverlayType}-${number}`) =>
  machine.emit({
    type: 'closed',
    overlay: overlay.split('-')[0] as OverlayType,
  })

const emitIdle = () => machine.emit({ type: 'idle' })

const closeLastOverlay = () =>
  machine.enqueueActions(({ context, enqueue }) => {
    if (context.overlays.length === 0) {
      return
    }
    const lastOverlay = last(context.overlays)?.id
    if (!lastOverlay) {
      return
    }
    enqueue.sendTo(lastOverlay, { type: 'close' })
    enqueue.stopChild(lastOverlay)
    enqueue.assign({
      overlays: context.overlays.filter(o => o.id !== lastOverlay),
    })
    enqueue(emitClosed(lastOverlay))
  })

const closeSpecificOverlay = () =>
  machine.enqueueActions(({ context, enqueue, event }) => {
    assertEvent(event, 'close')
    const actorId = event.actorId
    if (!isString(actorId)) {
      return
    }
    const toClose = context.overlays.find(o => o.id === actorId)?.id
    if (toClose) {
      enqueue.sendTo(toClose, { type: 'close' })
      enqueue.stopChild(toClose)
      enqueue.assign({
        overlays: context.overlays.filter(o => o.id !== toClose),
      })
      enqueue(emitClosed(toClose))
    }
  })

const closeAllOverlays = () =>
  machine.enqueueActions(({ context, enqueue }) => {
    for (const { id } of reverse(context.overlays)) {
      enqueue.sendTo(id, { type: 'close' })
      enqueue.stopChild(id)
      enqueue(emitClosed(id))
    }
    enqueue.assign({ overlays: [] })
  })

const openElementDetails = () =>
  machine.enqueueActions(({ context, enqueue, event }) => {
    assertEvent(event, 'open.elementDetails')
    if (
      context.overlays.some(o =>
        o.type === 'elementDetails'
        && o.subject.element === event.subject.element
        && o.subject.deployment === event.subject.deployment
      )
    ) {
      return
    }
    const id = `elementDetails-${context.seq}` as const
    enqueue.spawnChild('elementDetails', {
      id,
      input: event,
      syncSnapshot: true,
    })
    enqueue.assign({
      seq: context.seq + 1,
      overlays: [
        ...context.overlays,
        {
          id,
          type: 'elementDetails',
          subject: event.subject,
        },
      ],
    })
    enqueue(emitOpened(id))
  })

const changeElementDetails = () =>
  machine.enqueueActions(({ context, enqueue, event }) => {
    assertEvent(event, 'change.elementDetails')
    const overlay = context.overlays.find(o => o.id === event.actorId)
    if (overlay?.type !== 'elementDetails') {
      return
    }
    if (
      overlay.subject.element === event.subject.element
      && overlay.subject.deployment === event.subject.deployment
    ) {
      return
    }
    enqueue.sendTo(overlay.id, { type: 'change.subject', subject: event.subject })
    enqueue.assign({
      overlays: context.overlays.map(o => o.id === overlay.id ? { ...overlay, subject: event.subject } : o),
    })
  })

const openRelationshipDetails = () =>
  machine.enqueueActions(({ context, enqueue, event }) => {
    assertEvent(event, 'open.relationshipDetails')
    const currentOverlay = last(context.overlays)
    if (currentOverlay?.type === 'relationshipDetails') {
      enqueue.sendTo(currentOverlay.id, {
        ...event,
        type: 'navigate.to',
      })
      return
    }
    const id = `relationshipDetails-${context.seq}` as const
    enqueue.spawnChild('relationshipDetails', {
      id,
      input: event,
      syncSnapshot: true,
    })
    enqueue.assign({
      seq: context.seq + 1,
      overlays: [
        ...context.overlays,
        {
          id,
          type: 'relationshipDetails',
        },
      ],
    })
    enqueue(emitOpened(id))
  })

const openRelationshipsBrowser = () =>
  machine.enqueueActions(({ context, enqueue, event }) => {
    assertEvent(event, 'open.relationshipsBrowser')
    const currentOverlay = last(context.overlays)
    if (currentOverlay?.type === 'relationshipsBrowser') {
      enqueue.sendTo(currentOverlay.id, {
        type: 'navigate.to',
        subject: event.subject,
        viewId: event.viewId,
      })
      enqueue.sendTo(currentOverlay.id, {
        type: 'change.scope',
        scope: event.viewId ? event.scope : 'global',
      })
      return
    }
    const id = `relationshipsBrowser-${context.seq}` as const
    enqueue.spawnChild('relationshipsBrowser', {
      id,
      input: event,
      syncSnapshot: true,
    })
    enqueue.assign({
      seq: context.seq + 1,
      overlays: [
        ...context.overlays,
        {
          id,
          type: 'relationshipsBrowser',
          subject: event.subject,
        },
      ],
    })
    enqueue(emitOpened(id))
  })

const openOverlay = () =>
  machine.enqueueActions(({ enqueue, event }) => {
    assertEvent(event, [
      'open.elementDetails',
      'open.relationshipDetails',
      'open.relationshipsBrowser',
    ])
    switch (event.type) {
      case 'open.elementDetails':
        enqueue(openElementDetails())
        break
      case 'open.relationshipDetails':
        enqueue(openRelationshipDetails())
        break
      case 'open.relationshipsBrowser':
        enqueue(openRelationshipsBrowser())
        break
    }
  })

const listenToEsc = () =>
  machine.spawnChild('hotkey', {
    id: 'hotkey',
  })

const stopListeningToEsc = () => machine.stopChild('hotkey')

const _overlaysActorLogic = machine.createMachine({
  id: 'overlays',
  context: () => ({
    seq: 1,
    overlays: [],
  }),
  initial: 'idle',
  on: {
    'close.all': {
      actions: closeAllOverlays(),
      target: '#idle',
    },
    // The relationships browser asks, the overlays of the diagram do it
    'relationshipsBrowser.openRelationshipDetails': {
      actions: raise(({ event }) => ({
        type: 'open.relationshipDetails' as const,
        viewId: event.viewId,
        source: event.source,
        target: event.target,
      })),
    },
    'relationshipsBrowser.openSource': {
      actions: sendTo(typedSystem.diagramActor, ({ event }) => ({
        type: 'open.source' as const,
        relation: event.relation,
      })),
    },
    // The relationship details ask, the diagram does it
    'relationshipDetails.openSource': {
      actions: sendTo(typedSystem.diagramActor, ({ event }) => ({
        type: 'open.source' as const,
        relation: event.relation,
      })),
    },
  },
  states: {
    idle: {
      id: 'idle',
      entry: [
        emitIdle(),
      ],
      on: {
        'open.*': {
          actions: openOverlay(),
          target: 'opened',
        },
      },
    },
    opened: {
      entry: listenToEsc(),
      exit: stopListeningToEsc(),
      initial: 'hasOverlays',
      states: {
        hasOverlays: {
          on: {
            'open.*': {
              actions: openOverlay(),
            },
            'change.elementDetails': {
              actions: changeElementDetails(),
            },
            'close': [
              {
                guard: 'close specific overlay?',
                actions: closeSpecificOverlay(),
                target: 'decide',
              },
              {
                actions: closeLastOverlay(),
                target: 'decide',
              },
            ],
          },
        },
        decide: {
          always: [
            {
              guard: 'has overlays?',
              target: 'hasOverlays',
            },
            {
              target: '#idle',
            },
          ],
        },
      },
    },
    final: {
      entry: [
        closeAllOverlays(),
        stopListeningToEsc(),
      ],
      type: 'final',
    },
  },
})

// type InferredMachine = typeof _overlaysActorLogic
// export interface OverlaysActorLogic extends InferredMachine {}
export interface OverlaysActorLogic extends
  StateMachine<
    OverlaysContext,
    OverlayActorEvent,
    {
      [key: `elementDetails-${number}`]: Overlays.ElementDetails.ActorRef | undefined
      [key: `relationshipDetails-${number}`]: Overlays.RelationshipDetails.ActorRef | undefined
      [key: `relationshipsBrowser-${number}`]: Overlays.RelationshipsBrowser.ActorRef | undefined
    },
    any,
    any,
    any,
    any,
    any,
    never,
    never,
    any,
    OverlayActorEmitedEvent,
    any,
    any
  >
{
}
export const overlaysActorLogic: OverlaysActorLogic = _overlaysActorLogic as any

export type OverlaysActorSnapshot = SnapshotFrom<OverlaysActorLogic>
export interface OverlaysActorRef extends ActorRef<OverlaysActorSnapshot, OverlayActorEvent, OverlayActorEmitedEvent> {}
