import type { LayoutedDynamicView, LayoutedView, ModelDiff, ParsedLikeC4ModelData, ParsedView } from '../../types'
import { values } from 'remeda'
import { describe, expect, it } from 'vitest'
import { Builder } from '../../builder'
import { LikeC4Model } from '../../model'
import { _stage, _type, DiffId, dynamicViewFlow, ViewId } from '../../types'
import { computeAdhocView } from '../adhoc-view/compute'
import { applyModelDiff } from './apply-model-diff'
import {
  computeCompareView,
  computeCompareViews,
  createCompareModels,
  filterCompareView,
  withoutDiffOnlyReferences,
} from './compare-view'
import { computeRemovalImpact, markRemovalImpact, removalImpactViewPredicates } from './removal-impact'
import { sanitizeParsedView } from './sanitize'

const builder = Builder
  .specification({
    elements: {
      actor: {},
      system: {},
      component: {},
    },
    deployments: {
      nd: {},
    },
    tags: {
      next: {},
    },
  })
  .model(({ actor, system, component, rel }, _) =>
    _(
      actor('customer'),
      system('cloud'),
      component('cloud.api'),
      component('cloud.legacy'),
      component('cloud.legacy.db'),
      component('cloud.audit'),
      rel('customer', 'cloud.api', { title: 'uses' }),
      rel('customer', 'cloud.legacy', { title: 'uses legacy' }),
      rel('cloud.api', 'cloud.legacy.db', { title: 'reads' }),
      rel('cloud.legacy', 'cloud.audit', { title: 'logs' }),
    )
  )
  .deployment(({ nd, instanceOf }, _) =>
    _(
      nd('prod').with(
        instanceOf('cloud.api'),
        instanceOf('cloud.legacy'),
      ),
      nd('legacyzone').with(
        instanceOf('cloud.legacy.db'),
      ),
    )
  )
  .views(({ view, viewOf, $include }, _) =>
    _(
      view('index', $include('*')),
      view('customerOnly', $include('customer')),
      viewOf('cloud', 'cloud', $include('*')),
      viewOf('legacy', 'cloud.legacy', $include('*')),
    )
  )

function modelData(): ParsedLikeC4ModelData {
  const data: ParsedLikeC4ModelData = builder.build()
  const customerToApi = values(data.relations).find(r => r.title === 'uses')!
  const diff: ModelDiff = {
    id: DiffId('rfc1'),
    title: 'Replace legacy',
    remove: {
      elements: ['cloud.legacy'],
      relations: [customerToApi.id],
    },
    add: {
      elements: {
        'cloud.payments': {
          id: 'cloud.payments',
          kind: 'component',
          title: 'Payments',
          style: {},
        },
        'ghost.child': {
          id: 'ghost.child',
          kind: 'component',
          title: 'Parent does not exist',
          style: {},
        },
      },
      relations: {
        'diff-rel-1': {
          id: 'diff-rel-1',
          source: { model: 'customer' },
          target: { model: 'cloud.payments' },
          title: 'pays',
        },
      },
    },
    modify: {
      elements: {
        'cloud.api': { tags: ['next'] },
      },
    },
  } as unknown as ModelDiff
  return {
    ...data,
    diffs: { [diff.id]: diff },
  }
}

describe('applyModelDiff', () => {
  const data = modelData()
  const after = applyModelDiff(data, data.diffs!['rfc1' as DiffId]!)

  it('removes elements with their descendants', () => {
    expect(Object.keys(after.elements)).not.toContain('cloud.legacy')
    expect(Object.keys(after.elements)).not.toContain('cloud.legacy.db')
  })

  it('adds elements if the parent exists', () => {
    expect(Object.keys(after.elements)).toContain('cloud.payments')
    expect(Object.keys(after.elements)).not.toContain('ghost.child')
  })

  it('applies overlays to existing elements', () => {
    expect(after.elements['cloud.api']?.tags).toEqual(['next'])
  })

  it('removes relationships of removed elements and explicitly removed relationships', () => {
    expect(values(after.relations).map(r => r.title)).toEqual(['pays'])
  })

  it('removes deployed instances of removed elements', () => {
    expect(Object.keys(after.deployments.elements).sort()).toEqual(['legacyzone', 'prod', 'prod.api'])
  })

  it('keeps the model before the diff unchanged', () => {
    expect(Object.keys(data.elements)).toContain('cloud.legacy')
  })
})

