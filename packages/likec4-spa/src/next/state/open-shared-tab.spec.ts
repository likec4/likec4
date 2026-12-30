import type {
  DeploymentFqn,
  DiagramView,
  DiffId,
  EdgeId,
  Fqn,
  LayoutedLikeC4ModelData,
  NodeId,
  ProjectId,
  StepPath,
  ViewId,
} from '@likec4/core/types'
import type { ProjectDiffs } from 'likec4:diffs'
import { Builder } from '@likec4/core/builder'
import { LikeC4Model } from '@likec4/core/model'
import { _stage } from '@likec4/core/types'
import { atom } from 'nanostores'
import { mapValues } from 'remeda'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { $sharedLinkIssue, keepKnown, prepareSharedTab, takeSharedTab } from './open-shared-tab'
import { type SharedTab, decodeSharedTab } from './shared-tab'

vi.mock('likec4:projects', async () => ({ $projects: (await import('nanostores')).atom([]) }))

const computed = Builder
  .specification({ elements: { el: {} }, deployments: { nd: {} } })
  .model(({ el, rel }, _) =>
    _(
      el('customer'),
      el('cloud'),
      rel('customer', 'cloud'),
    )
  )
  .deployment(({ nd, instanceOf }, _) => _(nd('prod').with(instanceOf('cloud', 'cloud'))))
  .views(({ view, $include }, _) => _(view('index', $include('*'))))
  .toLikeC4Model()

// as if it was layouted: where the nodes are does not matter here
const model = LikeC4Model.create({
  ...computed.$data,
  [_stage]: 'layouted',
  views: mapValues(computed.$data.views, v => ({ ...v, [_stage]: 'layouted' })),
} as unknown as LayoutedLikeC4ModelData)

const view = model.view('index' as ViewId).$layouted as DiagramView
const customer = 'customer' as Fqn & NodeId
const gone = 'gone' as Fqn & NodeId & StepPath & EdgeId & DeploymentFqn
const edge = view.edges[0]!.id

const link = (parts: Partial<SharedTab>): SharedTab => ({ ...decodeSharedTab(btoa('{"v":1}'))!, ...parts })

describe('keepKnown', () => {
  it('keeps what the model has', () => {
    const shared = link({
      inspector: { type: 'edge', id: edge },
      expanded: { type: 'instance', fqn: 'prod.cloud' as DeploymentFqn },
      focused: customer,
      selectedNodes: [customer],
      selectedEdges: [edge],
      relationships: { subject: customer, scope: 'global' },
      relationshipDetails: { source: customer, target: 'cloud' as Fqn },
    })
    expect(keepKnown(shared, model, view)).toEqual(shared)
  })

  it('leaves out what the model does not have any more', () => {
    const shared = link({
      inspector: { type: 'element', fqn: gone },
      expanded: { type: 'deploymentNode', fqn: gone },
      focused: gone,
      walkthroughStep: gone,
      selectedNodes: [gone, customer],
      selectedEdges: [gone],
      relationships: { subject: gone, scope: 'global' },
      relationshipDetails: { source: customer, target: gone },
      comparing: 'auto',
    })
    expect(keepKnown(shared, model, view)).toEqual(link({ selectedNodes: [customer] }))
  })
})

describe('prepareSharedTab', () => {
  const projectId = 'a' as ProjectId
  const prepare = (shared: SharedTab, viewId = 'index') =>
    prepareSharedTab(shared, {
      projectId,
      viewId: viewId as ViewId,
      $model: atom(model),
      $diffs: atom<ProjectDiffs>({ diffs: [] } as unknown as ProjectDiffs),
    })

  beforeEach(() => $sharedLinkIssue.set(null))

  it('leaves the tab for the shell, once, and says where to show it', () => {
    const url = prepare(link({
      leftOpen: true,
      section: 'elements',
      inspectorAs: 'peek',
      expanded: { type: 'element', fqn: customer },
      center: { x: 1, y: 2, zoom: 3 },
      selectedNodes: [customer],
    }))!
    expect(url).toMatchObject({ diff: undefined, expanded: { type: 'element', fqn: customer } })

    expect(takeSharedTab('another')).toBeNull()
    expect(takeSharedTab(url.tab)).toMatchObject({
      section: 'elements',
      tab: {
        id: url.tab,
        projectId,
        viewId: 'index',
        leftOpen: true,
        inspectorStartsAs: 'peek',
        diagram: {
          viewportChangedManually: true,
          center: { x: 1, y: 2, zoom: 3 },
          selected: { nodes: [customer], edges: [] },
          comparing: false,
        },
      },
    })
    expect(takeSharedTab(url.tab)).toBeNull()
    expect($sharedLinkIssue.get()).toBeNull()
  })

  it('says that a part of the link is gone, until a link that is whole', () => {
    prepare(link({ focused: gone }))
    expect($sharedLinkIssue.get()).toBe('outdated')
    prepare(link({ focused: customer }))
    expect($sharedLinkIssue.get()).toBeNull()

    expect(prepare(link({ diff: { id: 'gone' as DiffId, mode: 'to-be' } }))).toMatchObject({ diff: undefined })
    expect($sharedLinkIssue.get()).toBe('outdated')
  })

  it('has nothing for a view that is not there', () => {
    expect(prepare(link({}), 'gone')).toBeNull()
  })
})
