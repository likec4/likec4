import type {
  DeploymentFqn,
  DiagramView,
  DiffId,
  DocId,
  Fqn,
  NodeId,
  ProjectId,
  RelationId,
  StepPath,
  ViewId,
} from '@likec4/core/types'
import type { NavigateToParams } from './shell.machine'
import type { DeploymentAnswer, TabDiff } from './tab.machine.setup'
import type { DiagramTabState, ElementSubject } from './tab.state'
import { relationshipDetailsLogic, relationshipsBrowserLogic } from '@likec4/diagram'
import { describe, expect, it, vi } from 'vitest'
import { assign, createActor, setup } from 'xstate'
import {
  asFake,
  createFakeDiagram,
  startComparing,
  startWalkthrough,
  stopComparing,
  stopWalkthrough,
} from './fakeDiagram'
import { tabMachine } from './tab.machine'
import {
  selectInspector,
  selectInspectorMode,
  selectInspectorShownAs,
  selectIsCompareView,
  selectIsComparing,
  selectIsDiffDock,
  selectIsWalkthrough,
  selectLeftDockMode,
  selectLeftDockOpen,
  selectLeftDockPreferredOpen,
  selectRelationshipDetails,
  selectRelationshipsBrowser,
  selectSavedTab,
  selectShownDoc,
  selectTabDiagram,
} from './tab.selectors'

const view = { id: 'index' } as DiagramView

const otherView = { id: 'other' } as DiagramView

/**
 * The model the tabs of the tests ask about: the node `prod` and in it `prod.eu`, with one instance of `cloud.backend`
 */
function whatIs(deployment: DeploymentFqn): DeploymentAnswer {
  switch (deployment) {
    case 'prod':
    case 'prod.eu':
      return { type: 'deploymentNode' }
    case 'prod.eu.backend':
      return { type: 'instance', element: 'cloud.backend' as Fqn }
    default:
      return null
  }
}

/**
 * @param answers whether what the tab asks about a deployment element is answered, as the shell does it
 */
function createTab(
  leftOpen: boolean,
  restore: DiagramTabState | null = null,
  diff: TabDiff | null = null,
  inspectorStartsAs: 'closed' | 'peek' | 'pinned' = 'closed',
  answers = true,
) {
  const diagramRef = createFakeDiagram()
  const replaced = vi.fn<(expanded: ElementSubject | undefined) => void>()
  const logic = tabMachine.provide({
    actions: {
      replaceUrl: (_, params) => replaced(params.expanded),
    },
  })
  const tab = createActor(logic, {
    input: {
      id: 'tab-1',
      projectId: 'a' as ProjectId,
      view,
      diff,
      diagram: diagramRef,
      leftOpen,
      restore,
      inspectorStartsAs,
    },
  }).start()
  if (answers) {
    tab.on('deployment.asked', ({ question }) => {
      tab.send({ type: 'deployment.answered', question, answer: whatIs(question.fqn) })
    })
  }
  const diagram = asFake(diagramRef)
  return {
    tab,
    diagram,
    /** What the tab changed its URL to in place: what its inspector is expanded on there */
    replaced,
    /** How the inspector is shown */
    inspectorMode: () => selectInspectorMode(tab.getSnapshot()),
    open: () => selectLeftDockOpen(tab.getSnapshot()),
    mode: () => selectLeftDockMode(tab.getSnapshot()),
    walkthrough: () => selectIsWalkthrough(tab.getSnapshot()),
  }
}

