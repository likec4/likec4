// SPDX-License-Identifier: MIT

import { execFile } from 'node:child_process'

/**
 * Preferred major version of Node.js, older ones are used only if there is nothing better
 */
export const PREFERRED_NODE_MAJOR = 24
/**
 * Language server does not start on older versions
 */
export const MINIMUM_NODE_MAJOR = 22

export interface NodeCandidate {
  /**
   * Where the executable comes from:
   * - `settings`: `likec4.node.path`
   * - `ide`: Node.js bundled with the IDE
   * - `system`: `node` from PATH
   */
  source: 'settings' | 'ide' | 'system'
  command: string
  /**
   * Variables required to run the command as Node.js
   */
  env: Record<string, string>
}

export interface NodeRuntime extends NodeCandidate {
  version: string
}

export interface CheckedNodeCandidate extends NodeCandidate {
  /**
   * `null` if the candidate can't be executed
   */
  version: string | null
}

export interface ResolvedNodeRuntime {
  /**
   * `null` if there is no suitable Node.js
   */
  runtime: NodeRuntime | null
  checked: CheckedNodeCandidate[]
}

/**
 * Returns the version of Node.js, or `null` if it can't be executed
 */
export type ProbeNode = (candidate: NodeCandidate) => Promise<string | null>

export function nodeMajor(version: string): number {
  return Number.parseInt(version.replace(/^v/, ''), 10) || 0
}

/**
 * Runs the candidate to get its version.
 * The version of the IDE is known upfront, but its executable may refuse to run as Node.js.
 */
export function probeNode({ command, env }: NodeCandidate, cwd?: string): Promise<string | null> {
  return new Promise(resolve => {
    execFile(
      command,
      ['-p', 'process.versions.node'],
      {
        env: { ...process.env, ...env },
        timeout: 5_000,
        windowsHide: true,
        ...(cwd && { cwd }),
      },
      (error, stdout) => {
        const version = stdout.trim()
        resolve(!error && /^\d+\.\d+\.\d+/.test(version) ? version : null)
      },
    )
  })
}

/**
 * Finds Node.js to run the language server:
 * - the configured path, if any, and nothing else
 * - otherwise the first of IDE and system ones having the preferred version
 * - otherwise the first of them having the minimum version
 */
export async function resolveNodeRuntime(params: {
  configuredPath?: string | undefined
  idePath: string
  probe?: ProbeNode
}): Promise<ResolvedNodeRuntime> {
  const probe = params.probe ?? (candidate => probeNode(candidate))
  const configuredPath = params.configuredPath?.trim()
  const candidates: NodeCandidate[] = configuredPath
    ? [{ source: 'settings', command: configuredPath, env: {} }]
    : [
      {
        source: 'ide',
        command: params.idePath,
        env: {
          ELECTRON_RUN_AS_NODE: '1',
          ELECTRON_NO_ASAR: '1',
        },
      },
      { source: 'system', command: 'node', env: {} },
    ]

  const checked: CheckedNodeCandidate[] = []
  let fallback: NodeRuntime | null = null
  for (const candidate of candidates) {
    const version = await probe(candidate)
    checked.push({ ...candidate, version })
    if (!version) {
      continue
    }
    const runtime: NodeRuntime = { ...candidate, version }
    const major = nodeMajor(version)
    if (major >= PREFERRED_NODE_MAJOR) {
      return { runtime, checked }
    }
    if (major >= MINIMUM_NODE_MAJOR) {
      fallback ??= runtime
    }
  }
  return { runtime: fallback, checked }
}

const sourceLabels = {
  settings: '`likec4.node.path`',
  ide: 'IDE',
  system: 'system',
} as const satisfies Record<NodeCandidate['source'], string>

/**
 * @example "IDE: 22.21.1, system: not found"
 */
export function describeChecked(checked: readonly CheckedNodeCandidate[]): string {
  return checked
    .map(({ source, version }) => `${sourceLabels[source]}: ${version ?? 'not found'}`)
    .join(', ')
}
