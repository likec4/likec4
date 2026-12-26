import type { LikeC4Model } from '@likec4/core/model'
import type { ElementShape, ViewId } from '@likec4/core/types'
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
