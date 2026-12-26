import type { Fqn } from '@likec4/core/types'
import { type LikeC4Model, isDeploymentElementModel, isElementModel } from '@likec4/core/model'

/** An end of a relationship, of the model or of the deployment */
export type Endpoint = LikeC4Model.Element | LikeC4Model.DeploymentRelationEndpoint

/**
 * Whether the node of the edge is itself the end of the relationship, rather than a container of it.
 * An element inside a deployed instance has the id of the instance, but no node of its own:
 * the node of the instance only contains it.
 */
export function isNodeDirectEndpoint(node: LikeC4Model.Node, endpoint: Endpoint): boolean {
  if (isElementModel(endpoint)) {
    return node.hasElement() && node.element.id === endpoint.id
  }
  return isDeploymentElementModel(endpoint) && node.hasDeployment() && node.deployment.id === endpoint.id
}

/**
 * The element of the model the end stands for, `null` for a deployment node: it has none
 */
export function endpointElement(endpoint: Endpoint): Fqn | null {
  if (isElementModel(endpoint)) {
    return endpoint.id
  }
  if (isDeploymentElementModel(endpoint)) {
    return endpoint.isInstance() ? endpoint.element.id : null
  }
  return endpoint.element.id
}