describe('sanitizeParsedView', () => {
  const isMissing = (fqn: string) => fqn === 'missing' || fqn.startsWith('missing.')

  it('returns null for views scoped to a missing element', () => {
    const view = {
      [_type]: 'element',
      [_stage]: 'parsed',
      id: ViewId('v'),
      title: null,
      description: null,
      viewOf: 'missing',
      rules: [],
    } as unknown as ParsedView
    expect(sanitizeParsedView(view, isMissing)).toBeNull()
  })

  it('drops expressions and predicates referencing missing elements', () => {
    const view = {
      [_type]: 'element',
      [_stage]: 'parsed',
      id: ViewId('v'),
      title: null,
      description: null,
      rules: [
        { include: [{ ref: { model: 'a' } }, { ref: { model: 'missing' } }] },
        { include: [{ source: { ref: { model: 'a' } }, target: { ref: { model: 'missing.child' } } }] },
        { exclude: [{ wildcard: true }] },
      ],
    } as unknown as ParsedView
    expect(sanitizeParsedView(view, isMissing)).toMatchObject({
      rules: [
        { include: [{ ref: { model: 'a' } }] },
        { exclude: [{ wildcard: true }] },
      ],
    })
  })

  it('drops dynamic view steps with missing endpoints', () => {
    const view = {
      [_type]: 'dynamic',
      [_stage]: 'parsed',
      id: ViewId('d'),
      title: null,
      description: null,
      rules: [],
      steps: [
        { source: 'a', target: 'b', astPath: '/s1' },
        { source: 'a', target: 'missing', astPath: '/s2' },
        { [_type]: 'par', steps: [{ source: 'missing', target: 'b', astPath: '/s3' }] },
      ],
    } as unknown as ParsedView
    expect(sanitizeParsedView(view, isMissing)).toMatchObject({
      steps: [{ source: 'a', target: 'b' }],
    })
  })
})

