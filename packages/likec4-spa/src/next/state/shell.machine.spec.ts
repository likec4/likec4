import type { DiagramView, DiffId, Fqn, ProjectId } from '@likec4/core/types'
import type { ExpandedElement, SavedTab } from './tab.state'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createActor } from 'xstate'
import { initialDock, selectFitPadding } from './dock'
import { asFake, fakeDiagramLogic, startWalkthrough, stopWalkthrough } from './fakeDiagram'
import { encodeSharedTab } from './shared-tab'
import {
  type NavigateToParams,
  selectActiveTab,
  selectSavedTabs,
  selectTabToShare,
  shellMachine,
} from './shell.machine'
import { tabMachine } from './tab.machine'
import { selectLeftDockMode, selectLeftDockOpen } from './tab.selectors'

const view = { id: 'index' } as DiagramView

const otherView = { id: 'other' } as DiagramView

const projectA = 'a' as ProjectId

const projectB = 'b' as ProjectId

function createShell(leftOpen = false, saved: SavedTab[] = []) {
  // changes the URL in the app: here the URL stays, unless the test changes it
  const navigateTo = vi.fn<(params: NavigateToParams) => void>()
  // a tab changes its own URL in place
  const replaceUrl = vi.fn<(params: NavigateToParams) => void>()
  const machine = shellMachine.provide({
    actions: {
      navigateTo: (_, params) => navigateTo(params),
    },
    actors: {
      tab: tabMachine.provide({
        actions: {
          replaceUrl: (_, params) => replaceUrl(params),
        },
      }),
    },
  })
  const shell = createActor(machine, {
    input: {
      diagramLogic: fakeDiagramLogic,
      dock: { ...initialDock, left: { ...initialDock.left, open: leftOpen } },
      diagramInput: {},
      saved,
    },
  }).start()
  const activeTab = () => selectActiveTab(shell.getSnapshot())
  const slot = (id: string) => shell.getSnapshot().context.tabs.find(t => t.id === id)!
  const tab = (id: string) => slot(id).actor!
  const diagramOf = (id: string) => asFake(tab(id).getSnapshot().context.diagram)
  const url = (tabId: string, v = view, projectId = projectA) =>
    shell.send({ type: 'url.changed', tabId, projectId, view: v })
  const dock = () => shell.getSnapshot().context.dock
  return { shell, activeTab, slot, tab, diagramOf, url, dock, navigateTo, replaceUrl }
}

