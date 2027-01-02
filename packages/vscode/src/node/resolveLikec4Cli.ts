// SPDX-License-Identifier: MIT

import type { ResolvedLikec4Cli, ResolveLikec4CliParams } from '@likec4/cli-services'
import { resolveLikec4Cli as resolveLikec4CliFromServices } from '@likec4/cli-services'

export type { ResolvedLikec4Cli, ResolveLikec4CliParams } from '@likec4/cli-services'
export {
  describeLikec4Cli,
  isLikec4CliInstalled,
  isPlaywrightMissing,
  resolveInstallCommands,
  resolveNodeBinary,
  resolvePlaywrightInstallCommands,
} from '@likec4/cli-services'

/**
 * Resolve the LikeC4 CLI for this workspace.
 * Passes the VS Code setting id when `likec4.cli.path` is set but missing.
 */
export async function resolveLikec4Cli(params: ResolveLikec4CliParams): Promise<ResolvedLikec4Cli | null> {
  return await resolveLikec4CliFromServices({
    ...params,
    configuredPathLabel: params.configuredPathLabel ?? 'likec4.cli.path',
  })
}
