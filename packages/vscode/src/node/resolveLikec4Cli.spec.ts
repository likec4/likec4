// SPDX-License-Identifier: MIT

import { mkdir, mkdtemp, realpath, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { resolveLikec4Cli } from './resolveLikec4Cli'

async function tempDir(prefix: string): Promise<string> {
  return await realpath(await mkdtemp(join(tmpdir(), prefix)))
}

describe('resolveLikec4Cli (vscode adapter)', () => {
  it('names the missing setting in the error', async () => {
    const root = await tempDir('likec4-cli-setting-label-')
    await mkdir(root, { recursive: true })
    await writeFile(join(root, 'package.json'), '{}')

    await expect(
      resolveLikec4Cli({ configuredPath: 'nope.mjs', workspacePath: root, searchFrom: [root] }),
    ).rejects.toThrow('`likec4.cli.path` points to a missing file')
  })
})
