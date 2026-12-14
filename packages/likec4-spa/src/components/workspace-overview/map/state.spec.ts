import type { LayoutedProjectsView } from '@likec4/core/compute-view'
import { describe, expect, it } from 'vitest'
import { type MapAction, type ProjectsMapState, createMapState, transition } from './state'

const view = {
  routing: 'ortho',
  bounds: { x: 0, y: 0, width: 600, height: 400 },
  nodes: [
    {
      id: 'g',
      kind: '@group',
      parent: null,
      title: 'payments',
      color: 'gray',
      depth: 1,
      style: { border: 'dashed', opacity: 15 },
      x: 0,
      y: 0,
      width: 300,
      height: 300,
      children: ['a'],
    },
    {
      id: 'a',
      kind: '@project',
      projectId: 'api',
      parent: 'g',
      title: 'api',
      color: 'green',
      x: 20,
      y: 20,
      width: 100,
      height: 50,
      children: [],
    },
    {
      id: 'b',
      kind: '@project',
      projectId: 'web',
      parent: null,
      title: 'web',
      color: 'blue',
      x: 400,
      y: 20,
      width: 100,
      height: 50,
      children: [],
    },
  ],
  edges: [
    {
      id: 'e',
      source: 'a',
      target: 'b',
      points: [{ x: 120, y: 45 }, { x: 400, y: 45 }],
      color: 'gray',
      line: 'solid',
      label: null,
      labelBBox: null,
      projectId: 'api',
    },
  ],
} as unknown as LayoutedProjectsView

function apply(state: ProjectsMapState, action: MapAction): ProjectsMapState {
  return transition(state, action).state
}

function nodeOf(state: ProjectsMapState, id: string) {
  const node = state.xynodes.find(item => item.id === id)
  if (!node) {
    throw new Error(`Node ${id} not found`)
  }
  return node
}

describe('projects map transition', () => {
  it('builds the initial state with no filter and no effects when the view loads', () => {
    const state = createMapState(view)

    expect(state.xynodes.map(node => node.id)).toEqual(['g', 'a', 'b'])
    expect(state.filter.highlight).toBeNull()
    expect(state.navigating).toBe(false)
  })

  it('does nothing when a project is clicked without being selected', () => {
    const state = createMapState(view)
    const node = nodeOf(state, 'b')

    const result = transition(state, { type: 'node.click', node })

    expect(result.state).toBe(state)
    expect(result.effects).toEqual([])
  })

  it('navigates to the project when a selected project is clicked', () => {
    const state = createMapState(view)
    const node = { ...nodeOf(state, 'b'), selected: true }

    const result = transition(state, { type: 'node.click', node })

    expect(result.state.navigating).toBe(true)
    expect(result.state.xyedges).toEqual([])
    expect(result.effects).toEqual([{
      type: 'navigate',
      nodeId: 'b',
      projectId: 'web',
      target: { x: 400, y: 20, width: 100, height: 50 },
    }])
  })

  it('ignores all input once navigating to a project', () => {
    const state = apply(createMapState(view), { type: 'node.navigate', nodeId: 'b' })

    const result = transition(state, { type: 'pane.click' })

    expect(result.state).toBe(state)
    expect(result.effects).toEqual([])
  })

  it('hides the projects and edges of a frame when the frame is toggled', () => {
    const state = apply(createMapState(view), { type: 'group.toggle', frameId: 'g' })

    expect(state.filter.hiddenGroups).toEqual(['g'])
    expect(nodeOf(state, 'a').hidden).toBe(true)
    expect(nodeOf(state, 'b').hidden).toBe(false)
    expect(state.xyedges[0]?.hidden).toBe(true)
  })

  it('shows only the focused frame and fits it when the frame is focused', () => {
    const result = transition(createMapState(view), { type: 'frame.focus', frameId: 'g' })

    expect(result.state.filter.focusFrame).toBe('g')
    expect(nodeOf(result.state, 'b').hidden).toBe(true)
    expect(result.effects).toEqual([{
      type: 'fit',
      bounds: { x: 0, y: 0, width: 300, height: 300 },
      duration: 450,
    }])
  })

  it('clears a project highlight when hiding the frame of that project', () => {
    const highlighted = apply(createMapState(view), { type: 'project.focus', nodeId: 'a' })
    const hidden = apply(highlighted, { type: 'group.toggle', frameId: 'g' })
    expect(hidden.filter.highlight).toBeNull()
  })

  it('highlights a project and clears the highlight on pane click', () => {
    const highlighted = apply(createMapState(view), { type: 'project.focus', nodeId: 'a' })
    expect(highlighted.filter.highlight).toEqual({ kind: 'project', nodeId: 'a' })
    expect(nodeOf(highlighted, 'b').data.dimmed).toBe(false)

    const cleared = apply(highlighted, { type: 'pane.click' })
    expect(cleared.filter.highlight).toBeNull()
  })

  it('resets the filter when a new view is loaded', () => {
    const filtered = apply(createMapState(view), { type: 'group.toggle', frameId: 'g' })

    const state = apply(filtered, { type: 'view.update', view })

    expect(state.filter.hiddenGroups).toEqual([])
    expect(nodeOf(state, 'a').hidden).toBe(false)
  })

  it('fits the visible content when the diagram is fitted', () => {
    const result = transition(createMapState(view), { type: 'fit', duration: 0 })

    expect(result.effects).toEqual([{
      type: 'fit',
      bounds: { x: 0, y: 0, width: 500, height: 300 },
      duration: 0,
    }])
  })
})
