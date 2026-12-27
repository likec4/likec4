import type { LikeC4Model } from '@likec4/core/model'
import type { Fqn, ViewId } from '@likec4/core/types'
import type { SearchHit } from './model-search'
import { ifind, ihead } from '@likec4/core/utils'
import { useCurrentViewId } from '../../hooks'
import { useShellActor, useTab } from '../state/ctx'
import { selectTabDiagram } from '../state/tab.selectors'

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
 * What the hit offers, the first on Enter, the second on ⌘Enter, the third on ⌥Enter
 */
export function useHitActions(
  model: LikeC4Model.Layouted,
  hit: SearchHit | null,
  close: () => void,
): Action[] {
  const tab = useTab()
  const viewId = useCurrentViewId()
  const shell = useShellActor()
  const diagram = () => selectTabDiagram(tab.getSnapshot())
  const done = (fn: () => void) => () => {
    close()
    fn()
  }

  if (!hit) {
    return []
  }
  const reveal = (fqn: Fqn): Action | null => {
    const element = model.findElement(fqn)
    const view = element && viewToReveal(element, viewId)
    if (!element || !view) {
      return null
    }
    return {
      label: view.id === viewId ? `Show on this view` : `Show on ${view.titleOrId}`,
      keys: '↵',
      run: done(() => tab.send({ type: 'element.reveal', fqn, viewId: view.id })),
    }
  }
  const inspect = (fqn: Fqn, keys: Action['keys']): Action => ({
    label: 'Show in inspector',
    keys,
    // as the details the diagram asks for: shown with a way back, the inspector opens if closed
    run: done(() => tab.send({ type: 'diagram.openElementDetails', fqn })),
  })
  const relationships = (fqn: Fqn, keys: Action['keys']): Action => ({
    label: 'Relationships',
    keys,
    run: done(() => diagram().send({ type: 'open.relationshipsBrowser', fqn })),
  })

  switch (hit.type) {
    case 'element': {
      const show = reveal(hit.id)
      return show
        ? [show, inspect(hit.id, '⌘↵'), relationships(hit.id, '⌥↵')]
        : [inspect(hit.id, '↵'), relationships(hit.id, '⌘↵')]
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
        { ...(reveal(hit.source.id) ?? inspect(hit.source.id, '⌘↵')), label: `Show ${hit.source.title}`, keys: '⌘↵' },
        { ...(reveal(hit.target.id) ?? inspect(hit.target.id, '⌥↵')), label: `Show ${hit.target.title}`, keys: '⌥↵' },
      ]
  }
}
