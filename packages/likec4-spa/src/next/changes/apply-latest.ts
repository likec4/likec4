import type { DiagramCompareLayoutState } from '@likec4/diagram'

/**
 * Whether the changes of the model can be applied to the manual layout now, and what to say of it:
 * what it does, or why not
 */
export function applyLatestState(compare: DiagramCompareLayoutState): { disabled: boolean; hint: string } {
  switch (true) {
    case !compare.canApplyLatest:
      return { disabled: true, hint: 'The view type changed: delete this layout instead' }
    case compare.hasPendingEdits:
      return { disabled: true, hint: 'Saving your edits first' }
    default:
      return { disabled: false, hint: 'Adds new items, removes deleted ones, keeps your positions' }
  }
}
