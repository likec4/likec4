import type { LikeC4Model } from '@likec4/core/model'

export type StructureElement = LikeC4Model.Element | LikeC4Model.DeploymentNode | LikeC4Model.DeployedInstance

const MAX_SIBLINGS = 6

/**
 * Scroll offset that shows the structure from the top, or just enough to reveal a row that ends below the viewport.
 */
export function revealOffset(rowBottom: number, viewportHeight: number): number {
  return Math.max(0, Math.ceil(rowBottom - viewportHeight))
}

/**
 * Ancestors (closest first), siblings and children of the element.
 * When the parent has more than {@link MAX_SIBLINGS} children, only the element is listed and the rest are counted.
 */
export function elementStructure(element: StructureElement) {
  const ancestors: StructureElement[] = [...element.ancestors()]
  const children: StructureElement[] = 'children' in element ? [...element.children()] : []
  const allSiblings: StructureElement[] = element.parent ? [...element.parent.children()] : [element]
  const siblings = allSiblings.length > MAX_SIBLINGS ? [element] : allSiblings
  return {
    ancestors,
    siblings,
    hiddenSiblings: allSiblings.length - siblings.length,
    children,
  }
}
