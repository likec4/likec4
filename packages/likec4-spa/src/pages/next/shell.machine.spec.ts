import type { DiagramView } from '@likec4/core/types'
import type { DiagramActorRef } from '@likec4/diagram'
import { describe, expect, it, vi } from 'vitest'
import { type Actor, type AnyEventObject, createActor, emit, setup } from 'xstate'
import { selectLeftColumnMode, selectLeftColumnOpen } from './leftColumn.machine'
import { type ShellEmitted, selectActiveTab, selectLeftColumn, shellMachine } from './shell.machine'

/**
 * Stands in for a diagram actor: emits whatever it is told to, as a diagram emits its events
 */
const fakeDiagramMachine = setup({
  types: {
    events: {} as { type: 'emit'; event: AnyEventObject },
    emitted: {} as AnyEventObject,
  },
}).createMachine({
  on: {
    emit: {
      actions: emit(({ event }) => event.event),
    },
  },
})

type FakeDiagram = Actor<typeof fakeDiagramMachine>

const view = { id: 'index' } as DiagramView
const otherView = { id: 'other' } as DiagramView

function createShell(leftOpen = false) {
  const diagrams: FakeDiagram[] = []
  const shell = createActor(shellMachine, {
    input: {
      createDiagram: () => {
        const diagram = createActor(fakeDiagramMachine).start()
        diagrams.push(diagram)
        // A partial stand-in: the shell only subscribes to it and stops it
        return diagram as unknown as DiagramActorRef
      },
      leftOpen,
    },
  }).start()
  const emitted: ShellEmitted[] = []
  shell.on('*', e => emitted.push(e))
  return { shell, diagrams, emitted }
}

const startWalkthrough = (diagram: FakeDiagram) => diagram.send({ type: 'emit', event: { type: 'walkthroughStarted' } })
const stopWalkthrough = (diagram: FakeDiagram) => diagram.send({ type: 'emit', event: { type: 'walkthroughStopped' } })

