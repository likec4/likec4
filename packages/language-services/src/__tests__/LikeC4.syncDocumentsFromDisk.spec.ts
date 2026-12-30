import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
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
  it('re-reads a file that was saved after the workspace was opened', async () => {
    const root = await mkdtemp(join(tmpdir(), 'likec4-sync-'))
    try {
      const file = join(root, 'model.c4')
      await writeFile(file, source('cloud'))
      await using likec4 = await fromWorkspace(root, { printErrors: false, watch: false })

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
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('changes the revision when the new text would collide under a rolling hash', async () => {
    const root = await mkdtemp(join(tmpdir(), 'likec4-sync-'))
    try {
      const file = join(root, 'model.c4')
      const titled = (title: string) => `
specification {
  element component
}
model {
  component cloud {
    title '${title}'
  }
}
`
      await writeFile(file, titled('Aa'))
      await using likec4 = await fromWorkspace(root, { printErrors: false, watch: false })
      const before = await likec4.syncDocumentsFromDisk()
      await writeFile(file, titled('BB'))
      const after = await likec4.syncDocumentsFromDisk()
      expect(after).not.toBe(before)
      expect(await likec4.syncDocumentsFromDisk()).toBe(after)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })
})