describe('computeCompareView', () => {
  const data = modelData()
  const models = createCompareModels(data, DiffId('rfc1'))!

  const compare = (viewId: string) => computeCompareView(data.views[viewId as ViewId]!, models)!

  it('marks added, removed and modified nodes', () => {
    const { view, isAffected } = compare('cloud')
    const status = Object.fromEntries(view.nodes.map(n => [n.id, n.diffStatus ?? null]))
    expect(isAffected).toBe(true)
    expect(status).toMatchObject({
      'cloud.legacy': 'removed',
      'cloud.payments': 'added',
      'cloud.api': 'modified',
    })
  })

  it('marks added and removed edges', () => {
    const { view } = compare('cloud')
    const edges = view.edges.map(e => `${e.source}->${e.target}:${e.diffStatus ?? 'unchanged'}`)
    expect(edges).toContain('customer->cloud.payments:added')
    expect(edges).toContain('customer->cloud.legacy:removed')
  })

  it('keeps node links consistent', () => {
    const { view } = compare('cloud')
    const ids = new Set(view.nodes.map(n => n.id))
    const linked = view.nodes.flatMap(node => [...node.children, ...(node.parent ? [node.parent] : [])])
    for (const id of linked) {
      expect(ids).toContain(id)
    }
    for (const edge of view.edges) {
      expect(ids).toContain(edge.source)
      expect(ids).toContain(edge.target)
    }
  })

  it('marks all nodes of a view scoped to a removed element as removed', () => {
    const { view } = compare('legacy')
    expect(view.nodes.length).toBeGreaterThan(0)
    expect(view.nodes.every(n => n.diffStatus === 'removed')).toBe(true)
  })

  it('reports unaffected views', () => {
    expect(compare('customerOnly').isAffected).toBe(false)
    const affected = computeCompareViews(data, models).filter(r => r.isAffected).map(r => r.view.id)
    expect(affected).not.toContain('customerOnly')
    expect(affected).toContain('cloud')
  })

  it('filters the view by mode', () => {
    const { view } = compare('cloud')
    const asIs = filterCompareView(view, 'as-is')
    const toBe = filterCompareView(view, 'to-be')
    expect(asIs.nodes.map(n => n.id)).toContain('cloud.legacy')
    expect(asIs.nodes.map(n => n.id)).not.toContain('cloud.payments')
    expect(toBe.nodes.map(n => n.id)).toContain('cloud.payments')
    expect(toBe.nodes.map(n => n.id)).not.toContain('cloud.legacy')
    expect([...asIs.nodes, ...toBe.nodes].some(n => n.diffStatus || n.diffBefore)).toBe(false)
    expect(filterCompareView(view, 'changes')).toBe(view)
  })

  it('matches dynamic view steps by source path, not by position', () => {
    const base = modelData()
    const step = (source: string, target: string, title: string, astPath: string) => ({
      source,
      target,
      title,
      astPath,
    })
    const flow = {
      [_type]: 'dynamic',
      [_stage]: 'parsed',
      id: ViewId('flow'),
      title: null,
      description: null,
      tags: null,
      links: null,
      rules: [],
      variant: 'sequence',
      steps: [
        step('cloud.api', 'customer', 'calls', '/steps@0'),
        // only exists after the diff, so the steps below it are numbered one higher
        step('customer', 'cloud.payments', 'pays', '/steps@1'),
        step('cloud.api', 'cloud.audit', 'logs', '/steps@2'),
        step('customer', 'cloud.audit', 'audits', '/steps@3'),
      ],
    } as unknown as ParsedView
    const data = { ...base, views: { ...base.views, [flow.id]: flow } }
    const { view } = computeCompareView(flow, createCompareModels(data, DiffId('rfc1'))!)!
    const steps = view.edges.map(e => `${e.label}:${e.diffStatus ?? 'unchanged'}`)
    expect(steps).toEqual([
      'calls:unchanged',
      'pays:added',
      'logs:unchanged',
      'audits:unchanged',
    ])
  })

  it('drops sequence steps hidden by the mode', () => {
    const node = (id: string, diffStatus?: 'added') => ({
      id,
      parent: null,
      children: [] as string[],
      inEdges: [] as string[],
      outEdges: [] as string[],
      ...(diffStatus ? { diffStatus } : {}),
    })
    const edge = (id: string, source: string, target: string, diffStatus?: 'added' | 'removed') => ({
      id,
      source,
      target,
      ...(diffStatus ? { diffStatus } : {}),
    })
    const view = {
      [_type]: 'dynamic',
      id: 'seq',
      nodes: [node('a'), node('b'), node('c', 'added')],
      edges: [
        edge('step-01', 'a', 'b', 'removed'),
        edge('step-02', 'a', 'b'),
        edge('step-03', 'b', 'c', 'added'),
      ],
      flow: [
        'step-01',
        'step-02',
        { _type: 'opt', id: 'step-04:opt', flow: ['step-03'] },
      ],
      sequenceLayout: {
        actors: [
          { id: 'a', ports: [{ id: 'step-01_source' }, { id: 'step-02_source' }] },
          { id: 'b', ports: [{ id: 'step-01_target' }, { id: 'step-02_target' }, { id: 'step-03_source' }] },
          { id: 'c', ports: [{ id: 'step-03_target' }] },
        ],
        steps: [{ id: 'step-01' }, { id: 'step-02' }, { id: 'step-03' }],
        compounds: [{ id: 'c', origin: 'c' }],
        subflows: [],
        bounds: { x: 0, y: 0, width: 0, height: 0 },
      },
    } as unknown as LayoutedView

    const asIs = filterCompareView(view, 'as-is')
    const toBe = filterCompareView(view, 'to-be')

    expect(asIs.edges.map(e => e.id)).toEqual(['step-01', 'step-02'])
    expect(asIs).toMatchObject({
      flow: ['step-01', 'step-02', { _type: 'opt', id: 'step-04:opt', flow: [] }],
      sequenceLayout: { steps: [{ id: 'step-01' }, { id: 'step-02' }] },
    })
    expect(asIs).toMatchObject({
      sequenceLayout: {
        actors: [
          { id: 'a', ports: [{ id: 'step-01_source' }, { id: 'step-02_source' }] },
          { id: 'b', ports: [{ id: 'step-01_target' }, { id: 'step-02_target' }] },
        ],
        compounds: [],
      },
    })
    expect(toBe.edges.map(e => e.id)).toEqual(['step-02', 'step-03'])
    expect(toBe).toMatchObject({
      flow: ['step-02', { _type: 'opt', id: 'step-04:opt', flow: ['step-03'] }],
      sequenceLayout: { steps: [{ id: 'step-02' }, { id: 'step-03' }] },
    })
    const stale = { ...asIs, flow: (view as LayoutedDynamicView).flow }
    expect(() => dynamicViewFlow(stale as never)).toThrow(/Expected defined value/)
    expect(dynamicViewFlow(asIs as never).stepsCount).toBe(2)
    expect(dynamicViewFlow(toBe as never).stepsCount).toBe(2)
  })

  it('shows modified nodes as they were before the diff in the as-is mode', () => {
    const { view } = compare('cloud')
    const api = (mode: 'as-is' | 'to-be') => filterCompareView(view, mode).nodes.find(n => n.id === 'cloud.api')
    expect(api('as-is')?.tags).toEqual([])
    expect(api('to-be')?.tags).toEqual(['next'])
  })

  it('does not keep in the as-is mode an icon that the node gets only after the diff', () => {
    const cloud = data.views[ViewId('cloud')]!
    // The diff tags cloud.api with #next, and elements with #next get an icon
    const source = {
      ...cloud,
      rules: [...cloud.rules, { targets: [{ elementTag: 'next', isEqual: true }], style: { icon: 'tech:react' } }],
    } as unknown as ParsedView
    const { view } = computeCompareView(source, models)!
    const api = (mode: 'as-is' | 'to-be') => filterCompareView(view, mode).nodes.find(n => n.id === 'cloud.api')
    expect(api('to-be')?.icon).toBe('tech:react')
    expect(api('as-is')?.icon ?? null).toBeNull()
  })

  it('does not keep in the as-is mode the technology and description that the edge gets only after the diff', () => {
    const base = Builder
      .specification({ elements: { actor: {}, component: {} } })
      .model(({ actor, component, rel }, _) =>
        _(
          actor('customer'),
          component('api'),
          rel('customer', 'api', { title: 'uses' }),
        )
      )
      .views(({ view, $include }, _) => _(view('index', $include('*'))))
      .build()
    const uses = values(base.relations)[0]!
    // The diff replaces the relationship with one that has technology and description
    const diff = {
      id: DiffId('rest'),
      title: null,
      remove: { elements: [], relations: [uses.id] },
      add: {
        elements: {},
        relations: {
          'diff-rest': {
            id: 'diff-rest',
            source: { model: 'customer' },
            target: { model: 'api' },
            title: 'calls',
            technology: 'REST',
            description: { txt: 'New API' },
          },
        },
      },
      modify: { elements: {} },
    } as unknown as ModelDiff
    const withDiff: ParsedLikeC4ModelData = { ...base, diffs: { [diff.id]: diff } }
    const { view } = computeCompareView(withDiff.views[ViewId('index')]!, createCompareModels(withDiff, diff.id)!)!
    const [asIs] = filterCompareView(view, 'as-is').edges
    const [toBe] = filterCompareView(view, 'to-be').edges
    expect(toBe).toMatchObject({ label: 'calls', technology: 'REST', description: { txt: 'New API' } })
    expect(asIs).toMatchObject({ label: 'uses' })
    expect(asIs?.technology ?? null).toBeNull()
    expect(asIs?.description ?? null).toBeNull()
  })

  it('removes references to diff-only elements from views before the diff', () => {
    const view = {
      [_type]: 'element',
      [_stage]: 'parsed',
      id: ViewId('rfc'),
      title: null,
      description: null,
      rules: [{ include: [{ ref: { model: 'cloud.payments' } }, { ref: { model: 'customer' } }] }],
    } as unknown as ParsedView
    expect(withoutDiffOnlyReferences(view, data)).toMatchObject({
      rules: [{ include: [{ ref: { model: 'customer' } }] }],
    })
  })
})

