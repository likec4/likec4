import type { ExclusiveUnion } from '@likec4/core/types'
import type { JSX } from 'react/jsx-runtime'
import { type PropsWithChildren, createContext, useContext } from 'react'
import { useSetState } from '../hooks/useSetState'
import { useUpdateEffect } from '../hooks/useUpdateEffect'
import { ComparingLayoutsProvider } from './ComparingLayoutsContext'

const FeatureNames = [
  'Controls',
  'Editor',
  /**
   * Enabled if editor available and has `applySemanticLayout` method
   */
  'AISemanticLayout',
  'ReadOnly',
  'FocusMode',
  'NavigateTo',
  'ElementDetails',
  'RelationshipDetails',
  'RelationshipBrowser',
  'Search',
  'NavigationButtons',
  'Notations',
  'DynamicViewWalkthrough',
  /**
   * Step outline docked inside the diagram while a walkthrough runs.
   * Off when the host renders `SequenceOutline` itself.
   */
  'WalkthroughOutline',
  'FitView',
  'CompareWithLatest',
  'Notes',
  /**
   * Running in VSCode
   */
  'Vscode',
  'ElementTags',
  /**
   * Experimental: navigating between views, the camera goes through an element both views show
   * (into it, out of it, or from its old place to its new one), or the views crossfade
   */
  'ExperimentalViewTransitions',
] as const
export type FeatureName = typeof FeatureNames[number]

// Features that can be toggled on/off at runtime in diagram context
export type TogglableFeature =
  & 'ReadOnly'
  & FeatureName

export type EnabledFeatures = {
  [P in `enable${FeatureName}`]: boolean
}

export const DefaultFeatures: EnabledFeatures = {
  enableEditor: false,
  /**
   * Enabled if editor has `applySemanticLayout` method
   */
  enableAISemanticLayout: false,
  enableReadOnly: true,
  enableCompareWithLatest: false,
  enableControls: false,
  enableDynamicViewWalkthrough: false,
  enableWalkthroughOutline: false,
  enableElementDetails: false,
  enableFocusMode: false,
  enableNavigateTo: false,
  enableNotations: false,
  enableRelationshipBrowser: false,
  enableRelationshipDetails: false,
  enableSearch: false,
  enableNavigationButtons: false,
  enableFitView: false,
  enableVscode: false,
  enableElementTags: false,
  enableNotes: false,
  enableExperimentalViewTransitions: false,
}
const DiagramFeaturesContext = createContext<EnabledFeatures>(DefaultFeatures)

export function DiagramFeatures({
  children,
  features,
  overrides,
}: PropsWithChildren<
  ExclusiveUnion<{
    features: {
      features: EnabledFeatures
    }
    overrides: {
      overrides: Partial<EnabledFeatures>
    }
  }>
>): JSX.Element {
  const outerScope = useContext(DiagramFeaturesContext)
  const [scope, setScope] = useSetState(() => ({
    ...outerScope,
    ...features,
    ...overrides,
  }))

  useUpdateEffect(
    () => {
      setScope({
        ...outerScope,
        ...features,
        ...overrides,
      })
    },
    [outerScope, features, overrides, setScope],
  )

  return (
    <DiagramFeaturesContext.Provider value={scope}>
      {children}
    </DiagramFeaturesContext.Provider>
  )
}

const overridesForOverlays: Partial<EnabledFeatures> = {
  enableControls: false,
  enableReadOnly: true,
  enableAISemanticLayout: false,
  enableCompareWithLatest: false,
}
DiagramFeatures.Overlays = ({ children }: PropsWithChildren) => {
  return (
    <DiagramFeatures overrides={overridesForOverlays}>
      <ComparingLayoutsProvider value={false}>
        {children}
      </ComparingLayoutsProvider>
    </DiagramFeatures>
  )
}

export function useEnabledFeatures(): EnabledFeatures {
  return useContext(DiagramFeaturesContext)
}

export type IfEnabledProps = PropsWithChildren<{
  feature: FeatureName
  /**
   * Additional AND condition
   * @default true
   * @example
   * <IfEnabled feature="ReadOnly" and={isSomething}>
   *   ...
   * </IfEnabled>
   */
  and?: boolean
}>

/**
 * Renders children only if the specified feature is enabled
 * @param feature Feature name
 * @param and Additional AND condition
 * @example
 * <IfEnabled feature="ReadOnly" and={isSomething}>
 *   ...
 * </IfEnabled>
 */
export function IfEnabled({
  feature,
  children,
  and = true,
}: PropsWithChildren<{ feature: FeatureName; and?: boolean }>): JSX.Element | null {
  const enabled = useEnabledFeatures()[`enable${feature}`] === true
  return <>{enabled && and ? children : null}</>
}

export function IfNotEnabled({ feature, children }: PropsWithChildren<{ feature: FeatureName }>): JSX.Element | null {
  const notEnabled = useEnabledFeatures()[`enable${feature}`] !== true
  return <>{notEnabled ? children : null}</>
}

export function IfReadOnly({ children }: PropsWithChildren): JSX.Element | null {
  const isReadOnly = useEnabledFeatures().enableReadOnly === true
  return <>{isReadOnly ? children : null}</>
}

export function IfNotReadOnly({ children }: PropsWithChildren): JSX.Element | null {
  const isReadOnly = useEnabledFeatures().enableReadOnly === true
  return <>{isReadOnly ? null : children}</>
}
