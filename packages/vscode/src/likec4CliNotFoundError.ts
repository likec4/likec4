// SPDX-License-Identifier: MIT

/**
 * Thrown when PNG export needs something that is not installed.
 * Carries the install commands so the UI can offer to run them.
 */
export class ExportDependencyMissingError extends Error {
  constructor(
    message: string,
    /** Folder to run the install commands in. */
    readonly cwd: string,
    /** Shell commands, in order. */
    readonly installCommands: readonly string[],
    options?: ErrorOptions,
  ) {
    super(message, options)
  }
}

/**
 * PNG export cannot locate the `likec4` CLI.
 */
export class Likec4CliNotFoundError extends ExportDependencyMissingError {
  override readonly name = 'Likec4CliNotFoundError'

  constructor(
    /** Folder the CLI was searched from (project folder, or workspace folder as fallback). */
    cwd: string,
    /** Commands that install the CLI and Playwright Chromium. */
    installCommands: readonly string[],
  ) {
    super(
      'LikeC4 CLI not found. Install the `likec4` package in your project, or set `likec4.cli.path`.',
      cwd,
      installCommands,
    )
  }
}

/**
 * The CLI is found, but Playwright has no Chromium to render the view.
 */
export class PlaywrightMissingError extends ExportDependencyMissingError {
  override readonly name = 'PlaywrightMissingError'

  constructor(
    cwd: string,
    installCommands: readonly string[],
    /** `cause` is the failure of the CLI with its output, for the log. */
    options?: ErrorOptions,
  ) {
    super(
      'PNG export needs the Chromium browser of Playwright, and it is not installed.',
      cwd,
      installCommands,
      options,
    )
  }
}
