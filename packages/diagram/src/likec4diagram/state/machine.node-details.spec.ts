import type { DiagramView } from '@likec4/core'
import type { OverlayActorEvent } from '../../overlays/overlaysActor'
import type { CreateDiagramOptions } from './__tests__/fixtures'
import { GroupElementKind, nonNullable, scalar } from '@likec4/core'
import { describe, expect, vi } from 'vitest'
import { deploymentNode, deploymentView, it as baseIt, stubActor } from './__tests__/fixtures'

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
