import type { AnyAux, ComputedEdge, DeploymentViewRule } from '../../types'
import type { ExpandableConnection, ExpandableRelation, FilterableEdge } from '../utils/relationExpressionToPredicates'
import { findLast, map } from 'remeda'
import { type DeploymentConnectionModel, type LikeC4DeploymentModel, LikeC4Model } from '../../model'
import {
  type ComputedDeploymentView,
  type ParsedDeploymentView as DeploymentView,
  _stage,
  _type,
  FqnExpr,
  isViewRuleAutoLayout,
  isViewRuleGroup,
  isViewRulePredicate,
  RelationExpr,
  whereOperatorAsPredicate,
} from '../../types'
import { createApplyCustomElementProperties } from '../utils/applyCustomElementProperties'
import { applyCustomRelationProperties } from '../utils/applyCustomRelationProperties'
import { buildElementNotations } from '../utils/buildElementNotations'
import { linkNodesWithEdges } from '../utils/link-nodes-with-edges'
import { createRelationExpressionToPredicates } from '../utils/relationExpressionToPredicates'
import { topologicalSort } from '../utils/topological-sort'
import { calcViewLayoutHash } from '../utils/view-hash'
import { withResolvedRouting } from '../utils/view-routing'
import { Memory } from './memory'
import { matchRelation, predicateToPatch } from './predicates'
import { StageFinal } from './stages/stage-final'
import {
  applyDeploymentNavigateTo,
  applyDeploymentViewRuleStyles,
  buildNodes,
  collectDeploymentRankConstraints,
  deploymentElementExprToPredicate,
  deploymentExpressionToPredicate,
  findConnection,
  toComputedEdges,
} from './utils'

// deploymentExpressionToPredicate uses FqnExpr (not ModelFqnExpr) — the `as any` bridge
// is needed because createRelationExpressionToPredicates types the builder for ModelFqnExpr.
// The runtime behavior is safe: both builders return (node: { id: string }) => boolean.
const deploymentRelationExprToPredicate = createRelationExpressionToPredicates(
  deploymentExpressionToPredicate as any,
)

/**
 * Predicate for a custom relation expression (`with { ... }`) over computed edges.
 * `where` conditions are checked against the relationships behind the edge,
 * the same way the include and exclude predicates check them.
 */
function deploymentCustomRelationPredicate<A extends AnyAux>(model: LikeC4Model<A>) {
  return (expr: RelationExpr.OrWhere<A>) => {
    if (!RelationExpr.isWhere(expr)) {
      return deploymentRelationExprToPredicate(expr)
    }
    const predicate = deploymentRelationExprToPredicate(expr.where.expr)
    const where = whereOperatorAsPredicate(expr.where.condition)
    return (edge: FilterableEdge<A>, { relations, dir }: ComputedEdge<A>) => {
      if (!predicate(edge)) {
        return false
      }
      const source = edge.source.deploymentRef ? model.deployment.findElement(edge.source.deploymentRef) : null
      const target = edge.target.deploymentRef ? model.deployment.findElement(edge.target.deploymentRef) : null
      if (!source || !target) {
        return false
      }
      const matches = matchRelation({ source, target }, where)
      // A bidirectional edge also holds the relationships going the other way
      const [reverse] = dir === 'both' ? findConnection(target, source, 'directed') : []
      const reverseIds = new Set<string>(
        reverse ? [...reverse.relations.model, ...reverse.relations.deployment].map(r => r.id) : [],
      )
      return relations.some(id => {
        const relation = reverseIds.has(id) ? null : model.findRelationship(id)
        return relation != null && matches(relation)
      })
    }
  }
}

function buildExpandPredicate<A extends AnyAux>(
  model: LikeC4Model<any>,
  rules: DeploymentViewRule<A>[],
): ((rel: ExpandableRelation) => boolean) | undefined {
  const multipleRules: RelationExpr.Custom<A>[] = []
  const multipleFalseRules: RelationExpr.Custom<A>[] = []

  for (const rule of rules) {
    if (isViewRulePredicate(rule) && 'include' in rule) {
      for (const expr of rule.include) {
        if (RelationExpr.isCustom(expr)) {
          if (expr.customRelation.multiple === true) {
            multipleRules.push(expr)
          } else if (expr.customRelation.multiple === false) {
            multipleFalseRules.push(expr)
          }
        }
      }
    }
  }

  const multipleKinds = new Set<string>()
  const relSpecs = model.specification.relationships
  for (const kind of Object.keys(relSpecs)) {
    const spec = relSpecs[kind as keyof typeof relSpecs] as any
    // The spec may have `multiple` nested under `style` (buildModel.ts) or flat (builder)
    const style = spec?.style ?? spec
    if (style?.multiple) {
      multipleKinds.add(kind)
    }
  }

  if (multipleRules.length === 0 && multipleFalseRules.length === 0 && multipleKinds.size === 0) {
    return undefined
  }

  const rulePredicates = multipleRules.map(r => ({
    pred: deploymentRelationExprToPredicate(r.customRelation.expr),
  }))
  const falseRulePredicates = multipleFalseRules.map(r => ({
    pred: deploymentRelationExprToPredicate(r.customRelation.expr),
  }))

  return (rel: ExpandableRelation, connection?: ExpandableConnection) => {
    // Resolve source/target properties for deployment relation endpoints.
    // NestedElementOfDeployedInstanceModel lacks tags/kind/metadata,
    // so reach through to the instance's element.
    const resolveEndpoint = (ep: any) => {
      if (ep && typeof ep === 'object') {
        if ('tags' in ep && 'kind' in ep && 'metadata' in ep) {
          return ep
        }
        if (ep.instance && ep.element) {
          return {
            id: ep.id,
            tags: ep.instance.tags,
            kind: ep.element.kind,
            metadata: ep.instance.metadata,
          }
        }
      }
      return ep ?? {}
    }
    const source = resolveEndpoint(connection?.source ?? rel.source)
    const target = resolveEndpoint(connection?.target ?? rel.target)

    if (falseRulePredicates.length > 0) {
      for (const { pred } of falseRulePredicates) {
        if (
          pred({
            source: source as any,
            target: target as any,
            kind: rel.kind as any,
            tags: rel.tags as any,
            metadata: rel.metadata as any,
          })
        ) {
          return false
        }
      }
    }

    if (multipleKinds.size > 0) {
      const kind = rel.kind
      if (kind && multipleKinds.has(kind)) {
        return true
      }
    }

    if (rulePredicates.length > 0) {
      for (const { pred } of rulePredicates) {
        if (
          pred({
            source: source as any,
            target: target as any,
            kind: rel.kind as any,
            tags: rel.tags as any,
            metadata: rel.metadata as any,
          })
        ) {
          return true
        }
      }
    }

    return false
  }
}

