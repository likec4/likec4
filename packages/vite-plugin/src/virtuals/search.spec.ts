import type { LikeC4Model } from '@likec4/core/model'
import { describe, expect, it, vi } from 'vitest'
import { projectSearchIndexModule, searchIndexData } from './search'

vi.mock('../logger', () => ({ logGenerating: vi.fn<() => void>() }))

const model = {
  elements: () => [
    {
      imported: false,
      id: 'system.component',
      name: 'component',
      title: 'Component',
      kind: 'component',
      shape: 'rectangle',
      summary: { text: 'Useful summary' },
      tags: ['searchable'],
      metadata: { owner: 'team' },
      views: () => [{ id: 'component-view', titleOrId: 'Component view', _type: 'element' }],
    },
    {
      imported: true,
      id: 'imported.component',
    },
  ],
  views: () => [
    {
      id: 'component-view',
      titleOrId: 'Component view',
      breadcrumbs: [],
      description: { text: 'View description' },
      tags: ['overview'],
      _type: 'element',
    },
  ],
} as unknown as LikeC4Model.Layouted

describe('search index virtual module', () => {
  it('contains only properties needed by workspace search', () => {
    expect(searchIndexData(model)).toEqual({
      elements: [{
        type: 'element',
        id: 'system.component',
        name: 'component',
        title: 'Component',
        kind: 'component',
        shape: 'rectangle',
        summary: 'Useful summary',
        tags: ['searchable'],
        metadata: { owner: 'team' },
        views: [{
          id: 'component-view',
          title: 'Component view',
          _type: 'element',
        }],
      }],
      views: [{
        type: 'view',
        id: 'component-view',
        title: 'Component view',
        folder: [],
        description: 'View description',
        tags: ['overview'],
        viewType: 'element',
      }],
    })
  })

  it('emits an HMR-capable project atom instead of a full model', async () => {
    const result = await projectSearchIndexModule.load({
      likec4: {
        layoutedModel: async () => model,
      },
      project: {
        id: 'project',
      },
    } as any)
    const code = typeof result === 'string' ? result : result.code

    expect(code).toContain('export let $searchIndex = atom(')
    expect(code).toContain('import.meta.hot.accept')
    expect(code).toContain('Useful summary')
    expect(code).not.toContain('nodes:')
    expect(code).not.toContain('relations:')
  })
})
