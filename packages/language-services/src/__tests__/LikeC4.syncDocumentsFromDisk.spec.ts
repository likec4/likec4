import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { fromWorkspace } from '../node/index'

const source = (name: string) => `
specification {
  element component
}
model {
  component ${name}
}
`

describe('LikeC4.syncDocumentsFromDisk', () => {
  let root: string | undefined

  afterEach(async () => {
    if (root) {
      await rm(root, { recursive: true, force: true })
      root = undefined
    }
  })

  it('re-reads a file that was saved after the workspace was opened', async () => {
    root = await mkdtemp(join(tmpdir(), 'likec4-sync-'))
    const file = join(root, 'model.c4')
    await writeFile(file, source('cloud'))
    await using likec4 = await fromWorkspace(root, { printErrors: false, watch: true })

    const before = await likec4.syncDocumentsFromDisk()
    const model = await likec4.computedModel()
    expect(Object.keys(model.$data.elements)).toContain('cloud')

    await writeFile(file, source('api'))
    const after = await likec4.syncDocumentsFromDisk()
    expect(after).not.toBe(before)
    const updated = await likec4.computedModel()
    expect(Object.keys(updated.$data.elements)).toContain('api')
    expect(Object.keys(updated.$data.elements)).not.toContain('cloud')
    expect(await likec4.syncDocumentsFromDisk()).toBe(after)
  })
})