describe('computeCompareViews', () => {
  it('marks every actor and step of a view that exists only in the diff as added', () => {
    const data = modelData()
    const diff = data.diffs![DiffId('rfc1')]!
    const withView = {
      ...data,
      diffs: {
        [diff.id]: {
          ...diff,
          views: {
            [ViewId('pays')]: {
              [_type]: 'dynamic',
              [_stage]: 'parsed',
              id: ViewId('pays'),
              title: 'Pays',
              description: null,
              variant: 'sequence',
              rules: [],
              steps: [{ source: 'customer', target: 'cloud.payments', astPath: '/s1', title: 'pays' }],
            },
          },
        },
      },
    } as unknown as ParsedLikeC4ModelData
    const models = createCompareModels(withView, DiffId('rfc1'))!
    const result = computeCompareViews(withView, models).find(item => item.view.id === 'pays')
    expect(result?.isAffected).toBe(true)
    expect(result?.view.nodes.every(node => node.diffStatus === 'added')).toBe(true)
    expect(result?.view.edges.every(edge => edge.diffStatus === 'added')).toBe(true)
    expect(applyModelDiff(withView, withView.diffs![DiffId('rfc1')]!).views[ViewId('pays')]?.id).toBe('pays')
  })

  it('keeps imported participants in dynamic compare views', () => {
    const data = modelData()
    const diff = data.diffs![DiffId('rfc1')]!
    const importedId = '@shared.provider'
    const withImported = {
      ...data,
      imports: {
        shared: [
          {
            id: 'provider',
            kind: 'system',
            title: 'Provider',
            tags: [],
            links: null,
            style: {},
          },
        ],
      },
      diffs: {
        [diff.id]: {
          ...diff,
          views: {
            [ViewId('providerFlow')]: {
              [_type]: 'dynamic',
              [_stage]: 'parsed',
              id: ViewId('providerFlow'),
              title: 'Provider Flow',
              description: null,
              variant: 'sequence',
              rules: [],
              steps: [
                { source: 'cloud.payments', target: importedId, astPath: '/s1', title: 'calls provider' },
              ],
            },
          },
        },
      },
    } as unknown as ParsedLikeC4ModelData
    const models = createCompareModels(withImported, DiffId('rfc1'))!
    const result = computeCompareViews(withImported, models).find(item => item.view.id === 'providerFlow')
    expect(result?.isAffected).toBe(true)
    expect(result?.view.nodes.map(n => n.id)).toEqual(expect.arrayContaining(['cloud.payments', importedId]))
    expect(result?.view.edges).toHaveLength(1)
  })
})

