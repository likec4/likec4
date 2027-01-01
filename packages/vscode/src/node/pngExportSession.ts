// SPDX-License-Identifier: MIT

import type { LikeC4Command } from '@likec4/cli-services'
import type { ExportViewPngParams } from './exportViewPng'
import { stat } from 'node:fs/promises'
import { join } from 'node:path'
import { createImageExportSession } from '@likec4/cli-services'
import { cacheDirEnv } from './cacheDirEnv'
import { exportViewPng } from './exportViewPng'
import { describeLikec4Cli, resolveLikec4Cli, resolveNodeBinary } from './resolveLikec4Cli'

export type SessionRenderParams = ExportViewPngParams & {
  /** Minutes to keep the CLI and browser. `0` exports once and closes any open session. */
  sessionTimeoutMinutes: number
}

/**
 * One warm PNG export session for the extension.
 * The process, protocol and fallback live in `@likec4/cli-services`,
 * so the MCP server can reuse the same client.
 */
export const pngExportSessions = createImageExportSession<SessionRenderParams>({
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
      params.logger.warn(`likec4 CLI not found, searched from: ${searchFrom.join(', ')}`)
      return null
    }
    params.logger.info(
      `use CLI ${
        describeLikec4Cli(cli)
      }, keep it running for ${params.sessionTimeoutMinutes} min, cwd: ${params.workspacePath}`,
    )
    switch (cli.kind) {
      case 'node':
        return {
          kind: 'node',
          node: resolveNodeBinary(params.nodePath),
          entry: cli.entry,
          cwd: params.workspacePath,
          version: cli.version,
          source: cli.source,
          stamp: await fileStamp(cli.entry),
          env: cacheDirEnv(params.cacheDir),
        }
      case 'command': {
        const cwd = cli.cwd ?? params.workspacePath
        const stampPath = cli.source === 'yarn-pnp' ? join(cwd, '.pnp.cjs') : cli.command
        return {
          kind: 'command',
          command: cli.command,
          args: cli.args,
          cwd,
          source: cli.source,
          stamp: await fileStamp(stampPath),
          env: cacheDirEnv(params.cacheDir),
        }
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
      format: 'png',
      notation: notation?.enabled === true,
      notationPosition: notation?.position ?? 'bottom-right',
      notationText: notation?.text ?? 'short',
      description: false,
    }
  },
  oneShot: async (params) => {
    params.logger.info('run the CLI once, without a session')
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
  const stamp = command.stamp ?? ''
  switch (command.kind) {
    case 'node':
      return `node\0${command.version ?? ''}\0${stamp}\0${command.node}\0${command.entry}`
    case 'command':
      return `command\0${stamp}\0${command.cwd}\0${command.command}\0${command.args.join('\0')}`
  }
}

/** Changes when the CLI file is replaced, including a path that has no package version. */
async function fileStamp(path: string): Promise<string> {
  const info = await stat(path)
  return `${info.mtimeMs}:${info.size}`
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
