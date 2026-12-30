import type { DiagramView } from '@likec4/core'
import type { OverlayActorEvent } from '../../overlays/overlaysActor'
import type { CreateDiagramOptions } from './__tests__/fixtures'
import { GroupElementKind, nonNullable, scalar } from '@likec4/core'
import { describe, expect, vi } from 'vitest'
import { deploymentNode, deploymentView, elementView, it as baseIt, stubActor, viewNode } from './__tests__/fixtures'

const prod = deploymentNode('prod', { title: 'Production', width: 300, height: 200 })
const view = deploymentView({ id: scalar.ViewId('production'), nodes: [prod] })

/**
 * Opens the diagram with element details enabled, the overlays actor records the events it receives
 */
const it = baseIt.extend('openDiagram', ({ createDiagram }) => {
  return (currentView: DiagramView = view, options: CreateDiagramOptions = {}) => {
    const overlays = stubActor<OverlayActorEvent>()
    const diagram = createDiagram({
      view: currentView,
      features: { enableElementDetails: true },
      ...options,
      actors: { overlays: overlays.logic },
    })
    return {
      diagram,
      api: diagram.api,
      events: overlays.events,
      node: nonNullable(diagram.context.xynodes[0]),
    }
  }
})

/**
 * The event the overlays get, `initiatedFrom` (the node on the canvas) is left out
 */
const opened = (subject: unknown, currentView: DiagramView = view) =>
  expect.objectContaining({
    type: 'open.elementDetails',
    subject,
    currentView,
  })

describe('node details API', () => {
  it('opens details on repeated clicks on a deployment node without a logical reference', ({ openDiagram, expect }) => {
    const { diagram, events, node } = openDiagram()
    diagram.send({ type: 'xyflow.nodeClick', node })
    diagram.send({ type: 'xyflow.nodeClick', node })

    expect(events).toContainEqual(opened({ type: 'deployment', deployment: 'prod' }))
  })

  it('opens details when clicking a focused deployment node', ({ openDiagram, expect }) => {
    const { diagram, events, node } = openDiagram()
    diagram.setFeatures({ enableFocusMode: true })
    diagram.send({ type: 'focus.node', nodeId: prod.id })
    expect(diagram.snapshot.matches({ ready: 'focused' })).toBe(true)

    diagram.send({ type: 'xyflow.nodeClick', node })
    expect(events).toContainEqual(opened({ type: 'deployment', deployment: 'prod' }))
  })

  it('sends the unified event and resolves a node ID to deployment details', ({ openDiagram, expect }) => {
    const { api, events } = openDiagram()
    const send = vi.spyOn(api, 'send')
    api.openNodeDetails(scalar.NodeId('prod'))
    expect(send).toHaveBeenCalledWith({
      type: 'open.nodeDetails',
      target: 'prod',
      fromNode: undefined,
    })
    expect(events).toContainEqual(opened({ type: 'deployment', deployment: 'prod' }))
  })

  it('keeps logical references distinct from deployment references with the same name', ({ openDiagram, expect }) => {
    const { api, events } = openDiagram()
    api.openNodeDetails({ type: 'element', element: scalar.Fqn('prod') })
    expect(events).toContainEqual(opened({ type: 'element', element: 'prod' }))
  })

  it('opens explicit deployment subjects outside the current view', ({ openDiagram, expect }) => {
    const { api, events } = openDiagram()
    api.openNodeDetails({ type: 'deployment', deployment: scalar.DeploymentFqn('staging') })
    expect(events).toContainEqual(opened({ type: 'deployment', deployment: 'staging' }))
  })

  it('opens explicit logical subjects outside the current view', ({ openDiagram, expect }) => {
    const { api, events } = openDiagram()
    api.openNodeDetails({ type: 'element', element: scalar.Fqn('service') })
    expect(events).toContainEqual(opened({ type: 'element', element: 'service' }))
  })

  it('prefers deployment details for a deployed instance with a logical reference', ({ openDiagram, expect }) => {
    const currentView = deploymentView({
      nodes: [
        deploymentNode('instance-node', {
          deploymentRef: scalar.DeploymentFqn('prod.service'),
          modelRef: scalar.Fqn('service'),
        }),
      ],
    })
    const { api, events } = openDiagram(currentView)
    api.openNodeDetails(scalar.NodeId('instance-node'))
    expect(events).toContainEqual(opened({ type: 'deployment', deployment: 'prod.service' }, currentView))
  })

  it('resolves logical nodes using their model reference rather than their node ID', ({ openDiagram, expect }) => {
    const { deploymentRef: _, ...node } = prod
    const currentView = {
      ...view,
      _type: 'element',
      nodes: [{ ...node, modelRef: scalar.Fqn('service') }],
    } satisfies DiagramView
    const { api, events } = openDiagram(currentView)
    api.openNodeDetails(node.id)
    expect(events).toContainEqual(opened({ type: 'element', element: 'service' }, currentView))
  })

  it('resolves compound deployment nodes', ({ openDiagram, expect }) => {
    const childId = scalar.NodeId('prod.service')
    const currentView = deploymentView({
      nodes: [
        { ...prod, children: [childId] },
        deploymentNode('prod.service', { parent: prod.id }),
      ],
    })
    const { api, events, node } = openDiagram(currentView)
    expect(node.type).toBe('compound-deployment')
    api.openNodeDetails(prod.id)
    expect(events).toContainEqual(opened({ type: 'deployment', deployment: 'prod' }, currentView))
  })

  it('warns without opening details for unknown nodes or groups without references', ({ openDiagram, expect }) => {
    const { deploymentRef: _, ...node } = prod
    const currentView = deploymentView({
      nodes: [{ ...node, kind: GroupElementKind }],
    })
    const { api, events } = openDiagram(currentView)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      api.openNodeDetails(scalar.NodeId('missing'))
      api.openNodeDetails(node.id)
      expect(warn).toHaveBeenCalledWith('No model or deployment reference for node', 'missing')
      expect(warn).toHaveBeenCalledWith('No model or deployment reference for node', node.id)
      expect(events).not.toContainEqual(expect.objectContaining({ type: 'open.elementDetails' }))
    } finally {
      warn.mockRestore()
    }
  })

  it('respects the details feature flag', ({ openDiagram, expect }) => {
    const { api, events } = openDiagram(view, { features: { enableElementDetails: false } })
    api.openNodeDetails(scalar.NodeId('prod'))
    api.openNodeDetails({ type: 'element', element: scalar.Fqn('service') })
    api.openNodeDetails({ type: 'deployment', deployment: scalar.DeploymentFqn('prod') })
    expect(events).not.toContainEqual(expect.objectContaining({ type: 'open.elementDetails' }))
  })
})

