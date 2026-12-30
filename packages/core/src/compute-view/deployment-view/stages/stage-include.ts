import type { NodeId } from '../../../types'
import type { Ctx } from '../memory/memory'
import { dropWhile, forEach, pipe, take, zip } from 'remeda'
import { mergeConnections } from '../../../model'
import { difference, isIterable } from '../../../utils'
import { toArray } from '../../../utils/iterable'
import { type CtxConnection, type CtxElement, AbstractStageInclude } from '../../memory'
import { cleanCrossBoundary, cleanRedundantRelationships } from '../clean-connections'
import { findConnection, findConnectionsBetween } from '../utils'

type Elem = CtxElement<Ctx>
type Connection = CtxConnection<Ctx>

export class StageInclude extends AbstractStageInclude<Ctx> {
  // Connections from this stage, included by their exact endpoints
  private explicitConnections: Connection[] = []

  /**
   * Adds connections to instances included by their exact endpoints (`a -> b`),
   * they are kept even if the same relationship is shown deeper in the hierarchy
   */
  public addExplicitConnections(connections: Iterable<Connection>): this {
    for (const connection of connections) {
      this.explicitConnections.push(connection)
      this.addConnections(connection)
    }
    return this
  }

  private allExplicitConnections(): Connection[] {
    return mergeConnections([...this.memory.explicitConnections, ...this.explicitConnections])
  }

  protected override postcommit(state: Ctx['MutableState']) {
    state.explicitConnections = this.allExplicitConnections()
    for (const element of difference(state.explicits, this.memory.explicits)) {
      state.explicitFirstSeenIn.set(element, this.memory.activeGroupId ?? '@root' as NodeId)
    }
    if (this.memory.activeGroupId) {
      for (const element of [...this.explicits, ...this.implicits]) {
        state.lastSeenIn.set(element, this.memory.activeGroupId)
      }
    }
    return state
  }

  /**
   * Connects elements with existing ones in the memory
   */
  public override connectWithExisting(
    elements: Elem | Iterable<Elem>,
    direction: 'in' | 'out' | 'both' = 'both',
  ): boolean {
    const before = this._connections.length
    const hasChanged = () => this._connections.length > before
    if (!isIterable(elements)) {
      if (direction === 'in' || direction === 'both') {
        for (const el of this.memory.elements) {
          this.addConnections(
            findConnection(el, elements, 'directed'),
          )
        }
      }
      if (direction === 'out' || direction === 'both') {
        this.addConnections(
          findConnectionsBetween(elements, this.memory.elements, 'directed'),
        )
      }
      return hasChanged()
    }

    const targets = [...elements]
    if (direction === 'in' || direction === 'both') {
      for (const el of this.memory.elements) {
        this.addConnections(
          findConnectionsBetween(el, targets, 'directed'),
        )
      }
    }
    if (direction === 'out' || direction === 'both') {
      for (const el of targets) {
        this.addConnections(
          findConnectionsBetween(el, this.memory.elements, 'directed'),
        )
      }
    }
    return hasChanged()
  }

  protected override processConnections(connections: Connection[]) {
    const clean = pipe(
      connections,
      connections => cleanCrossBoundary(connections, this.allExplicitConnections()),
      cleanRedundantRelationships,
    )

    pipe(
      clean,
      // Process only connection from this stage
      // filter(c => this._connections.some(c2 => c2.id === c.id)),
      forEach(({ source, target, boundary }) => {
        pipe(
          zip(
            [...toArray(source.ancestors()).reverse(), source],
            [...toArray(target.ancestors()).reverse(), target],
          ),
          // Filter out common ancestors
          dropWhile(([sourceAncestor, targetAncestor]) => sourceAncestor === targetAncestor),
          take(1),
          forEach(([sourceAncestor, targetAncestor]) => {
            if (source === sourceAncestor && target === targetAncestor) {
              this.addImplicit(boundary)
              return
            }
            if (sourceAncestor !== source && sourceAncestor.isDeploymentNode() && !sourceAncestor.onlyOneInstance()) {
              // state.final.add(source)
              this.addImplicit(sourceAncestor)
            }
            if (targetAncestor !== target && targetAncestor.isDeploymentNode() && !targetAncestor.onlyOneInstance()) {
              // state.final.add(source)
              this.addImplicit(targetAncestor)
            }
          }),
        )
      }),
    )
    return clean
  }
}
