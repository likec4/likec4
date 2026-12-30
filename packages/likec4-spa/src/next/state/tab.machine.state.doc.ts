import { shallowEqual } from 'fast-equals'
import { assign } from 'xstate'
import { machine } from './tab.machine.setup'
import { tabUrl } from './tab.machine.state.inspector.shared'

/** Asks for the URL of the tab with nothing over its view */
const showView = () =>
  machine.emit(({ context }) => ({ type: 'navigateTo' as const, params: tabUrl(context, null, null) }))

/**
 * The doc over the view of the tab, in place of the diagram (see `OpenDoc`). It follows the URL.
 * What is shown on the diagram closes it: an element revealed on the view, a walkthrough, a comparison of layouts.
 */
export const doc = machine.createStateConfig({
  on: {
    'doc.changed': {
      guard: ({ context, event }) => !shallowEqual(context.doc, event.doc),
      actions: assign({ doc: ({ event }) => event.doc }),
    },
    'doc.close': {
      guard: ({ context }) => context.doc !== null,
      actions: showView(),
    },
    // For another view the URL has no doc anyway; the expanded inspector does it itself, as it collapses
    'element.reveal': {
      guard: ({ context, event }) =>
        context.doc !== null && context.expandedElement === null && context.view.id === event.viewId,
      actions: showView(),
    },
    'diagram.walkthroughStarted': {
      guard: ({ context }) => context.doc !== null,
      actions: showView(),
    },
    'diagram.comparingStarted': {
      guard: ({ context }) => context.doc !== null,
      actions: showView(),
    },
  },
})
