// SPDX-License-Identifier: MIT

import { stripVTControlCharacters } from 'node:util'

/**
 * Leaves the log and the error in the output of a failed CLI.
 * The CLI prints its help before the error (several screens), and colors that are not rendered in the output channel.
 */
export function cleanCliOutput(output: string): string {
  const lines = stripVTControlCharacters(output).split('\n')
  const start = lines.findIndex(line => /\blikec4 export \w+ \[path\]$/.test(line.trimEnd()))
  const examples = lines.findIndex((line, i) => i > start && line.trimEnd() === 'Examples:')
  if (start < 0 || examples < 0) {
    return lines.join('\n').trim()
  }
  // The examples are the last section of the help, their lines are indented
  let end = examples + 1
  while (end < lines.length && /^(\s|$)/.test(lines[end]!)) {
    end++
  }
  // The first line may have a prefix, such as `likec4 export png failed: `
  const prefix = lines[start]!.replace(/\blikec4 export \w+ \[path\]\s*$/, '')
  const rest = [prefix + (lines[end] ?? ''), ...lines.slice(end + 1)]
  return [...lines.slice(0, start), ...rest].join('\n').trim()
}
