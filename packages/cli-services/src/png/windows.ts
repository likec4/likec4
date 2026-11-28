// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov

import { stat } from 'node:fs/promises'
import { delimiter, resolve } from 'node:path'

const exeExtensions = ['.exe', '.com']

/**
 * On Windows, `*.cmd` and `*.bat` (including a bare `yarn` that resolves to `yarn.cmd`)
 * must run through `cmd.exe`, and that shell does not quote arguments.
 * Returns the command string to pass to `spawn` with `shell: true`, or null when the
 * file is a native executable and can be spawned directly.
 */
export async function windowsShellCommand(
  file: string,
  args: readonly string[],
  cwd: string,
  env: NodeJS.ProcessEnv,
): Promise<string | null> {
  if (await isWindowsNativeExecutable(file, cwd, env)) {
    return null
  }
  return [escapeCmdFile(file), ...args.map(argument => escapeCmdArgument(argument))].join(' ')
}

async function isWindowsNativeExecutable(file: string, cwd: string, env: NodeJS.ProcessEnv): Promise<boolean> {
  const lower = file.toLowerCase()
  if (exeExtensions.some(extension => lower.endsWith(extension))) {
    return true
  }
  const pathEnv = env['PATH'] ?? env['Path'] ?? ''
  const dirs = pathEnv.split(delimiter).filter(Boolean).map(part => part.replace(/^"(.*)"$/v, '$1'))
  try {
    await Promise.any(
      [cwd, ...dirs].flatMap(dir =>
        exeExtensions.map(async (extension) => {
          const candidate = await stat(resolve(cwd, dir, `${file}${extension}`))
          if (!candidate.isFile()) {
            throw new Error('not a file')
          }
        }),
      ),
    )
    return true
  } catch {
    return false
  }
}

/** `cmd.exe` escaping for one argument. Matches the quoting used by the one-shot CLI runner. */
export function escapeCmdArgument(argument: string): string {
  if (!shouldQuoteArgument(argument)) {
    return argument
  }
  const escaped = argument
    .replaceAll(/\\+/gv, (backslashes, offset) =>
      ['"', undefined].includes(argument[offset + backslashes.length]) ? backslashes.repeat(2) : backslashes)
    .replaceAll('"', '""')
    .replaceAll('%', '%%cd:~,%')
  return `"${escaped}"`
}

function shouldQuoteArgument(argument: string): boolean {
  return argument === ''
    || argument.endsWith('\\')
    || /[\p{Control}[^\w#$*+\-.\/:?@\\\u{80}-\u{10FFFF}]]/v.test(argument)
}

function escapeCmdFile(file: string): string {
  return file.replaceAll(/(?<special>[ !"%&()*,;<>?[\]^`|])/gu, '^$<special>')
}
