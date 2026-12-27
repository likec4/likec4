import type { LayoutedViewDriftReason } from '@likec4/core/types'

/**
 * These are changes of the view, not of the model: an element missing from the view may still be in the model,
 * so the texts do not say that it was removed
 */
const driftReasons: Record<LayoutedViewDriftReason, string> = {
  'removed': 'the view was removed',
  'type-changed': 'the view type has changed',
  'nodes-added': 'new elements have appeared',
  'nodes-removed': 'some elements are no longer shown',
  'nodes-drift': 'some elements have changed',
  'edges-added': 'new relationships have appeared',
  'edges-removed': 'some relationships are no longer shown',
  'edges-drift': 'some relationships have changed',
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
      drifts.length > 0 ? listFormat.format(drifts.map(d => driftReasons[d])) : 'the model has changed'
    }.`,
  compare: 'Compare layouts',
}
