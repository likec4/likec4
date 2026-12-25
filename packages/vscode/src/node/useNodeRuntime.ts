import { defineService } from 'reactive-vscode'
import * as vscode from 'vscode'
import { config } from '../config'
import { useExtensionLogger } from '../useExtensionLogger.ts'
import {
  type ResolvedNodeRuntime,
  describeChecked,
  nodeMajor,
  PREFERRED_NODE_MAJOR,
  probeNode,
  resolveNodeRuntime,
} from './resolveNodeRuntime.ts'

/**
 * Provides Node.js to run the language and MCP servers
 */
export const useNodeRuntime = defineService(() => {
  const { output } = useExtensionLogger()

  let resolved: Promise<ResolvedNodeRuntime> | undefined

  async function resolve(): Promise<ResolvedNodeRuntime> {
    const cwd = vscode.workspace.workspaceFolders?.find(f => f.uri.scheme === 'file')?.uri.fsPath
    const result = await resolveNodeRuntime({
      configuredPath: config.node.path,
      idePath: process.execPath,
      probe: candidate => probeNode(candidate, cwd),
    })
    const { runtime, checked } = result
    if (!runtime) {
      // Check again on the next start, Node.js may be installed by then
      resolved = undefined
      return result
    }
    output.info(`Using Node.js ${runtime.version} (${runtime.source}): ${runtime.command}`)
    if (nodeMajor(runtime.version) < PREFERRED_NODE_MAJOR) {
      output.warn(`Node.js ${PREFERRED_NODE_MAJOR} or newer is recommended (${describeChecked(checked)})`)
    }
    return result
  }

  return {
    /**
     * Resolved once, changes of `likec4.node.path` require restart of the extension host
     */
    resolveNodeRuntime: (): Promise<ResolvedNodeRuntime> => resolved ??= resolve(),
  }
})
