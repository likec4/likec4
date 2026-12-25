import type { ElementModel, RelationshipModel } from '../../../model'
import type { Elem, PredicateCtx, PredicateExecutor } from '../_types'
import { constant, filter, flatMap, hasAtLeast, map, pipe, piped, prop, when } from 'remeda'
import { ConnectionModel } from '../../../model'
import { type AnyAux, type ModelRelationExpr, FqnRef, ModelFqnExpr } from '../../../types'
import { invariant, isSameHierarchy } from '../../../utils'
import { ifilter, ifind, iflat, iunique, toArray, toSet } from '../../../utils/iterable'
import { intersection, union } from '../../../utils/set'
import { NoWhere } from '../utils'
import {
  findConnectionsBetween,
  findConnectionsWithin,
  includeDescendantsFromMemory,
  resolveAndIncludeFromMemory,
  resolveElements,
} from './_utils'

const isWildcard = ModelFqnExpr.isWildcard

/**
 * The deepest of `selected` that is `element` itself or one of its ancestors,
 * so a relation to a nested element is attached to one selected element only.
 */
const closestSelected = (
  element: ElementModel<AnyAux>,
  selected: ReadonlySet<ElementModel<AnyAux>>,
): ElementModel<AnyAux> | undefined => {
  if (selected.has(element)) {
    return element
  }
  return ifind(element.ancestors(), ancestor => selected.has(ancestor))
}

/**
 * Connections of `elements` with any other element, by relations that satisfy the where clause.
 *
 * The other end is drawn as the closest selected element, unless something inside that element is drawn too.
 */
function findConnectionsWithAny(
  elements: ElementModel<AnyAux>[],
  direction: 'incoming' | 'outgoing' | 'both',
  { memory, where }: Pick<PredicateCtx, 'memory' | 'where'>,
): ConnectionModel<AnyAux>[] {
  const selected = new Set(elements)
  const expanded = new Set([...selected, ...memory.elements].flatMap(el => [...el.ancestors()]))

  const resolveOtherEnd = (otherEnd: ElementModel<AnyAux>) => {
    const closest = closestSelected(otherEnd, selected)
    return closest && !expanded.has(closest) ? closest : otherEnd
  }
  const outgoingOf = (element: ElementModel<AnyAux>) =>
    pipe(
      [...element.allOutgoing],
      filter(r => where(r) && closestSelected(r.source, selected) === element && !isSameHierarchy(element, r.target)),
      map(r => new ConnectionModel(element, resolveOtherEnd(r.target), new Set([r]))),
    )
  const incomingOf = (element: ElementModel<AnyAux>) =>
    pipe(
      [...element.allIncoming],
      filter(r => where(r) && closestSelected(r.target, selected) === element && !isSameHierarchy(element, r.source)),
      map(r => new ConnectionModel(resolveOtherEnd(r.source), element, new Set([r]))),
    )

  return elements.flatMap(element => [
    ...(direction === 'incoming' ? [] : outgoingOf(element)),
    ...(direction === 'outgoing' ? [] : incomingOf(element)),
  ])
}

