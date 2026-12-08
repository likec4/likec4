import useTelemetry from '#useTelemetry'
import { useDiagramPanel } from '../panel'
import { useLanguageClient } from '../useLanguageClient'
import { useRpc } from '../useRpc'
import { registerCopyAsPngCommand } from './copyAsPng'
import { registerLocateCommand } from './locate'
import { registerOpenPreviewCommand } from './openPreview'
import { registerOpenProjectsOverviewCommand } from './openProjectsOverview'
import { registerPreviewContextOpenSourceCommand } from './previewContextOpenSource'
import { registerPrintDotOfCurrentViewCommand } from './printDotOfCurrentView'
import { registerReloadProjectsCommand } from './reloadProjects'
import { registerRestartCommand } from './restart'
import { registerSaveAsPngCommand } from './saveAsPng'
import { registerSemanticLayoutWithAICommand } from './semanticLayoutWithAI'
import { registerValidateLayoutCommand } from './validateLayout'

export interface RegisterCommandsOptions {
  ensureLanguageServer?: ((reason: string) => void) | undefined
}

export function registerCommands(options?: RegisterCommandsOptions) {
  const {
    restartLanguageServer: restartServer,
  } = useLanguageClient()
  const rpc = useRpc()
  const preview = useDiagramPanel()
  const telemetry = useTelemetry()

  function sendTelemetry(command: string) {
    telemetry.sendTelemetry('command', { command })
  }

  const deps = { sendTelemetry, rpc, preview, ensureLanguageServer: options?.ensureLanguageServer }

  registerRestartCommand({
    sendTelemetry,
    restartServer,
  })

  registerOpenPreviewCommand(deps)
  registerOpenProjectsOverviewCommand(deps)
  registerLocateCommand(deps)
  registerPreviewContextOpenSourceCommand(deps)
  registerCopyAsPngCommand(deps)
  registerSaveAsPngCommand(deps)
  registerPrintDotOfCurrentViewCommand(deps)
  registerValidateLayoutCommand(deps)
  registerReloadProjectsCommand(deps)
  registerSemanticLayoutWithAICommand(deps)
}
