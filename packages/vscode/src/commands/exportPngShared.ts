// SPDX-License-Identifier: MIT

import type { ProjectId, ViewId } from '@likec4/core'
import type { Logger } from '@likec4/log'
import type { OutputLogger } from '../useExtensionLogger'
import type { RpcClient } from './types'
import { delay } from '@likec4/core/utils'
import * as vscode from 'vscode'
import { ExportDependencyMissingError, Likec4CliNotFoundError } from '../likec4CliNotFoundError'
import { version as extensionVersion } from '../meta'
import { isLikeC4Source } from '../utils'

/**
 * View and project passed by CodeLens.
 * @returns `null` if the command is called from elsewhere: menus pass their own objects as arguments
 */
export function readCodeLensArgs(args: readonly unknown[]): { viewId: ViewId; projectId: ProjectId } | null {
  const [viewId, projectId] = args
  return typeof viewId === 'string' && typeof projectId === 'string'
    ? { viewId: viewId as ViewId, projectId: projectId as ProjectId }
    : null
}

/**
 * Time for the export session to apply the saved files.
 * Its file watcher batches changes for up to 200ms (see `ChokidarFileSystemWatcher`).
 */
const SAVED_FILES_DELAY_MS = 300

/**
 * Persist dirty LikeC4 documents so CLI export sees the same model as the preview/editor.
 * Waits for the export session to apply them, returns at once if nothing was saved.
 * @throws If any `TextDocument.save()` resolves to `false`.
 */
export async function saveDirtyLikeC4Documents(): Promise<void> {
  const dirty = vscode.workspace.textDocuments.filter(
    (doc) => doc.isDirty && !doc.isUntitled && isLikeC4Source(doc.fileName),
  )
  if (dirty.length === 0) {
    return
  }
  const results = await Promise.all(dirty.map(async (doc) => ({
    uri: doc.uri.toString(),
    saved: await doc.save(),
  })))
  const failed = results.filter((result) => !result.saved)
  if (failed.length > 0) {
    throw new Error(
      `Failed to save dirty LikeC4 document(s) before export: ${failed.map((f) => f.uri).join(', ')}`,
    )
  }
  await delay(SAVED_FILES_DELAY_MS)
}

export function resolveWorkspaceFolder(
  preferredUri?: vscode.Uri,
): vscode.WorkspaceFolder | undefined {
  const folders = vscode.workspace.workspaceFolders
  if (!folders || folders.length === 0) {
    return undefined
  }
  if (preferredUri) {
    return vscode.workspace.getWorkspaceFolder(preferredUri) ?? folders[0]
  }
  const active = vscode.window.activeTextEditor?.document.uri
  if (active) {
    return vscode.workspace.getWorkspaceFolder(active) ?? folders[0]
  }
  return folders[0]
}

export type PngExportTarget = {
  workspaceFolder: vscode.WorkspaceFolder
  /** Project folder reported by the language server, if available. */
  projectFolder: string | undefined
}

/**
 * Resolve the workspace folder and project folder for a PNG export.
 * The project folder comes from the language server; the workspace folder is the one containing it.
 */
export async function resolvePngExportTarget(
  rpc: RpcClient,
  projectId: ProjectId,
): Promise<PngExportTarget | undefined> {
  let projectUri: vscode.Uri | undefined
  try {
    const projects = await rpc.fetchProjects()
    const folder = projects[projectId]?.folder
    projectUri = folder ? vscode.Uri.parse(folder) : undefined
  } catch {
    // Language server not ready — fall back to the active workspace folder.
    projectUri = undefined
  }
  const workspaceFolder = resolveWorkspaceFolder(projectUri)
  if (!workspaceFolder) {
    return undefined
  }
  return {
    workspaceFolder,
    projectFolder: projectUri?.scheme === 'file' ? projectUri.fsPath : undefined,
  }
}

/**
 * Log which CLI rendered the PNG; warn when its major.minor differs from the extension.
 */
