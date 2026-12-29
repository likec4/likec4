import { machine } from './tab.machine.setup'
import { revealElement, tabUrl } from './tab.machine.state.inspector.shared'
import { isElementSubject } from './tab.state'

/** Asks for the URL of the tab with nothing to expand on: the inspector collapses when the tab follows it */
const collapse = () => machine.emit(({ context }) => ({ type: 'navigateTo' as const, params: tabUrl(context, null) }))

/**
 * The inspector is expanded on an element, a deployed instance or a deployment node, in place of the diagram
 * (see `ExpandedElement`). It follows the URL: another one goes there, with the history of the browser,
 * and it collapses when the URL has none anymore. Back to what it was as a dock then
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
    // a link of the inspector to another element, of the model or of the deployment model
    'inspector.show': {
      guard: ({ event }) => isElementSubject(event.subject),
      actions: machine.emit(({ context, event }) => ({
        type: 'navigateTo' as const,
        params: tabUrl(
          context,
          event.type === 'inspector.show' && isElementSubject(event.subject) ? event.subject : null,
        ),
      })),
    },
    // an element picked out of a view (the tree of the elements)
    'element.show': {
      actions: machine.emit(({ context, event }) => ({
        type: 'navigateTo' as const,
        params: tabUrl(context, event.type === 'element.show' ? { type: 'element', fqn: event.fqn } : null),
      })),
    },
    // shown on the view under the inspector: it collapses (for another view the URL has no element anyway)
    'element.reveal': [
      {
        guard: ({ context, event }) => context.view.id === event.viewId,
        actions: [revealElement(), collapse()],
      },
      {
        actions: revealElement(),
      },
    ],
  },
})
