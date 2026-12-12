import type { DiagramView, ProjectId } from '@likec4/core/types'
import { describe, expect, it } from 'vitest'
import { createActor } from 'xstate'
import { asFake, fakeDiagramLogic, startWalkthrough } from './fakeDiagram'
import { selectActiveTab, shellMachine } from './shell.machine'
import { selectLeftDockMode, selectLeftDockOpen } from './tab.machine'

const view = { id: 'index' } as DiagramView
const otherView = { id: 'other' } as DiagramView

function createShell(leftOpen = false) {
  const shell = createActor(shellMachine, {
    input: { diagramLogic: fakeDiagramLogic, projectId: 'test' as ProjectId, leftOpen },
  }).start()
  const activeTab = () => selectActiveTab(shell.getSnapshot())
  // the diagrams the shell created, in the order of the tabs (closed tabs left out)
  const diagrams = () => shell.getSnapshot().context.tabs.map(t => asFake(t.getSnapshot().context.diagram))
  return { shell, diagrams, activeTab }
}

describe('shellMachine', () => {
  it('creates a tab actor per tab, each with its diagram; the new tab becomes active', () => {
    const { shell, diagrams, activeTab } = createShell()

    shell.send({ type: 'tab.open', view })
    shell.send({ type: 'tab.open', view: otherView })

    expect(new Set(diagrams()).size).toBe(2)
    expect(shell.getSnapshot().context.tabs.map(t => t.id)).toEqual(['tab-1', 'tab-2'])
    expect(Object.keys(shell.getSnapshot().children)).toEqual(['tab-1', 'tab-2'])
    expect(activeTab()?.id).toBe('tab-2')
    expect(activeTab()?.getSnapshot().context.diagram).toBe(diagrams()[1])
  })

  it('switches tabs', () => {
    const { shell, activeTab } = createShell()
    shell.send({ type: 'tab.open', view })
    shell.send({ type: 'tab.open', view: otherView })

    shell.send({ type: 'tab.activate', tabId: 'tab-1' })
    expect(activeTab()?.getSnapshot().context.viewId).toBe('index')

    // unknown or already active: nothing
    shell.send({ type: 'tab.activate', tabId: 'tab-9' })
    shell.send({ type: 'tab.activate', tabId: 'tab-1' })
    expect(activeTab()?.id).toBe('tab-1')
  })

  it('moves the active tab to the view it navigated to', () => {
    const { shell } = createShell()
    shell.send({ type: 'tab.open', view })
    shell.send({ type: 'tab.open', view })

    shell.send({ type: 'tab.viewChanged', viewId: otherView.id })

    expect(shell.getSnapshot().context.tabs.map(t => t.getSnapshot().context.viewId)).toEqual(['index', 'other'])
  })

  it('stops a tab and its diagram when the tab closes; the last tab becomes active', () => {
    const { shell, diagrams, activeTab } = createShell()
    shell.send({ type: 'tab.open', view })
    shell.send({ type: 'tab.open', view })
    shell.send({ type: 'tab.open', view })
    shell.send({ type: 'tab.activate', tabId: 'tab-2' })
    const second = activeTab()!
    const created = diagrams()

    shell.send({ type: 'tab.close', tabId: 'tab-2' })

    expect(second.getSnapshot().status).toBe('stopped')
    expect(created.map(d => d.getSnapshot().status)).toEqual(['active', 'stopped', 'active'])
    expect(Object.keys(shell.getSnapshot().children)).toEqual(['tab-1', 'tab-3'])
    expect(activeTab()?.id).toBe('tab-3')

    // closing a background tab keeps the active one
    shell.send({ type: 'tab.close', tabId: 'tab-1' })
    expect(activeTab()?.id).toBe('tab-3')
  })

  it('keeps the left dock of each tab, following its own diagram, also in the background', () => {
    const { shell, diagrams } = createShell()
    shell.send({ type: 'tab.open', view })
    shell.send({ type: 'tab.open', view: otherView })
    const [first, second] = shell.getSnapshot().context.tabs

    startWalkthrough(diagrams()[0]!)

    expect(selectLeftDockMode(first!.getSnapshot())).toBe('outline')
    expect(selectLeftDockMode(second!.getSnapshot())).toBe('views')
  })

  it('opens the first tab with the dock as given, a new tab with the dock as the user keeps it in the active one', () => {
    const { shell, diagrams, activeTab } = createShell(true)
    shell.send({ type: 'tab.open', view })
    expect(selectLeftDockOpen(activeTab()!.getSnapshot())).toBe(true)

    activeTab()!.send({ type: 'leftDock.toggle' })
    // the walkthrough opens the dock, the user had it closed
    startWalkthrough(diagrams()[0]!)
    shell.send({ type: 'tab.open', view: otherView })

    expect(selectLeftDockOpen(activeTab()!.getSnapshot())).toBe(false)
  })

  it('stops every tab and diagram when stopped', () => {
    const { shell, diagrams } = createShell()
    shell.send({ type: 'tab.open', view })
    shell.send({ type: 'tab.open', view })
    const tabs = shell.getSnapshot().context.tabs
    const created = diagrams()

    shell.stop()

    expect(tabs.map(t => t.getSnapshot().status)).toEqual(['stopped', 'stopped'])
    expect(created.map(d => d.getSnapshot().status)).toEqual(['stopped', 'stopped'])
  })
})
