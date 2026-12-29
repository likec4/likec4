import type { LikeC4Model } from '@likec4/core/model'
import type { DeploymentFqn, ElementShape, ViewId } from '@likec4/core/types'
import { useLikeC4Model } from '@likec4/diagram'
import { useCurrentViewId } from '../../hooks'

/** How an element is drawn: on the view shown if it is there, or as the model has it */
export type ElementLook = { shape: ElementShape; fill: string }

/**
 * In a component, prefer the `useElementLook` hook: it takes the right model.
 */
export function elementLook(
  element: LikeC4Model.Element,
  /**
   * The model of the diagram (`useLikeC4Model`), not `element.$model`.
   *
   * With a model diff selected, an element comes from the model before or after the diff, and neither has the view
   * on the screen: the elements the diff adds would lose the color and shape of the view, and `findNodeWithElement`
   * throws in the model after the diff, when its views still have nodes of the elements the diff removes.
   */
  model: LikeC4Model,
  /**
   * Current view id
   */
  viewId: ViewId | null | undefined,
): ElementLook {
  const { shape, color } = (viewId ? model.findView(viewId)?.findNodeWithElement(element.id) : null) ?? element
  return { shape, fill: model.$styles.colors(color).elements.fill }
}

/** The shape and color of an element, as on the current view (with a model diff selected, as on its compare view) */
export function useElementLook(): (element: LikeC4Model.Element) => ElementLook {
  const model = useLikeC4Model()
  const viewId = useCurrentViewId()
  return element => elementLook(element, model, viewId)
}

/**
 * The node of the view that stands for a deployment element: what `findNodeWithElement` is for an element
 */
function findNodeWithDeployment(view: LikeC4Model.View, deployment: DeploymentFqn) {
  if (!view.includesDeployment(deployment)) {
    return null
  }
  for (const node of view.nodes()) {
    if (node.$node.deploymentRef === deployment) {
      return node
    }
  }
  return null
}

/** The node of a deployment node, if it is drawn as its only instance (see `isDrawnAsInstance`) */
function asItsOnlyInstance<N extends { $node: { modelRef?: unknown; children: ReadonlyArray<unknown> } }>(
  node: N | null,
): N | null {
  return node && !!node.$node.modelRef && node.$node.children.length === 0 ? node : null
}

/**
 * In a component, prefer the `useInstanceLook` hook: it takes the right model (see `elementLook`).
 */
export function instanceLook(
  instance: LikeC4Model.DeployedInstance,
  /** The model of the diagram (`useLikeC4Model`), not `instance.$model` */
  model: LikeC4Model,
  /** Current view id */
  viewId: ViewId | null | undefined,
): ElementLook {
  const view = viewId ? model.findView(viewId) : null
  // A deployment view draws the instance itself, or the deployment node that holds it as its only instance:
  // then that node has nothing inside (drawn around the instance, it is a deployment node of its own look).
  // Another view draws its element, if any
  const node = view?.isDeploymentView()
    ? findNodeWithDeployment(view, instance.id) ?? asItsOnlyInstance(findNodeWithDeployment(view, instance.parent.id))
    : view?.findNodeWithElement(instance.element.id)
  const { shape, color } = node ?? instance
  return { shape, fill: model.$styles.colors(color).elements.fill }
}

/**
 * The shape and color of a deployed instance, as on the current view: as its own node on a deployment view,
 * as the node of its element on another view, or as the model has it
 */
export function useInstanceLook(): (instance: LikeC4Model.DeployedInstance) => ElementLook {
  const model = useLikeC4Model()
  const viewId = useCurrentViewId()
  return instance => instanceLook(instance, model, viewId)
}
