// SPDX-License-Identifier: MIT

import { mkdir, mkdtemp, readdir, rm, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, it } from 'vitest'
import { cleanCacheDir } from './cleanCacheDir'

const DAY = 24 * 60 * 60 * 1000

describe('cleanCacheDir', () => {
  let root: string

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'likec4-clean-cache-'))
  })
  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  it('removes only the files written more than a week ago', async ({ expect }) => {
    const dir = join(root, '1.0.0', 'views')
    await mkdir(dir, { recursive: true })
    for (const [name, days] of [['old', 8], ['recent', 6]] as const) {
      await writeFile(join(dir, name), '{}')
      const time = new Date(Date.now() - days * DAY)
      await utimes(join(dir, name), time, time)
    }

    expect(await cleanCacheDir(root)).toBe(1)

    expect(await readdir(dir)).toEqual(['recent'])
  })

  it('does nothing when the directory does not exist', async ({ expect }) => {
    await expect(cleanCacheDir(join(root, 'missing'))).resolves.toBe(0)
  })
})
