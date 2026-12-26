import type { LayoutedViewDriftReason } from '@likec4/core/types'

const driftReasons: Record<LayoutedViewDriftReason, string> = {
  'removed': 'the view was removed',
  'type-changed': 'the view type changed',
  'nodes-added': 'elements were added',
  'nodes-removed': 'elements were removed',
  'nodes-drift': 'elements changed',
  'edges-added': 'relationships were added',
  'edges-removed': 'relationships were removed',
  'edges-drift': 'relationships changed',
}

const listFormat = new Intl.ListFormat('en', { type: 'conjunction' })

/**
 * The warning about a view laid out by hand while the model changed since:
 * the same words in the top bar and in the inspector of the view
 */
export const driftText = {
  title: 'Out of sync with the model',
  describe: (drifts: ReadonlyArray<LayoutedViewDriftReason>): string =>
    `The view was laid out by hand, and since then ${
      drifts.length > 0 ? listFormat.format(drifts.map(d => driftReasons[d])) : 'the model changed'
    }.`,
  compare: 'Compare layouts',
}