describe('shellMachine', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('creates the tab of the URL, with its diagram, and shows it', () => {
    const { shell, activeTab, url } = createShell()

    url('main')
    url('t2', otherView)

    expect(shell.getSnapshot().context.tabs.map(t => t.id)).toEqual(['main', 't2'])
    // the tabs, and the link of the layout to the one shown
    expect(Object.keys(shell.getSnapshot().children)).toEqual(['main', 't2', 'activeTabLink:t2'])
    expect(activeTab()?.id).toBe('t2')
    expect(activeTab()?.getSnapshot().context).toMatchObject({ projectId: 'a', view: otherView })
  })

  it('shows a tab it has again, without creating it', () => {
    const { shell, activeTab, diagramOf, url } = createShell()
    url('main')
    const diagram = diagramOf('main')
    url('t2')

    url('main')

    expect(shell.getSnapshot().context.tabs).toHaveLength(2)
    expect(activeTab()?.id).toBe('main')
    expect(diagramOf('main')).toBe(diagram)
  })

  it('moves the tab of the URL to its view', () => {
    const { tab, diagramOf, url } = createShell()
    url('main')
    const diagram = diagramOf('main')

    url('main', otherView)

    expect(tab('main').getSnapshot().context.view).toBe(otherView)
    expect(diagramOf('main')).toBe(diagram)
  })

  it('gives the tab a new diagram when the URL moves it to another project', () => {
    const { tab, diagramOf, url } = createShell()
    url('main')
    const old = diagramOf('main')

    url('main', view, projectB)

    expect(tab('main').getSnapshot().context.projectId).toBe('b')
    expect(diagramOf('main')).not.toBe(old)
    expect(old.getSnapshot().status).toBe('stopped')
    expect(diagramOf('main').getSnapshot().status).toBe('active')
  })

  it('stops a tab and its diagram when it closes', () => {
    const { shell, activeTab, tab, diagramOf, url, navigateTo } = createShell()
    url('main')
    url('t2')
    const closed = tab('t2')
    const diagram = diagramOf('t2')

    shell.send({ type: 'tab.close', tabId: 't2' })

    // still on the screen, however long the URL takes to leave it
    vi.advanceTimersByTime(500)
    expect(closed.getSnapshot().status).toBe('active')
    expect(diagram.getSnapshot().status).toBe('active')

    url('main')
    vi.advanceTimersByTime(100)

    expect(closed.getSnapshot().status).toBe('stopped')
    expect(diagram.getSnapshot().status).toBe('stopped')
    // the layout follows the tab shown now
    expect(Object.keys(shell.getSnapshot().children)).toEqual(['main', 'activeTabLink:main'])
    expect(activeTab()?.id).toBe('main')
    expect(shell.getSnapshot().value).toBe('active')
    // the URL was asked to go there, once
    expect(navigateTo.mock.calls).toEqual([[{ tabId: 'main', projectId: projectA, viewId: 'index' }]])
  })

  it('is idle with no tab', () => {
    const { shell, activeTab } = createShell()

    expect(shell.getSnapshot().value).toBe('idle')
    expect(activeTab()).toBeNull()
  })

  it('asks the URL to go to the next tab when the active one closes, and keeps the last one', () => {
    const { shell, activeTab, url, navigateTo } = createShell()
    url('main')
    url('t2')
    url('t3')
    url('t2')

    shell.send({ type: 'tab.close', tabId: 't2' })
    expect(navigateTo).toHaveBeenCalledExactlyOnceWith({ tabId: 't3', projectId: projectA, viewId: 'index' })
    url('t3')
    vi.advanceTimersByTime(100)
    expect(shell.getSnapshot().context.tabs.map(t => t.id)).toEqual(['main', 't3'])

    // a background tab closes: the active one stays
    shell.send({ type: 'tab.close', tabId: 'main' })
    expect(shell.getSnapshot().context.tabs.map(t => t.id)).toEqual(['t3'])
    expect(activeTab()?.id).toBe('t3')
    expect(navigateTo).toHaveBeenCalledOnce()

    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    shell.send({ type: 'tab.close', tabId: 't3' })
    vi.advanceTimersByTime(100)
    error.mockRestore()
    expect(activeTab()?.id).toBe('t3')
  })

  it('opens a new tab in the background, shows it with the inspector peeking once the URL comes to it', () => {
    const { shell, activeTab, tab, diagramOf, url, dock, navigateTo } = createShell()
    url('main')
    // the inspector is pinned by default: closes it
    tab('main').send({ type: 'inspector.toggle' })
    // the walkthrough opens the left dock of its own tab only
    startWalkthrough(diagramOf('main'))

    shell.send({ type: 'navigateTo.newtab', params: { projectId: projectA, view: otherView } })

    const { tabId } = navigateTo.mock.calls[0]![0]
    expect(navigateTo.mock.calls).toEqual([[{ tabId, projectId: projectA, viewId: 'other' }]])
    expect(activeTab()?.id).toBe('main')
    const opened = tab(tabId!)
    expect(opened.getSnapshot().context.view).toBe(otherView)
    expect(selectLeftDockOpen(opened.getSnapshot())).toBe(false)
    // the page takes a while to load
    vi.advanceTimersByTime(300)
    expect(dock().right.mode).toBe('closed')

    url(tabId!, otherView)
    vi.advanceTimersByTime(50)

    expect(activeTab()).toBe(opened)
    expect(dock().right.mode).toBe('peek')
  })

  it('keeps the left dock of each tab, following its own diagram, also in the background', () => {
    const { tab, diagramOf, url } = createShell()
    url('main')
    url('t2', otherView)

    startWalkthrough(diagramOf('main'))

    expect(selectLeftDockMode(tab('main').getSnapshot())).toBe('outline')
    expect(selectLeftDockMode(tab('t2').getSnapshot())).toBe('views')
  })

  it('opens the first tab with the dock as given, a new tab with the dock as the user keeps it in the one shown', () => {
    const { tab, diagramOf, url } = createShell(true)
    url('main')
    expect(selectLeftDockOpen(tab('main').getSnapshot())).toBe(true)

    tab('main').send({ type: 'leftDock.toggle' })
    // the walkthrough opens the dock, the user had it closed
    startWalkthrough(diagramOf('main'))
    url('t2', otherView)

    expect(selectLeftDockOpen(tab('t2').getSnapshot())).toBe(false)
  })

  it('gives the padding to fit into to the diagram of the active tab, and to another one once it is active', () => {
    const { shell, diagramOf, url } = createShell()
    url('main')
    url('t2', otherView)
    const [main, t2] = [vi.spyOn(diagramOf('main'), 'send'), vi.spyOn(diagramOf('t2'), 'send')]
    const insets = { top: 10, right: 10, bottom: 10, left: 10 }
    const padding = selectFitPadding({ ...initialDock, center: insets })

    shell.send({ type: 'dock.centerMeasured', insets, shellWidth: 1200 })
    // the same center again: nothing to tell
    shell.send({ type: 'dock.centerMeasured', insets: { ...insets }, shellWidth: 1200 })

    expect(t2.mock.calls).toEqual([
      [{ type: 'update.inputs', inputs: { fitViewPadding: padding } }],
      [{ type: 'xyflow.resized' }],
    ])
    // a tab in the background gets it when shown, and fits at once
    expect(main).not.toHaveBeenCalled()
    url('main')
    expect(main.mock.calls).toEqual(expect.arrayContaining([
      [{ type: 'update.inputs', inputs: { fitViewPadding: padding } }],
      [{ type: 'xyflow.fitDiagram', duration: 0 }],
    ]))
    expect(shell.getSnapshot().context.diagramInput).toEqual({ fitViewPadding: padding })
  })

  describe('layout', () => {
    const nodeClick = (diagram: ReturnType<ReturnType<typeof createShell>['diagramOf']>) =>
      diagram.send({ type: 'emit', event: { type: 'nodeClick', node: { modelRef: 'cloud' } } })

    it('follows the left dock of the tab shown', () => {
      const { tab, url, dock } = createShell()
      url('main')
      url('t2', otherView)
      tab('t2').send({ type: 'leftDock.toggle' })
      expect(dock().left.open).toBe(true)

      url('main')
      expect(dock().left.open).toBe(false)
      // a tab in the background does not move the layout
      tab('t2').send({ type: 'leftDock.toggle' })
      expect(dock().left.open).toBe(false)
    })

    it('has the inspector of the tab shown: it floats for what that tab picked, and goes when the tab is left', () => {
      const { tab, diagramOf, url, dock } = createShell()
      url('main')
      tab('main').send({ type: 'inspector.toggle' })
      // a new tab beside it shows the inspector floating, for what it opens with
      url('t2', otherView)
      expect(dock().right.mode).toBe('peek')
      tab('t2').send({ type: 'inspector.dismiss' })
      expect(dock().right.mode).toBe('closed')

      nodeClick(diagramOf('t2'))
      expect(dock().right.mode).toBe('peek')

      url('main')
      expect(dock().right.mode).toBe('closed')
      // it went when the tab was left
      url('t2', otherView)
      expect(dock().right.mode).toBe('closed')
    })

    it('starts a tab with the inspector pinned if the user keeps it so in the one shown', () => {
      const { tab, url, dock } = createShell()
      url('main')
      expect(dock().right).toMatchObject({ mode: 'pinned', pinned: true })
      url('t2', otherView)
      expect(dock().right.mode).toBe('pinned')

      // each tab has its own
      tab('t2').send({ type: 'inspector.toggle' })
      expect(dock().right).toMatchObject({ mode: 'closed', pinned: false })
      url('main')
      expect(dock().right).toMatchObject({ mode: 'pinned', pinned: true })
    })

    it('hides the inspector during a walkthrough of the tab shown, and puts it back on another tab', () => {
      const { diagramOf, url, dock } = createShell()
      url('main')
      startWalkthrough(diagramOf('main'))
      expect(dock()).toMatchObject({ walkthrough: true, right: { mode: 'closed' } })

      url('t2', otherView)
      expect(dock()).toMatchObject({ walkthrough: false, right: { mode: 'pinned' } })

      url('main')
      stopWalkthrough(diagramOf('main'))
      expect(dock()).toMatchObject({ walkthrough: false, right: { mode: 'pinned' } })
    })

    it('opens the search the tab shown asks for', () => {
      const { diagramOf, url, dock } = createShell()
      url('main')
      diagramOf('main').send({ type: 'emit', event: { type: 'openSearch', search: '#tag' } })
      expect(dock()).toMatchObject({ search: true, searchRequest: '#tag' })
    })
  })

  it('sets up a diagram it creates with the variant of the URL, and leaves it to the diagram later', () => {
    const { diagramOf, shell } = createShell()
    const url = (dynamicViewVariant?: 'sequence') =>
      shell.send({ type: 'url.changed', tabId: 'main', projectId: projectA, view, dynamicViewVariant })

    url('sequence')
    expect(diagramOf('main').getSnapshot().context.input).toMatchObject({ dynamicViewVariant: 'sequence' })

    const send = vi.spyOn(diagramOf('main'), 'send')
    url()
    url('sequence')
    expect(send).not.toHaveBeenCalled()
  })

  it('tells the tab the model diff selected: a new one, the one shown, and one that moves to another project', () => {
    const { shell, tab } = createShell()
    const diff = { id: 'rfc' as DiffId, isCompareView: false }
    const url = (tabId: string, projectId: ProjectId, selected: typeof diff | null) =>
      shell.send({ type: 'url.changed', tabId, projectId, view, diff: selected })
    const diffOf = (id: string) => tab(id).getSnapshot().context.diff

    url('main', projectA, diff)
    expect(diffOf('main')).toEqual(diff)
    url('main', projectA, null)
    expect(diffOf('main')).toBeNull()
    url('main', projectA, diff)
    expect(diffOf('main')).toEqual(diff)
    url('main', 'another' as ProjectId, null)
    expect(diffOf('main')).toBeNull()
  })

  it('stops every tab and diagram when stopped', () => {
    const { shell, diagramOf, url } = createShell()
    url('main')
    url('t2')
    const tabs = shell.getSnapshot().context.tabs.map(t => t.actor!)
    const diagrams = [diagramOf('main'), diagramOf('t2')]

    shell.stop()

    expect(tabs.map(t => t.getSnapshot().status)).toEqual(['stopped', 'stopped'])
    expect(diagrams.map(d => d.getSnapshot().status)).toEqual(['stopped', 'stopped'])
  })

  describe('the inspector expanded on an element', () => {
    const backend = { type: 'element', fqn: 'cloud.backend' as Fqn, title: 'Backend' } as const
    const ui = { type: 'element', fqn: 'cloud.ui' as Fqn, title: 'UI' } as const
    const createExpandable = (saved: SavedTab[] = []) => {
      const s = createShell(false, saved)
      return {
        ...s,
        /** The URL of a tab, with the element its inspector is expanded on */
        urlWith: (expandedElement: ExpandedElement | null, tabId = 'main', v = view) =>
          s.shell.send({ type: 'url.changed', tabId, projectId: projectA, view: v, expandedElement }),
        expandedIn: (tabId: string) => s.tab(tabId).getSnapshot().context.expandedElement,
      }
    }

    it('expands in the tab of the URL, on another element, and collapses, as the URL has it', () => {
      const s = createExpandable()

      s.urlWith(backend)
      expect(s.expandedIn('main')).toEqual(backend)

      s.urlWith(ui)
      expect(s.expandedIn('main')).toEqual(ui)

      s.urlWith(null)
      expect(s.expandedIn('main')).toBeNull()
    })

    it('has the inspector on its element, and stays on it when it collapses', () => {
      const s = createExpandable()
      const subject = () => s.tab('main').getSnapshot().context.inspector.subject

      s.urlWith(backend)
      expect(subject()).toEqual({ type: 'element', fqn: backend.fqn })
      // the layout follows: in place of the diagram, and the user still keeps the inspector pinned
      expect(s.dock().right).toMatchObject({ mode: 'expanded', pinned: true })

      s.urlWith(null)
      expect(subject()).toEqual({ type: 'element', fqn: backend.fqn })
      expect(s.dock().right.mode).toBe('pinned')
    })

    it('follows the links of the inspector through the URL, which the tab changes in place', () => {
      const s = createExpandable()
      s.urlWith(backend)

      s.tab('main').send({ type: 'inspector.show', subject: { type: 'element', fqn: ui.fqn } })

      expect(s.replaceUrl).toHaveBeenLastCalledWith({
        tabId: 'main',
        projectId: projectA,
        viewId: 'index',
        expanded: { type: 'element', fqn: ui.fqn },
      })
      // until the URL has it
      expect(s.expandedIn('main')).toEqual(backend)
    })

    it('goes to an element picked in the tree; collapsed, the tab reveals it on its view', () => {
      const s = createExpandable()
      const withNodes = { id: 'index', nodes: [] } as unknown as DiagramView
      s.urlWith(backend, 'main', withNodes)

      s.tab('main').send({ type: 'element.show', fqn: ui.fqn })
      expect(s.replaceUrl).toHaveBeenLastCalledWith(
        expect.objectContaining({ tabId: 'main', expanded: { type: 'element', fqn: ui.fqn } }),
      )

      s.urlWith(null, 'main', withNodes)
      s.navigateTo.mockClear()
      s.tab('main').send({ type: 'element.show', fqn: ui.fqn })
      // no URL to go to: the inspector of the tab shows it
      expect(s.navigateTo).not.toHaveBeenCalled()
      expect(s.tab('main').getSnapshot().context.inspector.subject).toEqual({ type: 'element', fqn: ui.fqn })
    })

    it('is of its tab: going to a tab puts its element back in the URL', () => {
      const s = createExpandable()
      s.urlWith(backend)
      s.url('t2', otherView)
      expect(s.expandedIn('main')).toEqual(backend)
      expect(s.expandedIn('t2')).toBeNull()

      s.shell.send({ type: 'navigateTo', tab: 'main' })
      expect(s.navigateTo).toHaveBeenLastCalledWith(
        expect.objectContaining({ tabId: 'main', expanded: { type: 'element', fqn: 'cloud.backend' } }),
      )

      s.shell.send({ type: 'navigateTo', tab: 't2' })
      expect(s.navigateTo).toHaveBeenLastCalledWith(expect.not.objectContaining({ expanded: expect.anything() }))
    })

    it('collapses when the tab moves to another project', () => {
      const s = createExpandable()
      s.urlWith(backend)

      s.url('main', view, projectB)

      expect(s.expandedIn('main')).toBeNull()
    })

    it('collapses when its element is shown on the view under it', () => {
      const s = createExpandable()
      const withNodes = { id: 'index', nodes: [] } as unknown as DiagramView
      s.urlWith(backend, 'main', withNodes)

      s.tab('main').send({ type: 'element.reveal', fqn: backend.fqn, viewId: withNodes.id })

      // the URL of the tab, without the element
      expect(s.navigateTo).toHaveBeenLastCalledWith({ tabId: 'main', projectId: projectA, viewId: 'index' })
    })

    it('is saved with the tab, and a dormant tab goes back to it expanded', () => {
      const dormant: SavedTab = {
        id: 't2',
        projectId: projectA,
        viewId: 'other' as SavedTab['viewId'],
        title: 'Other',
        viewType: 'element',
        leftOpen: false,
        diagram: {
          viewport: { x: 0, y: 0, zoom: 1 },
          viewportChangedManually: false,
          dynamicViewVariant: 'diagram',
          walkthroughStepId: null,
          focusedNode: null,
          collapsedFlows: [],
        },
        inspector: { type: 'view' },
        relationships: null,
        relationshipDetails: null,
        expandedElement: ui,
      }
      const s = createExpandable([dormant])
      s.urlWith(backend)

      expect(selectSavedTabs(s.shell.getSnapshot()).map(t => t.expandedElement)).toEqual([backend, ui])

      s.shell.send({ type: 'navigateTo', tab: 't2' })
      expect(s.navigateTo).toHaveBeenLastCalledWith({
        tabId: 't2',
        projectId: projectA,
        viewId: 'other',
        expanded: { type: 'element', fqn: 'cloud.ui' },
      })
    })
  })

  describe('saved tabs', () => {
    const savedState = {
      viewport: { x: 10, y: 20, zoom: 0.5 },
      viewportChangedManually: true,
      dynamicViewVariant: 'sequence',
      walkthroughStepId: null,
      focusedNode: null,
      collapsedFlows: [],
    } satisfies SavedTab['diagram']
    const saved = (id: string, viewId = 'index'): SavedTab => ({
      id,
      projectId: projectA,
      viewId: viewId as SavedTab['viewId'],
      title: `Title of ${viewId}`,
      viewType: 'dynamic',
      leftOpen: true,
      diagram: savedState,
      inspector: { type: 'element', fqn: 'cloud.backend' as Fqn },
      relationships: null,
      relationshipDetails: null,
      expandedElement: null,
    })

    it('starts with them dormant, and saves them as they were', () => {
      const { shell, slot, activeTab } = createShell(false, [saved('main'), saved('t2', 'other')])

      expect(shell.getSnapshot().value).toBe('idle')
      expect(activeTab()).toBeNull()
      expect(slot('main')).toMatchObject({ actor: null, dormant: saved('main') })
      expect(Object.keys(shell.getSnapshot().children)).toEqual([])
      expect(selectSavedTabs(shell.getSnapshot())).toEqual([saved('main'), saved('t2', 'other')])
    })

    it('wakes up the tab of the URL with its saved state, the others stay dormant', () => {
      const { shell, slot, activeTab, diagramOf, url } = createShell(false, [saved('main'), saved('t2', 'other')])

      url('t2', otherView)

      expect(activeTab()?.id).toBe('t2')
      expect(activeTab()?.getSnapshot().context).toMatchObject({
        restore: savedState,
        leftDock: { open: true },
        inspector: { subject: { type: 'element', fqn: 'cloud.backend' } },
      })
      // the diagram is created with the variant it had
      expect(diagramOf('t2').getSnapshot().context.input).toMatchObject({ dynamicViewVariant: 'sequence' })
      expect(slot('main').actor).toBeNull()
      expect(shell.getSnapshot().context.tabs.map(t => t.id)).toEqual(['main', 't2'])
    })

    it('wakes up a tab the URL moved to another view without its saved diagram state', () => {
      const { activeTab, diagramOf, url } = createShell(false, [saved('main')])

      url('main', otherView)

      expect(activeTab()?.getSnapshot().context).toMatchObject({
        view: otherView,
        restore: null,
        inspector: { subject: { type: 'view' } },
      })
      expect(diagramOf('main').getSnapshot().context.input).not.toHaveProperty('dynamicViewVariant')
    })

    it('opens the tab of a shared link last, with its inspector as the link has it', () => {
      const { shell, slot, activeTab, url } = createShell(false, [saved('main')])

      shell.send({ type: 'tab.put', tab: { ...saved('shared'), link: { section: 'views', inspector: 'peek' } } })
      expect(slot('shared').actor).toBeNull()
      url('shared')

      expect(shell.getSnapshot().context.tabs.map(t => t.id)).toEqual(['main', 'shared'])
      expect(activeTab()?.id).toBe('shared')
      expect(activeTab()?.getSnapshot().matches({ inspector: { docked: 'peek' } })).toBe(true)
      expect(activeTab()?.getSnapshot().context).toMatchObject({ restore: savedState, leftDock: { open: true } })
    })

    it('replaces a dormant tab, not a live one', () => {
      const { shell, slot, url } = createShell(false, [saved('main'), saved('t2')])
      shell.send({ type: 'tab.put', tab: saved('main', 'other') })
      expect(shell.getSnapshot().context.tabs.map(t => t.id)).toEqual(['main', 't2'])
      expect(slot('main').dormant).toEqual(saved('main', 'other'))

      url('t2')
      shell.send({ type: 'tab.put', tab: saved('t2', 'other') })
      expect(slot('t2').actor).not.toBeNull()
    })

    it('saves a live tab as its diagram is now, the main tab first', () => {
      const { shell, diagramOf, url } = createShell(false, [saved('t2', 'other')])
      url('main')
      diagramOf('main').send({
        type: 'set',
        context: {
          viewport: { x: 1, y: 2, zoom: 3 },
          viewportChangedManually: true,
          collapsedSequenceFlows: { 'step-01': true, 'step-02': false },
        },
      })

      expect(selectSavedTabs(shell.getSnapshot())).toEqual([{
        id: 'main',
        projectId: projectA,
        viewId: 'index',
        title: 'index',
        viewType: undefined,
        leftOpen: false,
        diagram: {
          viewport: { x: 1, y: 2, zoom: 3 },
          viewportChangedManually: true,
          dynamicViewVariant: 'diagram',
          walkthroughStepId: null,
          focusedNode: null,
          collapsedFlows: ['step-01'],
        },
        inspector: { type: 'view' },
        relationships: null,
        relationshipDetails: null,
        expandedElement: null,
      }, saved('t2', 'other')])
    })

    it('gives the tab shown to share: as saved, with the docks and the selection', () => {
      const { shell, diagramOf, url } = createShell(false, [saved('t2', 'other')])
      expect(selectTabToShare(shell.getSnapshot())).toBeNull()

      url('main')
      shell.send({ type: 'dock.showLeftSection', section: 'elements' })
      diagramOf('main').send({
        type: 'set',
        context: {
          viewport: { x: 100, y: 200, zoom: 2 },
          viewportChangedManually: true,
          xynodes: [{ selected: true, data: { id: 'customer' } }, { selected: false, data: { id: 'cloud' } }],
        },
      })

      const tab = selectTabToShare(shell.getSnapshot())!
      expect(tab).toMatchObject({
        id: 'main',
        projectId: projectA,
        viewId: 'index',
        link: { section: 'elements', inspector: 'pinned' },
        diagram: {
          // of a canvas of 1000 x 800
          center: { x: 200, y: 100, zoom: 2 },
          replay: [{ type: 'xyflow.select', nodes: ['customer'], edges: [] }],
        },
      })
      // the link has nothing of whose tab it was
      expect(encodeSharedTab(tab)).not.toMatch(/main|projectId|viewId|title|viewType/)
    })

    it('wakes up a dormant tab when the active one closes and only dormant ones are left', () => {
      const { shell, activeTab, url, navigateTo } = createShell(false, [saved('t2', 'other')])
      url('main')

      shell.send({ type: 'tab.close', tabId: 'main' })

      expect(activeTab()).toBeNull()
      expect(navigateTo).toHaveBeenCalledExactlyOnceWith({ tabId: 't2', projectId: projectA, viewId: 'other' })

      url('t2', otherView)
      vi.advanceTimersByTime(100)
      expect(activeTab()?.id).toBe('t2')
      expect(shell.getSnapshot().context.tabs.map(t => t.id)).toEqual(['t2'])
    })
  })
})
