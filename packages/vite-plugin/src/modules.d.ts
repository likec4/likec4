// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

declare module 'likec4:projects' {
  import type { ProjectsGroup } from 'likec4/core/compute-view'
  import type { ProjectId } from 'likec4/core/types'
  import type { ProjectData, ReadableAtom } from 'likec4/vite-plugin/internal'
  export type Project = ProjectData
  export const isSingleProject: boolean
  export const projects: readonly [Project, ...Project[]]
  export const $projects: ReadableAtom<readonly [Project, ...Project[]]>
  export const $projectIds: ReadableAtom<readonly [ProjectId, ...ProjectId[]]>
  /** Groups of the projects overview (`groupBy`), empty without it */
  export const $projectGroups: ReadableAtom<ReadonlyArray<ProjectsGroup>>
  export function useLikeC4Projects(): readonly [Project, ...Project[]]
  export function useLikeC4ProjectIds(): readonly [ProjectId, ...ProjectId[]]
  export function useLikeC4ProjectGroups(): ReadonlyArray<ProjectsGroup>
}

declare module 'likec4:projects-overview' {
  import type { WebappExportFormat } from 'likec4/config'
  import type { LayoutedProjectEdge, LayoutedProjectsNode, LayoutedProjectsView } from 'likec4/core/compute-view'
  import type { ReadableAtom } from 'likec4/vite-plugin/internal'

  export type { LayoutedProjectEdge, LayoutedProjectsNode, LayoutedProjectsView }

  export interface ProjectsOverviewExports {
    readonly formats: readonly WebappExportFormat[]
    readonly dot?: string
    readonly d2?: string
    readonly mmd?: string
    readonly puml?: string
    readonly drawioEditUrl?: string
  }

  export const $viewdata: ReadableAtom<LayoutedProjectsView>
  export const $exports: ReadableAtom<ProjectsOverviewExports>
  export function useLikeC4ProjectsOverview(): LayoutedProjectsView
  export function useLikeC4ProjectsOverviewExports(): ProjectsOverviewExports
}

declare module 'likec4:icons' {
  import type { ElementIconRenderer, ElementIconRendererProps } from 'likec4/react'

  export type { ElementIconRenderer, ElementIconRendererProps }
  /**
   * Returns the icon renderer of the project, loaded lazily (renders through `Suspense`)
   */
  export function getProjectIcons(projectId: string): ElementIconRenderer
  /**
   * Loads icons of the project and returns the icon renderer, rendered without suspending
   */
  export function loadProjectIcons(projectId: string): Promise<ElementIconRenderer>
}

declare module 'likec4:model' {
  import type { LikeC4Model } from 'likec4/core/model'
  import type { DiagramView, LayoutedLikeC4ModelData, UnknownLayouted, ViewId } from 'likec4/core/types'
  import type { Atom, ReadableAtom } from 'likec4/vite-plugin/internal'

  export type { Atom, DiagramView, LayoutedLikeC4ModelData, LikeC4Model, ReadableAtom, UnknownLayouted, ViewId }

  export function loadModel(projectId: string): Promise<{
    $likec4data: ReadableAtom<LayoutedLikeC4ModelData>
    $likec4model: ReadableAtom<LikeC4Model<UnknownLayouted>>
    useLikeC4Model: () => LikeC4Model<UnknownLayouted>
    useLikeC4Views: () => ReadonlyArray<DiagramView<UnknownLayouted>>
    useLikeC4View: (viewId: string) => DiagramView<UnknownLayouted> | null
    isLikeC4ViewId: (value: unknown) => value is ViewId
  }>
}

declare module 'likec4:single-project' {
  import type { LikeC4Model } from 'likec4/core/model'
  import type * as types from 'likec4/core/types'
  import type {
    DiagramView,
    LayoutedLikeC4ModelData,
    UnknownLayouted,
    ViewId,
  } from 'likec4/core/types'
  import type { Atom, ReadableAtom } from 'likec4/vite-plugin/internal'
  import type { ElementIconRenderer } from 'likec4:icons'

  export type { Atom, DiagramView, LayoutedLikeC4ModelData, LikeC4Model, UnknownLayouted, ViewId }

  export const $likec4data: ReadableAtom<LayoutedLikeC4ModelData>
  export const $likec4model: ReadableAtom<LikeC4Model<UnknownLayouted>>
  export function useLikeC4Model(): LikeC4Model<UnknownLayouted>
  export function useLikeC4Views(): ReadonlyArray<DiagramView<UnknownLayouted>>
  export function useLikeC4View(viewId: string): DiagramView<UnknownLayouted> | null
  export function isLikeC4ViewId(value: unknown): value is ViewId

  export const IconRenderer: ElementIconRenderer

  export const projectId: types.ProjectId
}

