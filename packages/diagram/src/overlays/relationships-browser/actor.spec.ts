import type { RelationshipsBrowserTypes } from './_types'
import { Builder } from '@likec4/core/builder'
import { computeRelationshipsView } from '@likec4/core/compute-view'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type EventFromLogic, createActor } from 'xstate'
import { relationshipsBrowserLogic } from './actor'
import { layoutRelationshipsView } from './layout'

type InitEvent = Extract<EventFromLogic<typeof relationshipsBrowserLogic>, { type: 'xyflow.init' }>

const model = Builder
  .specification({
    elements: {
      system: {},
    },
  })
  .model(({ system, rel }, _) =>
    _(
      system('web'),
      system('api'),
      system('db'),
      rel('web', 'api'),
      rel('web', 'db'),
      rel('api', 'db'),
    )
  )
  .toLikeC4Model()

const relationshipsOf = (subject: 'api' | 'db') => ({
  subject: model.element(subject).id,
  ...layoutRelationshipsView(computeRelationshipsView(subject, model, null, 'global'), null),
})

/** Browser showing the relationships of `api`, with a store that receives the nodes after a render, as in React Flow */
function openBrowser() {
  const store = {
    nodes: [] as RelationshipsBrowserTypes.Node[],
    edges: [] as RelationshipsBrowserTypes.Edge[],
    width: 1000,
    height: 800,
    domNode: null,
  }
  const xyflow = {
    getZoom: () => 1,
    getInternalNode: () => ({ internals: { positionAbsolute: { x: 0, y: 0 } }, measured: { width: 300, height: 200 } }),
    setCenter: vi.fn<() => Promise<boolean>>(() => Promise.resolve(true)),
    setViewport: () => Promise.resolve(true),
  }
  const browser = createActor(relationshipsBrowserLogic, {
    input: { subject: model.element('api').id, viewId: null, scope: 'global' },
  })
  browser.subscribe(({ context }) => {
    queueMicrotask(() => Object.assign(store, { nodes: context.xynodes, edges: context.xyedges }))
  })
  browser.start()
  browser.send({
    type: 'xyflow.init',
    instance: xyflow as unknown as InitEvent['instance'],
    store: { getState: () => store } as unknown as InitEvent['store'],
  })
  browser.send({ type: 'update.view', layouted: relationshipsOf('api') })
  return { browser, xyflow }
}

describe('relationships browser', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('dims the other nodes only while navigating to the clicked one', async () => {
    const { browser } = openBrowser()
    await vi.runAllTimersAsync()
    const nodes = () => browser.getSnapshot().context.xynodes
    const dimmedNodes = () => nodes().filter(n => n.data.dimmed).map(n => n.id)

    browser.send({ type: 'xyflow.nodeClick', node: nodes().find(n => n.id === 'outgoers-db')! })
    browser.send({ type: 'update.view', layouted: relationshipsOf('db') })
    expect(dimmedNodes()).toEqual(['incomers-web'])

    await vi.runAllTimersAsync()
    expect(nodes().map(n => n.id)).toContain('incomers-web')
    expect(dimmedNodes()).toEqual([])
  })

  it.each([
    { replacedAfter: 60, when: 'before the camera moves' },
    { replacedAfter: 200, when: 'while the camera moves' },
  ])('does not move the viewport for a navigation replaced $when', async ({ replacedAfter }) => {
    const { browser, xyflow } = openBrowser()
    await vi.runAllTimersAsync()

    browser.send({ type: 'navigate.to', subject: model.element('db').id, fromNode: 'outgoers-db' })
    browser.send({ type: 'update.view', layouted: relationshipsOf('db') })
    await vi.advanceTimersByTimeAsync(replacedAfter)

    browser.send({ type: 'navigate.to', subject: model.element('api').id })
    browser.send({ type: 'update.view', layouted: relationshipsOf('api') })
    xyflow.setCenter.mockClear()
    await vi.runAllTimersAsync()
    expect(xyflow.setCenter).not.toHaveBeenCalled()
  })
})
