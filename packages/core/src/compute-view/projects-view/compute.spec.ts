import type { ImportedProjectMeta, NTuple, ProjectId } from '../../types'
import type { ComputedProjectNode, ComputedProjectsView } from './_types'
import { hasAtLeast } from 'remeda'
import { describe, it } from 'vitest'
import { Builder } from '../../builder'
import { LikeC4Model } from '../../model'
import { invariant } from '../../utils'
import { computeProjectsView } from './compute'

const builder = Builder
  .specification({
    elements: {
      el: {},
    },
  })
  .model(({ el }, _) =>
    _(
      el('c1'),
      el('c1.sub'),
    )
  )

const projectNodes = (view: ComputedProjectsView): ComputedProjectNode[] =>
  view.nodes.filter((node): node is ComputedProjectNode => node.kind === '@project')

/**
 * Returns a copy of the model with the given import metadata
 */
function withImportedProjects(
  model: LikeC4Model.Computed,
  importedProjects: Record<string, ImportedProjectMeta>,
): LikeC4Model.Computed {
  return LikeC4Model.create({
    ...model.$data,
    importedProjects: importedProjects as Record<ProjectId, ImportedProjectMeta>,
  })
}

describe('projects-view', () => {
  it('should compute if no relationships', ({ expect }) => {
    const projectA = builder.toLikeC4Model('projectA')
    const projectB = builder.toLikeC4Model('projectB')

    const result = computeProjectsView([projectA, projectB])
    expect(result.nodes).toMatchInlineSnapshot(`
      [
        {
          "children": [],
          "color": "primary",
          "description": {
            "txt": "Elements: 2
      Relationships: 0
      Views: 0",
          },
          "id": "1pf41yp",
          "inEdges": [],
          "kind": "@project",
          "level": 0,
          "metrics": {
            "elements": 2,
            "relationships": 0,
            "views": 0,
          },
          "outEdges": [],
          "parent": null,
          "projectId": "projectA",
          "shape": "rectangle",
          "style": {},
          "tags": [],
          "title": "projectA",
        },
        {
          "children": [],
          "color": "primary",
          "description": {
            "txt": "Elements: 2
      Relationships: 0
      Views: 0",
          },
          "id": "1pf41yq",
          "inEdges": [],
          "kind": "@project",
          "level": 0,
          "metrics": {
            "elements": 2,
            "relationships": 0,
            "views": 0,
          },
          "outEdges": [],
          "parent": null,
          "projectId": "projectB",
          "shape": "rectangle",
          "style": {},
          "tags": [],
          "title": "projectB",
        },
      ]
    `)
    expect(result.edges).toHaveLength(0)
  })

  it('should compute with relationship', ({ expect }) => {
    const projectA = builder
      .model(({ el, rel }, _) =>
        _(
          el('some'),
          el('some.extra'),
          el('@projectB.c1'),
          el('@projectB.c1.sub'),
          rel('c1.sub', '@projectB.c1.sub'),
          rel('some.extra', 'c1'),
        )
      )
      .views(({ view, $include }, _) =>
        _(
          view('index', $include('*')),
        )
      )
      .toLikeC4Model('projectA')

    const projectB = builder.toLikeC4Model({
      id: 'projectB',
      title: 'ProjectB Title',
    })

    const result = computeProjectsView([projectA, projectB])
    expect(result.nodes).toHaveLength(2)
    const [nodeA, nodeB] = result.nodes as unknown as NTuple<ComputedProjectNode, 2>

    expect(result.edges).toMatchObject([
      { source: nodeA.id, target: nodeB.id, projectId: 'projectA' },
    ])
    const { id } = result.edges[0]!

    expect(result.nodes).toMatchObject([
      { title: 'projectA', projectId: 'projectA', outEdges: [id], inEdges: [] },
      { title: 'ProjectB Title', projectId: 'projectB', outEdges: [], inEdges: [id] },
    ])

    expect(nodeA.description?.txt, 'generated description of projectA').toMatchInlineSnapshot(`
      "Elements: 4
      Relationships: 2
      Views: 1"
    `)
    expect(nodeB.description?.txt, 'generated description of projectB').toMatchInlineSnapshot(`
      "Elements: 2
      Relationships: 0
      Views: 0"
    `)

    // Initial order should not matter
    const anotherOrder = computeProjectsView([projectB, projectA])
    expect(anotherOrder.nodes).toEqual(result.nodes)
  })

  it('should compute two directions', ({ expect }) => {
    const projectA = builder
      .model(({ el, rel }, _) =>
        _(
          el('@projectB.c1'),
          el('@projectB.c1.sub'),
          rel('c1.sub', '@projectB.c1.sub'),
        )
      )
      .toLikeC4Model('projectA')

    const projectB = builder
      .model(({ el, rel }, _) =>
        _(
          el('@projectA.c1'),
          rel('c1', '@projectA.c1'),
        )
      )
      .toLikeC4Model('projectB')

    const result = computeProjectsView([projectA, projectB])
    expect(result.nodes).toHaveLength(2)
    const [nodeA, nodeB] = result.nodes as unknown as NTuple<ComputedProjectNode, 2>

    expect(result.edges).toMatchObject([
      { source: nodeA.id, target: nodeB.id, projectId: 'projectA' },
      { source: nodeB.id, target: nodeA.id, projectId: 'projectB' },
    ])
    invariant(hasAtLeast(result.edges, 2))
    const [{ id: edgeId1 }, { id: edgeId2 }] = result.edges

    expect(result.nodes).toMatchObject([
      { projectId: 'projectA', inEdges: [edgeId2], outEdges: [edgeId1] },
      { projectId: 'projectB', inEdges: [edgeId1], outEdges: [edgeId2] },
    ])

    // Changing initial order affects the order of nodes
    const anotherOrder = computeProjectsView([projectB, projectA])
    expect(anotherOrder.nodes).toMatchObject([
      { projectId: 'projectB' },
      { projectId: 'projectA' },
    ])
  })

  describe('with import metadata', () => {
    const importsBilling = builder
      .model(({ el, rel }, _) =>
        _(
          el('@billing.c1'),
          el('@billing.c1.sub'),
          rel('c1.sub', '@billing.c1.sub'),
        )
      )
    const importsPayments = builder
      .model(({ el, rel }, _) =>
        _(
          el('@payments.c1'),
          rel('c1.sub', '@payments.c1'),
        )
      )

    it('links workspace project imported under another name', ({ expect }) => {
      const projectA = withImportedProjects(importsBilling.toLikeC4Model('projectA'), {
        billing: {
          name: 'projectB',
          source: { kind: 'workspace', projectId: 'projectB' as ProjectId },
        },
      })
      const projectB = builder.toLikeC4Model('projectB')

      const result = computeProjectsView([projectA, projectB])
      expect(result.nodes).toHaveLength(2)
      const [nodeA, nodeB] = result.nodes as unknown as NTuple<ComputedProjectNode, 2>
      expect(nodeA).toMatchObject({ projectId: 'projectA' })
      expect(nodeB).toMatchObject({ projectId: 'projectB' })
      expect(nodeB).not.toHaveProperty('external')

      expect(result.edges).toHaveLength(1)
      expect(result.edges).toMatchObject([
        { source: nodeA.id, target: nodeB.id, projectId: 'projectA' },
      ])
      expect(nodeA.outEdges).toEqual([result.edges[0]!.id])
      expect(nodeB.inEdges).toEqual([result.edges[0]!.id])
    })

    it('skips import that resolves to the importing project itself', ({ expect }) => {
      const projectA = withImportedProjects(importsBilling.toLikeC4Model('projectA'), {
        billing: {
          name: 'projectA',
          source: { kind: 'workspace', projectId: 'projectA' as ProjectId },
        },
      })
      const projectB = builder.toLikeC4Model('projectB')

      const result = computeProjectsView([projectA, projectB])
      expect(projectNodes(result).map(n => n.projectId)).toEqual(['projectA', 'projectB'])
      expect(result.edges).toEqual([])
      expect(result.nodes).toMatchObject([
        { projectId: 'projectA', inEdges: [], outEdges: [] },
        { projectId: 'projectB', inEdges: [], outEdges: [] },
      ])
    })

    it('adds a node for external project, titled with its original name', ({ expect }) => {
      const projectA = withImportedProjects(importsBilling.toLikeC4Model('projectA'), {
        billing: {
          name: 'billing-service',
          source: { kind: 'local', path: '../billing' },
        },
      })
      const projectB = builder.toLikeC4Model('projectB')

      const result = computeProjectsView([projectA, projectB])
      expect(result.nodes).toHaveLength(3)
      const external = projectNodes(result).find(n => n.external)
      invariant(external, 'external node must exist')
      expect(external).toMatchObject({
        kind: '@project',
        projectId: 'billing@projectA',
        title: 'billing-service',
        color: 'muted',
        external: {
          importedBy: 'projectA',
          importName: 'billing',
          source: { kind: 'local', path: '../billing' },
        },
      })
      expect(external.description?.txt).toMatchInlineSnapshot(`
        "External project, imported by projectA as "billing"
        Source: ../billing"
      `)

      const nodeA = projectNodes(result).find(n => n.projectId === 'projectA')!
      expect(result.edges).toMatchObject([
        { source: nodeA.id, target: external.id, projectId: 'projectA' },
      ])
      expect(external.inEdges).toEqual([result.edges[0]!.id])
      // Workspace nodes are not affected
      expect(projectNodes(result).filter(n => !n.external).map(n => n.projectId)).toEqual(['projectA', 'projectB'])
    })

    it('titles external project with the import name, if original name is missing', ({ expect }) => {
      const projectA = withImportedProjects(importsBilling.toLikeC4Model('projectA'), {
        billing: {
          name: '',
          source: { kind: 'local', path: '../billing' },
        },
      })
      const result = computeProjectsView([projectA])
      expect(result.nodes).toMatchObject([
        { projectId: 'projectA', title: 'projectA' },
        { projectId: 'billing@projectA', title: 'billing' },
      ])
    })

    it('treats unknown source kinds as external projects', ({ expect }) => {
      const projectA = withImportedProjects(importsBilling.toLikeC4Model('projectA'), {
        billing: {
          name: 'billing-service',
          // Kinds added later (e.g. git) must fall into the external branch
          source: { kind: 'git', url: 'https://example.com/billing.git' } as unknown as ImportedProjectMeta['source'],
        },
      })
      const result = computeProjectsView([projectA])
      expect(result.nodes).toHaveLength(2)
      expect(result.nodes[1]).toMatchObject({
        projectId: 'billing@projectA',
        title: 'billing-service',
        description: { txt: 'External project, imported by projectA as "billing"' },
      })
      expect(result.edges).toHaveLength(1)
    })

    it('adds a node per importing project and import name', ({ expect }) => {
      const meta: ImportedProjectMeta = {
        name: 'billing-service',
        source: { kind: 'local', path: '../billing' },
      }
      const projectA = withImportedProjects(importsBilling.toLikeC4Model('projectA'), { billing: meta })
      const projectB = withImportedProjects(importsPayments.toLikeC4Model('projectB'), { payments: meta })

      const result = computeProjectsView([projectA, projectB])
      expect(projectNodes(result).map(n => n.projectId)).toEqual([
        'projectA',
        'projectB',
        'billing@projectA',
        'payments@projectB',
      ])
      expect(result.edges).toHaveLength(2)
    })

    it('keeps resolving imports without metadata by the import name', ({ expect }) => {
      const projectA = withImportedProjects(
        builder
          .model(({ el, rel }, _) =>
            _(
              el('@projectB.c1'),
              el('@billing.c1'),
              rel('c1', '@projectB.c1'),
              rel('c1.sub', '@billing.c1'),
            )
          )
          .toLikeC4Model('projectA'),
        {
          billing: {
            name: 'billing',
            source: { kind: 'local', path: '../billing' },
          },
        },
      )
      const projectB = builder.toLikeC4Model('projectB')

      const result = computeProjectsView([projectA, projectB])
      const [nodeA, nodeB] = result.nodes as unknown as NTuple<ComputedProjectNode, 2>
      expect(nodeB.projectId).toBe('projectB')
      expect(result.edges).toHaveLength(2)
      expect(result.edges).toContainEqual(expect.objectContaining({ source: nodeA.id, target: nodeB.id }))
    })
  })

  describe('projectsOverview options', () => {
    const withMeta = (id: string, metadata: Record<string, unknown>) => builder.toLikeC4Model({ id, metadata })

    it('groups by one key and leaves projects without the key on the canvas', ({ expect }) => {
      const result = computeProjectsView([
        withMeta('checkout', { domain: 'payments' }),
        withMeta('ledger', { domain: 'payments' }),
        withMeta('catalog', { domain: 'shop' }),
        withMeta('shared', {}),
      ], { groupBy: { by: 'domain' } })

      expect(result.nodes.map(node => [node.kind, node.title, node.parent])).toEqual([
        ['@group', 'payments', null],
        ['@project', 'checkout', result.nodes[0]!.id],
        ['@project', 'ledger', result.nodes[0]!.id],
        ['@group', 'shop', null],
        ['@project', 'catalog', result.nodes[3]!.id],
        ['@project', 'shared', null],
      ])
      expect(result.nodes.filter(node => node.kind === '@group').map(node => node.title)).toEqual(['payments', 'shop'])
      expect(result.nodes.some(node => node.title === 'Unspecified')).toBe(false)
    })

    it('when two group values have the same 32-bit hash then keeps the frames apart', ({ expect }) => {
      const result = computeProjectsView([
        withMeta('first', { domain: 'a2' }),
        withMeta('second', { domain: 'cp' }),
      ], { groupBy: { by: 'domain' } })

      const groupIds = result.nodes.filter(node => node.kind === '@group').map(node => node.id)
      expect(new Set(groupIds).size).toBe(2)
      const parents = result.nodes.filter(node => node.kind === '@project').map(node => node.parent)
      expect(new Set(parents)).toEqual(new Set(groupIds))
    })

    it('when a group value has a lone surrogate then computes the groups', ({ expect }) => {
      const result = computeProjectsView([
        withMeta('broken', { domain: '\uD800' }),
        withMeta('valid', { domain: 'payments' }),
      ], { groupBy: { by: 'domain' } })

      expect(result.nodes.filter(node => node.kind === '@group')).toHaveLength(2)
    })

    it('nests thenBy only inside a group and keeps a project without the inner key in the parent', ({ expect }) => {
      const result = computeProjectsView([
        withMeta('api', { domain: 'payments', team: 'checkout' }),
        withMeta('batch', { domain: 'payments' }),
        withMeta('auth', { team: 'platform' }),
      ], {
        groupBy: { by: 'domain', thenBy: { by: 'team' } },
      })

      const payments = result.nodes.find(node => node.kind === '@group' && node.title === 'payments')
      const checkout = result.nodes.find(node => node.kind === '@group' && node.title === 'checkout')
      invariant(payments && checkout)
      expect(checkout.parent).toBe(payments.id)
      expect(checkout.depth).toBe(1)
      expect(payments.depth).toBe(2)
      expect(result.nodes.find(node => node.title === 'api')).toMatchObject({ parent: checkout.id, level: 2 })
      expect(result.nodes.find(node => node.title === 'batch')).toMatchObject({ parent: payments.id, level: 1 })
      expect(result.nodes.find(node => node.title === 'auth')).toMatchObject({
        parent: null,
        level: 0,
        kind: '@project',
      })
      expect(result.nodes.filter(node => node.kind === '@group')).toHaveLength(2)
    })

    it('reads trimmed strings, numbers and booleans, and ignores other values', ({ expect }) => {
      const result = computeProjectsView([
        withMeta('trimmed', { domain: '  payments  ' }),
        withMeta('numbered', { domain: 1 }),
        withMeta('flagged', { domain: true }),
        withMeta('blank', { domain: '   ' }),
        withMeta('listed', { domain: ['payments'] }),
      ], { groupBy: { by: 'domain' } })

      expect(result.nodes.filter(node => node.kind === '@group').map(node => node.title)).toEqual([
        '1',
        'payments',
        'true',
      ])
      expect(result.nodes.filter(node => node.kind === '@project' && node.parent === null).map(node => node.title))
        .toEqual([
          'blank',
          'listed',
        ])
    })

    it('colors projects from metadata and leaves groups gray', ({ expect }) => {
      const result = computeProjectsView([
        withMeta('api', { domain: 'payments', sourcing: 'build' }),
        withMeta('vendor', { domain: 'payments', sourcing: 'unknown' }),
        withMeta('shared', {}),
      ], {
        groupBy: { by: 'domain' },
        colorBy: { by: 'sourcing', colors: { build: 'green', buy: 'blue' } },
      })
      expect(result.nodes.find(node => node.title === 'api')?.color).toBe('green')
      expect(result.nodes.find(node => node.title === 'vendor')?.color).toBe('primary')
      expect(result.nodes.find(node => node.title === 'shared')?.color).toBe('primary')
      expect(result.nodes.find(node => node.kind === '@group')?.color).toBe('gray')
    })

    it('sets orthogonal routing only when requested', ({ expect }) => {
      const models = [withMeta('a', {}), withMeta('b', {})]
      invariant(hasAtLeast(models, 2))
      expect(computeProjectsView(models).routing).toBeUndefined()
      expect(computeProjectsView(models, { routing: 'spline' }).routing).toBeUndefined()
      expect(computeProjectsView(models, { routing: 'ortho' }).routing).toBe('ortho')
    })

    it('hides excluded projects and the edges to them', ({ expect }) => {
      const shown = builder
        .model(({ el, rel }, _) =>
          _(
            el('some'),
            el('@hidden.c1'),
            el('@kept.c1'),
            rel('some', '@hidden.c1'),
            rel('some', '@kept.c1'),
          )
        )
        .toLikeC4Model({ id: 'shown', metadata: { kind: 'system' } })
      const result = computeProjectsView([
        shown,
        withMeta('hidden', { kind: 'metamodel' }),
        withMeta('kept', { kind: 'system' }),
      ], { exclude: { by: 'kind', values: ['metamodel'] } })

      expect(result.nodes.map(node => node.title).sort()).toEqual(['kept', 'shown'])
      expect(result.edges).toHaveLength(1)
      expect(result.edges[0]).toMatchObject({ projectId: 'shown' })
    })

    it('keeps projects whose excluded key is missing or has another value', ({ expect }) => {
      const result = computeProjectsView([
        withMeta('flagged', { kind: ' metamodel ' }),
        withMeta('plain', {}),
        withMeta('other', { kind: 'system' }),
      ], { exclude: { by: 'kind', values: ['metamodel'] } })

      expect(result.nodes.map(node => node.title).sort()).toEqual(['other', 'plain'])
    })

    it('returns no nodes when every project is excluded', ({ expect }) => {
      const models = [withMeta('a', { kind: 'metamodel' }), withMeta('b', { kind: 'metamodel' })]
      invariant(hasAtLeast(models, 2))
      expect(computeProjectsView(models, { exclude: { by: 'kind', values: ['metamodel'] } }).nodes).toEqual([])
    })

    it('lists the colorBy values of the shown projects with their colors and counts', ({ expect }) => {
      const result = computeProjectsView([
        withMeta('api', { sourcing: 'build' }),
        withMeta('ledger', { sourcing: 'build' }),
        withMeta('legacy', { sourcing: 'retire' }),
        withMeta('vendor', { sourcing: 'buy' }),
        withMeta('gone', { sourcing: 'build', kind: 'metamodel' }),
      ], {
        colorBy: { by: 'sourcing', colors: { build: 'green', retire: 'muted' } },
        exclude: { by: 'kind', values: ['metamodel'] },
      })

      expect(result.legend).toEqual({
        colorBy: {
          title: 'sourcing',
          entries: [
            { value: 'build', color: 'green', count: 2 },
            { value: 'buy', color: 'primary', count: 1 },
            { value: 'retire', color: 'muted', count: 1 },
          ],
        },
      })
    })

    it('omits the legend when the overview has no colorBy', ({ expect }) => {
      const result = computeProjectsView([withMeta('a', { sourcing: 'build' }), withMeta('b', {})], {
        groupBy: { by: 'sourcing' },
      })
      expect(result.legend).toBeUndefined()
    })

    it('colors frames by value per level and leaves other frames gray', ({ expect }) => {
      const result = computeProjectsView([
        withMeta('api', { domain: 'payments', team: 'checkout' }),
        withMeta('batch', { domain: 'shop', team: 'catalog' }),
        withMeta('odd', { domain: 'constructor' }),
      ], {
        groupBy: {
          by: 'domain',
          colors: { payments: 'amber' },
          thenBy: { by: 'team', colors: { checkout: 'green' } },
        },
      })

      const colorOf = (title: string) =>
        result.nodes.find(node => node.kind === '@group' && node.title === title)?.color
      expect(colorOf('payments')).toBe('amber')
      expect(colorOf('checkout')).toBe('green')
      expect(colorOf('shop')).toBe('gray')
      expect(colorOf('catalog')).toBe('gray')
      expect(colorOf('constructor')).toBe('gray')
    })

    it('ranks top-level groups by order, then alphabetically', ({ expect }) => {
      const result = computeProjectsView([
        withMeta('ai-agent', { domain: 'ai' }),
        withMeta('pay', { domain: 'payments' }),
        withMeta('plat', { domain: 'platform' }),
        withMeta('shop', { domain: 'shop' }),
        withMeta('archive', { domain: 'archive' }),
      ], { groupBy: { by: 'domain' }, order: ['payments', 'platform'] })

      expect(result.nodes.filter(node => node.kind === '@group').map(node => node.title)).toEqual([
        'payments',
        'platform',
        'ai',
        'archive',
        'shop',
      ])
    })

    it('lists the top-level groups as layers only when an order is set', ({ expect }) => {
      const models = [
        withMeta('api', { domain: 'payments', team: 'checkout' }),
        withMeta('catalog', { domain: 'shop' }),
      ]
      invariant(hasAtLeast(models, 2))
      const ordered = computeProjectsView(models, {
        groupBy: { by: 'domain', thenBy: { by: 'team' } },
        order: ['shop'],
      })
      const titleOf = (id: string) => ordered.nodes.find(node => node.id === id)?.title
      expect(ordered.layers?.map(titleOf)).toEqual(['shop', 'payments'])
      expect(computeProjectsView(models, { groupBy: { by: 'domain' } }).layers).toBeUndefined()
    })

    it('ranks only the first groupBy level', ({ expect }) => {
      const result = computeProjectsView([
        withMeta('api', { domain: 'payments', team: 'checkout' }),
        withMeta('batch', { domain: 'payments', team: 'billing' }),
      ], {
        groupBy: { by: 'domain', thenBy: { by: 'team' } },
        order: ['payments'],
      })

      expect(result.nodes.filter(node => node.kind === '@group').map(node => node.title)).toEqual([
        'payments',
        'billing',
        'checkout',
      ])
    })

    it('keeps group ids when the project order changes', ({ expect }) => {
      const first = withMeta('a', { domain: 'payments' })
      const second = withMeta('b', { domain: 'shop' })
      const forward = computeProjectsView([first, second], { groupBy: { by: 'domain' } })
      const reverse = computeProjectsView([second, first], { groupBy: { by: 'domain' } })
      const groupIds = (nodes: typeof forward.nodes) =>
        nodes.filter(node => node.kind === '@group').map(node => [node.title, node.id])
      expect(groupIds(reverse.nodes)).toEqual(groupIds(forward.nodes))
    })

    it('groups by a function of the project', ({ expect }) => {
      const result = computeProjectsView([
        withMeta('payments-api', {}),
        withMeta('payments-web', {}),
        withMeta('catalog-api', {}),
      ], { groupBy: project => project.id.split('-')[0] })
      expect(result.nodes.filter(node => node.kind === '@group').map(node => node.title)).toEqual([
        'catalog',
        'payments',
      ])
    })

    it('passes id, title and metadata to a function', ({ expect }) => {
      const seen: unknown[] = []
      computeProjectsView([withMeta('checkout', { team: 'checkout' })], {
        groupBy: project => {
          seen.push({ id: project.id, title: project.title, metadata: project.metadata })
          return undefined
        },
      })
      expect(seen).toEqual([{ id: 'checkout', title: 'checkout', metadata: { team: 'checkout' } }])
    })

    it('colors groups and projects by a color function', ({ expect }) => {
      const result = computeProjectsView([
        withMeta('a', { domain: 'payments', sourcing: 'build' }),
        withMeta('b', { domain: 'shop', sourcing: 'buy' }),
      ], {
        groupBy: { by: 'domain', colors: value => value === 'payments' ? 'amber' : undefined },
        colorBy: { by: 'sourcing', colors: value => value === 'build' ? 'green' : null },
      })
      const colorOf = (title: string) => result.nodes.find(node => node.title === title)?.color
      expect(colorOf('payments')).toBe('amber')
      expect(colorOf('shop')).toBe('gray')
      expect(colorOf('a')).toBe('green')
      expect(colorOf('b')).toBe('primary')
    })

    it('excludes projects by a predicate', ({ expect }) => {
      const result = computeProjectsView([
        withMeta('shared-spec', { kind: 'metamodel' }),
        withMeta('checkout', {}),
      ], { exclude: project => project.id.startsWith('shared') })
      expect(result.nodes.map(node => node.title)).toEqual(['checkout'])
    })

    it('orders top-level groups by a comparator', ({ expect }) => {
      const result = computeProjectsView([
        withMeta('a', { domain: 'alpha' }),
        withMeta('b', { domain: 'beta' }),
        withMeta('c', { domain: 'gamma' }),
      ], {
        groupBy: { by: 'domain' },
        order: (left, right) => right.localeCompare(left),
      })
      expect(result.nodes.filter(node => node.kind === '@group').map(node => node.title)).toEqual([
        'gamma',
        'beta',
        'alpha',
      ])
      expect(result.layers).toHaveLength(3)
    })

    it('trims function values and ignores empty ones', ({ expect }) => {
      const result = computeProjectsView([
        withMeta('a', {}),
        withMeta('b', {}),
      ], { groupBy: project => project.id === 'a' ? '  shop  ' : '   ' })
      expect(result.nodes.filter(node => node.kind === '@group').map(node => node.title)).toEqual(['shop'])
    })

    it('rejects order without groupBy', ({ expect }) => {
      expect(() => computeProjectsView([withMeta('a', {})], { order: ['a'] })).toThrow(
        'projectsOverview.order needs groupBy',
      )
    })

    it('rejects a repeated groupBy key', ({ expect }) => {
      expect(() =>
        computeProjectsView([withMeta('a', {})], {
          groupBy: { by: 'domain', thenBy: { by: 'domain' } },
        })
      ).toThrow('projectsOverview.groupBy key "domain" is repeated')
    })

    it('rejects a repeated order value', ({ expect }) => {
      expect(() => computeProjectsView([withMeta('a', {})], { groupBy: { by: 'domain' }, order: ['x', 'x'] })).toThrow(
        'projectsOverview.order value "x" is repeated',
      )
    })
  })

  describe('external projects with projectsOverview options', () => {
    const importsBilling = (id: string, metadata: Record<string, unknown>) =>
      withImportedProjects(
        builder
          .model(({ el, rel }, _) =>
            _(
              el('@billing.c1'),
              rel('c1.sub', '@billing.c1'),
            )
          )
          .toLikeC4Model({ id, metadata }),
        {
          billing: {
            name: 'billing-service',
            source: { kind: 'local', path: '../billing' },
          },
        },
      )

    it('hides the external project together with the importing project', ({ expect }) => {
      const result = computeProjectsView([
        importsBilling('checkout', { domain: 'payments' }),
        builder.toLikeC4Model({ id: 'catalog', metadata: { domain: 'shop' } }),
      ], { exclude: { by: 'domain', values: ['payments'] } })
      expect(result.nodes.map(n => n.kind === '@project' ? n.projectId : n.id)).toEqual(['catalog'])
      expect(result.edges).toEqual([])
    })

    it('keeps the external project at the top level, uncolored and out of the legend', ({ expect }) => {
      const result = computeProjectsView([
        importsBilling('checkout', { domain: 'payments' }),
        builder.toLikeC4Model({ id: 'catalog', metadata: { domain: 'shop' } }),
      ], {
        groupBy: 'domain',
        colorBy: { by: 'domain', colors: { payments: 'green', shop: 'amber' } },
      })
      const external = result.nodes.find(n => n.kind === '@project' && n.external)
      invariant(external, 'external node must exist')
      expect(external).toMatchObject({ projectId: 'billing@checkout', parent: null, level: 0, color: 'muted' })
      expect(result.edges).toHaveLength(1)
      expect(result.legend?.colorBy.entries.map(e => e.value)).toEqual(['payments', 'shop'])
    })
  })
})
