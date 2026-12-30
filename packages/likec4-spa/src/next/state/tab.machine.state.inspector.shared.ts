import type { DocId, Fqn, NodeId, ViewId } from '@likec4/core/types'
import type { NavigateToParams } from './shell.machine'
import type { TabContext } from './tab.machine.setup'
import type { ElementSubject, InspectorSubject } from './tab.state'
import { shallowEqual } from 'fast-equals'
import { machine, pickedSubject } from './tab.machine.setup'

/*
 * What the states of the inspector share: what a pick on the diagram shows, and the URL the tab asks for.
 */

/**
 * The inspector shows `subject`, with no history: what the diagram picked, or the view.
 * Only the region of the inspector does it (the others ask with `inspector.inspect`)
 */
export const inspect = (subject: InspectorSubject) =>
  machine.assign({ inspector: ({ context }) => ({ ...context.inspector, subject, back: [] }) })

/**
 * The inspector shows what is picked on the diagram. The details the diagram asks for are shown as a link
 * of the inspector is, with a way back; a click starts over
 */
export const showPicked = () =>
  machine.enqueueActions(({ context, event, enqueue }) => {
    const subject = pickedSubject(event)
    if (!subject) {
      return
    }
    if (event.type === 'diagram.openElementDetails' && !shallowEqual(subject, context.inspector.subject)) {
      enqueue.raise({ type: 'inspector.show', subject })
    } else {
      enqueue(inspect(subject))
    }
  })

/**
 * The way back of the expanded inspector, which went from one element to another (the URL did, so the browser
 * may have gone back or forward as well): the elements it showed before, the last one at the end.
 * Going to one of them is going back to it: the way ends before it. The same element (its title changed) keeps it
 */
export function expandedBack(
  back: ReadonlyArray<InspectorSubject>,
  from: ElementSubject,
  to: ElementSubject,
): ReadonlyArray<InspectorSubject> {
  if (shallowEqual(from, to)) {
    return back
  }
  const before = back.findIndex(subject => shallowEqual(subject, to))
  return before >= 0 ? back.slice(0, before) : [...back, from]
}

/**
 * Shows an element on a view: on the view of the tab it is focused there and the inspector shows it at once;
 * for another view the diagram goes there (the URL follows, then the tab), and the inspector shows it then
 */
export const revealElement = () =>
  machine.enqueueActions(({ context, event, enqueue }) => {
    if (event.type !== 'element.reveal') {
      return
    }
    if (context.view.id === event.viewId) {
      const node = context.view.nodes.find(n => n.modelRef === event.fqn)
      if (node) {
        context.diagram.send({ type: 'focus.node', nodeId: node.id as NodeId, autoUnfocus: true })
      }
      enqueue(inspect({ type: 'element', fqn: event.fqn }))
    } else {
      enqueue.assign({ reveal: event.fqn })
      context.diagram.send({ type: 'navigate.to', viewId: event.viewId, focusOnElement: event.fqn })
    }
  })

/**
 * The URL of the tab as it is, with the inspector expanded on `expanded` (collapsed without one),
 * over the doc that is open, unless told another one.
 * The tab does not change its `expandedElement` and its `doc` itself: it asks for this URL and follows it
 */
export function tabUrl(
  context: TabContext,
  expanded: ElementSubject | null,
  doc: DocId | null = context.doc?.id ?? null,
): NavigateToParams {
  const { view, dynamicViewVariant } = context.diagram.getSnapshot().context
  return {
    tabId: context.id,
    projectId: context.projectId,
    viewId: context.view.id as ViewId,
    // the URL of a dynamic view says how the tab draws it
    ...view?._type === 'dynamic' && { dynamicViewVariant },
    ...expanded && { expanded },
    ...doc && { doc },
  }
}
