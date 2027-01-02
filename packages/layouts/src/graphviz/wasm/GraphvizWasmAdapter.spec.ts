import type { ComputedRankConstraint, ComputedView, NodeId } from '@likec4/core'
import { Builder } from '@likec4/core/builder'
import { computeProjectsView } from '@likec4/core/compute-view'
import { BBox, isOrthoSpline, polylineToSegments, splineToPolyline } from '@likec4/core/geometry'
import { map, pick } from 'remeda'
import { describe, it } from 'vitest'
import {
  computedAmazonView,
  computedCloud3levels,
  computedCloudOrthoView,
  computedCloudView,
  computedIndexView,
  issue577_fail,
  issue577_valid,
  parsedModel as likec4model,
} from '../__fixtures__'
import { computedRankSnippetView } from '../__fixtures__/rank-snippet'
import { GraphvizLayouter } from '../GraphvizLayoter'
import { GraphvizWasmAdapter } from './GraphvizWasmAdapter'

async function dotLayout(view: ComputedView) {
  const graphviz = new GraphvizLayouter(new GraphvizWasmAdapter())
  return await graphviz.layout({
    view,
    styles: likec4model.$styles,
  }).then(({ diagram }) => diagram)
}

describe('GraphvizWasmAdapter:', () => {
  it('computedIndexView', async ({ expect }) => {
    const diagram = await dotLayout(computedIndexView)
    expect(diagram).toMatchSnapshot()
  })

  it('computedAmazonView', async ({ expect }) => {
    const diagram = await dotLayout(computedAmazonView)
    expect(diagram).toMatchSnapshot()
  })

  it('computedCloud3levels', async ({ expect }) => {
    const diagram = await dotLayout(computedCloud3levels)
    expect(diagram).toMatchSnapshot()
  })

  it('computedCloudView', async ({ expect }) => {
    const diagram = await dotLayout(computedCloudView)
    expect(diagram).toMatchSnapshot()
  })

  it('computedCloudOrthoView routes every edge orthogonally', async ({ expect }) => {
    const diagram = await dotLayout(computedCloudOrthoView)
    expect(diagram.routing).toBe('ortho')
    expect(diagram.edges.length).toBeGreaterThan(0)
    for (const edge of diagram.edges) {
      const pts = edge.points
      expect((pts.length - 1) % 3, `edge ${edge.id} points`).toBe(0)
      expect(isOrthoSpline(pts), `edge ${edge.id} is axis-aligned`).toBe(true)
      if (edge.label) {
        expect(edge.labelBBox, `edge ${edge.id} keeps its label`).toBeTruthy()
      }
      if (edge.labelBBox) {
        for (const other of diagram.edges) {
          if (other.id === edge.id) continue
          if (other.labelBBox) {
            expect(BBox.intersects(edge.labelBBox, other.labelBBox), `labels ${edge.id} and ${other.id}`).toBe(false)
          }
          for (const [a, b] of polylineToSegments(splineToPolyline(other.points))) {
            const line = BBox.expand(BBox.fromPoints([[a.x, a.y], [b.x, b.y]]), 1)
            expect(BBox.intersects(edge.labelBBox, line), `label ${edge.id} covers route ${other.id}`).toBe(false)
          }
        }
      }
    }
  })

  it('reproduce #577', async ({ expect }) => {
    // was failing with invalid URL
    const diagram = await dotLayout(issue577_fail)
    expect(diagram).toBeDefined()
    expect(diagram.nodes[0]?.icon).toEqual('https://icons/aws%20&%20CloudFront.svg')

    // was valid
    expect(await dotLayout(issue577_valid)).toBeDefined()
  })

  it('includes labels moved outside the original Graphviz bounds', async ({ expect }) => {
    const model = Builder.specification({ elements: { service: {} } })
      .model(({ service, rel }, _) =>
        _(
          service('n0', { title: 'Service 0' }),
          service('n1', { title: 'Service 1' }),
          service('n2', { title: 'Service 2' }),
          service('n3', { title: 'Service 3' }),
          service('n4', { title: 'Service 4' }),
          service('n5', { title: 'Service 5' }),
          rel('n3', 'n1', { title: 'relationship 0 with details' }),
          rel('n5', 'n2', { title: 'relationship 1 with details' }),
          rel('n5', 'n0', { title: 'relationship 2 with details' }),
          rel('n2', 'n1', { title: 'relationship 3 with details' }),
          rel('n2', 'n0', { title: 'relationship 4 with details' }),
          rel('n0', 'n2', { title: 'relationship 5 with details' }),
          rel('n0', 'n3', { title: 'relationship 6 with details' }),
          rel('n3', 'n4', { title: 'relationship 7 with details' }),
          rel('n2', 'n5', { title: 'relationship 8 with details' }),
        )
      )
      .views(({ view, $include }, _) => _(view('index', $include('*'))))
      .toLikeC4Model()
    const diagram = await dotLayout({ ...model.view('index').$view, routing: 'ortho' })
    expect(diagram.edges.some(edge => edge.labelBBox && edge.labelBBox.x < 0)).toBe(true)
    for (const edge of diagram.edges) {
      if (edge.labelBBox) {
        expect(BBox.includes(diagram.bounds, edge.labelBBox), `bounds contain label ${edge.id}`).toBe(true)
      }
    }
  })

  for (const direction of ['TB', 'BT', 'LR', 'RL'] as const) {
    it(`keeps rank snippet nodes visible for ${direction} auto layout`, async ({ expect }) => {
      const view = {
        ...computedRankSnippetView,
        autoLayout: {
          ...computedRankSnippetView.autoLayout,
          direction,
        },
      }

      const diagram = await dotLayout(view)
      const nodeIds = diagram.nodes.map(node => node.id).sort()

      expect(nodeIds).toEqual(['A', 'B', 'C', 'D', 'E', 'F'])
    })
  }

  describe('rank rules on nodes inside a container (#3649)', () => {
    const model = Builder
      .specification({ elements: { actor: {}, system: {}, container: {} } })
      .model(({ actor, system, container, rel }, _) =>
        _(
          actor('user'),
          system('softwareSystem'),
          container('softwareSystem.container1'),
          container('softwareSystem.container2'),
          container('softwareSystem.container3'),
          rel('user', 'softwareSystem.container1', 'uses'),
          rel('user', 'softwareSystem', 'uses'),
        )
      )
      .views(({ viewOf, $include }, _) =>
        _(
          viewOf('sys', 'softwareSystem').with($include('*'), $include('user')),
        )
      )
      .toLikeC4Model()
    const view = model.view('sys').$view

    const containers = [
      'softwareSystem.container1',
      'softwareSystem.container2',
      'softwareSystem.container3',
    ]

    const layoutY = async (ranks?: ComputedRankConstraint[]) => {
      const diagram = await dotLayout({ ...view, ...(ranks && { ranks }) })
      return new Map(diagram.nodes.map(node => [node.id as string, node.y]))
    }

    for (const type of ['min', 'source'] as const) {
      it(`rank ${type} moves the node to the top row of its container`, async ({ expect }) => {
        const target = 'softwareSystem.container1'
        const before = await layoutY()
        const after = await layoutY([{ type, nodes: [target as NodeId] }])
        expect(after.get(target)).toBeLessThan(before.get(target)!)
        expect(after.get(target)).toBe(Math.min(...containers.map(id => after.get(id)!)))
      })
    }

    for (const type of ['max', 'sink'] as const) {
      it(`rank ${type} moves the node to the bottom row of its container`, async ({ expect }) => {
        const target = 'softwareSystem.container2'
        const before = await layoutY()
        const after = await layoutY([{ type, nodes: [target as NodeId] }])
        expect(after.get(target)).toBeGreaterThan(before.get(target)!)
        expect(after.get(target)).toBe(Math.max(...containers.map(id => after.get(id)!)))
      })
    }
  })

  it('layout projects view', async ({ expect }) => {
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
    const computedView = computeProjectsView([
      builder.toLikeC4Model('projectA'),
      builder.toLikeC4Model('projectB'),
      builder
        .model(({ el, rel }, _) =>
          _(
            el('@projectD.c1'),
            rel('c1.sub', '@projectD.c1', {
              title: 'C -> D',
            }),
          )
        )
        .views(({ view, $include }, _) =>
          _(
            view('index', $include('*')),
          )
        )
        .toLikeC4Model('projectC'),
      builder.toLikeC4Model('projectD'),
      builder.toLikeC4Model('projectE'),
      builder.toLikeC4Model('projectF'),
      builder.toLikeC4Model('projectG'),
    ])
    const fromComputedView = map(computedView.nodes, pick(['id', 'projectId']))

    const layouter = new GraphvizLayouter(new GraphvizWasmAdapter())

    const diagram = await layouter.layoutProjectsView(computedView)
    await expect(diagram).toMatchFileSnapshot('__snapshots__/layout-projects-view.ts.snap')

    const projectC = diagram.nodes[2]!
    if (projectC.kind !== '@project') {
      throw new Error('expected a project node')
    }
    expect(projectC.projectId).toEqual('projectC')
    expect(projectC.description).toMatchInlineSnapshot(`
      {
        "txt": "Elements: 2
      Relationships: 1
      Views: 1",
      }
    `)

    expect(diagram.edges).toHaveLength(1)
    expect(diagram.edges[0]).toMatchObject({
      source: projectC.id,
      projectId: 'projectC',
      label: 'C -> D',
      labelBBox: expect.objectContaining({
        x: expect.any(Number),
        y: expect.any(Number),
        width: expect.any(Number),
        height: expect.any(Number),
      }),
    })

    // Ensure the nodes are in the same order and have the same projectId
    expect(map(diagram.nodes, pick(['id', 'projectId']))).toEqual(fromComputedView)
  })
})
