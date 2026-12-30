import { type EnabledFeatures, DefaultFeatures } from '@likec4/diagram'
import { isAIAvailable, isRpcAvailable } from 'likec4:rpc'
import { once } from 'remeda'

/**
 * What the diagrams of the shell offer, the same for every view: the shell sets them when it creates
 * a diagram, and the UI reads them from the container.
 * With an editor (the dev server) the diagrams can be edited, once the edit toggle is on (see `EditToggle`);
 * without one they are read-only.
 */
export const shellFeatures = once((): EnabledFeatures => ({
  ...DefaultFeatures,
  enableEditor: isRpcAvailable,
  enableAISemanticLayout: isRpcAvailable && isAIAvailable,
  enableReadOnly: !isRpcAvailable,
  enableFitView: true,
  enableFocusMode: true,
  enableNavigateTo: true,
  enableRelationshipDetails: true,
  enableRelationshipBrowser: true,
  // the details of an element show in the inspector (see the guards in `useShell`)
  enableElementDetails: true,
  enableDynamicViewWalkthrough: true,
  enableElementTags: true,
  enableCompareWithLatest: true,
  enableNotations: true,
  enableExperimentalViewTransitions: true,
  enableFitSequenceByWidth: true,
}))