describe('tabMachine', () => {
  it('holds the diagram it was given, and stops it when stopped', () => {
    const { tab, diagram } = createTab(false)
    expect(asFake(selectTabDiagram(tab.getSnapshot()))).toBe(diagram)
    expect(tab.getSnapshot().children.diagramLink?.getSnapshot().status).toBe('active')

    tab.stop()

    expect(diagram.getSnapshot().status).toBe('stopped')
  })

  it('moves to another view, and shows it on its diagram', () => {
    const { tab, diagram } = createTab(false)
    const send = vi.spyOn(diagram, 'send')

    tab.send({ type: 'view.changed', view: otherView })
    expect(tab.getSnapshot().context.view).toBe(otherView)
    expect(send).toHaveBeenCalledExactlyOnceWith({
      type: 'update.view',
      view: otherView,
      projectId: 'a',
      source: 'external',
    })

    // the same view: nothing to show
    tab.send({ type: 'view.changed', view: otherView })
    expect(send).toHaveBeenCalledOnce()
  })

  it('gives its diagram the padding to fit into', () => {
    const { tab, diagram } = createTab(false)
    const send = vi.spyOn(diagram, 'send')
    const padding = { top: '10px', right: '10px', bottom: '10px', left: '10px' } as const

    tab.send({ type: 'fitPadding.changed', padding })

    expect(send.mock.calls).toEqual([
      [{ type: 'update.inputs', inputs: { fitViewPadding: padding } }],
      [{ type: 'xyflow.resized' }],
    ])
  })

  it('moves to another project with a new diagram, the old one stopped and its walkthrough gone', () => {
    const { tab, diagram, walkthrough } = createTab(false)
    startWalkthrough(diagram)
    const next = createFakeDiagram()

    tab.send({ type: 'project.changed', projectId: 'b' as ProjectId, view: otherView, diagram: next })

    expect(tab.getSnapshot().context).toMatchObject({ projectId: 'b', view: otherView, diagram: next })
    expect(diagram.getSnapshot().status).toBe('stopped')
    expect(walkthrough()).toBe(false)
    // hears the new diagram
    startWalkthrough(asFake(next))
    expect(walkthrough()).toBe(true)
  })

  describe('saved state', () => {
    const restore = {
      viewport: { x: 10, y: 20, zoom: 0.5 },
      viewportChangedManually: true,
      dynamicViewVariant: 'sequence',
      walkthroughStepId: 'step-02' as StepPath,
      focusedNode: null,
      collapsedFlows: ['step-01' as StepPath],
    } satisfies DiagramTabState
    const initialized = (diagram: ReturnType<typeof createTab>['diagram']) =>
      diagram.send({ type: 'emit', event: { type: 'initialized' } })

    it('puts it back on the diagram once it is ready, once', () => {
      const { tab, diagram } = createTab(false, restore)
      const send = vi.spyOn(diagram, 'send')

      initialized(diagram)
      const replayed = send.mock.calls.map(([event]) => event).filter(e => e.type !== 'emit')
      expect(replayed).toEqual([
        { type: 'sequence.flow.collapse', flowId: 'step-01' },
        { type: 'xyflow.setViewport', viewport: restore.viewport, duration: 0 },
        { type: 'xyflow.viewportMoved', viewport: restore.viewport, manually: true },
        { type: 'walkthrough.start', stepId: 'step-02' },
      ])
      expect(tab.getSnapshot().context.restore).toBeNull()

      send.mockClear()
      initialized(diagram)
      expect(send.mock.calls.filter(([e]) => e.type !== 'emit')).toEqual([])
    })

    it('puts back the selection', () => {
      const selected = { nodes: ['customer' as NodeId], edges: [] }
      const { diagram } = createTab(false, { ...restore, selected })
      const send = vi.spyOn(diagram, 'send')

      initialized(diagram)

      expect(send).toHaveBeenCalledWith({ type: 'xyflow.select', ...selected })
    })

    it('keeps the fit of a viewport the user did not move', () => {
      const { diagram } = createTab(false, { ...restore, viewportChangedManually: false, walkthroughStepId: null })
      const send = vi.spyOn(diagram, 'send')

      initialized(diagram)

      expect(send.mock.calls.map(([e]) => e.type).filter(t => t !== 'emit')).toEqual(['sequence.flow.collapse'])
    })

    it('is saved as it was given until the diagram is ready', () => {
      const { tab } = createTab(true, restore)
      expect(selectSavedTab(tab.getSnapshot())).toMatchObject({ id: 'tab-1', leftOpen: true, diagram: restore })
    })
  })

  describe('relationships browser', () => {
    /**
     * Stands in for the browser, which takes another subject only once its canvas is up
     */
    const browserStub = setup({
      types: {
        input: {} as { subject: string; scope: string },
        context: {} as { subject: string; scope: string },
        events: {} as { type: 'navigate.to'; subject: string } | { type: 'change.scope'; scope: string },
      },
    }).createMachine({
      context: ({ input }) => ({ subject: input.subject, scope: input.scope }),
      on: {
        'navigate.to': { actions: assign({ subject: ({ event }) => event.subject }) },
        'change.scope': { actions: assign({ scope: ({ event }) => event.scope }) },
      },
    })
    const createTab = (leftOpen: boolean) => {
      const diagramRef = createFakeDiagram()
      const logic = tabMachine.provide({
        // a partial stand-in
        actors: { relationshipsBrowser: browserStub as unknown as typeof relationshipsBrowserLogic },
      })
      const tab = createActor(logic, {
        input: {
          id: 'tab-1',
          projectId: 'a' as ProjectId,
          view,
          diagram: diagramRef,
          leftOpen,
          inspectorStartsAs: 'closed',
        },
      }).start()
      return { tab, diagram: asFake(diagramRef) }
    }
    const openBrowser = (diagram: ReturnType<typeof createTab>['diagram'], fqn: string, scope = 'view') =>
      diagram.send({ type: 'emit', event: { type: 'openRelationshipsBrowser', fqn, scope, viewId: 'index' } })
    const browser = (tab: ReturnType<typeof createTab>['tab']) => selectRelationshipsBrowser(tab.getSnapshot())

    it('runs the browser the diagram asks for, and shows another subject in the same one', () => {
      const { tab, diagram } = createTab(false)
      expect(browser(tab)).toBeNull()

      openBrowser(diagram, 'cloud')
      const first = browser(tab)
      expect(first?.getSnapshot().context).toMatchObject({ subject: 'cloud', scope: 'view' })

      openBrowser(diagram, 'amazon', 'global')
      expect(browser(tab)).toBe(first)
      expect(first?.getSnapshot().context).toMatchObject({ subject: 'amazon', scope: 'global' })
    })

    it('keeps the padding of the diagram as it is while open', () => {
      const { tab, diagram } = createTab(false)
      openBrowser(diagram, 'cloud')
      const send = vi.spyOn(diagram, 'send')

      tab.send({ type: 'fitPadding.changed', padding: { top: '10px', right: '10px', bottom: '10px', left: '10px' } })

      expect(send).not.toHaveBeenCalled()
    })

    it('closes on its close button, and on another view or project', () => {
      const { tab, diagram } = createTab(false)
      openBrowser(diagram, 'cloud')
      tab.send({ type: 'close', actorId: 'relationshipsBrowser' })
      expect(browser(tab)).toBeNull()

      openBrowser(diagram, 'cloud')
      // the same view in another layout keeps it
      tab.send({ type: 'view.changed', view: { ...view } as DiagramView })
      expect(browser(tab)).not.toBeNull()
      tab.send({ type: 'view.changed', view: otherView })
      expect(browser(tab)).toBeNull()

      openBrowser(diagram, 'cloud')
      tab.send({ type: 'project.changed', projectId: 'b' as ProjectId, view, diagram: createFakeDiagram() })
      expect(browser(tab)).toBeNull()
    })

    it('does on the diagram what the browser asks', () => {
      const { tab, diagram } = createTab(false)
      const send = vi.spyOn(diagram, 'send')
      openBrowser(diagram, 'cloud')

      tab.send({ type: 'relationshipsBrowser.openSource', relation: 'r1' as RelationId })
      tab.send({
        type: 'relationshipsBrowser.openRelationshipDetails',
        viewId: 'index' as ViewId,
        source: 'cloud' as Fqn,
        target: 'amazon' as Fqn,
      })
      expect(send).toHaveBeenCalledWith({ type: 'open.source', relation: 'r1' })
      expect(send).toHaveBeenCalledWith({
        type: 'open.relationshipDetails',
        params: { source: 'cloud', target: 'amazon' },
      })
    })

    it('is saved with what it shows, and opens with the tab', () => {
      const { tab, diagram } = createTab(false)
      expect(selectSavedTab(tab.getSnapshot()).relationships).toBeNull()
      openBrowser(diagram, 'cloud')
      openBrowser(diagram, 'amazon', 'global')
      expect(selectSavedTab(tab.getSnapshot()).relationships).toEqual({ subject: 'amazon', scope: 'global' })

      const woken = createActor(tabMachine, {
        input: {
          id: 'tab-2',
          projectId: 'a' as ProjectId,
          view,
          diagram: createFakeDiagram(),
          leftOpen: false,
          inspectorStartsAs: 'closed',
          relationships: { subject: 'amazon' as Fqn, scope: 'global' },
        },
      }).start()
      expect(browser(woken)?.getSnapshot().context).toMatchObject({
        subject: 'amazon',
        scope: 'global',
        viewId: 'index',
      })
    })
  })

  describe('relationship details', () => {
    /**
     * Stands in for the details, which go to other relationships only once their canvas is up
     */
    const detailsStub = setup({
      types: {
        input: {} as { edgeId?: string; source?: string; target?: string; viewId: string },
        context: {} as { subject: { edgeId?: string; source?: string; target?: string }; viewId: string },
        events: {} as { type: 'navigate.to'; params: { edgeId?: string; source?: string; target?: string } },
      },
    }).createMachine({
      context: ({ input: { viewId, ...subject } }) => ({ subject, viewId }),
      on: {
        'navigate.to': { actions: assign({ subject: ({ event }) => event.params }) },
      },
    })
    const browserStub = setup({}).createMachine({})
    const createTab = () => {
      const diagramRef = createFakeDiagram()
      const logic = tabMachine.provide({
        // partial stand-ins
        actors: {
          relationshipDetails: detailsStub as unknown as typeof relationshipDetailsLogic,
          relationshipsBrowser: browserStub as unknown as typeof relationshipsBrowserLogic,
        },
      })
      const tab = createActor(logic, {
        input: {
          id: 'tab-1',
          projectId: 'a' as ProjectId,
          view,
          diagram: diagramRef,
          leftOpen: false,
          inspectorStartsAs: 'closed',
        },
      }).start()
      return { tab, diagram: asFake(diagramRef) }
    }
    type Tab = ReturnType<typeof createTab>
    const openDetails = (diagram: Tab['diagram'], params: { edgeId: string } | { source: string; target: string }) =>
      diagram.send({ type: 'emit', event: { type: 'openRelationshipDetails', params, viewId: 'index' } })
    const openBrowser = (diagram: Tab['diagram']) =>
      diagram.send({
        type: 'emit',
        event: { type: 'openRelationshipsBrowser', fqn: 'cloud', scope: 'view', viewId: 'index' },
      })
    const details = (tab: Tab['tab']) => selectRelationshipDetails(tab.getSnapshot())
    const browser = (tab: Tab['tab']) => selectRelationshipsBrowser(tab.getSnapshot())

    it('runs the details the diagram asks for, and shows other relationships in the same ones', () => {
      const { tab, diagram } = createTab()
      expect(details(tab)).toBeNull()

      openDetails(diagram, { edgeId: 'e1' })
      const first = details(tab)
      expect(first?.getSnapshot().context.subject).toEqual({ edgeId: 'e1' })

      openDetails(diagram, { source: 'cloud', target: 'amazon' })
      expect(details(tab)).toBe(first)
      expect(first?.getSnapshot().context.subject).toEqual({ source: 'cloud', target: 'amazon' })
    })

    it('comes over the browser: its close button closes the details only, the browser stays', () => {
      const { tab, diagram } = createTab()
      openBrowser(diagram)
      openDetails(diagram, { source: 'cloud', target: 'amazon' })
      expect(browser(tab)).not.toBeNull()
      expect(details(tab)).not.toBeNull()

      tab.send({ type: 'close', actorId: 'relationshipDetails' })
      expect(details(tab)).toBeNull()
      expect(browser(tab)).not.toBeNull()

      openDetails(diagram, { edgeId: 'e1' })
      tab.send({ type: 'close', actorId: 'relationshipsBrowser' })
      expect(browser(tab)).toBeNull()
      expect(details(tab)).not.toBeNull()
    })

    it('makes way for the browser asked for from the details, open under them or not', () => {
      const { tab, diagram } = createTab()
      openDetails(diagram, { edgeId: 'e1' })
      openBrowser(diagram)
      expect(details(tab)).toBeNull()
      expect(browser(tab)).not.toBeNull()

      const opened = browser(tab)
      openDetails(diagram, { edgeId: 'e1' })
      expect(details(tab)).not.toBeNull()
      openBrowser(diagram)
      expect(details(tab)).toBeNull()
      expect(browser(tab)).toBe(opened)
      expect(selectSavedTab(tab.getSnapshot()).relationshipDetails).toBeNull()
    })

    it('puts the pinned inspector away while the details or the browser are open, until both are closed', () => {
      const diagramRef = createFakeDiagram()
      const tab = createActor(tabMachine, {
        input: {
          id: 'tab-1',
          projectId: 'a' as ProjectId,
          view,
          diagram: diagramRef,
          leftOpen: false,
          inspectorStartsAs: 'pinned',
        },
      }).start()
      const diagram = asFake(diagramRef)
      const mode = () => selectInspectorMode(tab.getSnapshot())
      expect(mode()).toBe('pinned')

      openBrowser(diagram)
      openDetails(diagram, { edgeId: 'e1' })
      tab.send({ type: 'relationshipDetails.close' })
      expect(mode()).toBe('closed')

      tab.send({ type: 'relationships.close' })
      expect(mode()).toBe('pinned')

      openDetails(diagram, { edgeId: 'e1' })
      expect(mode()).toBe('closed')
      tab.send({ type: 'relationshipDetails.close' })
      expect(mode()).toBe('pinned')
    })

    it('closes on another view or project, and on a walkthrough', () => {
      const { tab, diagram } = createTab()
      openDetails(diagram, { edgeId: 'e1' })
      tab.send({ type: 'view.changed', view: { ...view } as DiagramView })
      expect(details(tab)).not.toBeNull()
      tab.send({ type: 'view.changed', view: otherView })
      expect(details(tab)).toBeNull()

      openDetails(diagram, { edgeId: 'e1' })
      tab.send({ type: 'project.changed', projectId: 'b' as ProjectId, view, diagram: createFakeDiagram() })
      expect(details(tab)).toBeNull()

      openDetails(diagram, { edgeId: 'e1' })
      tab.send({ type: 'diagram.walkthroughStarted' })
      expect(details(tab)).toBeNull()
    })

    it('opens the source the details ask for on the diagram', () => {
      const { tab, diagram } = createTab()
      const send = vi.spyOn(diagram, 'send')
      openDetails(diagram, { edgeId: 'e1' })

      tab.send({ type: 'relationshipDetails.openSource', relation: 'r1' as RelationId })
      expect(send).toHaveBeenCalledWith({ type: 'open.source', relation: 'r1' })
    })

    it('is saved with what it shows, and opens with the tab', () => {
      const { tab, diagram } = createTab()
      expect(selectSavedTab(tab.getSnapshot()).relationshipDetails).toBeNull()
      openDetails(diagram, { edgeId: 'e1' })
      openDetails(diagram, { source: 'cloud', target: 'amazon' })
      expect(selectSavedTab(tab.getSnapshot()).relationshipDetails).toEqual({ source: 'cloud', target: 'amazon' })

      const woken = createActor(tabMachine, {
        input: {
          id: 'tab-2',
          projectId: 'a' as ProjectId,
          view,
          diagram: createFakeDiagram(),
          leftOpen: false,
          inspectorStartsAs: 'closed',
          relationshipDetails: { source: 'cloud' as Fqn, target: 'amazon' as Fqn },
        },
      }).start()
      expect(details(woken)?.getSnapshot().context).toMatchObject({
        subject: { source: 'cloud', target: 'amazon' },
        viewId: 'index',
      })
    })
  })

  describe('inspector', () => {
    const element = (fqn: string) => ({ type: 'element', fqn: fqn as Fqn }) as const
    const nodeClick = (diagram: ReturnType<typeof createTab>['diagram'], fqn: string | null) =>
      diagram.send({ type: 'emit', event: { type: 'nodeClick', node: fqn ? { modelRef: fqn } : {} } })
    const paneClick = (diagram: ReturnType<typeof createTab>['diagram']) =>
      diagram.send({ type: 'emit', event: { type: 'paneClick' } })
    const inspector = (tab: ReturnType<typeof createTab>['tab']) => selectInspector(tab.getSnapshot())

    it('shows the view, the element of a node clicked on the diagram, and the view again on a canvas click', () => {
      const { tab, diagram } = createTab(false)
      expect(inspector(tab)).toEqual({ subject: { type: 'view' }, canGoBack: false })

      nodeClick(diagram, 'cloud.backend')
      expect(inspector(tab)).toEqual({ subject: element('cloud.backend'), canGoBack: false })

      // a node that stands for no element
      nodeClick(diagram, null)
      expect(inspector(tab).subject).toEqual({ type: 'view' })

      // A node of a deployment view: the tab asks what it is, its references do not say
      const deployed = (node: { deploymentRef: string; modelRef?: string }) =>
        diagram.send({ type: 'emit', event: { type: 'nodeClick', node } })
      deployed({ deploymentRef: 'prod.eu.backend', modelRef: 'cloud.backend' })
      expect(inspector(tab).subject).toEqual({ type: 'instance', fqn: 'prod.eu.backend' })
      // a deployment node with one instance refers to the element of that instance: still a deployment node
      deployed({ deploymentRef: 'prod.eu', modelRef: 'cloud.backend' })
      expect(inspector(tab).subject).toEqual({ type: 'deploymentNode', fqn: 'prod.eu' })
      deployed({ deploymentRef: 'prod' })
      expect(inspector(tab).subject).toEqual({ type: 'deploymentNode', fqn: 'prod' })
      // an element inside an instance is drawn with the id of the instance
      deployed({ deploymentRef: 'prod.eu.backend', modelRef: 'cloud.backend.api' })
      expect(inspector(tab).subject).toEqual(element('cloud.backend.api'))
      // the model has none: what the node refers to
      deployed({ deploymentRef: 'gone', modelRef: 'cloud.backend' })
      expect(inspector(tab).subject).toEqual(element('cloud.backend'))

      nodeClick(diagram, 'cloud.backend')
      paneClick(diagram)
      expect(inspector(tab).subject).toEqual({ type: 'view' })
    })

    it('goes through its links and back', () => {
      const { tab, diagram } = createTab(false)
      nodeClick(diagram, 'a')
      tab.send({ type: 'inspector.show', subject: element('b') })
      tab.send({ type: 'inspector.show', subject: element('c') })
      expect(inspector(tab)).toEqual({ subject: element('c'), canGoBack: true })

      tab.send({ type: 'inspector.back' })
      expect(inspector(tab)).toEqual({ subject: element('b'), canGoBack: true })
      tab.send({ type: 'inspector.back' })
      expect(inspector(tab)).toEqual({ subject: element('a'), canGoBack: false })
      tab.send({ type: 'inspector.back' })
      expect(inspector(tab).subject).toEqual(element('a'))

      // the diagram starts over
      tab.send({ type: 'inspector.show', subject: element('b') })
      nodeClick(diagram, 'd')
      expect(inspector(tab)).toEqual({ subject: element('d'), canGoBack: false })
    })

    it('shows the element the diagram asks the details of, with a way back, in the inspector it opens', () => {
      const { tab, diagram, inspectorMode } = createTab(false)
      const openDetails = (subject: object) =>
        diagram.send({ type: 'emit', event: { type: 'openElementDetails', subject, viewId: 'index' } })

      nodeClick(diagram, 'a')
      openDetails({ type: 'element', element: 'b' })
      expect(inspector(tab)).toEqual({ subject: element('b'), canGoBack: true })
      expect(inspectorMode()).toBe('peek')

      tab.send({ type: 'inspector.back' })
      expect(inspector(tab)).toEqual({ subject: element('a'), canGoBack: false })

      // A deployment element: the tab asks what it is, then shows that
      openDetails({ type: 'deployment', deployment: 'prod.eu.backend' })
      expect(inspector(tab)).toEqual({ subject: { type: 'instance', fqn: 'prod.eu.backend' }, canGoBack: true })
      openDetails({ type: 'deployment', deployment: 'prod' })
      expect(inspector(tab)).toEqual({ subject: { type: 'deploymentNode', fqn: 'prod' }, canGoBack: true })

      // the model has none: nothing to show
      openDetails({ type: 'deployment', deployment: 'gone' })
      expect(inspector(tab).subject).toEqual({ type: 'deploymentNode', fqn: 'prod' })
    })

    it('opens for a deployment element once it is answered what that is', () => {
      const { tab, inspectorMode } = createTab(false)

      tab.send({ type: 'deployment.show', fqn: 'gone' as DeploymentFqn })
      expect(inspectorMode()).toBe('closed')

      tab.send({ type: 'deployment.show', fqn: 'prod.eu.backend' as DeploymentFqn })
      expect(inspectorMode()).toBe('peek')
      expect(inspector(tab).subject).toEqual({ type: 'instance', fqn: 'prod.eu.backend' })
    })

    it('asks what a deployment element is with ids only, and picks nothing while there is no answer', () => {
      const { tab, diagram, inspectorMode } = createTab(false, null, null, 'closed', false)
      const asked = vi.fn()
      tab.on('deployment.asked', asked)

      nodeClick(diagram, 'a')
      diagram.send({
        type: 'emit',
        event: { type: 'nodeClick', node: { deploymentRef: 'prod.eu.backend', modelRef: 'cloud.backend' } },
      })
      tab.send({ type: 'deployment.show', fqn: 'prod' as DeploymentFqn })

      expect(asked.mock.calls.map(([{ question }]) => question)).toEqual([
        { fqn: 'prod.eu.backend', for: 'click', modelRef: 'cloud.backend' },
        { fqn: 'prod', for: 'details', modelRef: null },
      ])
      expect(inspector(tab)).toEqual({ subject: element('a'), canGoBack: false })

      // the answer may come later: it picks what was asked about
      const [question] = asked.mock.calls.map(([{ question }]) => question)
      tab.send({ type: 'deployment.answered', question, answer: whatIs(question.fqn) })
      expect(inspector(tab).subject).toEqual({ type: 'instance', fqn: 'prod.eu.backend' })
      expect(inspectorMode()).toBe('peek')
    })

    it('toggles the details of the element shown: lets the floating inspector go, opens it again', () => {
      const { tab, diagram, inspectorMode } = createTab(false, null, null, 'peek')
      const openDetails = (element: string) =>
        diagram.send({
          type: 'emit',
          event: { type: 'openElementDetails', subject: { type: 'element', element }, viewId: 'index' },
        })

      openDetails('b')
      expect(inspectorMode()).toBe('peek')
      openDetails('b')
      expect(inspector(tab).subject).toEqual(element('b'))
      expect(inspectorMode()).toBe('closed')

      // with the inspector closed, the same element opens it
      openDetails('b')
      expect(inspectorMode()).toBe('peek')
    })

    it('opens floating when an element or a relationship is clicked, and goes on a click on the pane', () => {
      const { tab, diagram, inspectorMode } = createTab(false)
      expect(inspectorMode()).toBe('closed')

      nodeClick(diagram, 'a')
      expect(inspectorMode()).toBe('peek')
      // a node with no element (a deployment node) shows the view, in the inspector as well
      nodeClick(diagram, null)
      expect(inspector(tab).subject).toEqual({ type: 'view' })
      diagram.send({ type: 'emit', event: { type: 'edgeClick', edge: { id: 'e1' } } })
      expect(inspector(tab).subject).toEqual({ type: 'edge', id: 'e1' })
      expect(inspectorMode()).toBe('peek')

      paneClick(diagram)
      expect(inspectorMode()).toBe('closed')
      expect(inspector(tab).subject).toEqual({ type: 'view' })
    })

    it('is pinned by its toggle or its pin, and closed by its toggle; Escape lets only a floating one go', () => {
      const { tab, diagram, inspectorMode } = createTab(false)

      tab.send({ type: 'inspector.toggle' })
      expect(inspectorMode()).toBe('pinned')
      tab.send({ type: 'inspector.dismiss' })
      expect(inspectorMode()).toBe('pinned')
      tab.send({ type: 'inspector.toggle' })
      expect(inspectorMode()).toBe('closed')

      nodeClick(diagram, 'a')
      tab.send({ type: 'inspector.pin' })
      expect(inspectorMode()).toBe('pinned')
      // pinned, a click on what it shows does not let it go
      nodeClick(diagram, 'a')
      expect(inspectorMode()).toBe('pinned')

      tab.send({ type: 'inspector.toggle' })
      nodeClick(diagram, 'a')
      tab.send({ type: 'inspector.dismiss' })
      expect(inspectorMode()).toBe('closed')

      nodeClick(diagram, 'a')
      tab.send({ type: 'inspector.toggle' })
      expect(inspectorMode()).toBe('closed')
    })

    it('goes when the user moves on from what it floated for: a walkthrough, the relationships', () => {
      const { tab, diagram, inspectorMode } = createTab(false)
      nodeClick(diagram, 'a')
      startWalkthrough(diagram)
      expect(inspectorMode()).toBe('closed')
      // and does not float again after it
      stopWalkthrough(diagram)
      expect(inspectorMode()).toBe('closed')

      nodeClick(diagram, 'a')
      diagram.send({ type: 'emit', event: { type: 'openRelationshipsBrowser', fqn: 'a', scope: 'view' } })
      expect(inspectorMode()).toBe('closed')
      // what is picked over the relationships opens it again, over them
      diagram.send({
        type: 'emit',
        event: { type: 'openElementDetails', subject: { type: 'element', element: 'b' }, viewId: 'index' },
      })
      expect(inspectorMode()).toBe('peek')
      tab.send({ type: 'relationships.close' })
      expect(inspectorMode()).toBe('peek')
    })

    it('is put away while pinned and a walkthrough runs, and shown meanwhile when the user asks for it', () => {
      const { tab, diagram, inspectorMode } = createTab(false, null, null, 'pinned')
      startWalkthrough(diagram)
      expect(inspectorMode()).toBe('closed')
      stopWalkthrough(diagram)
      expect(inspectorMode()).toBe('pinned')

      startWalkthrough(diagram)
      tab.send({ type: 'inspector.toggle' })
      expect(inspectorMode()).toBe('pinned')
      // then its toggle closes it, as ever
      tab.send({ type: 'inspector.toggle' })
      stopWalkthrough(diagram)
      expect(inspectorMode()).toBe('closed')
    })

    it('expands on the element of the URL, and comes back as it was when it collapses', () => {
      const backend = { type: 'element', fqn: 'cloud.backend' as Fqn, title: 'Backend' } as const
      for (const startsAs of ['closed', 'peek', 'pinned'] as const) {
        const { tab, inspectorMode } = createTab(false, null, null, startsAs)

        tab.send({ type: 'expandedElement.changed', element: backend })
        expect(inspectorMode()).toBe('expanded')
        expect(inspector(tab).subject).toEqual(element('cloud.backend'))

        tab.send({ type: 'expandedElement.changed', element: null })
        expect(inspectorMode()).toBe(startsAs)
      }
    })

    it('expands on a deployed instance and on a deployment node too, and follows its links to them', () => {
      const { tab, inspectorMode, replaced } = createTab(false)
      const asked = vi.fn<(expanded: ElementSubject | undefined) => void>()
      tab.on('navigateTo', event => asked(event.params.expanded))
      const instance = { type: 'instance', fqn: 'prod.eu.backend' as DeploymentFqn } as const
      const node = { type: 'deploymentNode', fqn: 'prod.eu' as DeploymentFqn } as const

      // its button: the tab asks for its URL with it, and expands when the URL has it
      tab.send({ type: 'inspector.expand', subject: instance })
      expect(asked).toHaveBeenLastCalledWith(instance)
      tab.send({ type: 'expandedElement.changed', element: { ...instance, title: 'Backend' } })
      expect(inspectorMode()).toBe('expanded')
      expect(inspector(tab).subject).toEqual(instance)

      // a link to the node it is deployed to: the URL goes there in place, the inspector stays expanded
      tab.send({ type: 'inspector.show', subject: node })
      expect(replaced).toHaveBeenLastCalledWith(node)
      expect(asked).toHaveBeenCalledTimes(1)
      tab.send({ type: 'expandedElement.changed', element: { ...node, title: 'EU' } })
      expect(inspectorMode()).toBe('expanded')

      // collapsed, the dock is left on it
      tab.send({ type: 'expandedElement.changed', element: null })
      expect(inspector(tab).subject).toEqual(node)
    })

    it('keeps the way back through the elements it was expanded on, and goes back in place', () => {
      const { tab, replaced: asked } = createTab(false)
      const a = { type: 'element', fqn: 'a' as Fqn } as const
      const b = { type: 'element', fqn: 'b' as Fqn } as const
      const node = { type: 'deploymentNode', fqn: 'prod.eu' as DeploymentFqn } as const
      const expandOn = (subject: ElementSubject, title = 'Title') =>
        tab.send({ type: 'expandedElement.changed', element: { ...subject, title } })

      // expanded from the dock: nothing to go back to
      expandOn(a)
      expect(inspector(tab).canGoBack).toBe(false)
      tab.send({ type: 'inspector.back' })
      expect(asked).not.toHaveBeenCalled()

      // from one to another (a link, the search): back to the one before
      expandOn(b)
      expandOn(node)
      expect(inspector(tab).canGoBack).toBe(true)
      // the same one with another title is not another one
      expandOn(node, 'Renamed')
      tab.send({ type: 'inspector.back' })
      expect(asked).toHaveBeenLastCalledWith(b)

      // the URL goes there: the way back ends before it
      expandOn(b)
      expect(inspector(tab).subject).toEqual(b)
      tab.send({ type: 'inspector.back' })
      expect(asked).toHaveBeenLastCalledWith(a)
      // as when the browser goes back by itself
      expandOn(a)
      expect(inspector(tab).canGoBack).toBe(false)
    })

    it('asks for its URL with what it shows on a double click, and without it while expanded', () => {
      const { tab, diagram } = createTab(false, null, null, 'pinned')
      const asked = vi.fn<(expanded: ElementSubject | undefined) => void>()
      tab.on('navigateTo', event => asked(event.params.expanded))

      // the view: nothing to expand on
      tab.send({ type: 'inspector.dblclick' })
      expect(asked).not.toHaveBeenCalled()

      nodeClick(diagram, 'cloud.backend')
      tab.send({ type: 'inspector.dblclick' })
      expect(asked).toHaveBeenLastCalledWith(element('cloud.backend'))

      // a deployment node of a deployment view
      diagram.send({ type: 'emit', event: { type: 'nodeClick', node: { deploymentRef: 'prod' } } })
      tab.send({ type: 'inspector.dblclick' })
      expect(asked).toHaveBeenLastCalledWith({ type: 'deploymentNode', fqn: 'prod' })

      tab.send({
        type: 'expandedElement.changed',
        element: { type: 'element', fqn: 'cloud.backend' as Fqn, title: 'Backend' },
      })
      tab.send({ type: 'inspector.dblclick' })
      expect(asked).toHaveBeenLastCalledWith(undefined)
    })

    describe('with a doc over the view', () => {
      const adr = { id: 'docs/adr.md' as DocId, title: 'Decision' }
      const openDoc = (...args: Parameters<typeof createTab>) => {
        const created = createTab(...args)
        const asked = vi.fn<(params: NavigateToParams) => void>()
        created.tab.on('navigateTo', event => asked(event.params))
        created.tab.send({ type: 'view.changed', view: { id: 'index', nodes: [] } as unknown as DiagramView })
        created.tab.send({ type: 'doc.changed', doc: adr })
        const shownDoc = () => selectShownDoc(created.tab.getSnapshot())
        return { ...created, asked, shownDoc }
      }

      it('shows the doc of the URL, and asks for the URL without it to close', () => {
        const { tab, asked, shownDoc } = openDoc(false)
        expect(shownDoc()).toEqual(adr)

        tab.send({ type: 'doc.close' })
        expect(asked).toHaveBeenCalledTimes(1)
        expect(asked.mock.lastCall?.[0]).not.toHaveProperty('doc')
        // it follows the URL, and does not close by itself
        expect(shownDoc()).toEqual(adr)
        tab.send({ type: 'doc.changed', doc: null })
        expect(shownDoc()).toBeNull()
      })

      it('shows an element beside the doc, which stays', () => {
        const { tab, asked, inspectorMode } = openDoc(false)
        tab.send({ type: 'element.show', fqn: 'cloud.backend' as Fqn })
        expect(inspectorMode()).toBe('peek')
        expect(inspector(tab).subject).toEqual(element('cloud.backend'))
        expect(asked).not.toHaveBeenCalled()
      })

      it('goes for an element revealed on the view and for a walkthrough: they are on the diagram', () => {
        const { tab, diagram, asked } = openDoc(false)
        const viewId = tab.getSnapshot().context.view.id as ViewId
        tab.send({ type: 'element.reveal', fqn: 'cloud.backend' as Fqn, viewId })
        expect(asked).toHaveBeenCalledTimes(1)
        startWalkthrough(diagram)
        expect(asked).toHaveBeenCalledTimes(2)
        for (const [params] of asked.mock.calls) {
          expect(params).not.toHaveProperty('doc')
        }
      })

      it('is under the expanded inspector, which collapses to it', () => {
        const { tab, asked, shownDoc } = openDoc(false)
        const backend = { type: 'element', fqn: 'cloud.backend' as Fqn } as const
        tab.send({ type: 'inspector.expand', subject: backend })
        expect(asked).toHaveBeenLastCalledWith(expect.objectContaining({ expanded: backend, doc: adr.id }))
        tab.send({ type: 'expandedElement.changed', element: { ...backend, title: 'Backend' } })
        expect(shownDoc()).toBeNull()

        tab.send({ type: 'inspector.collapse' })
        expect(asked.mock.lastCall?.[0]).toMatchObject({ doc: adr.id })
        expect(asked.mock.lastCall?.[0]).not.toHaveProperty('expanded')

        // revealed on the view under both: one URL, without either
        asked.mockClear()
        const viewId = tab.getSnapshot().context.view.id as ViewId
        tab.send({ type: 'element.reveal', fqn: backend.fqn, viewId })
        expect(asked).toHaveBeenCalledTimes(1)
        expect(asked.mock.lastCall?.[0]).not.toHaveProperty('doc')
      })
    })

    it('knows how it was shown last, while it is closed too: it goes away from there', () => {
      const { tab, diagram } = createTab(false)
      const shownAs = () => selectInspectorShownAs(tab.getSnapshot())
      // closed from the start: it comes floating first
      expect(shownAs()).toBe('peek')

      tab.send({ type: 'inspector.toggle' })
      expect(shownAs()).toBe('pinned')
      tab.send({ type: 'inspector.toggle' })
      expect(shownAs()).toBe('pinned')

      nodeClick(diagram, 'a')
      expect(shownAs()).toBe('peek')
      tab.send({ type: 'inspector.dismiss' })

      tab.send({
        type: 'expandedElement.changed',
        element: { type: 'element', fqn: 'cloud.backend' as Fqn, title: 'Backend' },
      })
      expect(shownAs()).toBe('expanded')
      // collapsed into a closed inspector: it leaves from the place of the diagram
      tab.send({ type: 'expandedElement.changed', element: null })
      expect(selectInspectorMode(tab.getSnapshot())).toBe('closed')
      expect(shownAs()).toBe('expanded')
    })

    it('shows the view on a click on the pane while the inspector is pinned, and keeps it', () => {
      const { tab, diagram, inspectorMode } = createTab(false, null, null, 'pinned')

      nodeClick(diagram, 'a')
      paneClick(diagram)
      expect(inspector(tab).subject).toEqual({ type: 'view' })
      expect(inspectorMode()).toBe('pinned')
    })

    it('keeps the inspector on another view: the element revealed, or the one the diagram came from, else the view', () => {
      const { tab, diagram, inspectorMode } = createTab(false)
      const shown = { id: 'other', nodes: [{ id: 'n2', modelRef: 'b' }] } as unknown as DiagramView

      tab.send({ type: 'element.reveal', fqn: 'b' as Fqn, viewId: 'other' as ViewId })
      tab.send({ type: 'view.changed', view: shown })
      expect(inspector(tab).subject).toEqual(element('b'))

      // navigated from the node of `b` to a view that has it too
      diagram.send({ type: 'set', context: { lastOnNavigate: { fromView: 'other', toView: 'third', fromNode: 'n2' } } })
      tab.send({
        type: 'view.changed',
        view: { id: 'third', nodes: [{ id: 'n3', modelRef: 'b' }] } as unknown as DiagramView,
      })
      expect(inspector(tab).subject).toEqual(element('b'))

      tab.send({ type: 'view.changed', view })
      expect(inspector(tab).subject).toEqual({ type: 'view' })
      // opened for the element revealed, it stays through the views
      expect(inspectorMode()).toBe('peek')
    })

    it('shows the relationships of an edge clicked, and the view again on a click on the pane', () => {
      const { tab, diagram } = createTab(false)

      diagram.send({ type: 'emit', event: { type: 'edgeClick', edge: { id: 'e1' } } })
      expect(inspector(tab)).toEqual({ subject: { type: 'edge', id: 'e1' }, canGoBack: false })

      diagram.send({ type: 'emit', event: { type: 'paneClick' } })
      expect(inspector(tab).subject).toEqual({ type: 'view' })
    })

    it('leaves an edge clicked while the diagram is edited', () => {
      const { tab, diagram, inspectorMode } = createTab(false)
      const edit = (editing: boolean) =>
        diagram.send({
          type: 'set',
          context: { features: { enableEditor: true }, toggledFeatures: { enableReadOnly: !editing } },
        })
      const edgeClick = () => diagram.send({ type: 'emit', event: { type: 'edgeClick', edge: { id: 'e1' } } })

      edit(true)
      edgeClick()
      expect(inspector(tab).subject).toEqual({ type: 'view' })
      expect(inspectorMode()).toBe('closed')

      // there is an editor, but the diagram is locked
      edit(false)
      edgeClick()
      expect(inspector(tab).subject).toEqual({ type: 'edge', id: 'e1' })
      expect(inspectorMode()).toBe('peek')
    })

    it('asks the shell for its search with what the diagram asks to search', () => {
      const { tab, diagram } = createTab(false)
      const requested = vi.fn<(event: { search: string }) => void>()
      tab.on('search.requested', requested)

      diagram.send({ type: 'emit', event: { type: 'openSearch', search: '#api', viewId: 'index' } })

      expect(requested).toHaveBeenCalledExactlyOnceWith({ type: 'search.requested', search: '#api' })
    })

    it('shows the view of another view or project, but keeps the element when only the layout changes', () => {
      const { tab, diagram } = createTab(false)
      nodeClick(diagram, 'a')
      tab.send({ type: 'view.changed', view: { ...view } as DiagramView })
      expect(inspector(tab).subject).toEqual(element('a'))

      tab.send({ type: 'view.changed', view: otherView })
      expect(inspector(tab).subject).toEqual({ type: 'view' })

      nodeClick(diagram, 'a')
      tab.send({ type: 'project.changed', projectId: 'b' as ProjectId, view, diagram: createFakeDiagram() })
      expect(inspector(tab).subject).toEqual({ type: 'view' })
    })

    it('reveals an element of the search: focused on the view shown, in the inspector, which opens for it', () => {
      const diagramRef = createFakeDiagram()
      const shown = { id: 'index', nodes: [{ id: 'n1', modelRef: 'a' }] } as unknown as DiagramView
      const tab = createActor(tabMachine, {
        input: {
          id: 'tab-1',
          projectId: 'a' as ProjectId,
          view: shown,
          diagram: diagramRef,
          leftOpen: false,
          inspectorStartsAs: 'closed',
        },
      }).start()
      const send = vi.spyOn(asFake(diagramRef), 'send')

      tab.send({ type: 'element.reveal', fqn: 'a' as Fqn, viewId: 'index' as ViewId })

      expect(send).toHaveBeenCalledExactlyOnceWith({ type: 'focus.node', nodeId: 'n1', autoUnfocus: true })
      expect(inspector(tab).subject).toEqual(element('a'))
      expect(selectInspectorMode(tab.getSnapshot())).toBe('peek')
    })

    it('reveals an element on another view: the diagram goes there, the inspector shows it once it is shown', () => {
      const { tab, diagram } = createTab(false)
      const send = vi.spyOn(diagram, 'send')
      const target = { id: 'other', nodes: [{ id: 'n2', modelRef: 'b' }] } as unknown as DiagramView

      tab.send({ type: 'element.reveal', fqn: 'b' as Fqn, viewId: 'other' as ViewId })
      expect(send).toHaveBeenCalledWith({ type: 'navigate.to', viewId: 'other', focusOnElement: 'b' })
      // until the view is shown, the inspector shows what it showed
      expect(inspector(tab).subject).toEqual({ type: 'view' })

      tab.send({ type: 'view.changed', view: target })
      expect(inspector(tab).subject).toEqual(element('b'))

      // once only: the next view shows the view
      tab.send({ type: 'view.changed', view: view })
      expect(inspector(tab).subject).toEqual({ type: 'view' })
    })

    it('starts with the subject it was given, and is saved with it', () => {
      const diagram = createFakeDiagram()
      const tab = createActor(tabMachine, {
        input: {
          id: 'tab-1',
          projectId: 'a' as ProjectId,
          view,
          diagram,
          leftOpen: false,
          inspectorStartsAs: 'closed',
          inspector: element('x'),
        },
      }).start()
      expect(selectSavedTab(tab.getSnapshot()).inspector).toEqual(element('x'))
    })
  })

  describe('model diff', () => {
    const onCompareView: TabDiff = { id: 'rfc' as DiffId, isCompareView: true }
    const onModelView: TabDiff = { id: 'rfc' as DiffId, isCompareView: false }
    /** The view with a diff, as another object of the same id */
    const compareView = { id: 'index' } as DiagramView
    const locked = {
      enableEditor: false,
      enableAISemanticLayout: false,
      enableCompareWithLatest: false,
      enableDynamicViewWalkthrough: false,
    }

    it('opens the left dock with the changes, on any view, and puts it back once the diff is left', () => {
      const { tab, open, mode } = createTab(false)

      tab.send({ type: 'view.changed', view: compareView, diff: onCompareView })
      expect(open()).toBe(true)
      expect(mode()).toBe('changes')
      expect(selectIsDiffDock(tab.getSnapshot())).toBe(true)
      expect(selectIsCompareView(tab.getSnapshot())).toBe(true)

      // a view the diff does not change
      tab.send({ type: 'view.changed', view: otherView, diff: onModelView })
      expect(open()).toBe(true)
      expect(mode()).toBe('changes')
      expect(selectIsCompareView(tab.getSnapshot())).toBe(false)

      tab.send({ type: 'view.changed', view: otherView })
      expect(open()).toBe(false)
      expect(mode()).toBe('views')
    })

    it('switches between the changes and the views, and keeps to them on another view', () => {
      const { tab, mode } = createTab(true, null, onCompareView)
      expect(mode()).toBe('changes')

      tab.send({ type: 'leftDock.showViews' })
      expect(mode()).toBe('views')
      tab.send({ type: 'view.changed', view: otherView, diff: onCompareView })
      expect(mode()).toBe('views')

      tab.send({ type: 'leftDock.showChanges' })
      expect(mode()).toBe('changes')
    })

    it('comes back to the changes after a walkthrough on a view the diff does not change', () => {
      const { diagram, mode } = createTab(false, null, onModelView)
      startWalkthrough(diagram)
      expect(mode()).toBe('outline')
      stopWalkthrough(diagram)
      expect(mode()).toBe('changes')
    })

    it('leaves the diagram only to look at on a compare view: before it gets the view, until after the next one', () => {
      const { tab, diagram } = createTab(false)
      const features = diagram.getSnapshot().context.features
      const send = vi.spyOn(diagram, 'send')

      tab.send({ type: 'view.changed', view: compareView, diff: onCompareView })
      expect(send.mock.calls.map(([e]) => e)).toMatchObject([
        { type: 'update.features', features: locked },
        { type: 'update.view', view: compareView },
        { type: 'xyflow.fitDiagram' },
      ])

      // from one compare view to another: locked already
      send.mockClear()
      tab.send({ type: 'view.changed', view: otherView, diff: onCompareView })
      expect(send.mock.calls.map(([e]) => e.type)).toEqual(['update.view'])

      send.mockClear()
      tab.send({ type: 'view.changed', view, diff: null })
      expect(send.mock.calls.map(([e]) => e)).toMatchObject([
        { type: 'update.view', view },
        { type: 'update.features', features },
      ])
    })

    it('does not fit the diagram anew in another mode of the diff', () => {
      const { tab, diagram } = createTab(false, null, onCompareView)
      const send = vi.spyOn(diagram, 'send')

      tab.send({ type: 'view.changed', view: compareView, diff: onCompareView })

      expect(send.mock.calls.map(([e]) => e.type)).toEqual(['update.view'])
    })

    it('ends the walkthrough of the view when it becomes a compare view', () => {
      const { tab, diagram } = createTab(false)
      diagram.send({ type: 'set', context: { activeWalkthrough: { stepId: 'step-01' } } })
      const send = vi.spyOn(diagram, 'send')

      tab.send({ type: 'view.changed', view: compareView, diff: onCompareView })

      expect(send.mock.calls.map(([e]) => e.type)).toEqual([
        'walkthrough.end',
        'update.features',
        'update.view',
        'xyflow.fitDiagram',
      ])
    })

    it('locks a diagram that starts on a compare view, of the tab or of another project', () => {
      const diagramRef = createFakeDiagram()
      const send = vi.spyOn(asFake(diagramRef), 'send')
      const tab = createActor(tabMachine, {
        input: {
          id: 'tab-1',
          projectId: 'a' as ProjectId,
          view: compareView,
          diff: onCompareView,
          diagram: diagramRef,
          leftOpen: false,
          inspectorStartsAs: 'closed',
        },
      }).start()
      expect(send.mock.calls.map(([e]) => e)).toMatchObject([{ type: 'update.features', features: locked }])

      const next = createFakeDiagram()
      const sendNext = vi.spyOn(asFake(next), 'send')
      tab.send({
        type: 'project.changed',
        projectId: 'b' as ProjectId,
        view: compareView,
        diff: onCompareView,
        diagram: next,
      })
      expect(sendNext.mock.calls.map(([e]) => e)).toMatchObject([{ type: 'update.features', features: locked }])
      tab.stop()
    })
  })

  describe('left dock', () => {
    it('shows the views, open as it was given', () => {
      const { open, mode, walkthrough } = createTab(true)
      expect(mode()).toBe('views')
      expect(open()).toBe(true)
      expect(walkthrough()).toBe(false)
    })

    it('opens and closes on toggle', () => {
      const { tab, open } = createTab(false)
      tab.send({ type: 'leftDock.toggle' })
      expect(open()).toBe(true)
      tab.send({ type: 'leftDock.toggle' })
      expect(open()).toBe(false)
    })

    it('opens a closed dock for a walkthrough of the diagram, and closes it again when the walkthrough ends', () => {
      const { diagram, open, mode } = createTab(false)

      startWalkthrough(diagram)
      expect(mode()).toBe('outline')
      expect(open()).toBe(true)

      stopWalkthrough(diagram)
      expect(mode()).toBe('views')
      expect(open()).toBe(false)
    })

    it('leaves an open dock open', () => {
      const { diagram, open } = createTab(true)
      startWalkthrough(diagram)
      stopWalkthrough(diagram)
      expect(open()).toBe(true)
    })

    it('puts the dock back as it was before the walkthrough, even if the user toggled it meanwhile', () => {
      const { tab, diagram, open } = createTab(true)
      startWalkthrough(diagram)
      // the user closes the dock during the walkthrough
      tab.send({ type: 'leftDock.toggle' })
      expect(open()).toBe(false)

      stopWalkthrough(diagram)

      expect(open()).toBe(true)
    })

    it('prefers the dock as the user keeps it, leaving out what a walkthrough did', () => {
      const { tab, diagram, open } = createTab(false)
      startWalkthrough(diagram)

      expect(open()).toBe(true)
      expect(selectLeftDockPreferredOpen(tab.getSnapshot())).toBe(false)
    })

    it('shows only the steps while the walkthrough runs', () => {
      const { tab, diagram, mode, walkthrough } = createTab(true)
      startWalkthrough(diagram)

      tab.send({ type: 'leftDock.showViews' })
      expect(mode()).toBe('outline')
      expect(walkthrough()).toBe(true)
    })

    it('ignores a repeated signal', () => {
      const { tab, diagram, open, mode } = createTab(false)
      startWalkthrough(diagram)
      // the user closes the dock during the walkthrough
      tab.send({ type: 'leftDock.toggle' })

      startWalkthrough(diagram)

      expect(mode()).toBe('outline')
      expect(open()).toBe(false)
    })

    it('opens for a comparison of layouts with its drifts, then is put back', () => {
      const { tab, diagram, open, mode } = createTab(false, null, null, 'pinned')

      startComparing(diagram)
      expect(selectIsComparing(tab.getSnapshot())).toBe(true)
      expect(mode()).toBe('drifts')
      expect(open()).toBe(true)
      expect(selectLeftDockPreferredOpen(tab.getSnapshot())).toBe(false)
      // the inspector stays: it has the controls of the comparison
      expect(selectInspectorMode(tab.getSnapshot())).toBe('pinned')

      stopComparing(diagram)
      expect(selectIsComparing(tab.getSnapshot())).toBe(false)
      expect(mode()).toBe('views')
      expect(open()).toBe(false)
    })

    it('ends the comparison of the old diagram when the tab moves to another project', () => {
      const { tab, diagram, open } = createTab(false)
      startComparing(diagram)

      tab.send({ type: 'project.changed', projectId: 'b' as ProjectId, view, diagram: createFakeDiagram() })

      expect(selectIsComparing(tab.getSnapshot())).toBe(false)
      expect(open()).toBe(false)
    })

    it('stops listening to the diagram when stopped', () => {
      const { tab, diagram } = createTab(false)
      tab.stop()
      // a stopped diagram emits nothing, but a leaked subscription would still reach the tab
      startWalkthrough(diagram)
      expect(selectIsWalkthrough(tab.getSnapshot())).toBe(false)
    })
  })
})