export function logUsedCli(output: OutputLogger, cli: string, cliVersion: string | undefined): void {
  output.info(`PNG export used ${cli}`)
  if (cliVersion && majorMinor(cliVersion) !== majorMinor(extensionVersion)) {
    output.warn(
      `LikeC4 CLI version ${cliVersion} differs from the extension version ${extensionVersion}; `
        + 'the exported PNG may not match the preview.',
    )
  }
}

/**
 * Show a PNG export failure. Offer to install the CLI or the browser if it is missing,
 * and to configure `likec4.cli.path` for the CLI.
 */
export async function showPngExportError(
  action: string,
  error: unknown,
  { logger, output }: { logger: Logger; output: OutputLogger },
): Promise<void> {
  const message = error instanceof Error ? error.message : String(error)
  if (!(error instanceof ExportDependencyMissingError)) {
    logger.error(`${action} failed`, { error })
    output.show(true)
    await vscode.window.showErrorMessage(
      // Several lines are the output of the CLI
      message.includes('\n') ? `${action} failed, see the output for details` : `${action} failed: ${message}`,
    )
    return
  }
  // Not an error of the extension, so it is not sent to telemetry
  logger.warn(`${action} failed: a dependency is missing`, { error })
  const install = 'Install'
  const configure = 'Configure Path'
  const actions = [
    ...(error.installCommands.length > 0 ? [install] : []),
    ...(error instanceof Likec4CliNotFoundError ? [configure] : []),
  ]
  // A dialog: nothing works until it is installed, and a notification in the corner is easy to miss
  const picked = await vscode.window.showErrorMessage(
    `${action} failed`,
    {
      modal: true,
      detail: [
        message,
        ...(error.installCommands.length > 0 ? ['', 'Install runs in the terminal:', ...error.installCommands] : []),
      ].join('\n'),
    },
    ...actions,
  )
  logger.info(`asked to install, picked: ${picked ?? 'nothing'}`)
  switch (picked) {
    case install: {
      const terminal = vscode.window.createTerminal({ name: 'LikeC4: install', cwd: error.cwd })
      terminal.show()
      logInstallation(terminal, logger)
      for (const command of error.installCommands) {
        logger.info(`install in ${error.cwd}: ${command}`)
        terminal.sendText(command, true)
      }
      return
    }
    case configure:
      await vscode.commands.executeCommand('workbench.action.openSettings', 'likec4.cli.path')
      return
  }
}

/**
 * Logs how the commands in the terminal end. Needs the shell integration, otherwise only the closing is known.
 */
function logInstallation(terminal: vscode.Terminal, logger: Logger): void {
  const subscriptions = [
    vscode.window.onDidEndTerminalShellExecution(e => {
      if (e.terminal === terminal) {
        logger.info(`finished with code ${e.exitCode ?? 'unknown'}: ${e.execution.commandLine.value}`)
      }
    }),
    vscode.window.onDidCloseTerminal(closed => {
      if (closed === terminal) {
        logger.info('install terminal is closed')
        subscriptions.forEach(s => s.dispose())
      }
    }),
  ]
}

function majorMinor(version: string): string {
  return version.split('.').slice(0, 2).join('.')
}

export function resolveExportTheme(): 'light' | 'dark' {
  const kind = vscode.window.activeColorTheme.kind
  switch (kind) {
    case vscode.ColorThemeKind.Dark:
    case vscode.ColorThemeKind.HighContrast:
      return 'dark'
    default:
      return 'light'
  }
}

export function defaultPngSaveUri(viewId: string, workspaceFolder: vscode.WorkspaceFolder): vscode.Uri {
  const active = vscode.window.activeTextEditor?.document.uri
  if (active && active.scheme === 'file') {
    return vscode.Uri.joinPath(active, '..', `${viewId}.png`)
  }
  return vscode.Uri.joinPath(workspaceFolder.uri, `${viewId}.png`)
}
