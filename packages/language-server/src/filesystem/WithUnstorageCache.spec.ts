import type { LikeC4SharedServices } from '../module'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, it } from 'vitest'
import packageJson from '../../package.json' with { type: 'json' }
import { WithUnstorageCache } from './LikeC4FileSystem'

describe('WithUnstorageCache', () => {
  let root: string

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'likec4-cache-test-'))
  })
  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  // The services are not used
  const open = () => WithUnstorageCache(root).unstorage({} as LikeC4SharedServices)

  it('shares entries between storages of the same directory', async ({ expect }) => {
    await open().set('views:default:v:index:hash', { dot: 'digraph {}' })

    const another = open()
    expect(await another.get('views:default:v:index:hash')).toEqual({ dot: 'digraph {}' })
    expect(await another.keys()).toEqual(['views:default:v:index:hash'])
    expect(await readdir(root)).toEqual([packageJson.version])
  })

  it('does not expose partially written entries', async ({ expect }) => {
    const writer = open()
    const reader = open()
    const text = 'x'.repeat(2_000_000)
    await writer.set('a:b', { text })

    let isWriting = true
    const writes = (async () => {
      try {
        for (let i = 0; i < 30; i++) {
          await writer.set('a:b', { text }).catch((error: NodeJS.ErrnoException) => {
            // Windows does not replace a file while it is read, the previous entry stays
            if (process.platform !== 'win32' || error.code !== 'EPERM') {
              throw error
            }
          })
        }
      } finally {
        isWriting = false
      }
    })()
    const lengths = new Set<number | undefined>()
    while (isWriting) {
      lengths.add((await reader.get<{ text: string }>('a:b'))?.text?.length)
    }
    await writes

    expect([...lengths]).toEqual([text.length])
    expect(await readdir(join(root, packageJson.version, 'a'))).toEqual(['b'])
  })
})
