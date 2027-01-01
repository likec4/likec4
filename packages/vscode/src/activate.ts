import useTelemetry from '#useTelemetry'
import { onDeactivate } from 'reactive-vscode'
import * as vscode from 'vscode'
import { registerCommands } from './commands'
import { version } from './meta'
import {
  activateMessenger,
  createWebviewPanelSerializer,
  useDiagramPanel,
} from './panel'
import { registerBuiltinFileSystem } from './registerBuiltinFileSystem'
import { useExtensionLogger } from './useExtensionLogger'
import { whenExtensionActive } from './useIsActivated'
import { useLanguageClient } from './useLanguageClient'
import { useRpc } from './useRpc'
import { performanceMark } from './utils'

export function activateExtension(extensionKind: 'node' | 'web') {
  const m = performanceMark()
  const { logger, output } = useExtensionLogger()
  logger.info(`activateExtension: ${extensionKind}`)
  // The first thing to know when the log is attached to an issue
  logger.info(
    `LikeC4 ${version}, ${vscode.env.appName} ${vscode.version}, ${globalThis.process?.platform ?? 'web'} ${
      globalThis.process?.arch ?? ''
    }, remote: ${vscode.env.remoteName ?? 'no'}`,
  )

  registerBuiltinFileSystem()
  const { client, startLanguageServer } = useLanguageClient()
  const rpc = useRpc()
  const preview = useDiagramPanel()

  createWebviewPanelSerializer()

  activateMessenger()

  startLanguageServer()

  registerCommands()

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
  }
}
