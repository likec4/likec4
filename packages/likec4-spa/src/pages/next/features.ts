import { type EnabledFeatures, DefaultFeatures, useOptionalLikeC4Editor } from '@likec4/diagram'
import { useMemo } from 'react'

/**
 * What the diagrams of the shell offer, the same for every view: the shell sets them when it creates
 * a diagram, and the UI reads them from the container.
 * With an editor (the dev server) the diagrams can be edited, once the edit toggle is on (see `EditToggle`);
 * without one they are read-only.
 */
export const shellFeatures = ({ editor, semanticLayout }: {
  editor: boolean
  semanticLayout: boolean
}): EnabledFeatures => ({
  ...DefaultFeatures,
  enableEditor: editor,
  enableAISemanticLayout: editor && semanticLayout,
  enableReadOnly: !editor,
  enableFitView: true,
  enableFocusMode: true,
  enableNavigateTo: true,
  enableRelationshipDetails: true,
  enableRelationshipBrowser: true,
  // the details of an element show in the inspector (see the guards in `DockShell`)
  enableElementDetails: true,
  enableDynamicViewWalkthrough: true,
  enableElementTags: true,
  enableCompareWithLatest: true,
  // Notes are not yet implemented
  enableNotes: false,
  enableNotations: true,
  enableExperimentalViewTransitions: true,
})

/**
 * The features of the shell, with the editor of the page (if any)
 */
export function useShellFeatures(): EnabledFeatures {
  const editor = useOptionalLikeC4Editor()
  const hasEditor = editor !== null
  const semanticLayout = !!editor?.applySemanticLayout
  return useMemo(() => shellFeatures({ editor: hasEditor, semanticLayout }), [hasEditor, semanticLayout])
}