declare module 'likec4:react' {
  import type { LikeC4Model } from 'likec4/core/model'
  import type {
    aux,
    DiagramView,
    LayoutedLikeC4ModelData,
    LayoutedView,
    UnknownLayouted,
  } from 'likec4/core/types'
  import type { ElementIconRendererProps, LikeC4ViewProps, ReactLikeC4Props } from 'likec4/react'
  import type { JSX, PropsWithChildren } from 'react'
  import type { Atom, ReadableAtom } from 'likec4/vite-plugin/internal'

  export type { Atom, DiagramView, LayoutedView, LikeC4Model, ReadableAtom, UnknownLayouted }

  // This will be used for augmenting the types
  export interface Register {
  }
  export type $Types<T = Register> = T extends { aux: infer A extends aux.Any } ? A : UnknownLayouted

  export type LikeC4ViewId = aux.ViewId<$Types>

  // Re-export from likec4:model
  export const $likec4data: ReadableAtom<LayoutedLikeC4ModelData<$Types>>
  export const $likec4model: ReadableAtom<LikeC4Model<$Types>>
  export function useLikeC4Model(): LikeC4Model<$Types>
  export function useLikeC4Views(): ReadonlyArray<LayoutedView<$Types>>
  export function useLikeC4View(viewId: LikeC4ViewId): LayoutedView<$Types> | null
  export function isLikeC4ViewId(value: unknown): value is LikeC4ViewId

  export function LikeC4ModelProvider(props: PropsWithChildren): JSX.Element
  export function LikeC4View({ viewId, ...props }: LikeC4ViewProps<$Types>): JSX.Element
  export function ReactLikeC4({ viewId, ...props }: ReactLikeC4Props<$Types>): JSX.Element
  export function IconRenderer(props: ElementIconRendererProps): JSX.Element
}

declare module 'likec4:dot' {
  export function loadDotSources(projectId: string): Promise<{
    dotSource(this: void, viewId: string): string
    svgSource(this: void, viewId: string): string
  }>
}
declare module 'likec4:d2' {
  export function loadD2Sources(projectId: string): Promise<{
    d2Source(this: void, viewId: string): string
  }>
}
declare module 'likec4:mmd' {
  export function loadMmdSources(projectId: string): Promise<{
    mmdSource(this: void, viewId: string): string
  }>
}
declare module 'likec4:puml' {
  export function loadPumlSources(projectId: string): Promise<{
    pumlSource(this: void, viewId: string): string
  }>
}
declare module 'likec4:drawio' {
  export function loadDrawioSources(projectId: string): Promise<{
    drawioEditUrl(this: void, viewId: string): string
  }>
}
declare module 'likec4:diffs' {
  import type { DiffSummary, LayoutedView } from 'likec4/core/types'
  import type { Atom, ReadableAtom } from 'likec4/vite-plugin/internal'

  /**
   * Diffs of the project, with the compare views of the views they change (by diff id, then by view id)
   */
  export interface ProjectDiffs {
    diffs: DiffSummary[]
    views: Record<string, Record<string, LayoutedView>>
  }

  export function loadDiffs(projectId: string): Promise<{
    $diffs: ReadableAtom<ProjectDiffs>
  }>
}

declare module 'likec4:docs' {
  import type { ProjectDocs } from 'likec4/core/types'
  import type { ReadableAtom } from 'likec4/vite-plugin/internal'

  export type { ProjectDocs }

  /**
   * Markdown docs of the project, with their links to the model. Without the texts, see `likec4:docs-content`
   */
  export function loadDocs(projectId: string): Promise<{
    $docs: ReadableAtom<ProjectDocs>
  }>
}
declare module 'likec4:docs-content' {
  import type { RenderedDoc } from 'likec4/core/types'
  import type { ReadableAtom } from 'likec4/vite-plugin/internal'

  export type { RenderedDoc }

  /**
   * Loads the docs of the project as HTML, each doc on its own.
   * `$doc` is `null` if the project has no doc with this id
   */
  export function loadDocsContent(projectId: string): Promise<{
    loadDoc(id: string): Promise<{
      $doc: ReadableAtom<RenderedDoc | null>
    }>
  }>
}

// Per project

declare module 'likec4:docs/*' {
  import type { ProjectDocs } from 'likec4/core/types'
  import type { ReadableAtom } from 'likec4/vite-plugin/internal'

  export const $docs: ReadableAtom<ProjectDocs>
}

declare module 'likec4:docs-content/*' {
  import type { RenderedDoc } from 'likec4/core/types'
  import type { ReadableAtom } from 'likec4/vite-plugin/internal'

  export function loadDoc(id: string): Promise<{
    $doc: ReadableAtom<RenderedDoc | null>
  }>
}

declare module 'likec4:diffs/*' {
  import type { ProjectDiffs } from 'likec4:diffs'
  import type { ReadableAtom } from 'likec4/vite-plugin/internal'

  export const $diffs: ReadableAtom<ProjectDiffs>
}

