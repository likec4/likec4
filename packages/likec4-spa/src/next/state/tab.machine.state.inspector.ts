import type { ViewId } from '@likec4/core/types'
import { shallowEqual } from 'fast-equals'
import { assign, emit, enqueueActions, raise } from 'xstate'
import { answeredNodeSubject, machine } from './tab.machine.setup'
import { closed } from './tab.machine.state.inspector.closed'
import { expanded } from './tab.machine.state.inspector.expanded'
import { peek } from './tab.machine.state.inspector.peek'
import { pinned } from './tab.machine.state.inspector.pinned'
import { expandedBack, inspect, revealElement, showPicked, tabUrl } from './tab.machine.state.inspector.shared'
import { expandedSubject, InspectViewSubject, isElementSubject } from './tab.state'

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
    // a node of a deployment view does not say what it is: the tab asks, and the answer picks it
    'diagram.nodeClick': {
      actions: enqueueActions(({ event, enqueue }) => {
        const { deploymentRef, modelRef } = event.node
        switch (true) {
          case !!deploymentRef:
            enqueue.emit({
              type: 'deployment.asked',
              question: { fqn: deploymentRef, for: 'click', modelRef: modelRef ?? null },
            })
            break
          case !!modelRef:
            enqueue.raise({ type: 'diagram.nodePicked', subject: { type: 'element', fqn: modelRef } })
            break
          // a node that stands for nothing: the view
          default:
            enqueue.raise({ type: 'diagram.nodePicked', subject: InspectViewSubject })
        }
      }),
    },
    'diagram.nodePicked': {
      actions: showPicked(),
    },
    'diagram.edgeClick': {
      guard: 'edges are clickable',
      actions: showPicked(),
    },
    'diagram.openElementDetails': {
      actions: showPicked(),
    },
    // first it is answered what it is, an instance or a deployment node: then its details are shown
    'deployment.show': {
      actions: emit(({ event }) => ({
        type: 'deployment.asked' as const,
        question: { fqn: event.fqn, for: 'details' as const, modelRef: null },
      })),
    },
    // the tab did not wait for it: it only picks what was asked about
    'deployment.answered': {
      actions: enqueueActions(({ event: { question, answer }, enqueue }) => {
        switch (true) {
          case question.for === 'click':
            enqueue.raise({ type: 'diagram.nodePicked', subject: answeredNodeSubject(question, answer) })
            break
          // the model has none: no details to show
          case !!answer:
            enqueue.raise({ type: 'diagram.openElementDetails', subject: { type: answer.type, fqn: question.fqn } })
            break
        }
      }),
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
    // the tab asks for its URL with it: the inspector expands when the tab follows it
    'inspector.expand': {
      actions: emit(({ context, event }) => ({ type: 'navigateTo' as const, params: tabUrl(context, event.subject) })),
    },
    // a double click on the inspector expands it on what it shows, if that is an element
    'inspector.dblclick': {
      guard: ({ context }) => isElementSubject(context.inspector.subject),
      actions: emit(({ context }) => ({
        type: 'navigateTo' as const,
        params: tabUrl(context, isElementSubject(context.inspector.subject) ? context.inspector.subject : null),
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
    // an element picked out of a view (the tree of the elements): on the view of the tab,
    // or beside the doc that is over the view
    'element.show': [
      {
        guard: ({ context }) => context.doc !== null,
        actions: raise(({ event }) => ({
          type: 'diagram.openElementDetails' as const,
          subject: { type: 'element' as const, fqn: event.fqn },
        })),
      },
      {
        actions: raise(({ context, event }) => ({
          type: 'element.reveal' as const,
          fqn: event.fqn,
          viewId: context.view.id as ViewId,
        })),
      },
    ],
    'element.reveal': {
      actions: revealElement(),
    },
    'expandedElement.changed': {
      guard: ({ context, event }) => !shallowEqual(context.expandedElement, event.element),
      actions: enqueueActions(({ context, event, enqueue }) => {
        const from = context.expandedElement
        enqueue.assign({ expandedElement: event.element })
        if (!event.element) {
          return
        }
        // the inspector is on it, so it stays on it when it collapses
        const subject = expandedSubject(event.element)
        if (!from) {
          enqueue(inspect(subject))
          return
        }
        // expanded already, it goes from one element to another: with a way back (see `expandedBack`)
        const back = expandedBack(context.inspector.back, expandedSubject(from), subject)
        enqueue.assign({ inspector: { ...context.inspector, subject, back } })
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
