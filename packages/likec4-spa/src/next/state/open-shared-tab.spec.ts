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
import type { SharedTab } from './shared-tab'
import type { ElementSubject, SavedTab } from './tab.state'
import { Builder } from '@likec4/core/builder'
import { LikeC4Model } from '@likec4/core/model'
import { _stage } from '@likec4/core/types'
import { atom, cleanStores } from 'nanostores'
import { mapValues } from 'remeda'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createProjectAtoms, createViewAtoms } from '../../context/atoms'
import { $isSharedLinkOutdated, keepKnown, openLinkedTab, saveSharedTab } from './open-shared-tab'
import { $savedTabs } from './saved-tabs'
import { SavedTabsStorage } from './tab.state'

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

const projectId = 'a' as ProjectId
const viewId = 'index' as ViewId

const plain: SharedTab = {
  leftOpen: false,
  inspector: { type: 'view' },
  relationships: null,
  relationshipDetails: null,
  expandedElement: null,
  link: { section: 'views', inspector: 'closed' },
  diagram: {
    viewport: { x: 0, y: 0, zoom: 1 },
    viewportChangedManually: false,
    dynamicViewVariant: 'sequence',
    walkthroughStepId: null,
    focusedNode: null,
    collapsedFlows: [],
  },
}

type Parts = Partial<Omit<SavedTab, 'diagram' | 'link'>> & {
  diagram?: Partial<SavedTab['diagram']>
  link?: Partial<SavedTab['link']>
}

/** The tab of a link, saved */
const saved = ({ diagram, link, ...parts }: Parts): SavedTab => ({
  ...plain,
  id: 't',
  projectId,
  viewId,
  title: 'index',
  viewType: 'element',
  ...parts,
  diagram: { ...plain.diagram, ...diagram },
  link: { ...plain.link, ...link },
})

describe('keepKnown', () => {
  it('keeps what the model has', () => {
    const tab = saved({
      inspector: { type: 'edge', id: edge },
      relationships: { subject: customer, scope: 'global' },
      relationshipDetails: { source: customer, target: 'cloud' as Fqn },
      diagram: { focusedNode: customer, replay: [{ type: 'xyflow.select', nodes: [customer], edges: [edge] }] },
    })
    expect(keepKnown(tab, model, view)).toEqual(tab)
  })

  it('leaves out what the model does not have any more', () => {
    const tab = saved({
      inspector: { type: 'element', fqn: gone },
      relationships: { subject: gone, scope: 'global' },
      relationshipDetails: { source: customer, target: gone },
      link: { comparing: 'auto' },
      diagram: {
        focusedNode: gone,
        walkthroughStepId: gone,
        replay: [{ type: 'compare.start' }, { type: 'xyflow.select', nodes: [gone, customer], edges: [gone] }],
      },
    })
    expect(keepKnown(tab, model, view)).toEqual(
      saved({ diagram: { replay: [{ type: 'xyflow.select', nodes: [customer], edges: [] }] } }),
    )
  })
})

describe('saveSharedTab', () => {
  beforeEach(() => {
    const items = new Map<string, string>()
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => items.set(key, value),
    })
  })
  afterEach(() => {
    cleanStores($savedTabs)
    vi.unstubAllGlobals()
  })

  it('adds the tab to the saved ones, and nothing of it is lost in the storage', () => {
    const shared: SharedTab = {
      ...plain,
      leftOpen: true,
      link: {
        section: 'elements',
        inspector: 'peek',
        comparing: 'auto',
        diff: { id: 'd' as DiffId, mode: 'to-be' },
      },
      diagram: {
        ...plain.diagram,
        viewportChangedManually: true,
        center: { x: 1, y: 2, zoom: 3 },
        replay: [{ type: 'compare.start' }, { type: 'xyflow.select', nodes: [customer], edges: [] }],
      },
    }
    saveSharedTab(plain, { id: 't1', projectId, viewId })
    saveSharedTab(shared, { id: 't2', projectId, viewId })

    expect($savedTabs.get().map(t => t.id)).toEqual(['t1', 't2'])
    // as the shell reads it back after a reload
    expect(SavedTabsStorage.read().at(1)).toMatchObject({ ...shared, id: 't2', projectId, viewId })
  })
})

describe('openLinkedTab', () => {
  const open = (parts: Parts, expanded: ElementSubject | null = null) => {
    const $model = atom(model)
    const project = createProjectAtoms(projectId, $model, atom<ProjectDiffs>({ diffs: [], views: {} }))
    // selected in the project before the link opens
    project.selectDiff('before' as DiffId)
    return openLinkedTab({ tab: saved(parts), view, expanded, project, viewAtoms: createViewAtoms($model, viewId) })
  }
  const focused = (focusedNode: NodeId): Parts => ({ diagram: { focusedNode } })

  it('has the tab as it is in the link, if the model has all of it', () => {
    const expanded = { type: 'instance', fqn: 'prod.cloud' as DeploymentFqn } as const
    expect(open(focused(customer), expanded)).toEqual({
      tab: saved(focused(customer)),
      view,
      diff: null,
      expanded,
    })
    expect($isSharedLinkOutdated.get()).toBe(false)
  })

  it('says that a part of the link is gone, until a link that is whole', () => {
    expect(open(focused(gone)).tab).toEqual(saved({}))
    expect($isSharedLinkOutdated.get()).toBe(true)
    open(focused(customer))
    expect($isSharedLinkOutdated.get()).toBe(false)

    expect(open({ link: { diff: { id: 'gone' as DiffId, mode: 'to-be' } } }).diff).toBeNull()
    expect($isSharedLinkOutdated.get()).toBe(true)
    open({})
    expect($isSharedLinkOutdated.get()).toBe(false)

    expect(open({}, { type: 'deploymentNode', fqn: gone }).expanded).toBeNull()
    expect($isSharedLinkOutdated.get()).toBe(true)
  })
})
