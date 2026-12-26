import type {
  ComputedLikeC4ModelData,
  DeploymentFqn,
  DiagramView,
  ExclusiveUnion,
  Fqn,
  LayoutedProjectsView,
  ProjectId,
  RelationId,
  ViewChange,
  ViewId,
} from '@likec4/core'

import type { NotificationType, RequestType } from 'vscode-messenger-common'

/**
 * Notification sent from the extension to the webview when the model is updated.
 */
export const BroadcastModelUpdate: NotificationType<never> = {
  method: 'model-update',
}

/**
 * Notification sent from the extension to the webview when the projects are updated.
 */
export const BroadcastProjectsUpdate: NotificationType<never> = {
  method: 'projects-updated',
}

/**
 * Notification sent from the extension to the webview when the AI layout state is updated.
 */
export const BroadcastAILayoutStateUpdate: NotificationType<{
  viewId: ViewId
  projectId: ProjectId
  state: 'in-progress' | 'completed' | 'failed'
}> = {
  method: 'ai-layout-update',
}

export const FetchComputedModel: RequestType<{
  projectId: ProjectId
}, {
  model: ComputedLikeC4ModelData | null
  error: string | null
}> = {
  method: 'fetch-computed-model',
}

export const FetchLayoutedView: RequestType<{
  projectId: ProjectId
  viewId: ViewId
  // by default, prefers manual layout if available
  layoutType?: 'manual' | 'auto'
}, {
  view: DiagramView | null
  error: string | null
}> = {
  method: 'fetch-layouted-view',
}

export const FetchProjectsOverview: RequestType<never, { projectsView: LayoutedProjectsView | null }> = {
  method: 'fetch-projects-overview',
}

export type OpenViewPayload = {
  screen: 'view'
  viewId: ViewId
  projectId: ProjectId
} | {
  screen: 'projects'
  viewId?: undefined
  projectId?: undefined
}
export const OnOpenView: NotificationType<OpenViewPayload> = {
  method: 'on-open-view',
}

export type GetLastClickedNodeResult = {
  element: Fqn | null
  deployment: DeploymentFqn | null
}
export const GetLastClickedNode: RequestType<never, GetLastClickedNodeResult> = {
  method: 'get-last-clicked-node',
}
export type GetLastClickedNodeHandler = () => GetLastClickedNodeResult

export type ReadLocalIconResult = {
  base64data: string | null
}
export const ReadLocalIcon: RequestType</* uri */ string, ReadLocalIconResult> = {
  method: 'read-local-icon',
}

export const ReadBootstrapIcon: RequestType</* name */ string, ReadLocalIconResult> = {
  method: 'read-bootstrap-icon',
}

export const ViewChangeReq = { method: 'webview:change' } as RequestType<
  { projectId: ProjectId; viewId: ViewId; change: ViewChange },
  { success: true } | { success: false; error: string }
>

export type LocateParams = ExclusiveUnion<{
  Element: {
    element: Fqn
  }
  Relation: {
    relation: RelationId
  }
  DynamicViewStep: {
    view: ViewId
    astPath: string
  }
  View: {
    view: ViewId
  }
  Deployment: {
    deployment: DeploymentFqn
  }
}>
export type WebviewLocateReq = { projectId: ProjectId } & LocateParams

export const WebviewMsgs = {
  CloseMe: { method: 'webview:closeMe' } as NotificationType<never>,
  Locate: { method: 'webview:locate' } as NotificationType<WebviewLocateReq>,
  NavigateTo: { method: 'webview:navigate' } as NotificationType<
    | { screen: 'view'; viewId: ViewId; projectId: ProjectId | undefined }
    | { screen: 'projects' }
  >,
  OpenExternalUrl: { method: 'webview:open-external-url' } as NotificationType<{ url: string }>,
  OpenLocalLink: { method: 'webview:open-local-link' } as NotificationType<{
    url: string
    sourcePath: string
    projectId?: ProjectId | undefined
  }>,
  UpdateMyTitle: { method: 'webview:update-my-title' } as NotificationType<{ title: string }>,
  SemanticLayout: { method: 'webview:semantic-layout' } as NotificationType<{
    viewId: ViewId
  }>,
}

export type Handler<T> =
  // dprint-ignore
  T extends RequestType<infer P, infer Res>
    ? (params: P) => Promise<Res>
    : T extends NotificationType<infer P>
      ? (payload: P) => void
      : never