describe('shellMachine', () => {
  it('creates a diagram actor per tab, the new tab becomes active', () => {
    const { shell, diagrams } = createShell()

    shell.send({ type: 'tab.open', view })
    shell.send({ type: 'tab.open', view })

    expect(diagrams).toHaveLength(2)
    expect(shell.getSnapshot().context.tabs.map(t => t.id)).toEqual(['tab-1', 'tab-2'])
    expect(selectActiveTab(shell.getSnapshot())?.id).toBe('tab-2')
    expect(Object.keys(shell.getSnapshot().children)).toEqual([
      'leftColumn-tab-1',
      'bridge-tab-1',
      'leftColumn-tab-2',
      'bridge-tab-2',
    ])
  })

  it('relays the walkthrough of the active tab', () => {
    const { shell, diagrams, emitted } = createShell()
    shell.send({ type: 'tab.open', view })
    const [diagram] = diagrams

    startWalkthrough(diagram!)
    expect(selectActiveTab(shell.getSnapshot())?.walkthrough).toBe(true)
    expect(emitted).toEqual([{ type: 'activeWalkthroughChanged', active: true }])

    stopWalkthrough(diagram!)
    expect(selectActiveTab(shell.getSnapshot())?.walkthrough).toBe(false)
    expect(emitted).toEqual([
      { type: 'activeWalkthroughChanged', active: true },
      { type: 'activeWalkthroughChanged', active: false },
    ])
  })

  it('keeps the walkthrough of a background tab, and tells when that tab becomes active', () => {
    const { shell, diagrams, emitted } = createShell()
    shell.send({ type: 'tab.open', view })
    shell.send({ type: 'tab.open', view })
    const [first] = diagrams

    startWalkthrough(first!)
    expect(shell.getSnapshot().context.tabs[0]?.walkthrough).toBe(true)
    expect(emitted).toEqual([])

    shell.send({ type: 'tab.close', tabId: 'tab-2' })
    expect(selectActiveTab(shell.getSnapshot())?.id).toBe('tab-1')
    expect(emitted).toEqual([{ type: 'activeWalkthroughChanged', active: true }])
  })

  it('tells the walkthrough is gone when a new tab opens over it', () => {
    const { shell, diagrams, emitted } = createShell()
    shell.send({ type: 'tab.open', view })
    startWalkthrough(diagrams[0]!)

    shell.send({ type: 'tab.open', view })

    expect(emitted.at(-1)).toEqual({ type: 'activeWalkthroughChanged', active: false })
  })

  it('stops the diagram and stops listening to it when its tab closes', () => {
    const { shell, diagrams, emitted } = createShell()
    shell.send({ type: 'tab.open', view })
    shell.send({ type: 'tab.open', view })
    const [first, second] = diagrams

    shell.send({ type: 'tab.close', tabId: 'tab-1' })

    expect(first!.getSnapshot().status).toBe('stopped')
    expect(second!.getSnapshot().status).toBe('active')
    expect(shell.getSnapshot().children['bridge-tab-1']).toBeUndefined()
    // a stopped actor emits nothing, but a leaked subscription would still relay
    const relay = vi.fn<() => void>()
    shell.on('activeWalkthroughChanged', relay)
    first!.send({ type: 'emit', event: { type: 'walkthroughStarted' } })
    expect(relay).not.toHaveBeenCalled()
    expect(emitted).toEqual([])
  })

  it('switches tabs and tells when the walkthrough of the active tab differs', () => {
    const { shell, diagrams, emitted } = createShell()
    shell.send({ type: 'tab.open', view })
    shell.send({ type: 'tab.open', view: otherView })
    startWalkthrough(diagrams[1]!)
    expect(emitted).toEqual([{ type: 'activeWalkthroughChanged', active: true }])

    shell.send({ type: 'tab.activate', tabId: 'tab-1' })
    expect(selectActiveTab(shell.getSnapshot())?.viewId).toBe('index')
    expect(emitted.at(-1)).toEqual({ type: 'activeWalkthroughChanged', active: false })

    shell.send({ type: 'tab.activate', tabId: 'tab-2' })
    expect(selectActiveTab(shell.getSnapshot())?.viewId).toBe('other')
    expect(emitted.at(-1)).toEqual({ type: 'activeWalkthroughChanged', active: true })
    // the diagrams live on, only the shown tab changes
    expect(diagrams.map(d => d.getSnapshot().status)).toEqual(['active', 'active'])
  })

  it('moves the active tab to the view it navigated to', () => {
    const { shell } = createShell()
    shell.send({ type: 'tab.open', view })
    shell.send({ type: 'tab.open', view })

    shell.send({ type: 'tab.viewChanged', viewId: otherView.id })

    expect(shell.getSnapshot().context.tabs.map(t => t.viewId)).toEqual(['index', 'other'])
  })

  it('gives each tab a left dock of its own, that follows the walkthrough of its diagram', () => {
    const { shell, diagrams } = createShell()
    shell.send({ type: 'tab.open', view })
    shell.send({ type: 'tab.open', view: otherView })
    const [first, second] = shell.getSnapshot().context.tabs.map(t => t.leftColumn)
    const mode = (tab: typeof first) => selectLeftColumnMode(tab!.getSnapshot())

    startWalkthrough(diagrams[1]!)
    expect(mode(second)).toBe('outline')
    expect(mode(first)).toBe('views')

    shell.send({ type: 'tab.activate', tabId: 'tab-1' })
    expect(selectLeftColumn(shell.getSnapshot())).toBe(first)

    // a walkthrough ends in a tab in the background
    stopWalkthrough(diagrams[1]!)
    expect(mode(second)).toBe('views')
    expect(selectLeftColumnOpen(second!.getSnapshot())).toBe(false)
  })

  it('opens a new tab with the dock as the user keeps it in the active tab', () => {
    const { shell, diagrams } = createShell(true)
    shell.send({ type: 'tab.open', view })
    expect(selectLeftColumnOpen(selectLeftColumn(shell.getSnapshot())!.getSnapshot())).toBe(true)

    selectLeftColumn(shell.getSnapshot())!.send({ type: 'toggle' })
    // the walkthrough opens the dock, the user had it closed
    startWalkthrough(diagrams[0]!)
    shell.send({ type: 'tab.open', view: otherView })

    expect(selectLeftColumnOpen(selectLeftColumn(shell.getSnapshot())!.getSnapshot())).toBe(false)
  })

  it('stops the left dock with its tab', () => {
    const { shell } = createShell()
    shell.send({ type: 'tab.open', view })
    shell.send({ type: 'tab.open', view })
    const leftColumn = selectLeftColumn(shell.getSnapshot())!

    shell.send({ type: 'tab.close', tabId: 'tab-2' })

    expect(leftColumn.getSnapshot().status).toBe('stopped')
    expect(Object.keys(shell.getSnapshot().children)).toEqual(['leftColumn-tab-1', 'bridge-tab-1'])
  })

  it('stops every diagram when destroyed', () => {
    const { shell, diagrams } = createShell()
    shell.send({ type: 'tab.open', view })
    shell.send({ type: 'tab.open', view })

    shell.send({ type: 'destroy' })

    expect(diagrams.map(d => d.getSnapshot().status)).toEqual(['stopped', 'stopped'])
    expect(shell.getSnapshot().status).toBe('done')
  })
})
