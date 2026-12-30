import type { DiagramEdgeDriftReason, DiagramNodeDriftReason } from '@likec4/core/types'

/**
 * What a layout drift is, for how it is shown (its color): only one of the layouts has the thing
 * (`added` to the latest, `removed` from it), or both have it, changed
 */
export type DriftKind = 'added' | 'removed' | 'changed'

/**
 * The kind of one reason of a drift: what its tag in a list of drifts is colored by.
 * A label that a relationship got or lost is added or removed, though the relationship itself is changed
 */
export function driftReasonKind(reason: DiagramNodeDriftReason | DiagramEdgeDriftReason): DriftKind {
  switch (reason) {
    case 'added':
    case 'label-added':
      return 'added'
    case 'removed':
    case 'label-removed':
      return 'removed'
    default:
      return 'changed'
  }
}

/**
 * The kind of the drift of a node or an edge, by all its reasons: what its frame on the diagram is colored by.
 * It is removed or added when a layout does not have it at all, else changed
 */
export function driftKind(drifts: ReadonlyArray<DiagramNodeDriftReason | DiagramEdgeDriftReason>): DriftKind {
  switch (true) {
    case drifts.includes('removed'):
      return 'removed'
    case drifts.includes('added'):
      return 'added'
    default:
      return 'changed'
  }
}
