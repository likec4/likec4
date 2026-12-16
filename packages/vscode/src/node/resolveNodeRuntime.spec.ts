// SPDX-License-Identifier: MIT

import { describe, expect, it } from 'vitest'
import { type NodeCandidate, describeChecked, probeNode, resolveNodeRuntime } from './resolveNodeRuntime'

type Versions = Partial<Record<NodeCandidate['source'], string>>

function resolve(versions: Versions, configuredPath?: string) {
  return resolveNodeRuntime({
    configuredPath,
    idePath: '/ide',
    probe: async ({ source }) => versions[source] ?? null,
  })
}

describe('resolveNodeRuntime', () => {
  it('prefers Node.js of the IDE and runs it as Node.js', async () => {
    const { runtime, checked } = await resolve({ ide: '24.22.3', system: '26.1.0' })
    expect(runtime).toEqual({
      source: 'ide',
      command: '/ide',
      version: '24.22.3',
      env: { ELECTRON_RUN_AS_NODE: '1', ELECTRON_NO_ASAR: '1' },
    })
    expect(checked).toHaveLength(1)
  })

  it('uses system Node.js if the IDE has an older one', async () => {
    const { runtime } = await resolve({ ide: '22.21.1', system: '24.0.0' })
    expect(runtime).toEqual({ source: 'system', command: 'node', version: '24.0.0', env: {} })
  })

  it('uses system Node.js if the IDE refuses to run as Node.js', async () => {
    const { runtime } = await resolve({ system: '24.0.0' })
    expect(runtime?.source).toBe('system')
  })

  it.each<[Versions, string]>([
    [{ ide: '22.21.1' }, 'ide'],
    [{ ide: '22.21.1', system: '22.24.0' }, 'ide'],
    [{ ide: '20.19.0', system: '22.24.0' }, 'system'],
  ])('falls back to the minimum version: %j', async (versions, expected) => {
    const { runtime } = await resolve(versions)
    expect(runtime?.source).toBe(expected)
  })

  it('returns null if there is no suitable Node.js', async () => {
    const { runtime, checked } = await resolve({ ide: '20.19.0' })
    expect(runtime).toBeNull()
    expect(describeChecked(checked)).toBe('IDE: 20.19.0, system: not found')
  })

  it('uses only the configured path', async () => {
    const versions = { ide: '24.22.3', system: '24.22.3' }
    expect((await resolve({ ...versions, settings: '22.24.0' }, '/custom/node')).runtime).toEqual({
      source: 'settings',
      command: '/custom/node',
      version: '22.24.0',
      env: {},
    })
    expect((await resolve(versions, '/custom/node')).runtime).toBeNull()
  })
})

describe('probeNode', () => {
  it('returns the version', async () => {
    expect(await probeNode({ source: 'ide', command: process.execPath, env: {} })).toBe(process.versions.node)
  })

  it('returns null if the command does not exist', async () => {
    expect(await probeNode({ source: 'system', command: '/does/not/exist', env: {} })).toBeNull()
  })
})