declare module 'likec4:model/*' {
  import type { LikeC4Model } from 'likec4/core/model'
  import type {
    aux,
    DiagramView,
    LayoutedLikeC4ModelData,
    LayoutedView,
    UnknownLayouted,
  } from 'likec4/core/types'
  import type { ElementIconRendererProps, LikeC4ViewProps, ReactLikeC4Props } from 'likec4/react'
  import type { Atom, ReadableAtom } from 'likec4/vite-plugin/internal'

  export type { Atom, DiagramView, LayoutedView, LikeC4Model, ReadableAtom, UnknownLayouted }

  // This will be used for augmenting the types
  export interface Register {
  }
  export type $Types<T = Register> = T extends { aux: infer A extends aux.Any } ? A : UnknownLayouted

  export type LikeC4ViewId = aux.ViewId<$Types>

  export const $likec4data: ReadableAtom<LayoutedLikeC4ModelData<$Types>>
  export const $likec4model: ReadableAtom<LikeC4Model<$Types>>
  export function useLikeC4Model(): LikeC4Model<$Types>
  export function useLikeC4Views(): ReadonlyArray<LayoutedView<$Types>>
  export function useLikeC4View(viewId: LikeC4ViewId): LayoutedView<$Types> | null
  export function isLikeC4ViewId(value: unknown): value is LikeC4ViewId
}

declare module 'likec4:icons/*' {
  import type { JSX } from 'react'
  import type { ElementIconRendererProps } from 'likec4/react'

  export function IconRenderer(props: ElementIconRendererProps): JSX.Element
}

declare module 'likec4:react/*' {
  import type { LikeC4Model } from 'likec4/core/model'
  import type {
    aux,
    DiagramView,
    LayoutedLikeC4ModelData,
    LayoutedView,
    UnknownLayouted,
  } from 'likec4/core/types'
  import type { ElementIconRendererProps, LikeC4ViewProps, ReactLikeC4Props } from 'likec4/react'
  import type { JSX, PropsWithChildren } from 'react'
  import type { ReadableAtom } from 'likec4/vite-plugin/internal'

  export type { DiagramView, LayoutedView, LikeC4Model, ReadableAtom, UnknownLayouted }

  // This will be used for augmenting the types
  export interface Register {
  }
  export type $Types<T = Register> = T extends { aux: infer A extends aux.Any } ? A : UnknownLayouted

  export type LikeC4ViewId = aux.ViewId<$Types>

  // Re-export from likec4:model
  export const $likec4data: ReadableAtom<LayoutedLikeC4ModelData<$Types>>
  export const $likec4model: ReadableAtom<LikeC4Model<$Types>>
  export function useLikeC4Model(): LikeC4Model<$Types>
  export function useLikeC4Views(): ReadonlyArray<LayoutedView<$Types>>
  export function useLikeC4View(viewId: LikeC4ViewId): LayoutedView<$Types> | null
  export function isLikeC4ViewId(value: unknown): value is LikeC4ViewId

  export function LikeC4ModelProvider(props: PropsWithChildren): JSX.Element
  export function LikeC4View({ viewId, ...props }: LikeC4ViewProps<$Types>): JSX.Element
  export function ReactLikeC4({ viewId, ...props }: ReactLikeC4Props<$Types>): JSX.Element
  export function IconRenderer(props: ElementIconRendererProps): JSX.Element
}

declare module 'likec4:webcomponents/*' {
  /**
   * Defines a custom element that renders views from this LikeC4 project.
   *
   * Calling this function repeatedly with the same name is safe.
   */
  export function defineWebcomponent(name: string): CustomElementConstructor
}

declare module 'likec4:rpc' {
  import type { LikeC4VitePluginRpc } from 'likec4/vite-plugin/internal'

  export type { LikeC4VitePluginRpc }
  export const likec4rpc: LikeC4VitePluginRpc

  export const isRpcAvailable: boolean

  export const isAIAvailable: boolean

  export const AIAdapter: string | undefined

  /**
   * Dev only: asks the dev server to open the project config in the editor
   * (the server resolves the path by project id, see `enableOpenProjectInEditor`)
   */
  export const openProjectInEditor: ((projectId: string) => void) | null
  /**
   * Dev only: asks the dev server to open the source of an element, relation or view in the editor.
   * Accepts the same params as `onOpenSource` of the diagram, plus `projectId`.
   */
  export const openSourceInEditor: ((params: Record<string, unknown>) => void) | null
}

declare module 'likec4:app-config' {
  export let ComponentName: {
    View: string
    /**
     * @deprecated
     */
    Browser: string
  }
  export const pageTitle: string
  export const useHashHistory: boolean
  export const defaultTheme: 'light' | 'dark' | 'auto'
  export const basepath: string
  export const isDevelopment: boolean
  export const krokiD2SvgUrl: string
  export const krokiPumlSvgUrl: string
  export const tryNext: boolean
}

declare module 'likec4:customization' {
  import type { JSX, PropsWithChildren } from 'react'
  import type { CustomComponents, Customizables } from 'likec4/react'

  export type { CustomComponents, Customizables }

  export function CustomizationProvider(props: PropsWithChildren): JSX.Element
}
