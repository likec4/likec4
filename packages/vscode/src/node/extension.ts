import { loggable } from '@likec4/log'
import {
  defineExtension,
  onDeactivate,
} from 'reactive-vscode'
import { activateExtension } from '../activate.ts'
import { useConfigureLogger } from '../useExtensionLogger.ts'
import { disposePngExportSessions } from './pngExportSession.ts'
import { useLikeC4ChatParticipant } from './useLikeC4ChatParticipant.ts'
import { useMcpRegistration } from './useMcpRegistration.ts'

export const { activate, deactivate } = defineExtension(() => {
  const { output, configureLogger } = useConfigureLogger()
  configureLogger()
  try {
    const { extendMarkdownIt } = activateExtension('node')
    useMcpRegistration()
    useLikeC4ChatParticipant()
    onDeactivate(() => {
      disposePngExportSessions()
    })
    return {
      extendMarkdownIt,
    }
  } catch (e) {
    output.error(loggable(e))
    return undefined
  }
})