describe('node details shown by the host', () => {
  const service = viewNode('service')
  const elements = elementView({ nodes: [service] })
  const emittedOf = (diagram: { actor: { on: (type: 'openElementDetails', fn: (e: unknown) => void) => unknown } }) => {
    const emitted: unknown[] = []
    diagram.actor.on('openElementDetails', e => emitted.push(e))
    return emitted
  }

  it('opens in the overlay by default, and emits as well', ({ openDiagram, expect }) => {
    const { diagram, api, events } = openDiagram(elements)
    const emitted = emittedOf(diagram)

    api.openNodeDetails(service.id)

    expect(events).toContainEqual(opened({ type: 'element', element: 'service' }, elements))
    expect(emitted).toEqual([
      { type: 'openElementDetails', subject: { type: 'element', element: 'service' }, viewId: elements.id },
    ])
  })

  it('opens no overlay when the host overrides the guard, whatever asks for the details', ({ openDiagram, expect }) => {
    const { diagram, api, events, node } = openDiagram(elements, {
      guards: { 'elementDetails: in overlay': () => false },
    })
    const emitted = emittedOf(diagram)

    // the details button of a node
    api.openNodeDetails(service.id)
    // a reference in Markdown, or a node of another overlay
    api.openNodeDetails({ type: 'element', element: scalar.Fqn('other') })
    // the deprecated API
    api.openElementDetails(scalar.Fqn('service'))
    // a click on the selected node
    diagram.send({ type: 'xyflow.nodeClick', node })
    diagram.send({ type: 'xyflow.nodeClick', node })

    const subject = (element: string) => ({
      type: 'openElementDetails',
      subject: { type: 'element', element },
      viewId: elements.id,
    })
    expect(emitted).toEqual([subject('service'), subject('other'), subject('service'), subject('service')])
    expect(events).not.toContainEqual(expect.objectContaining({ type: 'open.elementDetails' }))
  })

  it('gives the guard the subject, so the host may keep some details in the overlay', ({ openDiagram, expect }) => {
    const { diagram, api, events } = openDiagram(view, {
      guards: { 'elementDetails: in overlay': (_, { subject }) => subject.type !== 'element' },
    })
    const emitted = emittedOf(diagram)

    api.openNodeDetails({ type: 'element', element: scalar.Fqn('service') })
    api.openNodeDetails(prod.id)

    expect(emitted).toHaveLength(2)
    expect(events).not.toContainEqual(opened({ type: 'element', element: 'service' }))
    expect(events).toContainEqual(opened({ type: 'deployment', deployment: 'prod' }))
  })

  it('emits nothing while the feature is off', ({ openDiagram, expect }) => {
    const { diagram, api } = openDiagram(elements, {
      features: { enableElementDetails: false },
      guards: { 'elementDetails: in overlay': () => false },
    })
    const emitted = emittedOf(diagram)

    api.openNodeDetails(service.id)

    expect(emitted).toEqual([])
  })
})