export function processPredicates(
  model: LikeC4DeploymentModel<any>,
  rules: DeploymentViewRule<any>[],
) {
  const memory = processGroupRules(model, Memory.empty(), rules)
  let includeAncestors = false

  for (const rule of rules) {
    if ('includeAncestors' in rule) {
      includeAncestors = rule.includeAncestors
    }
  }
  return StageFinal.for(memory, includeAncestors).commit()
}

function processGroupRules(
  model: LikeC4DeploymentModel<AnyAux>,
  memory: Memory,
  rules: DeploymentViewRule<AnyAux>[],
): Memory {
  for (const rule of rules) {
    if (isViewRuleGroup(rule)) {
      memory = processGroupRules(model, memory.enterGroup(rule), rule.groupRules).leaveGroup()
      continue
    }
    if (isViewRulePredicate(rule)) {
      const op = 'include' in rule ? 'include' : 'exclude'
      for (const expr of rule.include ?? rule.exclude) {
        const stage = op === 'include' ? memory.stageInclude(expr) : memory.stageExclude(expr)
        memory = (predicateToPatch(op, { expr, model, stage, memory, where: null }) ?? stage).commit()
      }
    }
  }
  return memory
}

function flattenDeploymentRules<A extends AnyAux>(rules: DeploymentViewRule<A>[]): DeploymentViewRule<A>[] {
  return rules.flatMap(rule => isViewRuleGroup(rule) ? flattenDeploymentRules(rule.groupRules) : [rule])
}

export function computeDeploymentView<M extends AnyAux>(
  likec4model: LikeC4Model<M>,
  {
    docUri: _docUri, // exclude docUri
    rules, // exclude rules
    ...view
  }: DeploymentView<NoInfer<M>>,
): ComputedDeploymentView<M> {
  const memory = processPredicates(likec4model.deployment, rules)
  const flatRules = flattenDeploymentRules(rules)

  const nodesMap = buildNodes(likec4model, memory)

  const expandPredicate = buildExpandPredicate(likec4model, flatRules)

  const computedEdges = toComputedEdges(
    memory.connections as unknown as DeploymentConnectionModel<M>[],
    expandPredicate,
  )

  linkNodesWithEdges(nodesMap, computedEdges)

  const sorted = topologicalSort({
    nodes: nodesMap,
    edges: computedEdges,
  })

  const applyCustomElementProperties = createApplyCustomElementProperties({
    guard: FqnExpr.isCustom<M>,
    toPredicate: expr => deploymentElementExprToPredicate(likec4model.deployment, expr),
  })
  const nodes = applyCustomElementProperties(
    flatRules,
    applyDeploymentNavigateTo(
      likec4model.deployment,
      flatRules,
      applyDeploymentViewRuleStyles(flatRules, sorted.nodes),
    ),
  )

  const autoLayoutRule = findLast(rules, isViewRuleAutoLayout)

  const elementNotations = buildElementNotations(nodes)
  const ranks = collectDeploymentRankConstraints(flatRules, nodes)

  return calcViewLayoutHash({
    ...withResolvedRouting(view, likec4model.$styles.defaults.view.routing),
    [_stage]: 'computed',
    [_type]: 'deployment',
    autoLayout: {
      direction: autoLayoutRule?.direction ?? 'TB',
      ...(autoLayoutRule?.nodeSep && { nodeSep: autoLayoutRule.nodeSep }),
      ...(autoLayoutRule?.rankSep && { rankSep: autoLayoutRule.rankSep }),
      ...(autoLayoutRule?.compoundSep && { compoundSep: autoLayoutRule.compoundSep }),
    },
    edges: applyCustomRelationProperties(
      flatRules as any,
      nodes,
      sorted.edges,
      likec4model,
      deploymentCustomRelationPredicate(likec4model),
    ),
    nodes: map(nodes, n => {
      if (n.icon === 'none') {
        delete n.icon
      }
      return n
    }),
    ...(elementNotations.length > 0 && {
      notation: {
        nodes: elementNotations,
      },
    }),
    ...(ranks.length > 0 && { ranks }),
  })
}
