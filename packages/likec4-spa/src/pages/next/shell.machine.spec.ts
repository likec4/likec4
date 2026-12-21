import type { DiagramView, Fqn, ProjectId } from '@likec4/core/types'
import type { SavedTab } from './tab.state'
import { describe, expect, it, vi } from 'vitest'
import { createActor } from 'xstate'
import { asFake, fakeDiagramLogic, startWalkthrough } from './fakeDiagram'
import { selectActiveTab, selectSavedTabs, shellMachine } from './shell.machine'
import { selectLeftDockMode, selectLeftDockOpen } from './tab.machine'

const view = { id: 'index' } as DiagramView
const otherView = { id: 'other' } as DiagramView
const projectA = 'a' as ProjectId
const projectB = 'b' as ProjectId

function createShell(leftOpen = false, saved: SavedTab[] = []) {
  const shell = createActor(shellMachine, {
    input: { diagramLogic: fakeDiagramLogic, leftOpen, diagramInput: {}, saved },
  }).start()
  const activeTab = () => selectActiveTab(shell.getSnapshot())
  const slot = (id: string) => shell.getSnapshot().context.tabs.find(t => t.id === id)!
  const tab = (id: string) => slot(id).actor!
  const diagramOf = (id: string) => asFake(tab(id).getSnapshot().context.diagram)
  const url = (tabId: string, v = view, projectId = projectA) =>
    shell.send({ type: 'url.changed', tabId, projectId, view: v })
  return { shell, activeTab, slot, tab, diagramOf, url }
}

describe('shellMachine', () => {
  it('creates the tab of the URL, with its diagram, and shows it', () => {
    const { shell, activeTab, url } = createShell()

    url('main')
    url('t2', otherView)

    expect(shell.getSnapshot().context.tabs.map(t => t.id)).toEqual(['main', 't2'])
    expect(Object.keys(shell.getSnapshot().children)).toEqual(['main', 't2'])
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
    const { shell, activeTab, tab, diagramOf, url } = createShell()
    url('main')
    url('t2')
    const closed = tab('t2')
    const diagram = diagramOf('t2')

    shell.send({ type: 'tab.close', tabId: 't2' })

    expect(closed.getSnapshot().status).toBe('stopped')
    expect(diagram.getSnapshot().status).toBe('stopped')
    expect(Object.keys(shell.getSnapshot().children)).toEqual(['main'])
    expect(activeTab()?.id).toBe('main')
    expect(shell.getSnapshot().value).toBe('active')
  })

  it('is idle with no tab, and shows the last of the others when the active tab closes', () => {
    const { shell, activeTab, url } = createShell()
    expect(shell.getSnapshot().value).toBe('idle')
    expect(activeTab()).toBeNull()

    url('main')
    url('t2')
    url('t3')
    url('t2')
    shell.send({ type: 'tab.close', tabId: 't2' })
    expect(activeTab()?.id).toBe('t3')

    // a background tab closes: the active one stays
    shell.send({ type: 'tab.close', tabId: 'main' })
    expect(activeTab()?.id).toBe('t3')

    shell.send({ type: 'tab.close', tabId: 't3' })
    expect(shell.getSnapshot().value).toBe('idle')
    expect(activeTab()).toBeNull()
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

  it('gives the padding to fit into to the diagrams of all tabs, and keeps it for the next ones', () => {
    const { shell, diagramOf, url } = createShell()
    url('main')
    url('t2', otherView)
    const sends = [vi.spyOn(diagramOf('main'), 'send'), vi.spyOn(diagramOf('t2'), 'send')]
    const padding = { top: '10px', right: '10px', bottom: '10px', left: '10px' } as const

    shell.send({ type: 'fitPadding.changed', padding })

    for (const send of sends) {
      expect(send.mock.calls).toEqual([
        [{ type: 'update.inputs', inputs: { fitViewPadding: padding } }],
        [{ type: 'xyflow.resized' }],
      ])
    }
    expect(shell.getSnapshot().context.diagramInput).toEqual({ fitViewPadding: padding })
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

    it('saves a live tab as its diagram is now', () => {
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

      expect(selectSavedTabs(shell.getSnapshot())).toEqual([saved('t2', 'other'), {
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
      }])
    })

    it('is idle when the active tab closes and only dormant ones are left', () => {
      const { shell, activeTab, url } = createShell(false, [saved('t2', 'other')])
      url('main')

      shell.send({ type: 'tab.close', tabId: 'main' })

      expect(shell.getSnapshot().value).toBe('idle')
      expect(activeTab()).toBeNull()
      expect(shell.getSnapshot().context.tabs.map(t => t.id)).toEqual(['t2'])
    })
  })
})
