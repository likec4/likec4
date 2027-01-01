// SPDX-License-Identifier: MIT

import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, it } from 'vitest'
import { toPlaywrightMissingError } from './toPlaywrightMissingError'

const noBrowser = new Error(
  'likec4 export png failed: browserType.launch: Executable doesn\'t exist at /cache/chrome-headless-shell\n╔═══╗',
)

describe('toPlaywrightMissingError', () => {
  let root: string

  beforeEach(async () => {
    root = await realpath(await mkdtemp(join(tmpdir(), 'likec4-playwright-')))
    await installPackage('likec4', 'bin/likec4.mjs')
  })
  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  async function installPackage(name: string, bin: string) {
    const dir = join(root, 'node_modules', name)
    await mkdir(join(dir, 'bin'), { recursive: true })
    await writeFile(join(dir, 'package.json'), JSON.stringify({ name, version: '1.0.0', bin }))
    await writeFile(join(dir, bin), '')
  }

  it('offers to install the browser with the Playwright of the CLI', async ({ expect }) => {
    await installPackage('playwright', 'cli.js')
    const error = await toPlaywrightMissingError(noBrowser, { workspacePath: root })

    expect(error?.cwd).toBe(root)
    expect(error?.message).not.toContain('╔')
    expect(error?.installCommands).toEqual([
      `node "${join(root, 'node_modules', 'playwright', 'cli.js')}" install chromium`,
    ])
  })

  it('offers to install Playwright if the CLI does not find it', async ({ expect }) => {
    const error = await toPlaywrightMissingError(
      new Error('Please install dependencies manually: \'playwright\''),
      { workspacePath: root },
    )
    expect(error?.installCommands).toEqual([
      'npm i -D playwright',
      'npx playwright install chromium',
    ])
  })

  it('ignores other errors', async ({ expect }) => {
    await expect(toPlaywrightMissingError(new Error('timed out after 180s'), { workspacePath: root }))
      .resolves.toBeNull()
  })
})
