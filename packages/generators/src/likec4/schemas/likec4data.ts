import { produce } from 'immer'
import { entries, isArray, isDeepEqual, isEmptyish, isPlainObject, isString, mapValues, values } from 'remeda'
import * as z from 'zod/v4'
import * as deployment from './deployment'
import * as model from './model'
import * as specification from './specification'
import { views } from './views'

const likec4dataPreTransform = z
  .object({
    ...model.schema.shape,
    views: views,
    deployment: deployment.schema,
    deployments: deployment.schema,
    specification: specification.schema,
  })
  .partial()

export interface ZLikeC4Data extends z.ZodObject<typeof likec4dataPreTransform.shape> {
}

export const likec4data: ZLikeC4Data = likec4dataPreTransform
  .transform(normalizeStyles)
  .transform(shortenInstanceRefs) as any

type LikeC4Data = z.output<ZLikeC4Data>
type ElementData = z.output<typeof model.element>
type ElementSpecificationData = z.output<typeof specification.element>

function normalizeStyles(data: LikeC4Data): LikeC4Data {
  const elementSpecs = data.specification?.elements
  if (!isEmptyish(elementSpecs) && !isEmptyish(data.elements)) {
    data = {
      ...data,
      elements: mapValues(data.elements, element => normalizeElementStyles(element, elementSpecs)),
    }
  }

  return data
}

function normalizeElementStyles(element: ElementData, specs: Record<string, ElementSpecificationData>): ElementData {
  const spec = specs[element.kind]
  if (!spec) {
    return element
  }
  const specStyle = spec.style ?? {}
  return produce(element, draft => {
    for (
      // Remove properties that are the same as the specification
      const key of [
        'description',
        'technology',
        'tags',
        'summary',
      ] satisfies (keyof ElementSpecificationData)[]
    ) {
      const specValue = spec[key]
      const elementValue = element[key]
      if (isDeepEqual(specValue, elementValue)) {
        delete draft[key]
      }
    }
    // Remove metadata keys with the same value as the specification
    if (spec.metadata && element.metadata && draft.metadata) {
      for (const [key, value] of entries(spec.metadata)) {
        if (isDeepEqual(element.metadata[key], value)) {
          delete draft.metadata[key]
        }
      }
      if (isEmptyish(draft.metadata)) {
        delete draft.metadata
      }
    }
    const elementStyle = element.style
    if (!elementStyle) {
      return
    }
    // Remove style properties that are the same as the specification
    for (const [key, value] of entries(specStyle)) {
      if (isDeepEqual(elementStyle[key], value)) {
        delete draft.style![key]
      }
    }
  })
}

type DeploymentData = z.output<typeof deployment.schema>

/**
 * A parsed reference to an element inside a deployed instance has the full id of the element.
 * In DSL the element is named relative to the instance: `prod.app.api`, not `prod.app.cloud.api`
 */
function shortenInstanceRefs(data: LikeC4Data): LikeC4Data {
  const instances = {
    ...elementsOfInstances(data.deployment),
    ...elementsOfInstances(data.deployments),
  }
  const shortenRelations = (deployment: DeploymentData): DeploymentData => ({
    ...deployment,
    ...(deployment.relations && {
      relations: mapValues(deployment.relations, rel => ({
        ...rel,
        source: shortenRefs(rel.source, instances),
        target: shortenRefs(rel.target, instances),
      })),
    }),
  })
  return {
    ...data,
    ...(data.deployment && { deployment: shortenRelations(data.deployment) }),
    ...(data.deployments && { deployments: shortenRelations(data.deployments) }),
    ...(data.views && { views: shortenRefs(data.views, instances) }),
  }
}

/** Ids of deployed instances with the ids of their elements */
function elementsOfInstances(deployment: DeploymentData | undefined): Record<string, string> {
  const result: Record<string, string> = {}
  for (const el of values(deployment?.elements ?? {})) {
    if ('element' in el) {
      result[el.id] = el.element
    }
  }
  return result
}

function shortenRefs<T>(value: T, instances: Record<string, string>): T
function shortenRefs(value: unknown, instances: Record<string, string>): unknown {
  if (isArray(value)) {
    return value.map(item => shortenRefs(item, instances))
  }
  if (!isPlainObject(value)) {
    return value
  }
  if (hasDeployedElement(value)) {
    const instanceOf = instances[value.deployment]
    return instanceOf && value.element.startsWith(`${instanceOf}.`)
      ? { ...value, element: value.element.slice(instanceOf.length + 1) }
      : value
  }
  return mapValues(value, item => shortenRefs(item, instances))
}

function hasDeployedElement(value: object): value is { deployment: string; element: string } {
  return 'deployment' in value && 'element' in value && isString(value.deployment) && isString(value.element)
}
