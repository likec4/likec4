import type { CreateDiagramOptions } from './__tests__/fixtures'
import { describe, expect } from 'vitest'
import { elementView, it as baseIt, stubActor } from './__tests__/fixtures'

const view = elementView()

/**
 * Opens the diagram, the search actor records the events it receives,
 * the emitted `openSearch` are collected
 */
const it = baseIt.extend('openDiagram', ({ createDiagram }) => {
  return (options: CreateDiagramOptions = {}) => {
    const search = stubActor()
    const diagram = createDiagram({ view, ...options, actors: { search: search.logic } })
    const emitted: unknown[] = []
    diagram.actor.on('openSearch', e => emitted.push(e))
    return { api: diagram.api, events: search.events, emitted }
  }
})

describe('search', () => {
  it('opens the search of the diagram when enabled, and emits as well', ({ openDiagram }) => {
    const { api, events, emitted } = openDiagram({ features: { enableSearch: true } })

    api.openSearch('#api')

    expect(events).toContainEqual({ type: 'open', search: '#api' })
    expect(emitted).toEqual([{ type: 'openSearch', search: '#api', viewId: view.id }])
  })

  it('emits for the host when the search of the diagram is disabled', ({ openDiagram }) => {
    const { api, events, emitted } = openDiagram({ features: { enableSearch: false } })

    api.openSearch('kind:actor')
    api.openSearch()

    expect(events).toEqual([])
    expect(emitted).toEqual([
      { type: 'openSearch', search: 'kind:actor', viewId: view.id },
      { type: 'openSearch', search: '', viewId: view.id },
    ])
  })
})