describe('computeRemovalImpact', () => {
  const model = builder.toLikeC4Model()
  const impact = computeRemovalImpact(model, ['cloud.legacy'])

  it('collects removed elements and relationships', () => {
    expect([...impact.elements].sort()).toEqual(['cloud.legacy', 'cloud.legacy.db'])
    expect(impact.relations).toHaveLength(3)
  })

  it('collects deployed instances and empty deployment nodes', () => {
    expect([...impact.deployedInstances].sort()).toEqual(['legacyzone.db', 'prod.legacy'])
    expect(impact.emptyDeploymentNodes).toEqual(['legacyzone'])
  })

  it('collects affected and scoped views', () => {
    expect(impact.scopedViews).toEqual(['legacy'])
    expect(impact.affectedViews).toContain('cloud')
    expect(impact.affectedViews).toContain('index')
    expect(impact.affectedViews).not.toContain('customerOnly')
  })

  it('suggests orphans, but not ancestors or still connected elements', () => {
    expect(impact.orphans).toEqual(['cloud.audit'])
  })

  it('marks the impact view', () => {
    const view = markRemovalImpact(computeAdhocView(model, removalImpactViewPredicates(model, impact)), impact)
    const status = Object.fromEntries(view.nodes.map(n => [n.id, n.diffStatus ?? null]))
    expect(status).toMatchObject({
      'cloud.legacy': 'removed',
      'cloud.legacy.db': 'removed',
      'cloud.audit': 'orphan',
      'customer': null,
    })
    expect(view.edges.some(e => e.diffStatus === 'removed')).toBe(true)
  })

  it('ignores unknown targets', () => {
    expect(computeRemovalImpact(model, ['unknown']).elements).toEqual([])
  })

  it('works with a parsed model', () => {
    const parsed = LikeC4Model.create(builder.build())
    expect(computeRemovalImpact(parsed, ['cloud.legacy']).orphans).toEqual(['cloud.audit'])
  })
})
