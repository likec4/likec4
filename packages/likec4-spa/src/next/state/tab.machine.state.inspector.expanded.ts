import { machine } from './tab.machine.setup'
import { revealElement, tabUrl } from './tab.machine.state.inspector.shared'
import { isElementSubject } from './tab.state'

/** Asks for the URL of the tab with nothing to expand on: the inspector collapses when the tab follows it */
const collapse = () => machine.emit(({ context }) => ({ type: 'navigateTo' as const, params: tabUrl(context, null) }))

/**
 * The inspector is expanded on an element, a deployed instance or a deployment node, in place of the diagram
 * (see `ExpandedElement`). It follows the URL, and collapses when the URL has none anymore: back to what it was
 * as a dock then. Going to another element changes the URL in place, and the inspector keeps the way back
 * through the elements it showed, as the dock does through its links
 */
export const expanded = machine.createStateConfig({
  entry: machine.assign({ inspector: ({ context }) => ({ ...context.inspector, shownAs: 'expanded' as const }) }),
  always: {
    guard: ({ context }) => context.expandedElement === null,
    target: 'docked.last',
  },
  on: {
    'inspector.collapse': {
      actions: collapse(),
    },
    'inspector.toggle': {
      actions: collapse(),
    },
    'inspector.dblclick': {
      actions: collapse(),
    },
    // Back to the element it showed before, a link of the inspector to another element (of the model or
    // of the deployment model), an element picked out of a view (the tree of the elements): the URL changes
    // in place. The page is one entry in the history of the browser, whatever it showed on the way:
    // from there the browser goes back to where the page was opened, and its own way back is `inspector.back`
    'inspector.back': {
      guard: ({ context }) => {
        const last = context.inspector.back.at(-1)
        return !!last && isElementSubject(last)
      },
      actions: {
        type: 'replaceUrl',
        params: ({ context }) => {
          const last = context.inspector.back.at(-1)
          return tabUrl(context, last && isElementSubject(last) ? last : null)
        },
      },
    },
    'inspector.show': {
      guard: ({ event }) => isElementSubject(event.subject),
      actions: {
        type: 'replaceUrl',
        params: ({ context, event }) =>
          tabUrl(context, event.type === 'inspector.show' && isElementSubject(event.subject) ? event.subject : null),
      },
    },
    'element.show': {
      actions: {
        type: 'replaceUrl',
        params: ({ context, event }) =>
          tabUrl(context, event.type === 'element.show' ? { type: 'element', fqn: event.fqn } : null),
      },
    },
    // shown on the view under the inspector: it collapses, and a doc between them closes
    // (for another view the URL has neither anyway)
    'element.reveal': [
      {
        guard: ({ context, event }) => context.view.id === event.viewId,
        actions: [
          revealElement(),
          machine.emit(({ context }) => ({ type: 'navigateTo' as const, params: tabUrl(context, null, null) })),
        ],
      },
      {
        actions: revealElement(),
      },
    ],
  },
})
