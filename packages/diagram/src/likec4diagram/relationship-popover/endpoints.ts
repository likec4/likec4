import type { LikeC4Model } from '@likec4/core/model'
import type { DiagramNode } from '@likec4/core/types'
import { nameFromFqn } from '@likec4/core'
import { isNestedElementOfDeployedInstanceModel } from '@likec4/core/model'

/**
 * Full name of a relationship endpoint.
 * An element inside a deployed instance has the id of the instance, so its path inside the instance is appended.
 */
export function endpointFqn(endpoint: LikeC4Model.AnyRelation['source']): string {
  if (isNestedElementOfDeployedInstanceModel(endpoint)) {
    const { instance, element } = endpoint
    return instance.id + element.id.slice(instance.element.id.length)
  }
  return endpoint.id
}

/**
 * The endpoint's full id and title, falling back to the path from the diagram node.
 */
export function getEndpoint(
  r: LikeC4Model.AnyRelation,
  endpoint: 'source' | 'target',
  diagramNode: Pick<DiagramNode, 'id' | 'modelRef'>,
): { id: string; label: string } {
  const element = r[endpoint]
  const id = endpointFqn(element)
  const title = element.title?.trim()
  if (title) {
    return { id, label: title }
  }

  const diagramNodeId = r.isDeploymentRelation()
    // Relation defined in deployment model. Use id of the deployment node as is.
    ? diagramNode.id
    // Relation defined in model. Get id of the model element
    : diagramNode.modelRef || ''

  return { id, label: nameFromFqn(diagramNodeId) + id.slice(diagramNodeId.length) }
}
