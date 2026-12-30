import type { Ctx } from '../memory/memory'
import { differenceConnections } from '../../../model'
import { difference } from '../../../utils'
import { AbstractStageExclude } from '../../memory'

type Connections = Ctx['MutableState']['connections']

// Intersection by id and relations
const keepRemaining = (explicitConnections: Connections, connections: Connections): Connections => {
  const excluded = differenceConnections(explicitConnections, connections)
  return differenceConnections(explicitConnections, excluded)
}

export class StageExclude extends AbstractStageExclude<Ctx> {
  protected override postcommit(state: Ctx['MutableState']) {
    for (const element of difference(this.memory.explicits, state.explicits)) {
      state.explicitFirstSeenIn.delete(element)
    }
    for (const element of difference(this.memory.elements, state.elements)) {
      state.lastSeenIn.delete(element)
    }
    state.explicitConnections = keepRemaining(state.explicitConnections, state.connections)
    return state
  }
}
