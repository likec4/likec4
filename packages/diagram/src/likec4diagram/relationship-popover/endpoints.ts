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
 * Full name of a relationship endpoint, and a short one that starts from the diagram node it is drawn on.
 */
export function getEndpointId(
  r: LikeC4Model.AnyRelation,
  endpoint: 'source' | 'target',
  diagramNode: Pick<DiagramNode, 'id' | 'modelRef'>,
): { full: string; short: string } {
  const diagramNodeId = r.isDeploymentRelation()
    // Relation defined in deployment model. Use id of the deployment node as is.
    ? diagramNode.id
    // Relation defined in model. Get id of the model element
    : diagramNode.modelRef || ''

  const full = endpointFqn(r[endpoint])
  const short = nameFromFqn(diagramNodeId) + full.slice(diagramNodeId.length)
  return { full, short }
}
