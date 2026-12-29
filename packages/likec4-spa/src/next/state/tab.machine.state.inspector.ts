import type { ViewId } from '@likec4/core/types'
import { shallowEqual } from 'fast-equals'
import { assign, emit, enqueueActions, raise } from 'xstate'
import { machine } from './tab.machine.setup'
import { closed } from './tab.machine.state.inspector.closed'
import { expanded } from './tab.machine.state.inspector.expanded'
import { peek } from './tab.machine.state.inspector.peek'
import { pinned } from './tab.machine.state.inspector.pinned'
import { inspect, revealElement, showPicked, tabUrl } from './tab.machine.state.inspector.shared'
import { InspectViewSubject } from './tab.state'

/**
 * The inspector of the tab: how it is shown (its states, see `InspectorMode`) and what it shows.
 *
 * - `docked`: beside the diagram or over it, `closed`, `peek` or `pinned`;
 * - `expanded`: on an element, in place of the diagram, while the URL has one.
 *
 * Everything that opens, pins, closes, expands or collapses it is an event of the tab: the layout only follows.
 * What happens the same way in every state is here; a state has what it does differently.
 */
export const inspector = machine.createStateConfig({
  initial: 'docked',
  on: {
    'diagram.nodeClick': {
      actions: showPicked(),
    },
    'diagram.edgeClick': {
      guard: 'edges are clickable',
      actions: showPicked(),
    },
    'diagram.openElementDetails': {
      actions: showPicked(),
    },
    // nothing is selected anymore: the view
    'diagram.paneClick': {
      actions: inspect(InspectViewSubject),
    },
    'diagram.openSearch': {
      actions: enqueueActions(({ event, enqueue }) => {
        enqueue.emit({ type: 'search.requested', search: event.search })
      }),
    },
    // the tab asks for its URL with the element: the inspector expands when the tab follows it
    'inspector.expand': {
      actions: emit(({ context, event }) => ({ type: 'navigateTo' as const, params: tabUrl(context, event.fqn) })),
    },
    // a double click on the inspector expands it on the element it shows
    'inspector.dblclick': {
      guard: ({ context }) => context.inspector.subject.type === 'element',
      actions: emit(({ context }) => ({
        type: 'navigateTo' as const,
        params: tabUrl(context, context.inspector.subject.type === 'element' ? context.inspector.subject.fqn : null),
      })),
    },
    'inspector.show': {
      actions: assign({
        inspector: ({ context, event }) => ({
          ...context.inspector,
          subject: event.subject,
          back: [...context.inspector.back, context.inspector.subject],
        }),
      }),
    },
    // the tab moved on: another view, another project
    'inspector.inspect': {
      actions: assign({
        inspector: ({ context, event }) => ({ ...context.inspector, subject: event.subject, back: [] }),
      }),
    },
    'inspector.back': {
      guard: ({ context }) => context.inspector.back.length > 0,
      actions: assign({
        inspector: ({ context }) => ({
          ...context.inspector,
          subject: context.inspector.back.at(-1) ?? InspectViewSubject,
          back: context.inspector.back.slice(0, -1),
        }),
      }),
    },
    // an element picked out of a view (the tree of the elements): on the view of the tab
    'element.show': {
      actions: raise(({ context, event }) => ({
        type: 'element.reveal' as const,
        fqn: event.fqn,
        viewId: context.view.id as ViewId,
      })),
    },
    'element.reveal': {
      actions: revealElement(),
    },
    'expandedElement.changed': {
      guard: ({ context, event }) => !shallowEqual(context.expandedElement, event.element),
      actions: enqueueActions(({ event, enqueue }) => {
        enqueue.assign({ expandedElement: event.element })
        if (event.element) {
          // the inspector is on it, so it stays on it when it collapses
          enqueue(inspect({ type: 'element', fqn: event.element.fqn }))
        }
      }),
    },
  },
  states: {
    docked: {
      initial: 'opening',
      // the URL has an element
      always: {
        guard: ({ context }) => context.expandedElement !== null,
        target: 'expanded',
      },
      states: {
        // as the tab was told to start
        opening: {
          always: [
            { guard: ({ context }) => context.inspector.startsAs === 'pinned', target: 'pinned' },
            { guard: ({ context }) => context.inspector.startsAs === 'peek', target: 'peek' },
            { target: 'closed' },
          ],
        },
        closed,
        peek,
        pinned,
        // where the inspector comes back to, when it collapses
        last: {
          type: 'history',
        },
      },
    },
    expanded,
  },
})
