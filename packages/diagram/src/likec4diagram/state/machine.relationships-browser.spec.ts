// SPDX-License-Identifier: MIT
//
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.

import type { RelationshipsBrowserTypes } from '../../overlays/relationships-browser/_types'
import type { TestDiagram } from './__tests__/fixtures'
import { scalar } from '@likec4/core/types'
import { describe } from 'vitest'
import { LayoutRelationshipsViewResult } from '../../overlays/relationships-browser/layout-result'
import { defaultBounds, it, mockCanvas } from './__tests__/fixtures'

/**
 * Opens the relationships browser of `system`, and mounts its canvas.
 * The overlays actor is the real one, as the fixtures provide it.
 */
function openRelationshipsBrowser(diagram: TestDiagram) {
  diagram.send({ type: 'open.relationshipsBrowser', fqn: scalar.Fqn('system') })

  const overlays = diagram.snapshot.children.overlays
  const browser = overlays?.getSnapshot().children['relationshipsBrowser-1']
  if (!browser) {
    throw new Error('Relationships browser actor was not created')
  }
  const canvas = mockCanvas<RelationshipsBrowserTypes.AnyNode, RelationshipsBrowserTypes.Edge>()
  browser.send({ type: 'xyflow.init', instance: canvas.instance, store: canvas.xystore })
  browser.send({
    type: 'update.view',
    layouted: {
      subject: scalar.Fqn('system'),
      isLarge: false,
      subjectExistsInScope: true,
      nodes: [],
      edges: [],
      bounds: defaultBounds,
    },
  })
  return browser
}

describe('relationship browser scope', () => {
  it('propagates an explicit global scope to the browser actor context', ({ createDiagram, expect }) => {
    const diagram = createDiagram({
      input: { relationshipBrowserScope: 'view' },
      features: { enableRelationshipBrowser: true },
    })
    const browser = openRelationshipsBrowser(diagram)

    expect(browser.getSnapshot().context.scope).toBe('view')
    diagram.send({ type: 'open.relationshipsBrowser', fqn: scalar.Fqn('cloud'), scope: 'global' })
    expect(browser.getSnapshot().context.scope).toBe('global')
  })

  it('defaults an omitted scope to view in the browser actor context', ({ createDiagram, expect }) => {
    const diagram = createDiagram({ features: { enableRelationshipBrowser: true } })
    const browser = openRelationshipsBrowser(diagram)

    expect(browser.getSnapshot().context.scope).toBe('view')
  })
})

describe('relationship browser of a large graph', () => {
  const largeView: LayoutRelationshipsViewResult = {
    subject: scalar.Fqn('system'),
    isLarge: true,
    subjectExistsInScope: true,
    nodes: [{
      id: scalar.Fqn('subjects-system'),
      parent: null,
      kind: LayoutRelationshipsViewResult.Empty,
      children: [],
      column: 'subjects',
      x: 0,
      y: 0,
      width: 100,
      height: 50,
      ports: { in: [], out: [] },
    } as unknown as LayoutRelationshipsViewResult.Node],
    edges: [],
    bounds: defaultBounds,
  }

  it('has the nodes at once with their layout, static edges are drawn between them', ({ createDiagram, expect }) => {
    const diagram = createDiagram({ features: { enableRelationshipBrowser: true } })
    const browser = openRelationshipsBrowser(diagram)

    browser.send({ type: 'update.view', layouted: largeView })

    const { layouted, xynodes } = browser.getSnapshot().context
    expect(layouted).toBe(largeView)
    expect(xynodes.map(n => n.id)).toEqual(['subjects-system'])
  })
})

describe('relationship browser shown by the host', () => {
  it('opens in the overlay by default, and emits as well', ({ createDiagram, expect }) => {
    const diagram = createDiagram({ features: { enableRelationshipBrowser: true } })
    const emitted: unknown[] = []
    diagram.actor.on('openRelationshipsBrowser', e => emitted.push(e))

    diagram.send({ type: 'open.relationshipsBrowser', fqn: scalar.Fqn('system') })

    expect(diagram.snapshot.children.overlays?.getSnapshot().context.overlays).toHaveLength(1)
    expect(emitted).toEqual([
      { type: 'openRelationshipsBrowser', fqn: 'system', scope: 'view', viewId: diagram.context.view.id },
    ])
  })

  it('opens no overlay when the host overrides the guard', ({ createDiagram, expect }) => {
    const diagram = createDiagram({
      input: { relationshipBrowserScope: 'view' },
      features: { enableRelationshipBrowser: true },
      guards: { 'relationshipsBrowser: in overlay': () => false },
    })
    const emitted: unknown[] = []
    diagram.actor.on('openRelationshipsBrowser', e => emitted.push(e))

    diagram.send({ type: 'open.relationshipsBrowser', fqn: scalar.Fqn('system') })
    diagram.send({ type: 'open.relationshipsBrowser', fqn: scalar.Fqn('cloud'), scope: 'global' })

    expect(emitted).toEqual([
      { type: 'openRelationshipsBrowser', fqn: 'system', scope: 'view', viewId: diagram.context.view.id },
      { type: 'openRelationshipsBrowser', fqn: 'cloud', scope: 'global', viewId: diagram.context.view.id },
    ])
    expect(diagram.snapshot.children.overlays?.getSnapshot().context.overlays ?? []).toEqual([])
  })

  it('emits nothing while the feature is off', ({ createDiagram, expect }) => {
    const diagram = createDiagram({
      features: { enableRelationshipBrowser: false },
      guards: { 'relationshipsBrowser: in overlay': () => false },
    })
    const emitted: unknown[] = []
    diagram.actor.on('openRelationshipsBrowser', e => emitted.push(e))

    diagram.send({ type: 'open.relationshipsBrowser', fqn: scalar.Fqn('system') })

    expect(emitted).toEqual([])
  })
})
