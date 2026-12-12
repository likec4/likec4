import type { DiagramView, ProjectId } from '@likec4/core/types'
import { describe, expect, it, vi } from 'vitest'
import { createActor } from 'xstate'
import { asFake, createFakeDiagram, startWalkthrough, stopWalkthrough } from './fakeDiagram'
import {
  selectIsWalkthrough,
  selectLeftDockMode,
  selectLeftDockOpen,
  selectLeftDockPreferredOpen,
  selectTabDiagram,
  tabMachine,
} from './tab.machine'

const view = { id: 'index' } as DiagramView
const otherView = { id: 'other' } as DiagramView

function createTab(leftOpen: boolean) {
  const diagramRef = createFakeDiagram()
  const tab = createActor(tabMachine, {
    input: { id: 'tab-1', projectId: 'a' as ProjectId, view, diagram: diagramRef, leftOpen },
  }).start()
  const diagram = asFake(diagramRef)
  return {
    tab,
    diagram,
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

    expect(send).toHaveBeenCalledExactlyOnceWith({ type: 'update.inputs', inputs: { fitViewPadding: padding } })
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

    it('switches between the steps and the views while the walkthrough goes on', () => {
      const { tab, diagram, mode, walkthrough } = createTab(true)
      startWalkthrough(diagram)

      tab.send({ type: 'leftDock.showViews' })
      expect(mode()).toBe('views')
      expect(walkthrough()).toBe(true)

      tab.send({ type: 'leftDock.showOutline' })
      expect(mode()).toBe('outline')

      tab.send({ type: 'leftDock.showViews' })
      stopWalkthrough(diagram)
      expect(walkthrough()).toBe(false)

      // the next walkthrough starts with its steps again
      startWalkthrough(diagram)
      expect(mode()).toBe('outline')
    })

    it('ignores a repeated signal', () => {
      const { tab, diagram, open, mode } = createTab(false)
      startWalkthrough(diagram)
      tab.send({ type: 'leftDock.showViews' })

      startWalkthrough(diagram)

      expect(mode()).toBe('views')
      expect(open()).toBe(true)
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
