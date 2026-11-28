// SPDX-License-Identifier: MIT

import type { ExportViewPngParams } from './exportViewPng'
import type { LikeC4Command } from '@likec4/cli-services'
import { createPngExportSessions } from '@likec4/cli-services'
import { exportViewPng } from './exportViewPng'
import { resolveLikec4Cli, resolveNodeBinary } from './resolveLikec4Cli'

export type SessionRenderParams = ExportViewPngParams & {
  /** Minutes to keep the CLI and browser. `0` exports once and closes any open session. */
  sessionTimeoutMinutes: number
}

/**
 * One warm PNG export session for the extension.
 * The process, protocol and fallback live in `@likec4/cli-services`,
 * so the MCP server can reuse the same client.
 */
export const pngExportSessions = createPngExportSessions<SessionRenderParams>({
  resolveCommand: async (params) => {
    const searchFrom = params.projectFolder && params.projectFolder !== params.workspacePath
      ? [params.projectFolder, params.workspacePath]
      : [params.workspacePath]
    const cli = await resolveLikec4Cli({
      configuredPath: params.cliPath,
      workspacePath: params.workspacePath,
      searchFrom,
    })
    if (!cli) {
      return null
    }
    switch (cli.kind) {
      case 'node':
        return {
          kind: 'node',
          node: resolveNodeBinary(params.nodePath),
          entry: cli.entry,
          cwd: params.workspacePath,
          version: cli.version,
          source: cli.source,
        }
      case 'command':
        return {
          kind: 'command',
          command: cli.command,
          args: cli.args,
          cwd: cli.cwd ?? params.workspacePath,
          source: cli.source,
        }
    }
  },
  commandKey,
  describeCommand(command) {
    return {
      cli: describeCommand(command),
      cliVersion: command.kind === 'node' ? command.version : undefined,
    }
  },
  toCapture(params) {
    const notation = params.notation
    return {
      viewId: params.viewId,
      theme: params.theme,
      sequence: false,
      notation: notation?.enabled === true,
      notationPosition: notation?.position ?? 'bottom-right',
      notationText: notation?.text ?? 'short',
      description: false,
    }
  },
  oneShot: async (params) => {
    const rendered = await exportViewPng(params)
    return {
      buffer: rendered.buffer,
      cli: rendered.cli,
      cliVersion: rendered.cliVersion,
    }
  },
})

export function disposePngExportSessions(): void {
  pngExportSessions.dispose()
}

function commandKey(command: LikeC4Command): string {
  switch (command.kind) {
    case 'node':
      return `node\0${command.version ?? ''}\0${command.node}\0${command.entry}`
    case 'command':
      return `command\0${command.cwd}\0${command.command}\0${command.args.join('\0')}`
  }
}

function describeCommand(command: LikeC4Command): string {
  switch (command.kind) {
    case 'node':
      return `likec4${command.version ? ` ${command.version}` : ''} (${command.entry}${
        command.source ? `, from ${command.source}` : ''
      })`
    case 'command':
      return `${[command.command, ...command.args].join(' ')}${command.source ? ` (from ${command.source})` : ''}`
  }
}
