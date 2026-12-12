// SPDX-License-Identifier: MIT
//
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.

import type { RelationshipsBrowserTypes } from '../../overlays/relationships-browser/_types'
import type { TestDiagram } from './__tests__/fixtures'
import { scalar } from '@likec4/core/types'
import { describe } from 'vitest'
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
