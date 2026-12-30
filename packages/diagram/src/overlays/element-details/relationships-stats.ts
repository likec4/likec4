import type { LikeC4Model } from '@likec4/core/model'
import type { RelationId } from '@likec4/core/types'

export type RelationshipsScope = 'global' | 'view'

type RelationshipsCount = {
  total: number
  included: number
}

export type RelationshipsStats = {
  incoming: RelationshipsCount
  outgoing: RelationshipsCount
  hidden: number
}

/**
 * Counts the relationships of the element, and how many of them the view includes when the scope is `view`.
 */
export function relationshipsStats(
  element: LikeC4Model.Element,
  view: LikeC4Model.View,
  scope: RelationshipsScope,
): RelationshipsStats {
  const incoming = [...element.incoming()].map(r => r.id)
  const outgoing = [...element.outgoing()].map(r => r.id)

  if (scope === 'global') {
    return {
      incoming: { total: incoming.length, included: incoming.length },
      outgoing: { total: outgoing.length, included: outgoing.length },
      hidden: 0,
    }
  }

  const isIncluded = (id: RelationId) => view.includesRelation(id)
  return {
    incoming: { total: incoming.length, included: incoming.filter(isIncluded).length },
    outgoing: { total: outgoing.length, included: outgoing.filter(isIncluded).length },
    hidden: [...incoming, ...outgoing].filter(id => !isIncluded(id)).length,
  }
}
