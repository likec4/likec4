// SPDX-License-Identifier: MIT

import type { ExportViewPngParams } from './exportViewPng'
import { PlaywrightMissingError } from '../likec4CliNotFoundError'
import { isPlaywrightMissing, resolveLikec4Cli, resolvePlaywrightInstallCommands } from './resolveLikec4Cli'

/**
 * Recognizes the failure of the CLI that has no browser to render the view.
 * @returns `null` for any other error
 */
export async function toPlaywrightMissingError(
  error: unknown,
  params: Pick<ExportViewPngParams, 'workspacePath' | 'projectFolder' | 'cliPath' | 'nodePath'>,
): Promise<PlaywrightMissingError | null> {
  if (!(error instanceof Error) || !isPlaywrightMissing(error.message)) {
    return null
  }
  const cwd = params.projectFolder ?? params.workspacePath
  const cli = await resolveLikec4Cli({
    configuredPath: params.cliPath,
    workspacePath: params.workspacePath,
    searchFrom: [cwd, params.workspacePath],
  })
  return cli && new PlaywrightMissingError(
    cwd,
    await resolvePlaywrightInstallCommands(cli, cwd, params.nodePath),
    { cause: error },
  )
}
