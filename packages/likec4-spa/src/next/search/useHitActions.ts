import type { LikeC4Model } from '@likec4/core/model'
import type { Fqn, ViewId } from '@likec4/core/types'
import type { SearchHit } from './model-search'
import { ifind, ihead } from '@likec4/core/utils'
import { useCurrentViewId } from '../../hooks'
import { useShellActor, useTab, useTabSelector } from '../state/ctx'
import { selectInspectorMode, selectTabDiagram } from '../state/tab.selectors'

export interface Action {
  readonly label: string
  readonly keys: '↵' | '⌘↵' | '⌥↵'
  run(): void
}

/**
 * The view to show an element on: its own, else the view shown if the element is on it, else the first with it
 */
function viewToReveal(element: LikeC4Model.Element, shownViewId: ViewId): LikeC4Model.View | null {
  return element.defaultView
    ?? ifind(element.views(), v => v.id === shownViewId)
    ?? ihead(element.views())
    ?? null
}

/**
 * The deployment view to open for a deployed instance or a deployment node: the first with it,
 * none if the view shown has it already
 */
function viewToOpen(deployed: LikeC4Model.DeploymentElement, shownViewId: ViewId): LikeC4Model.View | null {
  const views = [...deployed.views()]
  return views.some(v => v.id === shownViewId) ? null : views[0] ?? null
}

/**
 * What the hit offers, the first on Enter, the second on ⌘Enter, the third on ⌥Enter.
 * An element is shown on a view first, and in the inspector first while the inspector is expanded:
 * the user reads about elements there, and it stays expanded, on the element found
 */
export function useHitActions(
  model: LikeC4Model.Layouted,
  hit: SearchHit | null,
  close: () => void,
): Action[] {
  const tab = useTab()
  const viewId = useCurrentViewId()
  const shell = useShellActor()
  const expanded = useTabSelector(selectInspectorMode) === 'expanded'
  const diagram = () => selectTabDiagram(tab.getSnapshot())
  const done = (fn: () => void) => () => {
    close()
    fn()
  }

  if (!hit) {
    return []
  }
  const reveal = (fqn: Fqn, keys: Action['keys']): Action | null => {
    const element = model.findElement(fqn)
    const view = element && viewToReveal(element, viewId)
    if (!element || !view) {
      return null
    }
    return {
      label: view.id === viewId ? `Show on this view` : `Show on ${view.titleOrId}`,
      keys,
      run: done(() => tab.send({ type: 'element.reveal', fqn, viewId: view.id })),
    }
  }
  const inspect = (fqn: Fqn, keys: Action['keys']): Action => ({
    label: 'Show in inspector',
    keys,
    // as the details the diagram asks for: shown with a way back, the inspector opens if closed,
    // and an expanded one goes to it
    run: done(() => tab.send({ type: 'diagram.openElementDetails', subject: { type: 'element', fqn } })),
  })
  /** An end of a relationship: where elements are shown first */
  const end = (fqn: Fqn, keys: Action['keys']): Action => (expanded ? null : reveal(fqn, keys)) ?? inspect(fqn, keys)
  const relationships = (fqn: Fqn, keys: Action['keys']): Action => ({
    label: 'Relationships',
    keys,
    run: done(() => diagram().send({ type: 'open.relationshipsBrowser', fqn })),
  })

  switch (hit.type) {
    case 'element': {
      const show = reveal(hit.id, expanded ? '⌘↵' : '↵')
      switch (true) {
        case show === null:
          return [inspect(hit.id, '↵'), relationships(hit.id, '⌘↵')]
        case expanded:
          return [inspect(hit.id, '↵'), show, relationships(hit.id, '⌥↵')]
        default:
          return [show, inspect(hit.id, '⌘↵'), relationships(hit.id, '⌥↵')]
      }
    }
    case 'view':
      return [
        { label: 'Open view', keys: '↵', run: done(() => diagram().send({ type: 'navigate.to', viewId: hit.id })) },
        {
          label: 'Open in new tab',
          keys: '⌘↵',
          run: done(() => {
            const view = model.view(hit.id).$layouted
            return shell.send({ type: 'navigateTo.newtab', params: { view, projectId: model.projectId } })
          }),
        },
      ]
    case 'relationship':
      return [
        {
          label: 'Relationship details',
          keys: '↵',
          run: done(() =>
            diagram().send({
              type: 'open.relationshipDetails',
              params: { source: hit.source.id, target: hit.target.id },
            })
          ),
        },
        { ...end(hit.source.id, '⌘↵'), label: `Show ${hit.source.title}` },
        { ...end(hit.target.id, '⌥↵'), label: `Show ${hit.target.title}` },
      ]
    case 'deployment': {
      const deployed = model.deployment.findElement(hit.id)
      const view = deployed && viewToOpen(deployed, viewId)
      const show: Action = {
        label: 'Show in inspector',
        keys: '↵',
        // as an element: with a way back, the inspector opens if closed
        run: done(() => tab.send({ type: 'diagram.openElementDetails', subject: { type: hit.is, fqn: hit.id } })),
      }
      if (!view) {
        return [show]
      }
      // the view opens as it is: the tab reveals only elements of the model on a view (see `element.reveal`)
      const open: Action = {
        label: `Open ${view.titleOrId}`,
        keys: '⌘↵',
        run: done(() => diagram().send({ type: 'navigate.to', viewId: view.id })),
      }
      return [show, open]
    }
  }
}
