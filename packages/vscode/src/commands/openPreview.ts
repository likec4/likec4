import type { ProjectId, ViewId } from '@likec4/core'
import type { PreviewPanel, RpcClient } from './types'
import { useCommand } from 'reactive-vscode'
import { countBy, keys } from 'remeda'
import * as vscode from 'vscode'
import { commands } from '../meta'
import { useExtensionLogger } from '../useExtensionLogger'

export interface OpenPreviewCommandDeps {
  sendTelemetry(commandId: string): void
  rpc: RpcClient
  preview: PreviewPanel
  ensureLanguageServer?: ((reason: string) => void) | undefined
}

export function registerOpenPreviewCommand(
  { sendTelemetry, rpc, preview, ensureLanguageServer }: OpenPreviewCommandDeps,
) {
  const { logWarn, logger } = useExtensionLogger()
  useCommand(commands.openPreview, async (viewId?: ViewId, projectId = 'default' as ProjectId) => {
    logger.debug`command ${commands.openPreview} invoked (viewId=${viewId},projectId=${projectId})`
    sendTelemetry(commands.openPreview)
    ensureLanguageServer?.('open-preview command')
    if (!viewId) {
      try {
        logger.debug('fetching views from all projects')
        const views = await rpc.fetchViewsFromAllProjects()
        if (views.length === 0) {
          await vscode.window.showWarningMessage('No views found', { modal: true })
          return
        }
        const isSingleProject = keys(countBy(views, (v) => v.projectId)).length === 1
        const items = views.map((v) => ({
          label: isSingleProject ? v.id : `${v.projectId}: ${v.id}`,
          description: v.title ?? '',
          viewId: v.id,
          projectId: v.projectId,
        }))
        const selected = await vscode.window.showQuickPick(items, {
          canPickMany: false,
          title: 'Select a view',
        })
        if (!selected) {
          return
        }
        viewId = selected.viewId
        projectId = selected.projectId
      } catch (e) {
        logWarn(e)
        return
      }
    }
    preview.open({
      viewId,
      projectId,
    })
  })
}
