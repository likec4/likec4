import useTelemetry from '#useTelemetry'
import { onDeactivate, useDisposable, watch } from 'reactive-vscode'
import * as vscode from 'vscode'
import { registerCommands } from './commands'
import { configGlobPattern, globPattern, languageId, workspaceExcludeGlob } from './const'
import { useMarkdownPreview } from './markdown'
import {
  activateMessenger,
  createWebviewPanelSerializer,
  useDiagramPanel,
  ViewType,
} from './panel'
import { registerBuiltinFileSystem } from './registerBuiltinFileSystem'
import { useExtensionLogger } from './useExtensionLogger'
import { whenExtensionActive } from './useIsActivated'
import { useLanguageClient } from './useLanguageClient'
import { useRpc } from './useRpc'
import { hasOpenTabWithViewType, isLikeC4Source, performanceMark } from './utils'

export function activateExtension(extensionKind: 'node' | 'web') {
  const m = performanceMark()
  const { logger, output } = useExtensionLogger()
  logger.info(`activateExtension: ${extensionKind}`)

  registerBuiltinFileSystem()
  const { client, startLanguageServer } = useLanguageClient()
  const rpc = useRpc()
  const preview = useDiagramPanel()
  const markdownPreview = useMarkdownPreview()

  let languageServerRequested = false
  function ensureLanguageServer(reason: string) {
    markdownPreview.setWorkspaceHasSources(true)
    if (languageServerRequested || client.isRunning()) {
      return
    }
    languageServerRequested = true
    logger.debug`starting language server (${reason})`
    startLanguageServer()
  }

  createWebviewPanelSerializer()

  activateMessenger()

  registerCommands({ ensureLanguageServer })

  const hasOpenLikeC4Document = vscode.workspace.textDocuments.some(
    (doc) => doc.languageId === languageId || isLikeC4Source(doc.uri.path),
  )

  if (hasOpenLikeC4Document || hasOpenTabWithViewType((vt) => vt.includes(ViewType)) || preview.visible.value) {
    ensureLanguageServer('active LikeC4 document or preview panel')
  } else {
    let discoveryTimer: ReturnType<typeof setTimeout> | undefined
    let disposed = false
    useDisposable({
      dispose() {
        disposed = true
        if (discoveryTimer !== undefined) {
          clearTimeout(discoveryTimer)
          discoveryTimer = undefined
        }
      },
    })
    const scanWorkspace = (attempt: number) => {
      void Promise.all([
        vscode.workspace.findFiles(globPattern, workspaceExcludeGlob, 1),
        vscode.workspace.findFiles(configGlobPattern, workspaceExcludeGlob, 1),
      ]).then(
        ([sourceFiles, configFiles]) => {
          if (disposed) {
            return
          }
          if (sourceFiles.length > 0 || configFiles.length > 0) {
            ensureLanguageServer('workspace sources or config found')
          } else if (!languageServerRequested) {
            markdownPreview.setWorkspaceHasSources(false)
          }
        },
        (err) => {
          logger.debug('Failed to scan workspace for LikeC4 files', { error: err, attempt })
          if (disposed || languageServerRequested) {
            return
          }
          if (attempt < 2) {
            discoveryTimer = setTimeout(() => {
              discoveryTimer = undefined
              if (!disposed && !languageServerRequested) {
                scanWorkspace(attempt + 1)
              }
            }, 250)
          } else {
            markdownPreview.setWorkspaceHasSources(false)
          }
        },
      )
    }
    scanWorkspace(1)
  }

  watch(preview.visible, (visible) => {
    if (visible) {
      ensureLanguageServer('diagram panel opened')
    }
  })

  useDisposable(
    vscode.workspace.onDidOpenTextDocument((doc) => {
      if (doc.languageId === languageId || isLikeC4Source(doc.uri.path)) {
        ensureLanguageServer('LikeC4 document opened')
      }
    }),
  )

  const watcher = useDisposable(vscode.workspace.createFileSystemWatcher(globPattern))
  useDisposable(watcher.onDidCreate(() => {
    ensureLanguageServer('LikeC4 source file created')
  }))
  const configWatcher = useDisposable(vscode.workspace.createFileSystemWatcher(configGlobPattern))
  useDisposable(configWatcher.onDidCreate(() => {
    ensureLanguageServer('LikeC4 config file created')
  }))

  rpc.onRequestOpenView(({ viewId, projectId }) => {
    logger.debug`rpc request open view ${viewId} of project ${projectId}`
    preview.open({
      viewId,
      projectId,
    })
  })

  whenExtensionActive(() => {
    logger.info(`activateExtension done in ${m.pretty}`)
    useTelemetry()
      .sendTelemetry('activation', { extensionKind })
  })

  onDeactivate(() => {
    output.info('deactivate extension')
  })

  return {
    rpc,
    preview,
    client,
    ensureLanguageServer,
    extendMarkdownIt: markdownPreview.extendMarkdownIt,
  }
}