export const DirectRelationExprPredicate: PredicateExecutor<ModelRelationExpr.Direct<AnyAux>> = {
  include: ({ expr: { source, target, isBidirectional = false }, memory, model, stage, where, filterWhere }) => {
    const sourceIsWildcard = isWildcard(source)
    const targetIsWildcard = isWildcard(target)

    const connections = [] as ConnectionModel<AnyAux>[]
    switch (true) {
      // This is a special case, we look for all relationships that satisfy the where clause
      // * -> * ; Empty memory; Where clause
      case sourceIsWildcard && targetIsWildcard && memory.isEmpty() && where !== NoWhere: {
        const connections = pipe(
          model.relationships(),
          ifilter(where),
          toArray(),
          map(r => new ConnectionModel(r.source, r.target, new Set([r]))),
        )
        stage.addConnections(connections)
        return stage
      }

      // This is a special case, we look for all relationships between elements that satisfy the where clause
      // * -> *; Not empty memory; Where clause
      case sourceIsWildcard && targetIsWildcard && !memory.isEmpty() && where !== NoWhere: {
        connections.push(
          ...findConnectionsWithin(memory.elements),
        )
        break
      }

      // * -> *
      case sourceIsWildcard && targetIsWildcard: {
        connections.push(
          ...findConnectionsWithin(model.roots()),
        )
        break
      }

      // This is a special case, we look for all relationships that satisfy the where clause
      // element -> *; Where clause
      case !sourceIsWildcard && targetIsWildcard && where !== NoWhere: {
        stage.addConnections(
          findConnectionsWithAny(resolveElements(model, source), isBidirectional ? 'both' : 'outgoing', {
            memory,
            where,
          }),
        )
        return stage
      }

      // element -> *
      case !sourceIsWildcard && targetIsWildcard: {
        const [sources, targets] = resolveWildcard(source, { memory, model })
        const dir = isBidirectional ? 'both' : 'directed'
        for (const source of sources) {
          connections.push(
            ...findConnectionsBetween(source, targets, dir),
          )
        }
        break
      }

      // This is a special case, we look for all relationships that satisfy the where clause
      // * -> element; Where clause
      case sourceIsWildcard && !targetIsWildcard && where !== NoWhere: {
        stage.addConnections(
          findConnectionsWithAny(resolveElements(model, target), isBidirectional ? 'both' : 'incoming', {
            memory,
            where,
          }),
        )
        return stage
      }

      // * -> element
      case sourceIsWildcard && !targetIsWildcard: {
        const [targets, sources] = resolveWildcard(target, { memory, model })
        const dir = isBidirectional ? 'both' : 'directed'
        for (const source of sources) {
          connections.push(
            ...findConnectionsBetween(source, targets, dir),
          )
        }
        break
      }

      default: {
        invariant(!isWildcard(source), 'Inference failed - source must be not a wildcard')
        invariant(!isWildcard(target), 'Inference failed - target must be not a wildcard')
        const sources = resolveAndIncludeFromMemory(source, { memory, model })
        const targets = resolveAndIncludeFromMemory(target, { memory, model })
        const dir = isBidirectional ? 'both' : 'directed'
        for (const source of sources) {
          connections.push(
            ...findConnectionsBetween(source, targets, dir),
          )
        }
      }
    }

    stage.addConnections(
      filterWhere(connections),
    )

    return stage
  },
  exclude: ({ expr: { source, target, isBidirectional }, model, memory, stage, where }) => {
    const sourceIsWildcard = isWildcard(source)
    const targetIsWildcard = isWildcard(target)

    let relations: Set<RelationshipModel<AnyAux>>

    switch (true) {
      // * -> *
      case sourceIsWildcard && targetIsWildcard: {
        relations = pipe(
          memory.connections,
          flatMap(piped(
            prop('relations'),
            ifilter(where),
            toArray(),
          )),
          toSet(),
        )
        break
      }

      // element -> *
      case !sourceIsWildcard && targetIsWildcard: {
        const sources = resolveElements(model, source)
        relations = pipe(
          sources,
          flatMap(source =>
            pipe(
              source,
              when(constant(isBidirectional === true), {
                onTrue: s => union(s.allIncoming, s.allOutgoing),
                onFalse: s => s.allOutgoing,
              }),
              ifilter(where),
              toArray(),
            )
          ),
          toSet(),
        )
        break
      }

      // * -> element
      case sourceIsWildcard && !targetIsWildcard: {
        const targets = resolveElements(model, target)
        relations = pipe(
          targets,
          flatMap(target =>
            pipe(
              target,
              when(constant(isBidirectional === true), {
                onTrue: s => union(s.allIncoming, s.allOutgoing),
                onFalse: s => s.allIncoming,
              }),
              ifilter(where),
              toArray(),
            )
          ),
          toSet(),
        )
        break
      }

      default: {
        invariant(!isWildcard(source), 'Inference failed - source must be not a wildcard')
        invariant(!isWildcard(target), 'Inference failed - target must be not a wildcard')
        const sources = resolveElements(model, source)
        const targets = resolveElements(model, target)

        let accum = new Set<RelationshipModel<AnyAux>>()
        for (const source of sources) {
          for (const target of targets) {
            if (isSameHierarchy(source, target)) {
              continue
            }
            accum = union(
              accum,
              intersection(source.allOutgoing, target.allIncoming),
              isBidirectional ? intersection(target.allOutgoing, source.allIncoming) : new Set(),
            )
          }
        }

        relations = toSet(ifilter(accum, where))
      }
    }

    stage.excludeRelations(relations)
    return stage
  },
}

/**
 * Resolve elements for both source and target, when one of them is a wildcard
 */
function resolveWildcard(
  nonWildcard: ModelFqnExpr.NonWildcard,
  { memory, model }: Pick<PredicateCtx, 'model' | 'memory'>,
): [elements: Elem[], wildcard: Elem[]] {
  let sources = resolveElements(model, nonWildcard)
  if (!hasAtLeast(sources, 1)) {
    return [[], []]
  }

  if (ModelFqnExpr.isModelRef(nonWildcard)) {
    const parent = model.element(FqnRef.flatten(nonWildcard.ref))
    const targets = toArray(parent.ascendingSiblings())
    return [
      includeDescendantsFromMemory(sources, memory),
      includeDescendantsFromMemory(targets, memory),
    ]
  }
  const targets = pipe(
    sources,
    map(el => el.ascendingSiblings()),
    iflat(),
    iunique(),
    toArray(),
    all => includeDescendantsFromMemory(all, memory),
  )
  return [sources, targets]
}
