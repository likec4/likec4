import { describe } from 'vitest'
import { createMCPTest } from '../__tests__/test-utils'

const source = `
  specification {
    element system
    element component
  }
  model {
    cloud = system 'Cloud' {
      api = component 'API'
      legacy = component 'Legacy'
      audit = component 'Audit'
    }
    cloud.api -> cloud.legacy 'calls'
    cloud.legacy -> cloud.audit 'logs'
  }
  views {
    view cloud of cloud {
      include *
    }
  }
  diff rfc 'Replace legacy' {
    remove {
      cloud.legacy
    }
    add {
      extend cloud {
        next = component 'Next'
      }
      cloud.api -> cloud.next 'calls'
    }
  }
`

const it = createMCPTest(source)

describe('removal-impact tool', () => {
  it('reports what the removal takes with it', async ({ callTool, expect }) => {
    const data = await callTool.structured('removal-impact', {
      id: 'cloud.legacy',
      project: 'default',
    })
    expect(data['elements']).toEqual(['cloud.legacy'])
    expect(data['relationships']).toBe(2)
    // cloud.api loses its only relationship (the diff is not applied)
    expect([...(data['orphans'] as string[])].sort()).toEqual(['cloud.api', 'cloud.audit'])
    expect(data['affectedViews']).toEqual(['cloud'])
    const references = data['references'] as Array<{ kind: string; resolution: string }>
    expect(references.map(r => `${r.kind}:${r.resolution}`)).toEqual(expect.arrayContaining([
      'relation:removed',
      'diff:manual',
    ]))
  })
})

describe('list-diffs tool', () => {
  it('lists diffs with changed views', async ({ callTool, expect }) => {
    const diffs = (await callTool.structured('list-diffs', { project: 'default' }))['diffs'] as Array<
      Record<string, unknown>
    >
    expect(diffs).toHaveLength(1)
    expect(diffs[0]).toMatchObject({
      id: 'rfc',
      title: 'Replace legacy',
      added: { elements: 1, relations: 1 },
      removed: { elements: 1, relations: 0 },
      views: [{ id: 'cloud' }],
    })
  })
})

describe('read-diff and validate-diff tools', () => {
  it('reads full diff details', async ({ callTool, expect }) => {
    const data = await callTool.structured('read-diff', { diffId: 'rfc', project: 'default' })
    expect(data).toMatchObject({
      id: 'rfc',
      title: 'Replace legacy',
      added: {
        elements: [{ id: 'cloud.next', kind: 'component', title: 'Next' }],
        relations: [{ source: 'cloud.api', target: 'cloud.next', title: 'calls' }],
        views: [],
      },
      removed: {
        elements: ['cloud.legacy'],
        relations: [],
      },
    })
  })

  it('validates a clean diff as valid', async ({ callTool, expect }) => {
    const data = await callTool.structured('validate-diff', { diffId: 'rfc', project: 'default' })
    expect(data).toEqual({
      diffId: 'rfc',
      valid: true,
      errors: [],
      overlaps: [],
      applyErrors: [],
    })
  })
})

describe('diffId and mode on read/query tools', () => {
  it('reads added elements and views in to-be mode and excludes removed ones', async ({ callTool, expect }) => {
    const nextEl = await callTool.structured('read-element', {
      id: 'cloud.next',
      project: 'default',
      diffId: 'rfc',
      mode: 'to-be',
    })
    expect(nextEl).toMatchObject({ id: 'cloud.next', title: 'Next' })

    const summary = await callTool.structured('read-project-summary', {
      project: 'default',
      diffId: 'rfc',
      mode: 'to-be',
    })
    const ids = (summary['elements'] as Array<{ id: string }>).map(e => e.id)
    expect(ids).toContain('cloud.next')
    expect(ids).not.toContain('cloud.legacy')

    const view = await callTool.structured('read-view', {
      viewId: 'cloud',
      project: 'default',
      diffId: 'rfc',
      mode: 'to-be',
    })
    const nodeIds = (view['nodes'] as Array<{ id: string }>).map(n => n.id)
    expect(nodeIds).toContain('cloud.next')
    expect(nodeIds).not.toContain('cloud.legacy')

    const search = await callTool.structured('search-element', {
      search: 'Next',
      project: 'default',
      diffId: 'rfc',
      mode: 'to-be',
    })
    expect((search['found'] as Array<{ id: string }>).map(e => e.id)).toContain('cloud.next')

    const rels = await callTool.structured('find-relationships', {
      element1: 'cloud.api',
      element2: 'cloud.next',
      project: 'default',
      diffId: 'rfc',
      mode: 'to-be',
    })
    expect(rels['found']).toHaveLength(1)
  })

  it('preserves as-is state when mode is as-is', async ({ callTool, expect }) => {
    const summary = await callTool.structured('read-project-summary', {
      project: 'default',
      diffId: 'rfc',
      mode: 'as-is',
    })
    const ids = (summary['elements'] as Array<{ id: string }>).map(e => e.id)
    expect(ids).toContain('cloud.legacy')
    expect(ids).not.toContain('cloud.next')
  })
})
