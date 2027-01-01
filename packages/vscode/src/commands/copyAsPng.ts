// SPDX-License-Identifier: MIT

import type { PreviewPanel, RpcClient } from './types'
import { exportCurrentViewAsPng } from '#copyAsPng'
import { toValue, useCommand } from 'reactive-vscode'
import * as vscode from 'vscode'
import { config } from '../config'
import { isVirtual, isWebUi } from '../const'
import { commands } from '../meta'
import { useExtensionLogger } from '../useExtensionLogger'
import {
  logUsedCli,
  readCodeLensArgs,
  resolveExportTheme,
  resolvePngExportTarget,
  saveDirtyLikeC4Documents,
  showPngExportError,
} from './exportPngShared'

export interface CopyAsPngCommandDeps {
  sendTelemetry(commandId: string): void
  preview: PreviewPanel
  rpc: RpcClient
}

/**
 * Register the "Copy as PNG" command, used from CodeLens, the menus of the preview and the command palette.
 * CodeLens passes the view and its project, otherwise the view of the open preview is copied.
 * Uses the workspace `likec4 export png` Playwright path, then copies the PNG to the system clipboard.
 */
export function registerCopyAsPngCommand({ sendTelemetry, preview, rpc }: CopyAsPngCommandDeps) {
  const { logger, output } = useExtensionLogger()

  useCommand(commands.previewContextCopyAsPng, async (...args: unknown[]) => {
    sendTelemetry(commands.previewContextCopyAsPng)

    if (isWebUi() || isVirtual()) {
      await vscode.window.showWarningMessage(
        'Copy as PNG requires the desktop VS Code extension with a local (file) workspace.',
      )
      return
    }

    const fromCodeLens = readCodeLensArgs(args)
    const viewId = fromCodeLens?.viewId ?? toValue(preview.viewId)
    const projectId = fromCodeLens?.projectId ?? toValue(preview.projectId)
    if (!viewId || !projectId) {
      await vscode.window.showInformationMessage('Open a diagram preview or use the Copy PNG CodeLens on a view.')
      return
    }

    const target = await resolvePngExportTarget(rpc, projectId)
    if (!target) {
      await vscode.window.showWarningMessage('Open a workspace folder to copy the diagram as PNG.')
      return
    }

    const theme = resolveExportTheme()

    try {
      // CLI reads on-disk sources; save dirty LikeC4 docs so the PNG matches the preview.
      await saveDirtyLikeC4Documents()

      const { workspaceFolder, projectFolder } = target
      const { cli, cliVersion } = await vscode.window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: `Copying “${viewId}” as PNG…`,
          cancellable: false,
        },
        async () =>
          await exportCurrentViewAsPng({
            workspacePath: workspaceFolder.uri.fsPath,
            projectFolder,
            viewId,
            projectId,
            theme,
            nodePath: config.node.path,
            cliPath: config.cli.path,
            notation: config.export.notation,
            sessionTimeoutMinutes: config.export.sessionTimeout,
          }),
      )
      logUsedCli(output, cli, cliVersion)
      await vscode.window.showInformationMessage(`Copied “${viewId}” as PNG to the clipboard.`)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      logger.error('Copy as PNG failed', { error, viewId, projectId })
      output.error(`Copy as PNG failed for view "${viewId}": ${message}`)
      await showPngExportError('Copy as PNG', error, output)
    }
  })
}
